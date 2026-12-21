import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

async function resolveClassroomForAcademicSubject(websiteId: number, teacherId: number, academicSubjectId: number) {
  const existing = await queryDb(
    `SELECT id FROM website_classrooms
     WHERE website_id = $1 AND academic_subject_id = $2
     LIMIT 1`,
    [websiteId, academicSubjectId]
  );
  if (existing.rows.length > 0) return existing.rows[0].id;

  const subj = await queryDb(
    `SELECT was.id, ws.name AS subject_name
     FROM website_academic_subject was
     LEFT JOIN website_subjects ws ON ws.id = was.subject_id
     WHERE was.website_id = $1 AND was.id = $2
     LIMIT 1`,
    [websiteId, academicSubjectId]
  );
  const title = subj.rows[0]?.subject_name ? `${subj.rows[0].subject_name} Classroom` : 'Subject Classroom';
  const ins = await queryDb(
    `INSERT INTO website_classrooms (website_id, academic_subject_id, subject_id, department_id, session_id, class_id, section_id, semester_id, name, is_active)
     SELECT $1, id, subject_id, department_id, session_id, class_id, section_id, semester_id, $3, TRUE
     FROM website_academic_subject
     WHERE website_id = $1 AND id = $2
     RETURNING id`,
    [websiteId, academicSubjectId, title]
  );
  if (ins.rows[0]?.id) return ins.rows[0].id;
  const fallback = await queryDb(
    `INSERT INTO website_classrooms (website_id, academic_subject_id, name, is_active)
     VALUES ($1, $2, $3, TRUE)
     RETURNING id`,
    [websiteId, academicSubjectId, title]
  );
  return fallback.rows[0]?.id;
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const classSubjectId = Number(searchParams.get('class_subject_id') || 0);
    if (!classSubjectId) {
      return NextResponse.json({ success: true, lesson_plans: [], paylod: { lesson_plans: [] } });
    }

    const assignCheck = await queryDb(
      `SELECT 1 FROM website_teacher_academics wta
       JOIN website_academic_subject was ON was.website_id = wta.website_id AND (
         wta.academic_subject_id = was.id
         OR (wta.subject_id = was.subject_id AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id))
       )
       WHERE wta.website_id = $1 AND wta.teacher_id = $2 AND was.id = $3
       LIMIT 1`,
      [website.id, session.id, classSubjectId]
    );
    if (assignCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Subject is not assigned to you.' }, { status: 403 });
    }

    const res = await queryDb(
      `SELECT t.id, t.title, t.content AS description, t.created_at::date AS date,
              CASE WHEN COALESCE(t.is_published, TRUE) THEN 'Published' ELSE 'Draft' END AS status
       FROM website_classroom_topics t
       JOIN website_classrooms c ON c.id = t.classroom_id AND c.website_id = t.website_id
       WHERE t.website_id = $1 AND c.academic_subject_id = $2
       ORDER BY t.topic_order ASC, t.id DESC`,
      [website.id, classSubjectId]
    );

    const lessonPlans = res.rows || [];
    return NextResponse.json({
      success: true,
      lesson_plans: lessonPlans,
      paylod: { lesson_plans: lessonPlans },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/lesson-plans:', error);
    return NextResponse.json({ success: false, error: 'Failed to load lesson plans.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const classSubjectId = Number(body.class_subject_id || 0);
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const isPublished = String(body.status || 'Published').toLowerCase() !== 'draft';

    if (!classSubjectId || !title) {
      return NextResponse.json({ success: false, error: 'Subject ID and title are required.' }, { status: 400 });
    }

    const assignCheck = await queryDb(
      `SELECT 1 FROM website_teacher_academics wta
       JOIN website_academic_subject was ON was.website_id = wta.website_id AND (
         wta.academic_subject_id = was.id
         OR (wta.subject_id = was.subject_id AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id))
       )
       WHERE wta.website_id = $1 AND wta.teacher_id = $2 AND was.id = $3
       LIMIT 1`,
      [website.id, session.id, classSubjectId]
    );
    if (assignCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Forbidden: Subject is not assigned to you.' }, { status: 403 });
    }

    const classroomId = await resolveClassroomForAcademicSubject(website.id, session.id, classSubjectId);
    const ins = await queryDb(
      `INSERT INTO website_classroom_topics (website_id, classroom_id, created_by_teacher_id, title, content, is_published)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, content AS description, created_at::date AS date`,
      [website.id, classroomId, session.id, title, description, isPublished]
    );

    return NextResponse.json({ success: true, lesson_plan: ins.rows[0], message: 'Lesson plan created!' }, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/[domain]/teacher/lesson-plans:', error);
    return NextResponse.json({ success: false, error: 'Failed to create lesson plan.' }, { status: 500 });
  }
}
