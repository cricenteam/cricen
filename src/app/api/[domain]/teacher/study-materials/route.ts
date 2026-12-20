import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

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
      return NextResponse.json({ success: true, study_materials: [], paylod: { study_materials: [] } });
    }

    const res = await queryDb(
      `SELECT n.id, n.title, n.content AS description, n.attachment_url AS file_url, n.created_at
       FROM website_classroom_notes n
       JOIN website_classrooms c ON c.id = n.classroom_id AND c.website_id = n.website_id
       WHERE n.website_id = $1 AND c.academic_subject_id = $2
       ORDER BY n.id DESC`,
      [website.id, classSubjectId]
    );

    const studyMaterials = res.rows || [];
    return NextResponse.json({
      success: true,
      study_materials: studyMaterials,
      paylod: { study_materials: studyMaterials },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/study-materials:', error);
    return NextResponse.json({ success: false, error: 'Failed to load study materials.' }, { status: 500 });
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
    const fileUrl = String(body.file_url || '').trim();

    if (!classSubjectId || !title || !fileUrl) {
      return NextResponse.json({ success: false, error: 'Subject ID, title, and file URL are required.' }, { status: 400 });
    }

    const crRes = await queryDb(
      `INSERT INTO website_classrooms (website_id, academic_subject_id, teacher_id, title)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (website_id, academic_subject_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
       RETURNING id`,
      [website.id, classSubjectId, session.id, `${title} Classroom`]
    );
    const classroomId = crRes.rows[0]?.id;

    const ins = await queryDb(
      `INSERT INTO website_classroom_notes (website_id, classroom_id, teacher_id, title, content, attachment_url)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id, title, content AS description, attachment_url AS file_url, created_at`,
      [website.id, classroomId, session.id, title, description, fileUrl]
    );

    return NextResponse.json({ success: true, study_material: ins.rows[0], message: 'Study material uploaded successfully!' }, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/[domain]/teacher/study-materials:', error);
    return NextResponse.json({ success: false, error: 'Failed to save study material.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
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
    const id = Number(body.id || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Material ID is required.' }, { status: 400 });
    }

    const upd = await queryDb(
      `UPDATE website_classroom_notes
       SET title = COALESCE($1, title),
           content = COALESCE($2, content),
           attachment_url = COALESCE($3, attachment_url),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5 AND teacher_id = $6
       RETURNING id, title, content AS description, attachment_url AS file_url`,
      [body.title?.trim() || null, body.description ?? null, body.file_url?.trim() || null, id, website.id, session.id]
    );
    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Study material not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, study_material: upd.rows[0] });
  } catch (error: any) {
    console.error('Error in PUT /api/[domain]/teacher/study-materials:', error);
    return NextResponse.json({ success: false, error: 'Failed to update study material.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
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
    const id = Number(searchParams.get('id') || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Material ID is required.' }, { status: 400 });
    }

    await queryDb(
      `DELETE FROM website_classroom_notes WHERE id = $1 AND website_id = $2 AND teacher_id = $3`,
      [id, website.id, session.id]
    );
    return NextResponse.json({ success: true, message: 'Material deleted.' });
  } catch (error: any) {
    console.error('Error in DELETE /api/[domain]/teacher/study-materials:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete study material.' }, { status: 500 });
  }
}
