import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { normalizeClassroomLinks, sanitizeSafeHttpUrl } from 'src/lib/classrooms/classroomHelpers';
import { invalidateClassroomsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyTeacherClassroomAccess(request, context, 'view', classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const res = await queryDb(
      `SELECT t.*,
              sub.name AS subject_name,
              sub.code AS subject_code,
              wt.name AS teacher_name
       FROM website_classroom_topics t
       LEFT JOIN website_subjects sub ON sub.id = t.subject_id
       LEFT JOIN website_teachers wt ON wt.id = t.created_by_teacher_id
       WHERE t.classroom_id = $1 AND t.website_id = $2
       ORDER BY t.topic_order ASC, t.created_at DESC, t.id DESC`,
      [auth.classroom.id, auth.website.id]
    );

    return NextResponse.json({
      success: true,
      topics: res.rows,
    });
  } catch (error: any) {
    console.error('Error fetching classroom topics:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyTeacherClassroomAccess(request, context, 'create', classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const classroom = auth.classroom;
    const body = await request.json().catch(() => ({}));
    const title = String(body.title || '').trim();
    const content = body.content !== undefined ? body.content : body.description || null;
    const topicOrder = Number.isFinite(Number(body.topic_order)) ? Math.max(1, parseInt(String(body.topic_order), 10)) : 1;
    const links = normalizeClassroomLinks(body.links);
    const pdfUrl = sanitizeSafeHttpUrl(body.pdf_url);
    if (body.pdf_url && String(body.pdf_url).trim() && !pdfUrl) {
      return NextResponse.json({ success: false, error: 'Resource URL must begin with http://, https://, or /.' }, { status: 400 });
    }
    const isPublished = body.is_published !== undefined ? Boolean(body.is_published) : true;
    const subjectId = body.subject_id || classroom.subject_id || null;

    if (!title) {
      return NextResponse.json({ success: false, error: 'Topic title is required.' }, { status: 400 });
    }

    const ins = await queryDb(
      `INSERT INTO website_classroom_topics (
         website_id, classroom_id, academic_subject_id, subject_id,
         title, topic_order, content, links, pdf_url, is_published, created_by_teacher_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8::jsonb, $9, $10, $11)
       RETURNING *`,
      [
        auth.website.id,
        classroom.id,
        classroom.academic_subject_id || null,
        subjectId,
        title,
        topicOrder,
        content,
        JSON.stringify(links),
        pdfUrl,
        isPublished,
        auth.teacher.id,
      ]
    );

    await invalidateClassroomsCache(auth.website.id);
    return NextResponse.json({
      success: true,
      topic: ins.rows[0],
      message: 'Topic published successfully.',
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating classroom topic:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyTeacherClassroomAccess(request, context, 'edit', classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const body = await request.json().catch(() => ({}));
    const id = body.id;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Topic ID is required.' }, { status: 400 });
    }

    const linksProvided = body.links !== undefined;
    const linksJson = linksProvided ? JSON.stringify(normalizeClassroomLinks(body.links)) : null;
    const pdfProvided = body.pdf_url !== undefined;
    const cleanPdfUrl = pdfProvided ? sanitizeSafeHttpUrl(body.pdf_url) : null;
    if (pdfProvided && body.pdf_url && String(body.pdf_url).trim() && !cleanPdfUrl) {
      return NextResponse.json({ success: false, error: 'Resource URL must begin with http://, https://, or /.' }, { status: 400 });
    }

    const upd = await queryDb(
      `UPDATE website_classroom_topics
       SET title = COALESCE($1, title),
           topic_order = COALESCE($2, topic_order),
           content = COALESCE($3, content),
           links = COALESCE($4::jsonb, links),
           pdf_url = CASE WHEN $5::boolean THEN $6 ELSE pdf_url END,
           is_published = COALESCE($7, is_published),
           subject_id = COALESCE($8, subject_id),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 AND classroom_id = $10 AND website_id = $11
       RETURNING *`,
      [
        body.title !== undefined && String(body.title).trim() ? String(body.title).trim() : null,
        body.topic_order !== undefined ? Math.max(1, parseInt(String(body.topic_order), 10) || 1) : null,
        body.content !== undefined ? body.content : body.description !== undefined ? body.description : null,
        linksJson,
        pdfProvided,
        cleanPdfUrl,
        body.is_published !== undefined ? Boolean(body.is_published) : null,
        body.subject_id !== undefined ? body.subject_id || null : null,
        id,
        auth.classroom.id,
        auth.website.id,
      ]
    );

    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Topic not found.' }, { status: 404 });
    }

    await invalidateClassroomsCache(auth.website.id);
    return NextResponse.json({
      success: true,
      topic: upd.rows[0],
      message: 'Topic updated successfully.',
    });
  } catch (error: any) {
    console.error('Error updating classroom topic:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const resolvedParams = await context.params;
    const classroomId = resolvedParams?.id;
    const auth = await verifyTeacherClassroomAccess(request, context, 'delete', classroomId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Topic ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_classroom_topics WHERE id = $1 AND classroom_id = $2 AND website_id = $3 RETURNING id`,
      [id, auth.classroom.id, auth.website.id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Topic not found.' }, { status: 404 });
    }

    await invalidateClassroomsCache(auth.website.id);
    return NextResponse.json({
      success: true,
      message: 'Topic deleted successfully.',
    });
  } catch (error: any) {
    console.error('Error deleting classroom topic:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
