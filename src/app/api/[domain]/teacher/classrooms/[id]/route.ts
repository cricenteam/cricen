import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyTeacherClassroomAccess(request, context, 'view', classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const classroom = auth.classroom;
    const academicConfig = await getWebsiteAcademicConfig(auth.website.id);

    let subjects: any[] = [];
    if (classroom.subject_id) {
      const subRes = await queryDb(
        `SELECT id, name, code, type FROM website_subjects WHERE id = $1 AND website_id = $2`,
        [classroom.subject_id, auth.website.id]
      );
      subjects = subRes.rows;
    } else {
      const subRes = await queryDb(
        `SELECT DISTINCT s.id, s.name, s.code, s.type
         FROM website_academic_subject was
         JOIN website_subjects s ON s.id = was.subject_id
         WHERE was.website_id = $1
           AND ($2::bigint IS NULL OR was.department_id IS NULL OR was.department_id = $2)
           AND ($3::bigint IS NULL OR was.session_id IS NULL OR was.session_id = $3)
           AND ($4::bigint IS NULL OR was.class_id IS NULL OR was.class_id = $4)
           AND ($5::bigint IS NULL OR was.section_id IS NULL OR was.section_id = $5)
         ORDER BY s.name ASC`,
        [
          auth.website.id,
          classroom.department_id || null,
          classroom.session_id || null,
          classroom.class_id || null,
          classroom.section_id || null,
        ]
      );
      subjects = subRes.rows;
    }

    return NextResponse.json({
      success: true,
      classroom,
      subjects,
      academicConfig,
    });
  } catch (error: any) {
    console.error('Error fetching classroom workspace metadata:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
