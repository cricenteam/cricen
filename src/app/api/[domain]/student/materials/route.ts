import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active verified student session required.' },
        { status: 401 }
      );
    }

    const { searchParams } = new URL(request.url);
    const subjectIdParam = searchParams.get('subject_id') || searchParams.get('class_subject_id');

    const studentRes = await queryDb(
      `SELECT s.id, s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id
       FROM website_students s
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`,
      [session.id, website.id]
    );
    if (studentRes.rows.length === 0) {
      return NextResponse.json({ success: true, materials: [], payload: { materials: [] } });
    }

    const student = studentRes.rows[0];
    if (!student.class_id && !student.session_id && !student.department_id && !student.semester_id) {
      return NextResponse.json({ success: true, materials: [], payload: { materials: [] } });
    }

    let subjectId: number | null = null;
    if (subjectIdParam) {
      const parsedId = parseInt(subjectIdParam, 10);
      if (!isNaN(parsedId)) {
        const csCheck = await queryDb(
          `SELECT subject_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [parsedId, website.id]
        );
        subjectId = csCheck.rows.length > 0 ? Number(csCheck.rows[0].subject_id) : parsedId;
      }
    }

    const baseParams: any[] = [
      website.id,
      student.department_id || null,
      student.session_id || null,
      student.semester_id || null,
      student.class_id || null,
    ];
    let subjectClause = '';
    if (subjectId) {
      baseParams.push(subjectId);
      subjectClause = ` AND t.subject_id = $${baseParams.length}`;
    }

    const scopeClause = `
      WHERE t.website_id = $1
        AND ($2::bigint IS NULL OR t.department_id IS NULL OR t.department_id = $2)
        AND ($3::bigint IS NULL OR t.session_id IS NULL OR t.session_id = $3)
        AND ($4::bigint IS NULL OR t.semester_id IS NULL OR t.semester_id = $4)
        AND ($5::bigint IS NULL OR t.class_id IS NULL OR t.class_id = $5)
        ${subjectClause}
    `;

    const [notesRes, lecturesRes, syllabusRes] = await Promise.all([
      queryDb(
        `SELECT t.id, t.title, t.description, t.pdf_url AS file_url, t.created_at,
                'Note' AS resource_type, sub.name AS subject_name, sub.code AS subject_code
         FROM website_classroom_notes t
         JOIN website_subjects sub ON sub.id = t.subject_id
         ${scopeClause}
         ORDER BY t.id DESC LIMIT 50`,
        baseParams
      ),
      queryDb(
        `SELECT t.id, t.title, t.description, t.pdf_url AS file_url, t.created_at,
                'Lecture' AS resource_type, sub.name AS subject_name, sub.code AS subject_code
         FROM website_classroom_lectures t
         JOIN website_subjects sub ON sub.id = t.subject_id
         ${scopeClause}
         ORDER BY t.id DESC LIMIT 50`,
        baseParams
      ),
      queryDb(
        `SELECT t.id, t.title, t.description, t.pdf_url AS file_url, t.created_at,
                'Syllabus' AS resource_type, sub.name AS subject_name, sub.code AS subject_code
         FROM website_classroom_syllabus t
         JOIN website_subjects sub ON sub.id = t.subject_id
         ${scopeClause}
         ORDER BY t.id DESC LIMIT 50`,
        baseParams
      ),
    ]);

    const combined = [...notesRes.rows, ...lecturesRes.rows, ...syllabusRes.rows].sort(
      (a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );

    return NextResponse.json({
      success: true,
      materials: combined,
      study_materials: combined,
      payload: {
        materials: combined,
        study_materials: combined,
      },
      paylod: {
        materials: combined,
        study_materials: combined,
      },
    });
  } catch (error: any) {
    console.error('Error fetching student study materials:', error);
    return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
  }
}
