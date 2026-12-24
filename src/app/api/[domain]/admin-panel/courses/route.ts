import { NextResponse } from 'next/server';
import pool, { queryDb } from '@/lib/database/db';
import { verifyCourseAdminAccess } from '@/lib/middleware/course_auth';
import { invalidateCoursesCache } from '@/lib/redis/redisClient';
import { dispatchCommunicationByPurpose } from '@/lib/communications/purposeDispatcher';
import { getWebsiteMonthlyUsageAndLimits } from '@/lib/database/usageLimiter';
import { creditWebsiteFundTx } from '@/lib/database/funds';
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
import {
  upsertCourseTopic,
  assignTopicMentor,
  createCoursePeriodWithZoom,
  updateCoursePeriodStatus,
} from '@/lib/courses/topicsAndPeriods';

function slugifyCourse(title: string) {
  const base = String(title || 'course')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'course'}-${Date.now().toString(36).slice(-4)}`;
}

async function resolveUniqueCourseSlug(websiteId: any, rawSlug: string, excludeId: any = null) {
  const clean =
    String(rawSlug || '')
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

function parseOptionalPositiveInt(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null') return null;
  const parsed = Number(val);
  if (!Number.isInteger(parsed) || parsed <= 0) return -1;
  return parsed;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyCourseAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const tab = searchParams.get('tab') || 'all';
    const courseIdRaw = searchParams.get('courseId');
    const include = searchParams.get('include');

    let courseIdNum: number | null = null;
    if (courseIdRaw !== null && courseIdRaw !== '') {
      courseIdNum = Number(courseIdRaw);
      if (!Number.isInteger(courseIdNum) || courseIdNum <= 0) {
        return NextResponse.json({ error: 'Invalid courseId parameter.' }, { status: 400 });
      }
    }

    if (courseIdNum && include === 'contents') {
      const bundle = await fetchCourseStudioBundle(websiteId, courseIdNum, { includeLearnerContact: true });
      if (!bundle.course) {
        return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, ...bundle });
    }

    const [currenciesRes, subjectsRes, academicSubjectsRes, classesRes, teachersRes, gatewaysRes] = await Promise.all([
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
        `SELECT was.id, was.subject_id, was.class_id, was.department_id, was.session_id,
                ws.name AS subject_name, ws.code AS subject_code,
                wc.name AS class_name, wd.name AS department_name, wses.name AS session_name
         FROM website_academic_subject was
         JOIN website_subjects ws ON ws.id = was.subject_id
         LEFT JOIN website_classes wc ON wc.id = was.class_id
         LEFT JOIN website_departments wd ON wd.id = was.department_id
         LEFT JOIN website_sessions wses ON wses.id = was.session_id
         WHERE was.website_id = $1
         ORDER BY ws.name ASC, wc.name ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT wt.id, wt.name, wt.email, wd.title AS designation
         FROM website_teachers wt
         LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id
         WHERE wt.website_id = $1
         ORDER BY wt.name ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT ga.id, ga.gateway_code, ga.account_name, ga.account_number, ga.environment,
                ga.currency, ga.is_default, gw.name AS label, gw.category
         FROM website_payment_gateway_accounts ga
         LEFT JOIN website_payment_gateways gw ON gw.code = ga.gateway_code
         WHERE ga.website_id = $1 AND ga.is_active = TRUE
         ORDER BY ga.is_default DESC, ga.id ASC`,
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
              ga.account_name AS gateway_account_name,
              ga.gateway_code AS gateway_code,
              ga.currency AS gateway_currency,
              (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS active_enrollments,
              (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id) AS contents_count,
              COALESCE(
                (SELECT json_agg(json_build_object('teacher_id', ci.teacher_id, 'name', wt.name, 'email', wt.email, 'designation', wd.title, 'role', ci.role, 'is_primary', ci.is_primary) ORDER BY ci.is_primary DESC, wt.name ASC)
                 FROM website_course_instructors ci
                 JOIN website_teachers wt ON wt.id = ci.teacher_id
                 LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id
                 WHERE ci.course_id = c.id AND ci.website_id = c.website_id),
                '[]'::json
              ) AS instructors
       FROM website_courses c
       LEFT JOIN website_subjects s ON c.subject_id = s.id
       LEFT JOIN website_classes cl ON c.class_id = cl.id
       LEFT JOIN website_currencies cur ON c.currency_id = cur.id
       LEFT JOIN website_teachers t ON c.instructor_id = t.id
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = c.payment_gateway_account_id AND ga.is_active = TRUE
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
      [websiteId, courseIdNum]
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
      [websiteId, courseIdNum]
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
        academic_subjects: academicSubjectsRes.rows,
        classes: classesRes.rows,
        teachers: teachersRes.rows,
        gateway_accounts: auth.website?.is_payment_gateway_allowed === false ? [] : gatewaysRes.rows,
        is_payment_gateway_allowed: auth.website?.is_payment_gateway_allowed !== false,
      },
      courses: coursesRes.rows,
      discounts: discountsRes.rows,
      enrollments: enrollmentsRes.rows,
      transactions: transactionsRes.rows,
    });
  } catch (err: any) {
    console.error('Admin courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load course management workspace.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyCourseAdminAccess(request, context, 'create');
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
      await invalidateCoursesCache(websiteId);
      return NextResponse.json(result.payload, { status: result.status });
    }

    const body = await request.json();
    const { action = 'create_course' } = body;

    if (['create_playlist', 'update_playlist', 'create_content', 'add_video', 'update_video', 'add_file', 'update_file', 'update_syllabus'].includes(action)) {
      const result = await handleCourseContentJson({
        body,
        websiteId,
        teacherId: null,
      });
      if (result && 'error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      if (result) {
        await invalidateCoursesCache(websiteId);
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
        academic_subject_id = null,
        class_id = null,
        currency_id = null,
        currency_code = null,
        price = 0,
        is_free = false,
        seat_limit = null,
        payment_gateway_account_id = null,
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

      const limits = auth.limits || (await getWebsiteMonthlyUsageAndLimits(websiteId));
      if (!limits.isCourseAllowed && auth.website?.is_course_allowed === false) {
        return NextResponse.json(
          { error: 'Courses are not enabled in your current subscription package. Upgrade plan to create courses.' },
          { status: 403 }
        );
      }
      const existingCourseCountRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM website_courses WHERE website_id = $1`,
        [websiteId]
      );
      const currentCourseCount = Number(existingCourseCountRes.rows[0]?.cnt || 0);
      if (limits.maxCourses > 0 && currentCourseCount >= limits.maxCourses) {
        return NextResponse.json(
          { error: `Course limit reached (${currentCourseCount}/${limits.maxCourses} courses in your subscription package). Upgrade plan to add more courses.` },
          { status: 403 }
        );
      }

      const parsedSeatLimit = parseOptionalPositiveInt(seat_limit);
      if (parsedSeatLimit === -1) {
        return NextResponse.json({ error: 'Seat limit must be a positive whole number or left blank for unlimited.' }, { status: 400 });
      }

      let resolvedSubjectId = parseOptionalPositiveInt(subject_id);
      if (resolvedSubjectId === -1) return NextResponse.json({ error: 'Invalid subject selected.' }, { status: 400 });

      let resolvedClassId = parseOptionalPositiveInt(class_id);
      if (resolvedClassId === -1) return NextResponse.json({ error: 'Invalid class selected.' }, { status: 400 });

      const resolvedAcademicSubjectId = parseOptionalPositiveInt(academic_subject_id);
      if (resolvedAcademicSubjectId === -1) return NextResponse.json({ error: 'Invalid academic subject selected.' }, { status: 400 });

      if (resolvedAcademicSubjectId) {
        const acRes = await client.query(
          `SELECT id, subject_id, class_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [resolvedAcademicSubjectId, websiteId]
        );
        if (acRes.rows.length === 0) {
          return NextResponse.json({ error: 'Academic subject not found for this institution.' }, { status: 400 });
        }
        if (!resolvedSubjectId) resolvedSubjectId = acRes.rows[0].subject_id;
        if (!resolvedClassId) resolvedClassId = acRes.rows[0].class_id;
      }

      if (resolvedSubjectId) {
        const subRes = await client.query(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2 LIMIT 1`, [resolvedSubjectId, websiteId]);
        if (subRes.rows.length === 0) return NextResponse.json({ error: 'Subject does not belong to this institution.' }, { status: 400 });
      }
      if (resolvedClassId) {
        const clsRes = await client.query(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2 LIMIT 1`, [resolvedClassId, websiteId]);
        if (clsRes.rows.length === 0) return NextResponse.json({ error: 'Class does not belong to this institution.' }, { status: 400 });
      }

      let resolvedCurrencyId = parseOptionalPositiveInt(currency_id);
      if (resolvedCurrencyId === -1) return NextResponse.json({ error: 'Invalid currency selected.' }, { status: 400 });
      let resolvedCurrencyCode = currency_code || auth.website.currency || 'BDT';
      if (resolvedCurrencyId) {
        const curRes = await client.query(
          `SELECT id, code FROM website_currencies WHERE id = $1 AND website_id = $2`,
          [resolvedCurrencyId, websiteId]
        );
        if (curRes.rows.length === 0) {
          return NextResponse.json({ error: 'Selected currency does not belong to this institution.' }, { status: 400 });
        }
        resolvedCurrencyCode = curRes.rows[0].code;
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

      const numericPrice = is_free ? 0 : Math.max(0, Number(price || 0));
      const effectiveIsFree = Boolean(is_free || numericPrice === 0);

      const resolvedGatewayId = parseOptionalPositiveInt(payment_gateway_account_id);
      if (resolvedGatewayId === -1) {
        return NextResponse.json({ error: 'Invalid payment gateway account.' }, { status: 400 });
      }
      if (resolvedGatewayId) {
        if (auth.website?.is_payment_gateway_allowed === false) {
          return NextResponse.json({ error: 'Online payment gateways are disabled on this institution subscription package.' }, { status: 403 });
        }
        const gwRes = await client.query(
          `SELECT id, currency, account_name FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
          [resolvedGatewayId, websiteId]
        );
        if (gwRes.rows.length === 0) {
          return NextResponse.json({ error: 'Allocated payment gateway account is inactive or does not belong to this institution.' }, { status: 400 });
        }
        const gwCurrency = String(gwRes.rows[0].currency || '').toUpperCase().trim();
        if (!effectiveIsFree && gwCurrency && resolvedCurrencyCode && gwCurrency !== String(resolvedCurrencyCode).toUpperCase().trim()) {
          return NextResponse.json(
            { error: `Gateway currency (${gwCurrency}) does not match course currency (${resolvedCurrencyCode}).` },
            { status: 400 }
          );
        }
      }

      const teacherList: number[] = Array.isArray(instructor_ids)
        ? Array.from(new Set(instructor_ids.map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x > 0)))
        : [];
      const mainTeacherId = primary_teacher_id ? Number(primary_teacher_id) : teacherList[0] || null;
      if (mainTeacherId && (!Number.isInteger(mainTeacherId) || mainTeacherId <= 0)) {
        return NextResponse.json({ error: 'Invalid primary teacher selected.' }, { status: 400 });
      }
      if (mainTeacherId && !teacherList.includes(mainTeacherId)) {
        teacherList.unshift(mainTeacherId);
      }
      if (teacherList.length > 0) {
        const tCheck = await client.query(
          `SELECT id FROM website_teachers WHERE website_id = $1 AND id = ANY($2::bigint[])`,
          [websiteId, teacherList]
        );
        if (tCheck.rows.length !== teacherList.length) {
          return NextResponse.json({ error: 'One or more assigned teachers do not belong to this institution.' }, { status: 400 });
        }
      }

      const uniqueSlug = await resolveUniqueCourseSlug(websiteId, slug || title);

      await client.query('BEGIN');
      const courseRes = await client.query(
        `INSERT INTO website_courses (
           website_id, title, slug, subject_id, academic_subject_id, class_id, instructor_id,
           description, syllabus, currency_id, currency_code, price, is_free,
           seat_limit, payment_gateway_account_id,
           audience, level, duration_label, thumbnail_url, is_published, created_by_admin_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19,$20,$21)
         RETURNING *`,
        [
          websiteId,
          String(title).trim(),
          uniqueSlug,
          resolvedSubjectId,
          resolvedAcademicSubjectId,
          resolvedClassId,
          mainTeacherId,
          description || null,
          syllabus || null,
          resolvedCurrencyId,
          resolvedCurrencyCode,
          numericPrice,
          effectiveIsFree,
          parsedSeatLimit,
          resolvedGatewayId,
          ['public', 'students', 'both'].includes(audience) ? audience : 'both',
          level || 'all_levels',
          duration_label || null,
          thumbnail_url || null,
          Boolean(is_published),
          auth.actor?.type === 'admin' && !auth.isCreator ? auth.actor.id : null,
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
      await invalidateCoursesCache(websiteId);
      if (Boolean(is_published) && course?.id) {
        queryDb(
          `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.phone, i.number, i.data->>'phone') AS phone
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           WHERE s.website_id = $1
           LIMIT 250`,
          [websiteId]
        )
          .then((stuRes) =>
            Promise.all(
              (stuRes.rows || []).map((stu: any) =>
                dispatchCommunicationByPurpose({
                  websiteId: Number(websiteId),
                  purpose: 'new_course_launch',
                  recipientType: 'student',
                  recipientId: Number(stu.id),
                  recipientName: stu.name || 'Student',
                  email: stu.email || null,
                  phone: stu.phone || null,
                  subject: `New Course Launched: ${course.title}`,
                  message: `A new course "${course.title}" is now open for enrollment.`,
                }).catch(() => {})
              )
            )
          )
          .catch(() => {});
      }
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
      const targetCourseId = parseOptionalPositiveInt(course_id);
      if (targetCourseId === -1) return NextResponse.json({ error: 'Invalid course selected for discount.' }, { status: 400 });
      if (targetCourseId) {
        const cChk = await client.query(`SELECT id FROM website_courses WHERE id = $1 AND website_id = $2`, [targetCourseId, websiteId]);
        if (cChk.rows.length === 0) return NextResponse.json({ error: 'Selected course does not exist.' }, { status: 404 });
      }

      try {
        const res = await client.query(
          `INSERT INTO website_course_discounts (
             website_id, course_id, code, title, discount_type, discount_value,
             max_discount_amount, audience, valid_from, valid_until, max_uses, is_active
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
           RETURNING *`,
          [
            websiteId,
            targetCourseId,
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
        await invalidateCoursesCache(websiteId);
        return NextResponse.json({ success: true, discount: res.rows[0] }, { status: 201 });
      } catch (insErr: any) {
        if (insErr?.code === '23505') {
          return NextResponse.json({ error: `Discount code "${cleanCode}" already exists.` }, { status: 409 });
        }
        throw insErr;
      }
    }

    if (action === 'collect_payment') {
      const { course_payment_id, payment_method = 'cash', paid_amount = null, notes = 'Collected by admin' } = body;
      const payId = Number(course_payment_id);
      if (!Number.isInteger(payId) || payId <= 0) {
        return NextResponse.json({ error: 'Valid Payment ID is required.' }, { status: 400 });
      }

      await client.query('BEGIN');
      const cpRes = await client.query(
        `SELECT cp.id, cp.course_id, cp.enrollment_id, cp.net_amount, c.seat_limit, e.status AS enrollment_status
         FROM website_course_payments cp
         JOIN website_courses c ON c.id = cp.course_id
         JOIN website_course_enrollments e ON e.id = cp.enrollment_id
         WHERE cp.id = $1 AND cp.website_id = $2
         FOR UPDATE OF c`,
        [payId, websiteId]
      );
      if (cpRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Course payment record not found.' }, { status: 404 });
      }
      const cpRow = cpRes.rows[0];
      if (!['active', 'completed'].includes(cpRow.enrollment_status) && cpRow.seat_limit !== null) {
        const occRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM website_course_enrollments WHERE website_id = $1 AND course_id = $2 AND status IN ('active', 'completed')`,
          [websiteId, cpRow.course_id]
        );
        if ((occRes.rows[0]?.cnt || 0) >= Number(cpRow.seat_limit)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Cannot activate enrollment: course seat capacity is already full.' }, { status: 409 });
        }
      }

      const amountToPay = paid_amount !== null && paid_amount !== undefined && paid_amount !== ''
        ? Math.max(0, Number(paid_amount))
        : Number(cpRow.net_amount || 0);
      if (amountToPay < Number(cpRow.net_amount || 0)) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: `Collected amount cannot be less than net payable (${cpRow.net_amount}).` }, { status: 400 });
      }

      const settlement = await finalizeCourseEnrollmentSettlement(client, {
        websiteId,
        coursePaymentId: payId,
        gatewayCode: String(payment_method || 'cash').slice(0, 50),
        paidAmount: amountToPay,
        notes,
        regenerateFirstTimePassword: true,
      });
      if (!settlement) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Course payment record not found.' }, { status: 404 });
      }
      if (amountToPay > 0) {
        await creditWebsiteFundTx(client, {
          websiteId,
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'course_fees',
          amount: amountToPay,
          currency: 'BDT',
          idempotencyKey: `course_fee:${payId}`,
          title: `Course Enrollment — ${settlement.course?.title || `Course #${cpRow.course_id}`}`,
          vendorOrPayer: settlement.learner?.name || 'Course Learner',
          referenceNo: settlement.invoiceNo || `CRS-${payId}`,
          notes: notes || `Collected via ${payment_method}`,
          createdByName: 'Admin Desk',
        });
      }
      await client.query('COMMIT');
      await dispatchCourseSettlementNotifications(websiteId, settlement, request);
      return NextResponse.json({ success: true, settlement });
    }

    if (action === 'save_topic') {
      const cid = Number(body.course_id);
      if (!Number.isInteger(cid) || cid <= 0) return NextResponse.json({ error: 'Valid Course ID required.' }, { status: 400 });
      const topic = await upsertCourseTopic(websiteId, {
        id: body.id ? Number(body.id) : null,
        course_id: cid,
        title: body.title,
        description: body.description,
        sort_order: body.sort_order,
        is_published: body.is_published,
      });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, topic }, { status: 201 });
    }

    if (action === 'assign_mentor') {
      const cid = Number(body.course_id);
      const tid = Number(body.topic_id);
      const teacherId = Number(body.teacher_id);
      if (!Number.isInteger(cid) || !Number.isInteger(tid) || !Number.isInteger(teacherId)) {
        return NextResponse.json({ error: 'Valid course_id, topic_id, and teacher_id required.' }, { status: 400 });
      }
      const mentor = await assignTopicMentor(websiteId, { course_id: cid, topic_id: tid, teacher_id: teacherId });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, mentor }, { status: 201 });
    }

    if (action === 'create_period') {
      const cid = Number(body.course_id);
      if (!Number.isInteger(cid) || cid <= 0) return NextResponse.json({ error: 'Valid Course ID required.' }, { status: 400 });
      const period = await createCoursePeriodWithZoom(websiteId, {
        course_id: cid,
        topic_id: body.topic_id ? Number(body.topic_id) : null,
        title: body.title,
        start_time: body.start_time,
        end_time: body.end_time,
        duration_minutes: body.duration_minutes,
        password: body.password,
        teacher_id: body.teacher_id ? Number(body.teacher_id) : null,
      });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, period }, { status: 201 });
    }

    if (action === 'update_content') {
      const updated = await updateCourseContentItem(websiteId, body);
      if (!updated) return NextResponse.json({ error: 'Content item not found.' }, { status: 404 });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, content: updated });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Admin courses POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save course data.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyCourseAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const body = await request.json();
    const { action = 'update_course' } = body;

    if (['update_playlist', 'update_video', 'update_file', 'update_syllabus'].includes(action)) {
      const result = await handleCourseContentJson({
        body,
        websiteId,
        teacherId: null,
      });
      if (result && 'error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      if (result) {
        await invalidateCoursesCache(websiteId);
        return NextResponse.json(result.payload, { status: result.status });
      }
    }

    if (action === 'update_course') {
      const {
        id,
        title,
        slug,
        description = '',
        syllabus = '',
        subject_id = null,
        academic_subject_id = null,
        class_id = null,
        currency_id,
        currency_code,
        price = 0,
        is_free = false,
        seat_limit = null,
        payment_gateway_account_id = null,
        audience = 'both',
        level = 'all_levels',
        duration_label = '',
        thumbnail_url = '',
        is_published = true,
        instructor_ids = [],
        primary_teacher_id = null,
      } = body;

      const cid = Number(id);
      if (!Number.isInteger(cid) || cid <= 0) return NextResponse.json({ error: 'Valid Course ID is required.' }, { status: 400 });
      if (!title || !String(title).trim()) return NextResponse.json({ error: 'Course title is required.' }, { status: 400 });

      const existingRes = await client.query(`SELECT * FROM website_courses WHERE id = $1 AND website_id = $2 LIMIT 1`, [cid, websiteId]);
      if (existingRes.rows.length === 0) {
        return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
      }
      const existingCourse = existingRes.rows[0];

      const parsedSeatLimit = parseOptionalPositiveInt(seat_limit);
      if (parsedSeatLimit === -1) {
        return NextResponse.json({ error: 'Seat limit must be a positive integer or empty for unlimited.' }, { status: 400 });
      }
      if (parsedSeatLimit) {
        const occRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM website_course_enrollments WHERE website_id = $1 AND course_id = $2 AND status IN ('active', 'completed')`,
          [websiteId, cid]
        );
        const occ = Number(occRes.rows[0]?.cnt || 0);
        if (parsedSeatLimit < occ) {
          return NextResponse.json({ error: `Seat limit (${parsedSeatLimit}) cannot be less than currently enrolled learners (${occ}).` }, { status: 400 });
        }
      }

      let resolvedSubjectId = parseOptionalPositiveInt(subject_id);
      if (resolvedSubjectId === -1) return NextResponse.json({ error: 'Invalid subject selected.' }, { status: 400 });
      let resolvedClassId = parseOptionalPositiveInt(class_id);
      if (resolvedClassId === -1) return NextResponse.json({ error: 'Invalid class selected.' }, { status: 400 });
      const resolvedAcademicSubjectId = parseOptionalPositiveInt(academic_subject_id);
      if (resolvedAcademicSubjectId === -1) return NextResponse.json({ error: 'Invalid academic subject selected.' }, { status: 400 });

      if (resolvedAcademicSubjectId) {
        const acRes = await client.query(
          `SELECT id, subject_id, class_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [resolvedAcademicSubjectId, websiteId]
        );
        if (acRes.rows.length === 0) return NextResponse.json({ error: 'Academic subject not found.' }, { status: 400 });
        if (!resolvedSubjectId) resolvedSubjectId = acRes.rows[0].subject_id;
        if (!resolvedClassId) resolvedClassId = acRes.rows[0].class_id;
      }

      if (resolvedSubjectId) {
        const sChk = await client.query(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2`, [resolvedSubjectId, websiteId]);
        if (sChk.rows.length === 0) return NextResponse.json({ error: 'Subject does not belong to this institution.' }, { status: 400 });
      }
      if (resolvedClassId) {
        const cChk = await client.query(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [resolvedClassId, websiteId]);
        if (cChk.rows.length === 0) return NextResponse.json({ error: 'Class does not belong to this institution.' }, { status: 400 });
      }

      let resolvedCurrencyId = existingCourse.currency_id;
      let resolvedCurrencyCode = currency_code || existingCourse.currency_code || auth.website.currency || 'BDT';
      if (currency_id !== undefined) {
        const parsedCur = parseOptionalPositiveInt(currency_id);
        if (parsedCur === -1) return NextResponse.json({ error: 'Invalid currency.' }, { status: 400 });
        if (parsedCur) {
          const curRes = await client.query(
            `SELECT id, code FROM website_currencies WHERE id = $1 AND website_id = $2`,
            [parsedCur, websiteId]
          );
          if (curRes.rows.length === 0) return NextResponse.json({ error: 'Selected currency does not belong to this institution.' }, { status: 400 });
          resolvedCurrencyId = curRes.rows[0].id;
          resolvedCurrencyCode = curRes.rows[0].code;
        }
      }

      const numericPrice = is_free ? 0 : Math.max(0, Number(price || 0));
      const effectiveIsFree = Boolean(is_free || numericPrice === 0);

      const resolvedGatewayId = parseOptionalPositiveInt(payment_gateway_account_id);
      if (resolvedGatewayId === -1) return NextResponse.json({ error: 'Invalid payment gateway selected.' }, { status: 400 });
      if (resolvedGatewayId) {
        if (auth.website?.is_payment_gateway_allowed === false) {
          return NextResponse.json({ error: 'Online payment gateways are disabled on this institution subscription package.' }, { status: 403 });
        }
        const gwRes = await client.query(
          `SELECT id, currency FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
          [resolvedGatewayId, websiteId]
        );
        if (gwRes.rows.length === 0) {
          return NextResponse.json({ error: 'Allocated gateway account is inactive or missing.' }, { status: 400 });
        }
        const gwCurrency = String(gwRes.rows[0].currency || '').toUpperCase().trim();
        if (!effectiveIsFree && gwCurrency && resolvedCurrencyCode && gwCurrency !== String(resolvedCurrencyCode).toUpperCase().trim()) {
          return NextResponse.json(
            { error: `Gateway currency (${gwCurrency}) does not match course currency (${resolvedCurrencyCode}).` },
            { status: 400 }
          );
        }
      }

      const uniqueSlug = slug
        ? await resolveUniqueCourseSlug(websiteId, slug, cid)
        : await resolveUniqueCourseSlug(websiteId, title, cid);

      const teacherList: number[] = Array.isArray(instructor_ids)
        ? Array.from(new Set(instructor_ids.map((x: any) => Number(x)).filter((x: number) => Number.isInteger(x) && x > 0)))
        : [];
      const mainTeacherId = primary_teacher_id ? Number(primary_teacher_id) : teacherList[0] || null;
      if (mainTeacherId && (!Number.isInteger(mainTeacherId) || mainTeacherId <= 0)) {
        return NextResponse.json({ error: 'Invalid primary teacher selected.' }, { status: 400 });
      }
      if (mainTeacherId && !teacherList.includes(mainTeacherId)) {
        teacherList.unshift(mainTeacherId);
      }
      if (teacherList.length > 0) {
        const tCheck = await client.query(
          `SELECT id FROM website_teachers WHERE website_id = $1 AND id = ANY($2::bigint[])`,
          [websiteId, teacherList]
        );
        if (tCheck.rows.length !== teacherList.length) {
          return NextResponse.json({ error: 'One or more assigned teachers do not belong to this institution.' }, { status: 400 });
        }
      }

      await client.query('BEGIN');
      const upd = await client.query(
        `UPDATE website_courses
         SET title = $1,
             slug = $2,
             subject_id = $3,
             academic_subject_id = $4,
             class_id = $5,
             instructor_id = $6,
             description = $7,
             syllabus = $8,
             currency_id = $9,
             currency_code = $10,
             price = $11,
             is_free = $12,
             seat_limit = $13,
             payment_gateway_account_id = $14,
             audience = $15,
             level = $16,
             duration_label = $17,
             thumbnail_url = $18,
             is_published = $19,
             updated_at = NOW()
         WHERE id = $20 AND website_id = $21
         RETURNING *`,
        [
          String(title).trim(),
          uniqueSlug,
          resolvedSubjectId,
          resolvedAcademicSubjectId,
          resolvedClassId,
          mainTeacherId,
          description || null,
          syllabus || null,
          resolvedCurrencyId,
          resolvedCurrencyCode,
          numericPrice,
          effectiveIsFree,
          parsedSeatLimit,
          resolvedGatewayId,
          ['public', 'students', 'both'].includes(audience) ? audience : 'both',
          level || 'all_levels',
          duration_label || null,
          thumbnail_url || null,
          Boolean(is_published),
          cid,
          websiteId,
        ]
      );

      await client.query(`DELETE FROM website_course_instructors WHERE website_id = $1 AND course_id = $2`, [websiteId, cid]);
      for (const tid of teacherList) {
        await client.query(
          `INSERT INTO website_course_instructors (website_id, course_id, teacher_id, role, is_primary)
           VALUES ($1, $2, $3, $4, $5)`,
          [websiteId, cid, tid, tid === mainTeacherId ? 'lead_instructor' : 'instructor', tid === mainTeacherId]
        );
      }
      await client.query('COMMIT');
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, course: upd.rows[0] });
    }

    if (action === 'toggle_discount') {
      const { id, is_active } = body;
      const did = Number(id);
      if (!Number.isInteger(did) || did <= 0) return NextResponse.json({ error: 'Valid discount ID is required.' }, { status: 400 });
      const res = await client.query(
        `UPDATE website_course_discounts SET is_active = $1, updated_at = NOW() WHERE id = $2 AND website_id = $3 RETURNING *`,
        [Boolean(is_active), did, websiteId]
      );
      if (res.rows.length === 0) return NextResponse.json({ error: 'Discount code not found.' }, { status: 404 });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, discount: res.rows[0] });
    }

    if (action === 'update_enrollment_status') {
      const { enrollment_id, status } = body;
      const eid = Number(enrollment_id);
      if (!Number.isInteger(eid) || eid <= 0) return NextResponse.json({ error: 'Valid enrollment ID is required.' }, { status: 400 });
      if (!['pending_payment', 'active', 'completed', 'cancelled', 'suspended'].includes(status)) {
        return NextResponse.json({ error: 'Invalid status.' }, { status: 400 });
      }

      await client.query('BEGIN');
      const curEnr = await client.query(
        `SELECT e.*, c.seat_limit
         FROM website_course_enrollments e
         JOIN website_courses c ON c.id = e.course_id
         WHERE e.id = $1 AND e.website_id = $2
         FOR UPDATE OF c`,
        [eid, websiteId]
      );
      if (curEnr.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Enrollment not found.' }, { status: 404 });
      }
      const row = curEnr.rows[0];
      if (['active', 'completed'].includes(status) && !['active', 'completed'].includes(row.status) && row.seat_limit !== null) {
        const occRes = await client.query(
          `SELECT COUNT(*)::int AS cnt FROM website_course_enrollments WHERE website_id = $1 AND course_id = $2 AND status IN ('active', 'completed')`,
          [websiteId, row.course_id]
        );
        if ((occRes.rows[0]?.cnt || 0) >= Number(row.seat_limit)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'Course seat limit reached. Cannot activate additional enrollment.' }, { status: 409 });
        }
      }

      const res = await client.query(
        `UPDATE website_course_enrollments
         SET status = $1,
             activated_at = CASE WHEN $1 = 'active' AND activated_at IS NULL THEN NOW() ELSE activated_at END,
             updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING *`,
        [status, eid, websiteId]
      );
      await client.query('COMMIT');
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, enrollment: res.rows[0] });
    }

    if (action === 'save_topic') {
      const cid = Number(body.course_id);
      if (!Number.isInteger(cid) || cid <= 0) return NextResponse.json({ error: 'Valid Course ID required.' }, { status: 400 });
      const topic = await upsertCourseTopic(websiteId, {
        id: body.id ? Number(body.id) : null,
        course_id: cid,
        title: body.title,
        description: body.description,
        sort_order: body.sort_order,
        is_published: body.is_published,
      });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, topic });
    }

    if (action === 'update_period_status') {
      const pid = Number(body.id);
      const status = String(body.status || '').toLowerCase() as any;
      if (!Number.isInteger(pid) || !['scheduled', 'live', 'ended', 'cancelled'].includes(status)) {
        return NextResponse.json({ error: 'Valid period ID and status required.' }, { status: 400 });
      }
      const period = await updateCoursePeriodStatus(websiteId, { id: pid, status, isAdmin: true });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, period });
    }

    if (action === 'update_content') {
      const updated = await updateCourseContentItem(websiteId, body);
      if (!updated) return NextResponse.json({ error: 'Content item not found.' }, { status: 404 });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, content: updated });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Admin courses PUT error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to update course.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyCourseAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'course';
    const id = Number(searchParams.get('id'));
    const courseId = Number(searchParams.get('courseId'));
    if (!Number.isInteger(id) || id <= 0) return NextResponse.json({ error: 'Valid record ID is required.' }, { status: 400 });

    if (type === 'discount') {
      const del = await queryDb(`DELETE FROM website_course_discounts WHERE id = $1 AND website_id = $2 RETURNING id`, [id, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ error: 'Discount not found.' }, { status: 404 });
    } else if (type === 'topic') {
      const del = await queryDb(`DELETE FROM website_course_topics WHERE id = $1 AND website_id = $2 RETURNING id`, [id, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ error: 'Course topic not found.' }, { status: 404 });
    } else if (type === 'mentor') {
      const del = await queryDb(`DELETE FROM course_topic_mentor WHERE id = $1 AND website_id = $2 RETURNING id`, [id, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ error: 'Topic mentor assignment not found.' }, { status: 404 });
    } else if (type === 'period') {
      const del = await queryDb(`DELETE FROM website_course_periods WHERE id = $1 AND website_id = $2 RETURNING id`, [id, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ error: 'Course period not found.' }, { status: 404 });
    } else if (['content', 'video', 'file', 'playlist'].includes(type)) {
      if (!Number.isInteger(courseId) || courseId <= 0) return NextResponse.json({ error: 'Valid Course ID is required.' }, { status: 400 });
      const deleted = await deleteCourseContentItem(websiteId, courseId, type, id);
      if (!deleted) return NextResponse.json({ error: `${type} item not found.` }, { status: 404 });
    } else {
      const del = await queryDb(`DELETE FROM website_courses WHERE id = $1 AND website_id = $2 RETURNING id`, [id, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
    }

    await invalidateCoursesCache(websiteId);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Admin courses DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete record.' }, { status: 500 });
  }
}
