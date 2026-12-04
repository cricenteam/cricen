import { NextResponse } from 'next/server';
import pool, { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getTeacherSession } from '@/lib/middleware/teacher';
import { isTeacherAssignedToCourse } from '@/lib/middleware/course_auth';
import { uploadToCloudinary } from '@/lib/database/cloudinary';

async function authenticateCourseTeacher(request: any, context: any, courseId?: any) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution not found.', status: 404 };
  }
  const teacher = await getTeacherSession(request);
  if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
    return { error: 'Unauthorized: Teacher login required.', status: 401 };
  }
  if (courseId) {
    const assigned = await isTeacherAssignedToCourse(website.id, teacher.id, Number(courseId));
    if (!assigned) {
      return { error: 'Forbidden: You are not assigned to this course.', status: 403 };
    }
  }
  return { website, teacher };
}

export async function GET(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('courseId');
    const auth = await authenticateCourseTeacher(request, context, courseId || undefined);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher } = auth as any;

    if (courseId) {
      const cid = Number(courseId);
      const [courseRes, contentsRes, videosRes, filesRes, learnersRes] = await Promise.all([
        queryDb(
          `SELECT c.*, s.name AS subject_name, cl.name AS class_name, cur.symbol AS currency_symbol
           FROM website_courses c
           LEFT JOIN website_subjects s ON c.subject_id = s.id
           LEFT JOIN website_classes cl ON c.class_id = cl.id
           LEFT JOIN website_currencies cur ON c.currency_id = cur.id
           WHERE c.id = $1 AND c.website_id = $2 LIMIT 1`,
          [cid, website.id]
        ),
        queryDb(
          `SELECT * FROM website_course_contents WHERE website_id = $1 AND course_id = $2 ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT * FROM website_course_videos WHERE website_id = $1 AND course_id = $2 ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT * FROM website_course_files WHERE website_id = $1 AND course_id = $2 ORDER BY order_no ASC, id ASC`,
          [website.id, cid]
        ),
        queryDb(
          `SELECT e.id, e.enrollment_code, e.status, e.payment_status, e.progress_percent, e.enrolled_at,
                  l.id AS learner_id, l.name, l.email, l.phone, l.enrollment_uid, l.student_id,
                  ws.student_id_number AS student_code
           FROM website_course_enrollments e
           JOIN website_course_learners l ON l.id = e.learner_id
           LEFT JOIN website_students ws ON ws.id = e.student_id
           WHERE e.website_id = $1 AND e.course_id = $2
           ORDER BY e.created_at DESC`,
          [website.id, cid]
        ),
      ]);

      return NextResponse.json({
        success: true,
        course: courseRes.rows[0] || null,
        contents: contentsRes.rows,
        videos: videosRes.rows,
        files: filesRes.rows,
        enrollments: learnersRes.rows,
      });
    }

    const listRes = await queryDb(
      `SELECT c.*,
              s.name AS subject_name,
              cl.name AS class_name,
              cur.symbol AS currency_symbol,
              (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id) AS contents_count,
              (SELECT COUNT(*)::int FROM website_course_videos cv WHERE cv.course_id = c.id) AS videos_count,
              (SELECT COUNT(*)::int FROM website_course_files cf WHERE cf.course_id = c.id) AS files_count,
              (SELECT COUNT(*)::int FROM website_course_enrollments e WHERE e.course_id = c.id AND e.status IN ('active', 'completed')) AS active_enrollments
       FROM website_courses c
       LEFT JOIN website_subjects s ON c.subject_id = s.id
       LEFT JOIN website_classes cl ON c.class_id = cl.id
       LEFT JOIN website_currencies cur ON c.currency_id = cur.id
       WHERE c.website_id = $1
         AND (
           c.instructor_id = $2
           OR EXISTS (
             SELECT 1 FROM website_course_instructors ci
             WHERE ci.course_id = c.id AND ci.website_id = c.website_id AND ci.teacher_id = $2
           )
         )
       ORDER BY c.created_at DESC`,
      [website.id, teacher.id]
    );

    return NextResponse.json({
      success: true,
      courses: listRes.rows,
    });
  } catch (err: any) {
    console.error('Teacher courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load teacher courses.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const contentType = request.headers.get('content-type') || '';

    // Handle FormData uploads for video or file
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const action = String(formData.get('action') || '');
      const courseId = formData.get('course_id');
      const auth = await authenticateCourseTeacher(request, context, courseId);
      if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
      }
      const { website, teacher } = auth as any;
      const cid = Number(courseId);
      const contentIdRaw = formData.get('content_id');
      const contentId = contentIdRaw ? Number(contentIdRaw) : null;
      const title = String(formData.get('title') || '').trim();
      const orderNo = Number(formData.get('order_no') || 0);
      const file = formData.get('file') as File | null;

      if (!title) {
        return NextResponse.json({ error: 'Title is required.' }, { status: 400 });
      }
      if (!file || typeof (file as any).arrayBuffer !== 'function') {
        return NextResponse.json({ error: 'Upload file is required.' }, { status: 400 });
      }

      if (action === 'upload_video') {
        const uploaded = await uploadToCloudinary(file, `courses/${website.id}/${cid}/videos`, {
          resource_type: 'video',
        });
        const durationSeconds = Number(formData.get('duration_seconds') || 0);
        const ins = await queryDb(
          `INSERT INTO website_course_videos (
             website_id, course_id, content_id, title, video_provider, video_url, duration_seconds, order_no, uploaded_by_teacher_id
           ) VALUES ($1,$2,$3,$4,'cloudinary',$5,$6,$7,$8)
           RETURNING *`,
          [website.id, cid, contentId, title, uploaded.secure_url || uploaded.url, durationSeconds, orderNo, teacher.id]
        );
        return NextResponse.json({ success: true, video: ins.rows[0] }, { status: 201 });
      }

      if (action === 'upload_file') {
        const uploaded = await uploadToCloudinary(file, `courses/${website.id}/${cid}/files`, {
          resource_type: 'auto',
        });
        const ins = await queryDb(
          `INSERT INTO website_course_files (
             website_id, course_id, content_id, title, file_url, file_name, file_type, file_size_bytes, order_no, uploaded_by_teacher_id
           ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
           RETURNING *`,
          [
            website.id,
            cid,
            contentId,
            title,
            uploaded.secure_url || uploaded.url,
            (file as any).name || uploaded.original_filename || title,
            (file as any).type || uploaded.format || 'application/octet-stream',
            Number((file as any).size || uploaded.bytes || 0),
            orderNo,
            teacher.id,
          ]
        );
        return NextResponse.json({ success: true, file: ins.rows[0] }, { status: 201 });
      }

      return NextResponse.json({ error: 'Invalid upload action.' }, { status: 400 });
    }

    // Handle JSON actions
    const body = await request.json();
    const { action = 'create_content', course_id } = body;
    const auth = await authenticateCourseTeacher(request, context, course_id);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher } = auth as any;
    const cid = Number(course_id);

    if (action === 'create_content') {
      const {
        title,
        description = '',
        syllabus_topic = '',
        content_type = 'mixed',
        body: lessonBody = '',
        order_no = 0,
        is_preview = false,
        is_published = true,
      } = body;
      if (!title || !String(title).trim()) {
        return NextResponse.json({ error: 'Content title is required.' }, { status: 400 });
      }
      const ins = await queryDb(
        `INSERT INTO website_course_contents (
           website_id, course_id, title, description, syllabus_topic, content_type, body, order_no, is_preview, is_published, created_by_teacher_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
         RETURNING *`,
        [
          website.id,
          cid,
          String(title).trim(),
          description || null,
          syllabus_topic || null,
          ['lesson', 'video', 'file', 'mixed'].includes(content_type) ? content_type : 'mixed',
          lessonBody || null,
          Number(order_no || 0),
          Boolean(is_preview),
          Boolean(is_published),
          teacher.id,
        ]
      );
      return NextResponse.json({ success: true, content: ins.rows[0] }, { status: 201 });
    }

    if (action === 'add_video') {
      const { content_id = null, title, video_url, video_provider = 'url', duration_seconds = 0, order_no = 0 } = body;
      if (!title || !video_url) {
        return NextResponse.json({ error: 'Video title and URL are required.' }, { status: 400 });
      }
      const provider = ['cloudinary', 'youtube', 'vimeo', 'url', 'hls'].includes(video_provider) ? video_provider : 'url';
      const ins = await queryDb(
        `INSERT INTO website_course_videos (
           website_id, course_id, content_id, title, video_provider, video_url, duration_seconds, order_no, uploaded_by_teacher_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [website.id, cid, content_id ? Number(content_id) : null, String(title).trim(), provider, String(video_url).trim(), Number(duration_seconds || 0), Number(order_no || 0), teacher.id]
      );
      return NextResponse.json({ success: true, video: ins.rows[0] }, { status: 201 });
    }

    if (action === 'add_file') {
      const { content_id = null, title, file_url, file_name = '', file_type = 'link', order_no = 0 } = body;
      if (!title || !file_url) {
        return NextResponse.json({ error: 'File title and URL are required.' }, { status: 400 });
      }
      const ins = await queryDb(
        `INSERT INTO website_course_files (
           website_id, course_id, content_id, title, file_url, file_name, file_type, order_no, uploaded_by_teacher_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         RETURNING *`,
        [website.id, cid, content_id ? Number(content_id) : null, String(title).trim(), String(file_url).trim(), file_name || String(title).trim(), file_type || 'link', Number(order_no || 0), teacher.id]
      );
      return NextResponse.json({ success: true, file: ins.rows[0] }, { status: 201 });
    }

    if (action === 'update_syllabus') {
      const { syllabus = '', description } = body;
      const upd = await queryDb(
        `UPDATE website_courses
         SET syllabus = $1,
             description = COALESCE($2, description),
             updated_at = NOW()
         WHERE id = $3 AND website_id = $4
         RETURNING *`,
        [syllabus, description !== undefined ? description : null, cid, website.id]
      );
      return NextResponse.json({ success: true, course: upd.rows[0] });
    }

    return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Teacher courses POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save course content.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const body = await request.json();
    const { action = 'update_content', course_id, id } = body;
    const auth = await authenticateCourseTeacher(request, context, course_id);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website } = auth as any;

    if (action === 'update_content') {
      const { title, description, syllabus_topic, content_type, body: lessonBody, order_no, is_preview, is_published } = body;
      const upd = await queryDb(
        `UPDATE website_course_contents
         SET title = COALESCE($1, title),
             description = COALESCE($2, description),
             syllabus_topic = COALESCE($3, syllabus_topic),
             content_type = COALESCE($4, content_type),
             body = COALESCE($5, body),
             order_no = COALESCE($6, order_no),
             is_preview = COALESCE($7, is_preview),
             is_published = COALESCE($8, is_published),
             updated_at = NOW()
         WHERE id = $9 AND course_id = $10 AND website_id = $11
         RETURNING *`,
        [
          title ?? null,
          description ?? null,
          syllabus_topic ?? null,
          content_type ?? null,
          lessonBody ?? null,
          order_no !== undefined ? Number(order_no) : null,
          is_preview !== undefined ? Boolean(is_preview) : null,
          is_published !== undefined ? Boolean(is_published) : null,
          Number(id),
          Number(course_id),
          website.id,
        ]
      );
      return NextResponse.json({ success: true, content: upd.rows[0] });
    }

    return NextResponse.json({ error: 'Unsupported update action.' }, { status: 400 });
  } catch (err: any) {
    console.error('Teacher courses PUT error:', err);
    return NextResponse.json({ error: 'Failed to update course content.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type') || 'content';
    const id = searchParams.get('id');
    const courseId = searchParams.get('courseId');

    const auth = await authenticateCourseTeacher(request, context, courseId);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website } = auth as any;
    if (!id || !courseId) {
      return NextResponse.json({ error: 'Record ID and course ID are required.' }, { status: 400 });
    }

    const table =
      type === 'video'
        ? 'website_course_videos'
        : type === 'file'
        ? 'website_course_files'
        : 'website_course_contents';

    await queryDb(`DELETE FROM ${table} WHERE id = $1 AND course_id = $2 AND website_id = $3`, [
      Number(id),
      Number(courseId),
      website.id,
    ]);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Teacher courses DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete item.' }, { status: 500 });
  }
}
