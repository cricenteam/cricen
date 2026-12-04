import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const { searchParams } = new URL(request.url);
    const examId = searchParams.get('exam_id');
    const subjectId = searchParams.get('subject_id');

    let whereClause = 'WHERE r.website_id = $1';
    const params: any[] = [websiteId];
    if (examId && examId !== 'all') {
      params.push(examId);
      whereClause += ` AND r.exam_id = $${params.length}`;
    }
    if (subjectId && subjectId !== 'all') {
      params.push(subjectId);
      whereClause += ` AND r.subject_id = $${params.length}`;
    }

    const res = await queryDb(
      `SELECT r.*,
              e.name AS exam_name,
              e.term AS exam_term,
              e.exam_category,
              sub.name AS subject_name,
              sub.code AS subject_code,
              d.name AS department_name,
              ses.name AS session_name,
              c.name AS class_name,
              sec.name AS section_name
       FROM website_exam_routines r
       JOIN website_exams e ON e.id = r.exam_id AND e.website_id = r.website_id
       JOIN website_subjects sub ON sub.id = r.subject_id AND sub.website_id = r.website_id
       LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
       LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
       LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
       LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
       ${whereClause}
       ORDER BY r.exam_date ASC, r.start_time ASC, sub.name ASC`,
      params
    );

    return NextResponse.json({
      success: true,
      academic_config: academicConfig,
      routines: res.rows || [],
    });
  } catch (error: any) {
    console.error('Error fetching exam routines:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch examination routines.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const body = await request.json();

    const items = Array.isArray(body.routines)
      ? body.routines
      : [
          {
            exam_id: body.exam_id,
            subject_id: body.subject_id,
            exam_date: body.exam_date,
            start_time: body.start_time,
            end_time: body.end_time,
            room_number: body.room_number,
            full_marks: body.full_marks,
            pass_marks: body.pass_marks,
            instructions: body.instructions,
          },
        ];

    if (items.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one routine entry is required.' }, { status: 400 });
    }

    const saved: any[] = [];
    for (const item of items) {
      if (!item.exam_id || !item.subject_id || !item.exam_date || !item.start_time || !item.end_time) {
        return NextResponse.json(
          { success: false, error: 'Exam, subject, date, start time, and end time are required for every routine row.' },
          { status: 400 }
        );
      }
      const res = await queryDb(
        `INSERT INTO website_exam_routines (
           website_id, exam_id, subject_id, exam_date, start_time, end_time,
           room_number, full_marks, pass_marks, instructions
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (website_id, exam_id, subject_id) DO UPDATE
           SET exam_date = EXCLUDED.exam_date,
               start_time = EXCLUDED.start_time,
               end_time = EXCLUDED.end_time,
               room_number = EXCLUDED.room_number,
               full_marks = EXCLUDED.full_marks,
               pass_marks = EXCLUDED.pass_marks,
               instructions = EXCLUDED.instructions,
               updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          websiteId,
          Number(item.exam_id),
          Number(item.subject_id),
          item.exam_date,
          String(item.start_time).trim(),
          String(item.end_time).trim(),
          item.room_number?.trim() || null,
          item.full_marks !== undefined ? parseFloat(item.full_marks) : 100,
          item.pass_marks !== undefined ? parseFloat(item.pass_marks) : 33,
          item.instructions?.trim() || null,
        ]
      );
      saved.push(res.rows[0]);
    }

    return NextResponse.json({
      success: true,
      message: saved.length === 1 ? 'Exam routine saved successfully.' : `Saved ${saved.length} routine entries.`,
      routine: saved[0],
      routines: saved,
    });
  } catch (error: any) {
    console.error('Error saving exam routine:', error);
    return NextResponse.json({ success: false, error: 'Failed to save exam routine.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'edit');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const body = await request.json();
    const { id, subject_id, exam_date, start_time, end_time, room_number, full_marks, pass_marks, instructions } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Routine ID is required.' }, { status: 400 });
    }
    const res = await queryDb(
      `UPDATE website_exam_routines
       SET subject_id = COALESCE($3, subject_id),
           exam_date = COALESCE($4, exam_date),
           start_time = COALESCE($5, start_time),
           end_time = COALESCE($6, end_time),
           room_number = $7,
           full_marks = COALESCE($8, full_marks),
           pass_marks = COALESCE($9, pass_marks),
           instructions = $10,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        id,
        auth.website.id,
        subject_id || null,
        exam_date || null,
        start_time?.trim() || null,
        end_time?.trim() || null,
        room_number !== undefined ? room_number?.trim() || null : null,
        full_marks !== undefined ? parseFloat(full_marks) : null,
        pass_marks !== undefined ? parseFloat(pass_marks) : null,
        instructions !== undefined ? instructions?.trim() || null : null,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Routine entry not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Exam routine updated.', routine: res.rows[0] });
  } catch (error: any) {
    console.error('Error updating exam routine:', error);
    return NextResponse.json({ success: false, error: 'Failed to update exam routine.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Routine ID is required.' }, { status: 400 });
    }
    const del = await queryDb(
      `DELETE FROM website_exam_routines WHERE id = $1 AND website_id = $2 RETURNING id`,
      [id, auth.website.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Routine entry not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Exam routine deleted.' });
  } catch (error: any) {
    console.error('Error deleting exam routine:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete exam routine.' }, { status: 500 });
  }
}
