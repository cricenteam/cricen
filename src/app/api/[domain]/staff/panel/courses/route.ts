import { NextResponse } from 'next/server';
import pool, { queryDb } from '@/lib/database/db';
import { verifyCourseStaffAccess } from '@/lib/middleware/course_auth';
import {
  finalizeCourseEnrollmentSettlement,
  dispatchCourseSettlementNotifications,
} from '@/lib/courses/settlement';
import {
  fetchCourseStudioBundle,
  handleCourseContentMultipart,
  handleCourseContentJson,
  updateCourseContentItem,
  deleteCourseContentItem,
} from '@/lib/courses/contentManager';

function slugifyCourse(title: string) {
  const base = String(title || 'course')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'course'}-${Date.now().toString(36).slice(-4)}`;
}

async function resolveUniqueCourseSlug(websiteId: any, rawSlug: string, excludeId: any = null) {
  const clean = String(rawSlug || '')
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || slugifyCourse('course');

  const check = await queryDb(
    `SELECT id FROM website_courses WHERE website_id = $1 AND slug = $2 AND ($3::bigint IS NULL OR id <> $3)`,
    [websiteId, clean, excludeId]
  );
  if (check.rows.length === 0) return clean;
  return `${clean}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const tab = searchParams.get('tab') || 'all';
    const courseId = searchParams.get('courseId');
    const include = searchParams.get('include');

    if (courseId && include === 'contents') {
      const bundle = await fetchCourseStudioBundle(websiteId, Number(courseId));
      return NextResponse.json({ success: true, ...bundle });
    }

    // Always provide dropdown options: currencies, subjects, classes, teachers
    const [currenciesRes, subjectsRes, classesRes, teachersRes] = await Promise.all([
      queryDb(
        `SELECT id, code, name, symbol, is_base_currency, is_active
         FROM website_currencies
         WHERE website_id = $1 AND is_active = TRUE
         ORDER BY is_base_currency DESC, code ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT wt.id, wt.name, wt.email, wd.title AS designation
         FROM website_teachers wt
         LEFT JOIN website_designations wd ON wd.id = wt.designation_id
         WHERE wt.website_id = $1
         ORDER BY wt.name ASC`,
        [websiteId]
      ),
    ]);

    const coursesRes = await queryDb(
      `SELECT c.*,
              s.name AS subject_name,
              s.code AS subject_code,
              cl.name AS class_name,
              cur.symbol AS currency_symbol,
              cur.name AS currency_name,
              t.name AS primary_teacher_name,
              (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS active_enrollments,
              (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id) AS contents_count,
              COALESCE(
                (SELECT json_agg(json_build_object('teacher_id', ci.teacher_id, 'name', wt.name, 'email', wt.email, 'designation', wd.title, 'role', ci.role, 'is_primary', ci.is_primary) ORDER BY ci.is_primary DESC, wt.name ASC)
                 FROM website_course_instructors ci
                 JOIN website_teachers wt ON wt.id = ci.teacher_id
                 LEFT JOIN website_designations wd ON wd.id = wt.designation_id
                 WHERE ci.course_id = c.id AND ci.website_id = c.website_id),
                '[]'::json
              ) AS instructors
       FROM website_courses c
       LEFT JOIN website_subjects s ON c.subject_id = s.id
       LEFT JOIN website_classes cl ON c.class_id = cl.id
       LEFT JOIN website_currencies cur ON c.currency_id = cur.id
       LEFT JOIN website_teachers t ON c.instructor_id = t.id
       WHERE c.website_id = $1
       ORDER BY c.created_at DESC`,
      [websiteId]
    );

    const discountsRes = await queryDb(
      `SELECT d.*, c.title AS course_title
       FROM website_course_discounts d
       LEFT JOIN website_courses c ON c.id = d.course_id
       WHERE d.website_id = $1
       ORDER BY d.created_at DESC`,
      [websiteId]
    );

    const enrollmentsRes = await queryDb(
      `SELECT e.*,
              c.title AS course_title, c.currency_code, c.price AS course_price,
              l.name AS learner_name, l.email AS learner_email, l.phone AS learner_phone, l.enrollment_uid,
              ws.registration_no AS student_code,
              cp.id AS course_payment_id, cp.invoice_no, cp.gross_amount, cp.discount_amount, cp.net_amount,
              cp.paid_amount, cp.payment_status AS invoice_status, cp.payment_method, cp.paid_date, cp.discount_code
       FROM website_course_enrollments e
       JOIN website_courses c ON c.id = e.course_id
       JOIN website_course_learners l ON l.id = e.learner_id
       LEFT JOIN website_students ws ON ws.id = e.student_id
       LEFT JOIN website_course_payments cp ON cp.enrollment_id = e.id
       WHERE e.website_id = $1
         AND ($2::bigint IS NULL OR e.course_id = $2)
       ORDER BY e.created_at DESC
       LIMIT 300`,
      [websiteId, courseId ? Number(courseId) : null]
    );

    const transactionsRes = await queryDb(
      `SELECT t.*,
              c.title AS course_title,
              l.name AS learner_name, l.email AS learner_email, l.enrollment_uid,
              cp.invoice_no
       FROM website_course_payment_transactions t
       JOIN website_courses c ON c.id = t.course_id
       LEFT JOIN website_course_learners l ON l.id = t.learner_id
       LEFT JOIN website_course_payments cp ON cp.id = t.course_payment_id
       WHERE t.website_id = $1
         AND ($2::bigint IS NULL OR t.course_id = $2)
       ORDER BY t.created_at DESC
       LIMIT 300`,
      [websiteId, courseId ? Number(courseId) : null]
    );

    return NextResponse.json({
      success: true,
      tab,
      website: {
        id: auth.website.id,
        name: auth.website.name,
        currency: auth.website.currency || 'BDT',
      },
      options: {
        currencies: currenciesRes.rows,
        subjects: subjectsRes.rows,
        classes: classesRes.rows,
        teachers: teachersRes.rows,
      },
      courses: coursesRes.rows,
      discounts: discountsRes.rows,
      enrollments: enrollmentsRes.rows,
      transactions: transactionsRes.rows,
    });
  } catch (err: any) {
    console.error('Staff courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load course management workspace.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const contentType = request.headers.get('content-type') || '';

    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const result = await handleCourseContentMultipart({
        formData,
        websiteId,
        teacherId: null,
      });
      if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      return NextResponse.json(result.payload, { status: result.status });
    }

    const body = await request.json();
    const { action = 'create_course' } = body;

    if (['create_content', 'add_video', 'add_file', 'update_syllabus'].includes(action)) {
      const result = await handleCourseContentJson({
        body,
        websiteId,
        teacherId: null,
      });
      if (result && 'error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      if (result) {
        return NextResponse.json(result.payload, { status: result.status });
      }
    }

    if (action === 'create_course') {
      const {
        title,
        slug,
        description = '',
        syllabus = '',
        subject_id = null,
        class_id = null,
        currency_id = null,
        currency_code = null,
        price = 0,
        is_free = false,
        audience = 'both',
        level = 'all_levels',
        duration_label = '',
        thumbnail_url = '',
        is_published = true,
        instructor_ids = [],
        primary_teacher_id = null,
      } = body;

      if (!title || !String(title).trim()) {
        return NextResponse.json({ error: 'Course title is required.' }, { status: 400 });
      }

      let resolvedCurrencyId = currency_id ? Number(currency_id) : null;
      let resolvedCurrencyCode = currency_code || auth.website.currency || 'BDT';
      if (resolvedCurrencyId) {
        const curRes = await client.query(
          `SELECT id, code FROM website_currencies WHERE id = $1 AND website_id = $2`,
          [resolvedCurrencyId, websiteId]
        );
        if (curRes.rows.length > 0) {
          resolvedCurrencyCode = curRes.rows[0].code;
        }
      } else {
        const baseCur = await client.query(
          `SELECT id, code FROM website_currencies WHERE website_id = $1 AND is_active = TRUE ORDER BY is_base_currency DESC LIMIT 1`,
          [websiteId]
        );
        if (baseCur.rows.length > 0) {
          resolvedCurrencyId = baseCur.rows[0].id;
          resolvedCurrencyCode = baseCur.rows[0].code;
        }
      }

      const uniqueSlug = await resolveUniqueCourseSlug(websiteId, slug || title);
      const teacherList: number[] = Array.isArray(instructor_ids)
        ? Array.from(new Set(instructor_ids.map((x: any) => Number(x)).filter((x: number) => Number.isFinite(x) && x > 0)))
        : [];
      const mainTeacherId = primary_teacher_id
        ? Number(primary_teacher_id)
        : teacherList[0] || null;
      if (mainTeacherId && !teacherList.includes(mainTeacherId)) {
        teacherList.unshift(mainTeacherId);
      }

      const numericPrice = is_free ? 0 : Math.max(0, Number(price || 0));

      await client.query('BEGIN');
      const courseRes = await client.query(
        `INSERT INTO website_courses (
           website_id, title, slug, subject_id, class_id, instructor_id,
           description, syllabus, currency_id, currency_code, price, is_free,
           audience, level, duration_label, thumbnail_url, is_published, created_by_staff_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18)
         RETURNING *`,
        [
          websiteId,
          String(title).trim(),
          uniqueSlug,
          subject_id ? Number(subject_id) : null,
          class_id ? Number(class_id) : null,
          mainTeacherId,
          description || null,
          syllabus || null,
          resolvedCurrencyId,
          resolvedCurrencyCode,
          numericPrice,
          Boolean(is_free || numericPrice === 0),
          ['public', 'students', 'both'].includes(audience) ? audience : 'both',
          level || 'all_levels',
          duration_label || null,
          thumbnail_url || null,
          Boolean(is_published),
          auth.actor?.id || null,
        ]
      );
      const course = courseRes.rows[0];

      for (const tid of teacherList) {
        await client.query(
          `INSERT INTO website_course_instructors (website_id, course_id, teacher_id, role, is_primary)
           VALUES ($1, $2, $3, $4, $5)
           ON CONFLICT (course_id, teacher_id) DO UPDATE SET is_primary = EXCLUDED.is_primary`,
          [websiteId, course.id, tid, tid === mainTeacherId ? 'lead_instructor' : 'instructor', tid === mainTeacherId]
        );
      }

      await client.query('COMMIT');
      return NextResponse.json({ success: true, course }, { status: 201 });
    }

    if (action === 'create_discount') {
      const {
        course_id = null,
        code,
        title = '',
        discount_type = 'percentage',
        discount_value = 0,
        max_discount_amount = null,
        audience = 'all',
        valid_from = null,
        valid_until = null,
        max_uses = null,
        is_active = true,
      } = body;

      if (!code || !String(code).trim()) {
        return NextResponse.json({ error: 'Discount code is required.' }, { status: 400 });
      }
      const cleanCode = String(code).trim().toUpperCase();

      const res = await client.query(
        `INSERT INTO website_course_discounts (
           website_id, course_id, code, title, discount_type, discount_value,
           max_discount_amount, audience, valid_from, valid_until, max_uses, is_active
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
         RETURNING *`,
        [
          websiteId,
          course_id ? Number(course_id) : null,
          cleanCode,
          title || cleanCode,
          discount_type === 'fixed' ? 'fixed' : 'percentage',
          Math.max(0, Number(discount_value || 0)),
          max_discount_amount !== null && max_discount_amount !== '' ? Number(max_discount_amount) : null,
          ['all', 'public', 'students'].includes(audience) ? audience : 'all',
          valid_from || null,
          valid_until || null,
          max_uses !== null && max_uses !== '' ? Number(max_uses) : null,
          Boolean(is_active),
        ]
      );
      return NextResponse.json({ success: true, discount: res.rows[0] }, { status: 201 });
    }

    if (action === 'collect_payment') {
      const { course_payment_id, payment_method = 'cash', paid_amount = null, notes = 'Collected by staff' } = body;
      if (!course_payment_id) {
        return NextResponse.json({ error: 'Payment ID is required.' }, { status: 400 });
      }

      await client.query('BEGIN');
      const settlement = await finalizeCourseEnrollmentSettlement(client, {
        websiteId,
        coursePaymentId: Number(course_payment_id),
        gatewayCode: payment_method,
        paidAmount: paid_amount !== null && paid_amount !== undefined ? Number(paid_amount) : null,
        notes,
        regenerateFirstTimePassword: true,
      });
      if (!settlement) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Course payment record not found.' }, { status: 404 });
      }
      await client.query('COMMIT');
      await dispatchCourseSettlementNotifications(websiteId, settlement, request);
      return NextResponse.json({ success: true, settlement });
    }

    if (action === 'update_content') {
      const updated = await updateCourseContentItem(websiteId, body);
      return NextResponse.json({ success: true, content: updated });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Staff courses POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save course data.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const body = await request.json();
    const { action = 'update_course' } = body;

    if (action === 'update_course') {
      const {
        id,
        title,
        slug,
        description = '',
        syllabus = '',
        subject_id = null,
        class_id = null,
        currency_id = null,
        currency_code = null,
        price = 0,
        is_free = false,
        audience = 'both',
        level = 'all_levels',
        duration_label = '',
        thumbnail_url = '',
        is_published = true,
        instructor_ids = [],
        primary_teacher_id = null,
      } = body;

      if (!id) return NextResponse.json({ error: 'Course ID is required.' }, { status: 400 });

      let resolvedCurrencyId = currency_id ? Number(currency_id) : null;
      let resolvedCurrencyCode = currency_code || auth.website.currency || 'BDT';
      if (resolvedCurrencyId) {
        const curRes = await client.query(
          `SELECT id, code FROM website_currencies WHERE id = $1 AND website_id = $2`,
          [resolvedCurrencyId, websiteId]
        );
        if (curRes.rows.length > 0) resolvedCurrencyCode = curRes.rows[0].code;
      }

      const uniqueSlug = slug
        ? await resolveUniqueCourseSlug(websiteId, slug, Number(id))
        : await resolveUniqueCourseSlug(websiteId, title, Number(id));

      const teacherList: number[] = Array.isArray(instructor_ids)
        ? Array.from(new Set(instructor_ids.map((x: any) => Number(x)).filter((x: number) => Number.isFinite(x) && x > 0)))
        : [];
      const mainTeacherId = primary_teacher_id
        ? Number(primary_teacher_id)
        : teacherList[0] || null;
      if (mainTeacherId && !teacherList.includes(mainTeacherId)) {
        teacherList.unshift(mainTeacherId);
      }
      const numericPrice = is_free ? 0 : Math.max(0, Number(price || 0));

      await client.query('BEGIN');
      const upd = await client.query(
        `UPDATE website_courses
         SET title = $1,
             slug = $2,
             subject_id = $3,
             class_id = $4,
             instructor_id = $5,
             description = $6,
             syllabus = $7,
             currency_id = $8,
             currency_code = $9,
             price = $10,
             is_free = $11,
             audience = $12,
             level = $13,
             duration_label = $14,
             thumbnail_url = $15,
             is_published = $16,
             updated_at = NOW()
         WHERE id = $17 AND website_id = $18
         RETURNING *`,
        [
          String(title).trim(),
          uniqueSlug,
          subject_id ? Number(subject_id) : null,
          class_id ? Number(class_id) : null,
          mainTeacherId,
          description || null,
          syllabus || null,
          resolvedCurrencyId,
          resolvedCurrencyCode,
          numericPrice,
          Boolean(is_free || numericPrice === 0),
          ['public', 'students', 'both'].includes(audience) ? audience : 'both',
          level || 'all_levels',
          duration_label || null,
          thumbnail_url || null,
          Boolean(is_published),
          Number(id),
          websiteId,
        ]
      );

      if (upd.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
      }

      await client.query(`DELETE FROM website_course_instructors WHERE website_id = $1 AND course_id = $2`, [websiteId, Number(id)]);
      for (const tid of teacherList) {
        await client.query(
          `INSERT INTO website_course_instructors (website_id, course_id, teacher_id, role, is_primary)
           VALUES ($1, $2, $3, $4, $5)`,
          [websiteId, Number(id), tid, tid === mainTeacherId ? 'lead_instructor' : 'instructor', tid === mainTeacherId]
        );
      }
      await client.query('COMMIT');
      return NextResponse.json({ success: true, course: upd.rows[0] });
    }

    if (action === 'toggle_discount') {
      const { id, is_active } = body;
      const res = await client.query(
        `UPDATE website_course_discounts SET is_active = $1, updated_at = NOW() WHERE id = $2 AND website_id = $3 RETURNING *`,
        [Boolean(is_active), Number(id), websiteId]
      );
      return NextResponse.json({ success: true, discount: res.rows[0] });
    }

    if (action === 'update_enrollment_status') {
      const { enrollment_id, status } = body;
      if (!['pending_payment', 'active', 'completed', 'cancelled', 'suspended'].includes(status)) {
        return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
      }
      const res = await client.query(
        `UPDATE website_course_enrollments
         SET status = $1,
             activated_at = CASE WHEN $1 = 'active' AND activated_at IS NULL THEN NOW() ELSE activated_at END,
             updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING *`,
        [status, Number(enrollment_id), websiteId]
      );
      return NextResponse.json({ success: true, enrollment: res.rows[0] });
    }

    if (action === 'update_content') {
      const updated = await updateCourseContentItem(websiteId, body);
      return NextResponse.json({ success: true, content: updated });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Staff courses PUT error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update course.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'course';
    const id = searchParams.get('id');
    const courseId = searchParams.get('courseId');
    if (!id) return NextResponse.json({ error: 'Record ID is required.' }, { status: 400 });

    if (type === 'discount') {
      await queryDb(`DELETE FROM website_course_discounts WHERE id = $1 AND website_id = $2`, [Number(id), websiteId]);
    } else if (['content', 'video', 'file'].includes(type)) {
      if (!courseId) return NextResponse.json({ error: 'Course ID is required.' }, { status: 400 });
      await deleteCourseContentItem(websiteId, Number(courseId), type, Number(id));
    } else {
      await queryDb(`DELETE FROM website_courses WHERE id = $1 AND website_id = $2`, [Number(id), websiteId]);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Staff courses DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete record.' }, { status: 500 });
  }
}
