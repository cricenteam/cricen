import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { fetchClassroomsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyStudentClassroomAccess(request, context, classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const classroom = auth.classroom;
    const websiteId = auth.website.id;

    const materials = await fetchClassroomsCache(websiteId, `student-detail:${classroom.id}`, async () => {
      const [topicsRes, syllabusRes, assignmentsRes, lecturesRes, notesRes, liveClassesRes] = await Promise.all([
        queryDb(
          `SELECT t.*,
                  sub.name AS subject_name,
                  sub.code AS subject_code,
                  wt.name AS teacher_name
           FROM website_classroom_topics t
           LEFT JOIN website_subjects sub ON sub.id = t.subject_id
           LEFT JOIN website_teachers wt ON wt.id = t.created_by_teacher_id
           WHERE t.classroom_id = $1 AND t.website_id = $2 AND t.is_published = TRUE
           ORDER BY t.topic_order ASC, t.created_at DESC, t.id DESC`,
          [classroom.id, websiteId]
        ),
        queryDb(
          `SELECT s.*,
                  sub.name AS subject_name,
                  sub.code AS subject_code,
                  wt.name AS teacher_name
           FROM website_classroom_syllabus s
           LEFT JOIN website_subjects sub ON sub.id = s.subject_id
           LEFT JOIN website_teachers wt ON wt.id = s.created_by_teacher_id
           WHERE s.classroom_id = $1 AND s.website_id = $2
           ORDER BY s.created_at DESC`,
          [classroom.id, websiteId]
        ),
        queryDb(
          `SELECT a.*,
                  sub.name AS subject_name,
                  sub.code AS subject_code,
                  wt.name AS teacher_name
           FROM website_classroom_assignments a
           LEFT JOIN website_subjects sub ON sub.id = a.subject_id
           LEFT JOIN website_teachers wt ON wt.id = a.created_by_teacher_id
           WHERE a.classroom_id = $1 AND a.website_id = $2
           ORDER BY a.submission_date ASC, a.created_at DESC`,
          [classroom.id, websiteId]
        ),
        queryDb(
          `SELECT l.*,
                  sub.name AS subject_name,
                  sub.code AS subject_code,
                  wt.name AS teacher_name
           FROM website_classroom_lectures l
           LEFT JOIN website_subjects sub ON sub.id = l.subject_id
           LEFT JOIN website_teachers wt ON wt.id = l.created_by_teacher_id
           WHERE l.classroom_id = $1 AND l.website_id = $2
           ORDER BY l.created_at DESC`,
          [classroom.id, websiteId]
        ),
        queryDb(
          `SELECT n.*,
                  sub.name AS subject_name,
                  sub.code AS subject_code,
                  wt.name AS teacher_name
           FROM website_classroom_notes n
           LEFT JOIN website_subjects sub ON sub.id = n.subject_id
           LEFT JOIN website_teachers wt ON wt.id = n.created_by_teacher_id
           WHERE n.classroom_id = $1 AND n.website_id = $2
           ORDER BY n.created_at DESC`,
          [classroom.id, websiteId]
        ),
        queryDb(
          `SELECT lc.id, lc.title, lc.provider, lc.meeting_id, lc.meeting_password, lc.join_url,
                  lc.start_time, lc.duration_minutes, lc.status,
                  wt.name AS teacher_name
           FROM website_live_classes lc
           LEFT JOIN website_teachers wt ON wt.id = lc.teacher_id
           WHERE lc.classroom_id = $1 AND lc.website_id = $2 AND lc.status IN ('scheduled', 'live')
           ORDER BY CASE WHEN lc.status = 'live' THEN 0 ELSE 1 END, lc.start_time ASC`,
          [classroom.id, websiteId]
        ),
      ]);

      return {
        topics: topicsRes.rows,
        syllabus: syllabusRes.rows,
        assignments: assignmentsRes.rows,
        lectures: lecturesRes.rows,
        notes: notesRes.rows,
        live_classes: liveClassesRes.rows,
      };
    });

    return NextResponse.json({
      success: true,
      classroom,
      academicConfig: auth.academicConfig,
      ...materials,
    });
  } catch (error: any) {
    console.error('Error fetching student classroom materials:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
