import { NextResponse } from 'next/server';
import { query } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
export async function GET(request: any, context: any) {
    try {
        const { params } = context;
        const resolvedParams = await params;
        const classroomId = resolvedParams?.id;
        const auth = await verifyTeacherClassroomAccess(request, context, 'view', classroomId);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const classroom = auth.classroom;
        const subjectsRes = await query(`SELECT DISTINCT ws.id, ws.name, ws.code, ws.type
       FROM website_subjects ws
       JOIN website_academic_subjects was ON was.subject_id = ws.id
       WHERE ws.website_id = $1
         AND (
             ($2::bigint IS NOT NULL AND was.class_id = $2)
             OR ($3::bigint IS NOT NULL AND was.session_id = $3)
         )
       ORDER BY ws.name ASC`, [auth.website.id, classroom.class_id || null, classroom.session_id || null]);
        let subjects = subjectsRes.rows;
        if (subjects.length === 0) {
            const allSubjRes = await query(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [auth.website.id]);
            subjects = allSubjRes.rows;
        }
        return NextResponse.json({
            success: true,
            classroom,
            subjects
        });
    }
    catch (error: any) {
        console.error('Error fetching teacher classroom details:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
