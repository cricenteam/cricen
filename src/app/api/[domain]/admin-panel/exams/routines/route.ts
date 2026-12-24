import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
    return null;
  }
  const parsed = parseInt(String(val), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const { searchParams } = new URL(request.url);
    const examId = parseNullableId(searchParams.get('exam_id'));
    const subjectId = parseNullableId(searchParams.get('subject_id'));
    const academicSubjectId = parseNullableId(searchParams.get('academic_subject_id'));

    let whereClause = 'WHERE r.website_id = $1';
    const params: any[] = [websiteId];
    if (examId) {
      params.push(examId);
      whereClause += ` AND r.exam_id = $${params.length}`;
    }
    if (subjectId) {
      params.push(subjectId);
      whereClause += ` AND r.subject_id = $${params.length}`;
    }
    if (academicSubjectId) {
      params.push(academicSubjectId);
      whereClause += ` AND r.academic_subject_id = $${params.length}`;
    }

    const [res, teachersRes] = await Promise.all([
      queryDb(
      `SELECT r.*,
              e.name AS exam_name,
              e.term AS exam_term,
              e.exam_category,
              sub.name AS subject_name,
              sub.code AS subject_code,
              COALESCE(wt.name, r.invigilator_name) AS resolved_invigilator_name,
              COALESCE(wd2.name, d.name) AS department_name,
              COALESCE(wses2.name, ses.name) AS session_name,
              COALESCE(wsem2.name, sem.name) AS semester_name,
              COALESCE(wc2.name, c.name) AS class_name,
              COALESCE(wsec2.name, sec.name) AS section_name
       FROM website_exam_routines r
       JOIN website_exams e ON e.id = r.exam_id AND e.website_id = r.website_id
       JOIN website_subjects sub ON sub.id = r.subject_id AND sub.website_id = r.website_id
       LEFT JOIN website_teachers wt ON wt.id = r.invigilator_teacher_id AND wt.website_id = r.website_id
       LEFT JOIN website_academic_subject was ON was.id = r.academic_subject_id AND was.website_id = r.website_id
       LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
       LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
       LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
       LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
       LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
       LEFT JOIN website_departments wd2 ON wd2.id = was.department_id
       LEFT JOIN website_sessions wses2 ON wses2.id = was.session_id
       LEFT JOIN website_semesters wsem2 ON wsem2.id = was.semester_id
       LEFT JOIN website_classes wc2 ON wc2.id = was.class_id
       LEFT JOIN website_sections wsec2 ON wsec2.id = was.section_id
       ${whereClause}
       ORDER BY r.exam_date ASC, r.start_time ASC, sub.name ASC`,
      params
      ),
      queryDb(
        `SELECT id, name, email FROM website_teachers WHERE website_id = $1 AND is_active = TRUE ORDER BY name ASC`,
        [websiteId]
      ),
    ]);

    return NextResponse.json({
      success: true,
      academic_config: academicConfig,
      routines: (res.rows || []).map((row: any) => ({
        ...row,
        invigilator_name: row.resolved_invigilator_name || row.invigilator_name || null,
      })),
      teachers: teachersRes.rows || [],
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
            exam_subject_id: body.exam_subject_id,
            academic_subject_id: body.academic_subject_id,
            subject_id: body.subject_id,
            exam_date: body.exam_date,
            start_time: body.start_time,
            end_time: body.end_time,
            room_number: body.room_number,
            invigilator_teacher_id: body.invigilator_teacher_id,
            invigilator_name: body.invigilator_name,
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
      const examId = parseNullableId(item.exam_id);
      let academicSubjectId = parseNullableId(item.academic_subject_id);
      let examSubjectId = parseNullableId(item.exam_subject_id);
      let subjectId = parseNullableId(item.subject_id);

      if (!examId || !item.exam_date || !item.start_time || !item.end_time) {
        return NextResponse.json(
          { success: false, error: 'Exam, exam date, start time, and end time are required.' },
          { status: 400 }
        );
      }

      if (examSubjectId) {
        const wesRes = await queryDb(
          `SELECT id, academic_subject_id, subject_id, full_marks, pass_marks
           FROM website_exam_subjects WHERE id = $1 AND exam_id = $2 AND website_id = $3 LIMIT 1`,
          [examSubjectId, examId, websiteId]
        );
        if (wesRes.rows.length > 0) {
          academicSubjectId = wesRes.rows[0].academic_subject_id;
          subjectId = wesRes.rows[0].subject_id;
          if (item.full_marks === undefined || item.full_marks === '') item.full_marks = wesRes.rows[0].full_marks;
          if (item.pass_marks === undefined || item.pass_marks === '') item.pass_marks = wesRes.rows[0].pass_marks;
        }
      } else if (academicSubjectId) {
        const wasRes = await queryDb(
          `SELECT id, subject_id, full_marks, pass_marks, is_optional
           FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [academicSubjectId, websiteId]
        );
        if (wasRes.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Selected Academic Subject was not found.' }, { status: 404 });
        }
        const was = wasRes.rows[0];
        subjectId = was.subject_id;
        const fMarks = item.full_marks !== undefined && item.full_marks !== '' ? Math.max(0, Number(item.full_marks)) : Number(was.full_marks || 100);
        const pMarks = item.pass_marks !== undefined && item.pass_marks !== '' ? Math.max(0, Number(item.pass_marks)) : Number(was.pass_marks || 33);
        const wesUpsert = await queryDb(
          `INSERT INTO website_exam_subjects (website_id, exam_id, academic_subject_id, subject_id, full_marks, pass_marks, is_optional)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (website_id, exam_id, academic_subject_id) DO UPDATE
             SET updated_at = CURRENT_TIMESTAMP
           RETURNING id, full_marks, pass_marks`,
          [websiteId, examId, academicSubjectId, subjectId, fMarks, pMarks, Boolean(was.is_optional)]
        );
        examSubjectId = wesUpsert.rows[0].id;
        if (item.full_marks === undefined || item.full_marks === '') item.full_marks = wesUpsert.rows[0].full_marks;
        if (item.pass_marks === undefined || item.pass_marks === '') item.pass_marks = wesUpsert.rows[0].pass_marks;
      }

      if (!subjectId) {
        return NextResponse.json(
          { success: false, error: 'Please select an Academic Subject or Subject.' },
          { status: 400 }
        );
      }

      const fullMarks = item.full_marks !== undefined && item.full_marks !== '' ? Math.max(0, parseFloat(item.full_marks)) : 100;
      const passMarks = item.pass_marks !== undefined && item.pass_marks !== '' ? Math.max(0, parseFloat(item.pass_marks)) : 33;
      if (passMarks > fullMarks) {
        return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
      }

      const invigilatorTeacherId = parseNullableId(item.invigilator_teacher_id);
      let invigilatorName = item.invigilator_name ? String(item.invigilator_name).trim() : null;
      if (invigilatorTeacherId && !invigilatorName) {
        const tRes = await queryDb(
          `SELECT name FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [invigilatorTeacherId, websiteId]
        );
        invigilatorName = tRes.rows[0]?.name || null;
      }

      const conflictClause = academicSubjectId
        ? `ON CONFLICT (website_id, exam_id, academic_subject_id) WHERE academic_subject_id IS NOT NULL DO UPDATE`
        : `ON CONFLICT (website_id, exam_id, subject_id) WHERE academic_subject_id IS NULL DO UPDATE`;

      const res = await queryDb(
        `INSERT INTO website_exam_routines (
           website_id, exam_id, exam_subject_id, academic_subject_id, subject_id, exam_date, start_time, end_time,
           room_number, invigilator_teacher_id, invigilator_name, full_marks, pass_marks, instructions
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ${conflictClause}
           SET exam_subject_id = COALESCE(EXCLUDED.exam_subject_id, website_exam_routines.exam_subject_id),
               subject_id = EXCLUDED.subject_id,
               exam_date = EXCLUDED.exam_date,
               start_time = EXCLUDED.start_time,
               end_time = EXCLUDED.end_time,
               room_number = EXCLUDED.room_number,
               invigilator_teacher_id = COALESCE(EXCLUDED.invigilator_teacher_id, website_exam_routines.invigilator_teacher_id),
               invigilator_name = COALESCE(EXCLUDED.invigilator_name, website_exam_routines.invigilator_name),
               full_marks = EXCLUDED.full_marks,
               pass_marks = EXCLUDED.pass_marks,
               instructions = EXCLUDED.instructions,
               updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          websiteId,
          examId,
          examSubjectId,
          academicSubjectId,
          subjectId,
          item.exam_date,
          String(item.start_time).trim(),
          String(item.end_time).trim(),
          item.room_number?.trim() || null,
          invigilatorTeacherId,
          invigilatorName,
          fullMarks,
          passMarks,
          item.instructions?.trim() || null,
        ]
      );
      saved.push(res.rows[0]);
    }

    await invalidateExamsCache(websiteId);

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
    const { id, academic_subject_id, subject_id, exam_date, start_time, end_time, room_number, invigilator_teacher_id, invigilator_name, full_marks, pass_marks, instructions } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Routine ID is required.' }, { status: 400 });
    }

    let resolvedSubjectId = parseNullableId(subject_id);
    const resolvedAcadSubjId = parseNullableId(academic_subject_id);
    if (resolvedAcadSubjId && !resolvedSubjectId) {
      const wasRes = await queryDb(
        `SELECT subject_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [resolvedAcadSubjId, auth.website.id]
      );
      resolvedSubjectId = wasRes.rows[0]?.subject_id || null;
    }

    const invigilatorTeacherId = invigilator_teacher_id !== undefined ? parseNullableId(invigilator_teacher_id) : undefined;
    let resolvedInvigName = invigilator_name !== undefined ? (invigilator_name?.trim() || null) : undefined;
    if (invigilatorTeacherId && resolvedInvigName === undefined) {
      const tRes = await queryDb(
        `SELECT name FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [invigilatorTeacherId, auth.website.id]
      );
      resolvedInvigName = tRes.rows[0]?.name || null;
    }

    if (full_marks !== undefined && pass_marks !== undefined && parseFloat(pass_marks) > parseFloat(full_marks)) {
      return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
    }

    const res = await queryDb(
      `UPDATE website_exam_routines
       SET academic_subject_id = COALESCE($3, academic_subject_id),
           subject_id = COALESCE($4, subject_id),
           exam_date = COALESCE($5, exam_date),
           start_time = COALESCE($6, start_time),
           end_time = COALESCE($7, end_time),
           room_number = $8,
           full_marks = COALESCE($9, full_marks),
           pass_marks = COALESCE($10, pass_marks),
           instructions = $11,
           invigilator_teacher_id = COALESCE($12, invigilator_teacher_id),
           invigilator_name = COALESCE($13, invigilator_name),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        id,
        auth.website.id,
        resolvedAcadSubjId,
        resolvedSubjectId,
        exam_date || null,
        start_time?.trim() || null,
        end_time?.trim() || null,
        room_number !== undefined ? room_number?.trim() || null : null,
        full_marks !== undefined ? parseFloat(full_marks) : null,
        pass_marks !== undefined ? parseFloat(pass_marks) : null,
        instructions !== undefined ? instructions?.trim() || null : null,
        invigilatorTeacherId === undefined ? null : invigilatorTeacherId,
        resolvedInvigName === undefined ? null : resolvedInvigName,
      ]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Routine entry not found.' }, { status: 404 });
    }
    await invalidateExamsCache(auth.website.id);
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
    await invalidateExamsCache(auth.website.id);
    return NextResponse.json({ success: true, message: 'Exam routine deleted.' });
  } catch (error: any) {
    console.error('Error deleting exam routine:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete exam routine.' }, { status: 500 });
  }
}
