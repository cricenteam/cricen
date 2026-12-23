import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getStudentSession } from '@/lib/middleware/students';
import { getLearnerSession } from '@/lib/middleware/learners';
import { fetchAssignedGatewaysForPurpose } from '@/lib/database/paymentGateways';
import { fetchCoursesCache } from '@/lib/redis/redisClient';
import {
  calculateDiscountAmount,
  validateCourseDiscountCode,
} from '@/lib/courses/settlement';
import { PaginatedQuerySchema } from '@/lib/themes/validation';

async function resolveCourseGateways(websiteId: any, course: any, isVerifiedStudent: boolean) {
  const courseCurrency = String(course.currency_code || '').toUpperCase().trim();

  if (course.payment_gateway_account_id) {
    const allocRes = await queryDb(
      `SELECT ga.id, ga.id AS gateway_account_id, ga.gateway_code AS code, ga.gateway_code,
              COALESCE(gw.name, UPPER(ga.gateway_code)) AS label,
              ga.account_name, ga.environment, ga.currency, gw.category, gw.logo_icon,
              ga.is_default, TRUE AS is_primary, FALSE AS is_fallback, TRUE AS is_course_allocated
       FROM website_payment_gateway_accounts ga
       LEFT JOIN website_payment_gateways gw ON gw.code = ga.gateway_code
       WHERE ga.id = $1 AND ga.website_id = $2 AND ga.is_active = TRUE
       LIMIT 1`,
      [Number(course.payment_gateway_account_id), websiteId]
    );
    if (allocRes.rows.length > 0) {
      return allocRes.rows;
    }
  }

  const assigned = await fetchAssignedGatewaysForPurpose(websiteId, 'course_fees', {
    isStudentPortal: isVerifiedStudent,
    isPublicCheckout: !isVerifiedStudent,
  });

  if (courseCurrency && Array.isArray(assigned)) {
    const matched = assigned.filter(
      (g: any) => !g.currency || String(g.currency).toUpperCase().trim() === courseCurrency
    );
    if (matched.length > 0) return matched;
  }
  return assigned || [];
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ error: 'Educational institution not found.' }, { status: 404 });
    }
    if (website.is_course_allowed === false) {
      return NextResponse.json({
        success: true,
        courseAllowed: false,
        courses: [],
        data: [],
        meta: { total: 0, limit: 10, offset: 0, hasMore: false },
      });
    }

    const websiteId = website.id;
    const { searchParams } = new URL(request.url);
    const slug = searchParams.get('slug');
    const courseIdRaw = searchParams.get('id');
    const scope = searchParams.get('scope') || 'auto';
    const promoCode = searchParams.get('promo');

    let courseIdNum: number | null = null;
    if (courseIdRaw !== null && courseIdRaw !== '') {
      courseIdNum = Number(courseIdRaw);
      if (!Number.isInteger(courseIdNum) || courseIdNum <= 0) {
        return NextResponse.json({ error: 'Invalid course ID parameter.' }, { status: 400 });
      }
    }

    const [studentSession, rawLearnerSession] = await Promise.all([
      getStudentSession(request),
      getLearnerSession(request),
    ]);

    const isVerifiedStudent = Boolean(
      studentSession &&
        studentSession.isActive &&
        studentSession.isVerified &&
        (!studentSession.website_id || String(studentSession.website_id) === String(websiteId))
    );

    const learnerSession =
      rawLearnerSession && (!rawLearnerSession.website_id || String(rawLearnerSession.website_id) === String(websiteId))
        ? rawLearnerSession
        : null;

    const allowedAudiences =
      scope === 'student' && isVerifiedStudent
        ? ['public', 'students', 'both']
        : scope === 'public'
        ? ['public', 'both']
        : isVerifiedStudent
        ? ['public', 'students', 'both']
        : ['public', 'both'];

    if (slug || courseIdNum) {
      const cacheKey = `detail:${slug || courseIdNum}:${allowedAudiences.join(',')}`;
      const baseDetail = await fetchCoursesCache(
        websiteId,
        cacheKey,
        async () => {
          const res = await queryDb(
            `SELECT c.id, c.website_id, c.title, c.slug, c.subject_id, c.academic_subject_id, c.class_id,
                    c.instructor_id, c.description, c.syllabus, c.currency_id, c.currency_code,
                    c.price, c.is_free, c.seat_limit, c.payment_gateway_account_id,
                    c.audience, c.level, c.duration_label, c.thumbnail_url, c.is_published, c.created_at,
                    s.name AS subject_name, s.code AS subject_code,
                    cl.name AS class_name,
                    cur.symbol AS currency_symbol, cur.name AS currency_name,
                    t.name AS primary_teacher_name, td.title AS primary_teacher_designation,
                    (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS enrolled_count,
                    (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id AND cc.is_published = TRUE) AS lessons_count,
                    COALESCE(
                      (SELECT json_agg(json_build_object('teacher_id', ci.teacher_id, 'name', wt.name, 'designation', wd.title, 'role', ci.role, 'is_primary', ci.is_primary) ORDER BY ci.is_primary DESC, wt.name ASC)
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
             LEFT JOIN website_designations td ON td.id = t.designation_id
             WHERE c.website_id = $1
               AND c.is_published = TRUE
               AND c.audience = ANY($2::text[])
               AND (($3::varchar IS NOT NULL AND c.slug = $3) OR ($4::bigint IS NOT NULL AND c.id = $4))
             LIMIT 1`,
            [websiteId, allowedAudiences, slug || null, courseIdNum]
          );

          if (res.rows.length === 0) return null;
          const courseRow = res.rows[0];
          const seatLimit = courseRow.seat_limit !== null && courseRow.seat_limit !== undefined ? Number(courseRow.seat_limit) : null;
          const enrolledCount = Number(courseRow.enrolled_count || 0);
          courseRow.seats_remaining = seatLimit !== null ? Math.max(0, seatLimit - enrolledCount) : null;

          // Curriculum outline ONLY — strictly omit video URLs, playlists, files, and full bodies for non-enrolled viewers
          const contentsRes = await queryDb(
            `SELECT id, title, description, syllabus_topic, content_type, order_no, is_preview,
                    (SELECT COUNT(*)::int FROM website_course_videos v WHERE v.content_id = cc.id) AS video_count,
                    (SELECT COUNT(*)::int FROM website_course_files f WHERE f.content_id = cc.id) AS file_count
             FROM website_course_contents cc
             WHERE cc.website_id = $1 AND cc.course_id = $2 AND cc.is_published = TRUE
             ORDER BY cc.order_no ASC, cc.id ASC`,
            [websiteId, courseRow.id]
          );

          return {
            course: courseRow,
            curriculum: contentsRes.rows,
          };
        },
        90
      );

      if (!baseDetail || !baseDetail.course) {
        return NextResponse.json({ error: 'Course not found or restricted.' }, { status: 404 });
      }

      const course = baseDetail.course;

      let existingEnrollment = null;
      if (isVerifiedStudent || learnerSession) {
        const enrRes = await queryDb(
          `SELECT e.* FROM website_course_enrollments e
           LEFT JOIN website_course_learners l ON l.id = e.learner_id
           WHERE e.website_id = $1 AND e.course_id = $2
             AND (
               ($3::bigint IS NOT NULL AND (e.student_id = $3 OR l.student_id = $3))
               OR ($4::bigint IS NOT NULL AND e.learner_id = $4)
             )
           ORDER BY e.id DESC LIMIT 1`,
          [websiteId, course.id, isVerifiedStudent ? studentSession.id : null, learnerSession ? learnerSession.id : null]
        );
        existingEnrollment = enrRes.rows[0] || null;
      }

      let discountPreview: any = null;
      if (promoCode) {
        const check = await validateCourseDiscountCode(queryDb, {
          websiteId,
          courseId: course.id,
          code: promoCode,
          isStudent: isVerifiedStudent,
        });
        if (check.valid && check.discount) {
          const calc = calculateDiscountAmount(check.discount, Number(course.price || 0));
          discountPreview = {
            valid: true,
            code: check.discount.code,
            title: check.discount.title,
            discount_type: check.discount.discount_type,
            discount_value: Number(check.discount.discount_value),
            ...calc,
          };
        } else {
          discountPreview = { valid: false, error: check.error };
        }
      }

      const gateways = await resolveCourseGateways(websiteId, course, isVerifiedStudent);

      return NextResponse.json({
        success: true,
        course,
        curriculum: baseDetail.curriculum,
        existingEnrollment,
        discountPreview,
        gateways,
        viewer: {
          isStudent: isVerifiedStudent,
          student: isVerifiedStudent
            ? { id: studentSession.id, name: studentSession.name, email: studentSession.email, phone: studentSession.phone }
            : null,
          isLearner: Boolean(learnerSession),
          learner: learnerSession
            ? { id: learnerSession.id, name: learnerSession.name, email: learnerSession.email, enrollment_uid: learnerSession.enrollment_uid }
            : null,
        },
      });
    }

    const rawLimit = searchParams.get('limit');
    const rawCategoryId = searchParams.get('categoryId');
    const categoryId = rawCategoryId && /^\d+$/.test(rawCategoryId.trim()) ? Number(rawCategoryId.trim()) : null;
    const parsedQuery = PaginatedQuerySchema.safeParse({
      limit: rawLimit !== null ? rawLimit : 24,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort'),
      search: searchParams.get('search'),
    });
    const { limit, offset, sort, search } = parsedQuery.success
      ? parsedQuery.data
      : { limit: 24, offset: 0, sort: 'desc' as const, search: '' };
    const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

    const catalogKey = `catalog:${allowedAudiences.join(',')}:lim=${limit}:off=${offset}:sort=${sort}:cat=${categoryId || 'all'}:q=${search.toLowerCase()}`;
    const catalogData = await fetchCoursesCache(
      websiteId,
      catalogKey,
      async () => {
        const params: any[] = [websiteId, allowedAudiences];
        let whereSql = `
           FROM website_courses c
           LEFT JOIN website_subjects s ON c.subject_id = s.id
           LEFT JOIN website_classes cl ON c.class_id = cl.id
           LEFT JOIN website_currencies cur ON c.currency_id = cur.id
           LEFT JOIN website_teachers t ON c.instructor_id = t.id
           WHERE c.website_id = $1
             AND c.is_published = TRUE
             AND c.audience = ANY($2::text[])
        `;
        if (categoryId) {
          params.push(categoryId);
          whereSql += ` AND (c.class_id = $${params.length} OR c.subject_id = $${params.length})`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (c.title ILIKE $${params.length} OR COALESCE(c.description, '') ILIKE $${params.length} OR COALESCE(s.name, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const listRes = await queryDb(
          `SELECT c.id, c.title, c.slug, c.description, c.price, c.is_free, c.currency_code,
                  c.seat_limit, c.payment_gateway_account_id,
                  c.audience, c.level, c.duration_label, c.thumbnail_url, c.created_at,
                  s.name AS subject_name, cl.name AS class_name,
                  cur.symbol AS currency_symbol,
                  t.name AS primary_teacher_name,
                  (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS enrolled_count,
                  (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id AND cc.is_published = TRUE) AS lessons_count
           ${whereSql}
           ORDER BY c.created_at ${orderDir}, c.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = listRes.rows.map((r: any) => {
          const seatLimit = r.seat_limit !== null && r.seat_limit !== undefined ? Number(r.seat_limit) : null;
          const enrolled = Number(r.enrolled_count || 0);
          return {
            ...r,
            seats_remaining: seatLimit !== null ? Math.max(0, seatLimit - enrolled) : null,
          };
        });
        return { courses: rows, total };
      },
      120
    );

    const courses = Array.isArray(catalogData?.courses) ? catalogData.courses : [];
    const totalCourses = Number(catalogData?.total ?? courses.length);

    let myEnrollments: any[] = [];
    if (isVerifiedStudent || learnerSession) {
      const myRes = await queryDb(
        `SELECT e.course_id, e.id AS enrollment_id, e.enrollment_code, e.status, e.payment_status, e.progress_percent
         FROM website_course_enrollments e
         LEFT JOIN website_course_learners l ON l.id = e.learner_id
         WHERE e.website_id = $1
           AND (
             ($2::bigint IS NOT NULL AND (e.student_id = $2 OR l.student_id = $2))
             OR ($3::bigint IS NOT NULL AND e.learner_id = $3)
           )`,
        [websiteId, isVerifiedStudent ? studentSession.id : null, learnerSession ? learnerSession.id : null]
      );
      myEnrollments = myRes.rows;
    }

    return NextResponse.json({
      success: true,
      data: courses,
      meta: {
        total: totalCourses,
        limit,
        offset,
        hasMore: offset + courses.length < totalCourses,
      },
      courses,
      myEnrollments,
      viewer: {
        isStudent: isVerifiedStudent,
        isLearner: Boolean(learnerSession),
      },
    });
  } catch (err: any) {
    console.error('Public courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load courses.' }, { status: 500 });
  }
}
