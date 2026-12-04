import { NextResponse } from 'next/server';
import { query } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherClassroomAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const teacher = auth.teacher;
        const assignmentCheck = await query(`SELECT 
         COUNT(*) AS total_subjects_assigned,
         ARRAY_AGG(DISTINCT class_id) FILTER (WHERE class_id IS NOT NULL) AS assigned_class_ids,
         ARRAY_AGG(DISTINCT session_id) FILTER (WHERE session_id IS NOT NULL) AS assigned_session_ids
       FROM website_teacher_academics
       WHERE website_id = $1 AND teacher_id = $2`, [auth.website.id, teacher.id]);
        const periodCheck = await query(`SELECT ARRAY_AGG(DISTINCT was.class_id) FILTER (WHERE was.class_id IS NOT NULL) AS period_class_ids,
         ARRAY_AGG(DISTINCT was.session_id) FILTER (WHERE was.session_id IS NOT NULL) AS period_session_ids
       FROM website_routines wr
       JOIN website_academic_subjects was ON was.id = wr.academic_subject_id
       WHERE wr.website_id = $1 AND wr.teacher_id = $2`, [auth.website.id, teacher.id]);
        const totalAssigned = parseInt(assignmentCheck.rows[0]?.total_subjects_assigned || '0', 10);
        const assignedClassIds = assignmentCheck.rows[0]?.assigned_class_ids || [];
        const periodClassIds = periodCheck.rows[0]?.period_class_ids || [];
        const combinedClassIds = Array.from(new Set([...assignedClassIds, ...periodClassIds]));
        const assignedSessionIds = assignmentCheck.rows[0]?.assigned_session_ids || [];
        const periodSessionIds = periodCheck.rows[0]?.period_session_ids || [];
        const combinedSessionIds = Array.from(new Set([...assignedSessionIds, ...periodSessionIds]));
        let whereClause = `WHERE c.website_id = $1 AND c.is_active = TRUE`;
        const params: any[] = [auth.website.id];
        if (totalAssigned > 0 && (combinedClassIds.length > 0 || combinedSessionIds.length > 0)) {
            if (combinedClassIds.length > 0 && combinedSessionIds.length > 0) {
                params.push(combinedClassIds, combinedSessionIds);
                whereClause += ` AND (c.class_id = ANY($${params.length - 1}) OR c.session_id = ANY($${params.length}))`;
            } else if (combinedClassIds.length > 0) {
                params.push(combinedClassIds);
                whereClause += ` AND c.class_id = ANY($${params.length})`;
            } else {
                params.push(combinedSessionIds);
                whereClause += ` AND c.session_id = ANY($${params.length})`;
            }
        }
        const sql = `
      SELECT c.*,
             cls.name AS class_name,
             cls.code AS class_code,
             sess.name AS session_name,
             (SELECT COUNT(*) FROM website_classroom_syllabus s WHERE s.classroom_id = c.id)::int AS syllabus_count,
             (SELECT COUNT(*) FROM website_classroom_assignments a WHERE a.classroom_id = c.id)::int AS assignment_count,
             (SELECT COUNT(*) FROM website_classroom_lectures l WHERE l.classroom_id = c.id)::int AS lecture_count,
             (SELECT COUNT(*) FROM website_classroom_notes n WHERE n.classroom_id = c.id)::int AS notes_count
      FROM website_classrooms c
      LEFT JOIN website_classes cls ON cls.id = c.class_id
      LEFT JOIN website_sessions sess ON sess.id = c.session_id
      ${whereClause}
      ORDER BY cls.name ASC, c.name ASC
    `;
        const res = await query(sql, params);
        return NextResponse.json({
            success: true,
            classrooms: res.rows
        });
    }
    catch (error: any) {
        console.error('Error fetching teacher classrooms:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
