import { NextResponse } from 'next/server';
import pool, { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getLearnerSession } from '@/lib/middleware/learners';
import { getStudentSession } from '@/lib/middleware/students';

async function resolveEnrolledViewer(request: any, context: any) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution not found.', status: 404 };
  }

  const learnerSession = await getLearnerSession(request);
  const studentSession = await getStudentSession(request);

  const validStudent =
    studentSession &&
    studentSession.isActive &&
    studentSession.isVerified &&
    (!studentSession.website_id || String(studentSession.website_id) === String(website.id))
      ? studentSession
      : null;

  const validLearner =
    learnerSession &&
    (!learnerSession.website_id || String(learnerSession.website_id) === String(website.id))
      ? learnerSession
      : null;

  if (!validLearner && !validStudent) {
    return { error: 'Unauthorized: Learner or Student login required.', status: 401 };
  }

  // Resolve learner_id if signed in as student
  let resolvedLearnerId = validLearner?.id || null;
  if (!resolvedLearnerId && validStudent) {
    const lRes = await queryDb(
      `SELECT id FROM website_course_learners WHERE website_id = $1 AND student_id = $2 LIMIT 1`,
      [website.id, validStudent.id]
    );
    resolvedLearnerId = lRes.rows[0]?.id || null;
  }

  return {
    website,
    learner: validLearner,
    student: validStudent,
    learnerId: resolvedLearnerId,
  };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await resolveEnrolledViewer(request, context);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, learnerId, student } = auth as any;
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId');

    if (courseId) {
      const cid = Number(courseId);
      const enrRes = await queryDb(
        `SELECT e.*,
                c.title, c.slug, c.description, c.syllabus, c.thumbnail_url, c.level, c.duration_label,
                s.name AS subject_name, cl.name AS class_name,
                t.name AS primary_teacher_name, td.title AS primary_teacher_designation,
                COALESCE(
                  (SELECT json_agg(json_build_object('teacher_id', ci.teacher_id, 'name', wt.name, 'designation', wd.title, 'is_primary', ci.is_primary) ORDER BY ci.is_primary DESC)
                   FROM website_course_instructors ci
                   JOIN website_teachers wt ON wt.id = ci.teacher_id
                   LEFT JOIN website_designations wd ON wd.id = wt.designation_id
                   WHERE ci.course_id = c.id AND ci.website_id = c.website_id),
                  '[]'::json
                ) AS instructors
         FROM website_course_enrollments e
         JOIN website_courses c ON c.id = e.course_id
         LEFT JOIN website_subjects s ON s.id = c.subject_id
         LEFT JOIN website_classes cl ON cl.id = c.class_id
         LEFT JOIN website_teachers t ON t.id = c.instructor_id
         LEFT JOIN website_designations td ON td.id = t.designation_id
         LEFT JOIN website_course_learners l ON l.id = e.learner_id
         WHERE e.website_id = $1 AND e.course_id = $2
           AND (
             ($3::bigint IS NOT NULL AND e.learner_id = $3)
             OR ($4::bigint IS NOT NULL AND (e.student_id = $4 OR l.student_id = $4))
           )
         LIMIT 1`,
        [website.id, cid, learnerId || null, student?.id || null]
      );

      if (enrRes.rows.length === 0) {
        return NextResponse.json({ error: 'Enrollment not found for this course.' }, { status: 404 });
      }
      const enrollment = enrRes.rows[0];
      const hasAccess = ['active', 'completed'].includes(enrollment.status);

      if (!hasAccess) {
        return NextResponse.json({
          success: true,
          locked: true,
          enrollment,
          message: 'Complete payment verification to unlock course materials.',
        });
      }

      const [contentsRes, videosRes, filesRes, progressRes] = await Promise.all([
        queryDb(
          `SELECT * FROM website_course_contents
           WHERE website_id = $1 AND course_id = $2 AND is_published = TRUE
           ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT * FROM website_course_videos
           WHERE website_id = $1 AND course_id = $2
           ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT * FROM website_course_files
           WHERE website_id = $1 AND course_id = $2
           ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT content_id, is_completed, completed_at
           FROM website_course_content_progress
           WHERE website_id = $1 AND course_id = $2 AND learner_id = $3`,
          [website.id, cid, enrollment.learner_id]
        ),
      ]);

      return NextResponse.json({
        success: true,
        locked: false,
        enrollment,
        contents: contentsRes.rows,
        videos: videosRes.rows,
        files: filesRes.rows,
        progress: progressRes.rows,
      });
    }

    // List all enrolled courses, payment invoices & transactions for this learner/student
    const [enrollmentsRes, paymentsRes, transactionsRes] = await Promise.all([
      queryDb(
        `SELECT e.*,
                c.title, c.slug, c.description, c.thumbnail_url, c.level, c.duration_label, c.currency_code, c.price, c.is_free,
                s.name AS subject_name, cur.symbol AS currency_symbol,
                t.name AS primary_teacher_name,
                (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id AND cc.is_published = TRUE) AS total_contents
         FROM website_course_enrollments e
         JOIN website_courses c ON c.id = e.course_id
         LEFT JOIN website_subjects s ON s.id = c.subject_id
         LEFT JOIN website_currencies cur ON cur.id = c.currency_id
         LEFT JOIN website_teachers t ON t.id = c.instructor_id
         LEFT JOIN website_course_learners l ON l.id = e.learner_id
         WHERE e.website_id = $1
           AND (
             ($2::bigint IS NOT NULL AND e.learner_id = $2)
             OR ($3::bigint IS NOT NULL AND (e.student_id = $3 OR l.student_id = $3))
           )
         ORDER BY e.created_at DESC`,
        [website.id, learnerId || null, student?.id || null]
      ),
      queryDb(
        `SELECT cp.*, c.title AS course_title, c.slug AS course_slug
         FROM website_course_payments cp
         JOIN website_courses c ON c.id = cp.course_id
         LEFT JOIN website_course_learners l ON l.id = cp.learner_id
         WHERE cp.website_id = $1
           AND (
             ($2::bigint IS NOT NULL AND cp.learner_id = $2)
             OR ($3::bigint IS NOT NULL AND (cp.student_id = $3 OR l.student_id = $3))
           )
         ORDER BY cp.created_at DESC`,
        [website.id, learnerId || null, student?.id || null]
      ),
      queryDb(
        `SELECT pt.*, c.title AS course_title, cp.invoice_no
         FROM website_course_payment_transactions pt
         JOIN website_courses c ON c.id = pt.course_id
         LEFT JOIN website_course_payments cp ON cp.id = pt.course_payment_id
         LEFT JOIN website_course_learners l ON l.id = pt.learner_id
         WHERE pt.website_id = $1
           AND (
             ($2::bigint IS NOT NULL AND pt.learner_id = $2)
             OR ($3::bigint IS NOT NULL AND (pt.student_id = $3 OR l.student_id = $3))
           )
         ORDER BY pt.created_at DESC`,
        [website.id, learnerId || null, student?.id || null]
      ),
    ]);

    return NextResponse.json({
      success: true,
      enrollments: enrollmentsRes.rows,
      payments: paymentsRes.rows,
      transactions: transactionsRes.rows,
    });
  } catch (err: any) {
    console.error('Learner courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load enrolled courses.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await resolveEnrolledViewer(request, context);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, learnerId, student } = auth as any;
    const body = await request.json();
    const { action = 'toggle_progress', course_id, content_id, is_completed = true } = body;

    if (action !== 'toggle_progress' || !course_id || !content_id) {
      return NextResponse.json({ error: 'course_id and content_id are required.' }, { status: 400 });
    }

    const enrRes = await client.query(
      `SELECT e.* FROM website_course_enrollments e
       LEFT JOIN website_course_learners l ON l.id = e.learner_id
       WHERE e.website_id = $1 AND e.course_id = $2 AND e.status IN ('active', 'completed')
         AND (
           ($3::bigint IS NOT NULL AND e.learner_id = $3)
           OR ($4::bigint IS NOT NULL AND (e.student_id = $4 OR l.student_id = $4))
         )
       LIMIT 1`,
      [website.id, Number(course_id), learnerId || null, student?.id || null]
    );
    if (enrRes.rows.length === 0) {
      return NextResponse.json({ error: 'Active course enrollment not found.' }, { status: 404 });
    }
    const enrollment = enrRes.rows[0];

    await client.query('BEGIN');
    await client.query(
      `INSERT INTO website_course_content_progress (
         website_id, course_id, content_id, learner_id, is_completed, completed_at
       ) VALUES ($1, $2, $3, $4, $5, CASE WHEN $5 THEN NOW() ELSE NULL END)
       ON CONFLICT (content_id, learner_id)
       DO UPDATE SET is_completed = EXCLUDED.is_completed, completed_at = EXCLUDED.completed_at`,
      [website.id, Number(course_id), Number(content_id), enrollment.learner_id, Boolean(is_completed)]
    );

    const statsRes = await client.query(
      `SELECT
         (SELECT COUNT(*)::int FROM website_course_contents WHERE website_id = $1 AND course_id = $2 AND is_published = TRUE) AS total_count,
         (SELECT COUNT(*)::int FROM website_course_content_progress p
          JOIN website_course_contents cc ON cc.id = p.content_id
          WHERE p.website_id = $1 AND p.course_id = $2 AND p.learner_id = $3 AND p.is_completed = TRUE AND cc.is_published = TRUE) AS done_count`,
      [website.id, Number(course_id), enrollment.learner_id]
    );

    const totalCount = Number(statsRes.rows[0]?.total_count || 0);
    const doneCount = Number(statsRes.rows[0]?.done_count || 0);
    const progressPercent = totalCount > 0 ? Number(((doneCount / totalCount) * 100).toFixed(2)) : 0;
    const newStatus = progressPercent >= 100 && totalCount > 0 ? 'completed' : 'active';

    await client.query(
      `UPDATE website_course_enrollments
       SET progress_percent = $1,
           status = $2,
           completed_at = CASE WHEN $2 = 'completed' THEN COALESCE(completed_at, NOW()) ELSE NULL END,
           updated_at = NOW()
       WHERE id = $3`,
      [progressPercent, newStatus, enrollment.id]
    );

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      progress_percent: progressPercent,
      status: newStatus,
      completed_count: doneCount,
      total_count: totalCount,
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Learner progress POST error:', err);
    return NextResponse.json({ error: 'Failed to save lesson progress.' }, { status: 500 });
  } finally {
    client.release();
  }
}
