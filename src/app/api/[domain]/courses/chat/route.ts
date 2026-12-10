import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { resolveCourseChatActor } from '@/lib/middleware/course_auth';

export async function GET(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const courseIdRaw = searchParams.get('courseId');
    let courseId: number | undefined;
    if (courseIdRaw !== null && courseIdRaw !== '') {
      const parsed = Number(courseIdRaw);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        return NextResponse.json({ error: 'Invalid courseId parameter.' }, { status: 400 });
      }
      courseId = parsed;
    }

    const auth = await resolveCourseChatActor(request, context, courseId);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, actor } = auth as any;

    let coursesQuery = '';
    let coursesParams: any[] = [];

    if (actor.type === 'staff') {
      coursesQuery = `
        SELECT c.id, c.title, c.slug, s.name AS subject_name,
               (SELECT COUNT(*)::int FROM website_course_discussions d WHERE d.course_id = c.id) AS message_count
        FROM website_courses c
        LEFT JOIN website_subjects s ON s.id = c.subject_id
        WHERE c.website_id = $1
        ORDER BY c.title ASC`;
      coursesParams = [website.id];
    } else if (actor.type === 'teacher') {
      coursesQuery = `
        SELECT c.id, c.title, c.slug, s.name AS subject_name,
               (SELECT COUNT(*)::int FROM website_course_discussions d WHERE d.course_id = c.id) AS message_count
        FROM website_courses c
        LEFT JOIN website_subjects s ON s.id = c.subject_id
        WHERE c.website_id = $1
          AND (
            c.instructor_id = $2
            OR EXISTS (SELECT 1 FROM website_course_instructors ci WHERE ci.course_id = c.id AND ci.website_id = c.website_id AND ci.teacher_id = $2)
          )
        ORDER BY c.title ASC`;
      coursesParams = [website.id, actor.id];
    } else if (actor.type === 'student') {
      coursesQuery = `
        SELECT DISTINCT c.id, c.title, c.slug, s.name AS subject_name,
               (SELECT COUNT(*)::int FROM website_course_discussions d WHERE d.course_id = c.id) AS message_count
        FROM website_course_enrollments e
        JOIN website_courses c ON c.id = e.course_id
        LEFT JOIN website_subjects s ON s.id = c.subject_id
        LEFT JOIN website_course_learners l ON l.id = e.learner_id
        WHERE e.website_id = $1 AND e.status IN ('active', 'completed')
          AND (e.student_id = $2 OR l.student_id = $2)
        ORDER BY c.title ASC`;
      coursesParams = [website.id, actor.id];
    } else {
      coursesQuery = `
        SELECT DISTINCT c.id, c.title, c.slug, s.name AS subject_name,
               (SELECT COUNT(*)::int FROM website_course_discussions d WHERE d.course_id = c.id) AS message_count
        FROM website_course_enrollments e
        JOIN website_courses c ON c.id = e.course_id
        LEFT JOIN website_subjects s ON s.id = c.subject_id
        WHERE e.website_id = $1 AND e.learner_id = $2 AND e.status IN ('active', 'completed')
        ORDER BY c.title ASC`;
      coursesParams = [website.id, actor.id];
    }

    const coursesRes = await queryDb(coursesQuery, coursesParams);
    const activeCourseId = courseId || coursesRes.rows[0]?.id || null;

    let messages: any[] = [];
    if (activeCourseId) {
      const msgRes = await queryDb(
        `SELECT * FROM website_course_discussions
         WHERE website_id = $1 AND course_id = $2
         ORDER BY is_pinned DESC, created_at ASC`,
        [website.id, activeCourseId]
      );
      messages = msgRes.rows;
    }

    return NextResponse.json({
      success: true,
      actor,
      courses: coursesRes.rows,
      activeCourseId,
      messages,
    });
  } catch (err: any) {
    console.error('Course chat GET error:', err);
    return NextResponse.json({ error: 'Failed to load course discussions.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const body = await request.json();
    const { course_id, parent_id = null, message } = body;
    const cid = Number(course_id);
    if (!Number.isInteger(cid) || cid <= 0 || !message || !String(message).trim()) {
      return NextResponse.json({ error: 'Valid Course ID and message text are required.' }, { status: 400 });
    }

    const auth = await resolveCourseChatActor(request, context, cid);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, actor } = auth as any;

    let parentIdNum: number | null = null;
    if (parent_id !== null && parent_id !== undefined && parent_id !== '') {
      parentIdNum = Number(parent_id);
      if (!Number.isInteger(parentIdNum) || parentIdNum <= 0) {
        return NextResponse.json({ error: 'Invalid parent_id.' }, { status: 400 });
      }
      const pChk = await queryDb(
        `SELECT id FROM website_course_discussions WHERE id = $1 AND course_id = $2 AND website_id = $3 LIMIT 1`,
        [parentIdNum, cid, website.id]
      );
      if (pChk.rows.length === 0) {
        return NextResponse.json({ error: 'Parent message does not belong to this course.' }, { status: 400 });
      }
    }

    const ins = await queryDb(
      `INSERT INTO website_course_discussions (
         website_id, course_id, parent_id, sender_type, sender_id, sender_name, message
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [website.id, cid, parentIdNum, actor.type, actor.id, actor.name, String(message).trim()]
    );

    return NextResponse.json({ success: true, message: ins.rows[0] }, { status: 201 });
  } catch (err: any) {
    console.error('Course chat POST error:', err);
    return NextResponse.json({ error: 'Failed to post message.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const body = await request.json();
    const { id, course_id, action = 'moderate', is_pinned, is_resolved, message } = body;
    const msgId = Number(id);
    const cid = Number(course_id);
    if (!Number.isInteger(msgId) || msgId <= 0 || !Number.isInteger(cid) || cid <= 0) {
      return NextResponse.json({ error: 'Valid Message ID and course ID are required.' }, { status: 400 });
    }

    const auth = await resolveCourseChatActor(request, context, cid);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, actor } = auth as any;

    if (action === 'moderate') {
      if (!actor.canModerate) {
        return NextResponse.json({ error: 'Only instructors or staff can pin or resolve threads.' }, { status: 403 });
      }
      const upd = await queryDb(
        `UPDATE website_course_discussions
         SET is_pinned = COALESCE($1, is_pinned),
             is_resolved = COALESCE($2, is_resolved),
             updated_at = NOW()
         WHERE id = $3 AND course_id = $4 AND website_id = $5
         RETURNING *`,
        [
          is_pinned !== undefined ? Boolean(is_pinned) : null,
          is_resolved !== undefined ? Boolean(is_resolved) : null,
          msgId,
          cid,
          website.id,
        ]
      );
      if (upd.rows.length === 0) return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
      return NextResponse.json({ success: true, message: upd.rows[0] });
    }

    if (action === 'edit') {
      if (!message || !String(message).trim()) {
        return NextResponse.json({ error: 'Updated message text cannot be empty.' }, { status: 400 });
      }
      const existing = await queryDb(
        `SELECT * FROM website_course_discussions WHERE id = $1 AND course_id = $2 AND website_id = $3`,
        [msgId, cid, website.id]
      );
      if (existing.rows.length === 0) {
        return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
      }
      const row = existing.rows[0];
      const isOwner = row.sender_type === actor.type && Number(row.sender_id) === Number(actor.id);
      if (!actor.canModerate && !isOwner) {
        return NextResponse.json({ error: 'Forbidden.' }, { status: 403 });
      }
      const upd = await queryDb(
        `UPDATE website_course_discussions SET message = $1, updated_at = NOW()
         WHERE id = $2 AND website_id = $3 AND course_id = $4
         RETURNING *`,
        [String(message).trim(), msgId, website.id, cid]
      );
      return NextResponse.json({ success: true, message: upd.rows[0] });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Course chat PUT error:', err);
    return NextResponse.json({ error: 'Failed to update discussion.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    const courseId = Number(searchParams.get('courseId'));
    if (!Number.isInteger(id) || id <= 0 || !Number.isInteger(courseId) || courseId <= 0) {
      return NextResponse.json({ error: 'Valid Message ID and course ID are required.' }, { status: 400 });
    }

    const auth = await resolveCourseChatActor(request, context, courseId);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, actor } = auth as any;

    const existing = await queryDb(
      `SELECT * FROM website_course_discussions WHERE id = $1 AND course_id = $2 AND website_id = $3`,
      [id, courseId, website.id]
    );
    if (existing.rows.length === 0) {
      return NextResponse.json({ error: 'Message not found.' }, { status: 404 });
    }
    const row = existing.rows[0];
    const isOwner = row.sender_type === actor.type && Number(row.sender_id) === Number(actor.id);
    if (!actor.canModerate && !isOwner) {
      return NextResponse.json({ error: 'Forbidden: Only moderators or the author can delete this post.' }, { status: 403 });
    }

    await queryDb(`DELETE FROM website_course_discussions WHERE id = $1 AND course_id = $2 AND website_id = $3`, [
      id,
      courseId,
      website.id,
    ]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Course chat DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete message.' }, { status: 500 });
  }
}
