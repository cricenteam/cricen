import { queryDb } from '@/lib/database/db';
import { uploadToCloudinary } from '@/lib/database/cloudinary';

export async function fetchCourseStudioBundle(websiteId: any, courseId: number) {
  const [courseRes, contentsRes, videosRes, filesRes, learnersRes] = await Promise.all([
    queryDb(
      `SELECT c.*,
              s.name AS subject_name,
              cl.name AS class_name,
              cur.symbol AS currency_symbol
       FROM website_courses c
       LEFT JOIN website_subjects s ON c.subject_id = s.id
       LEFT JOIN website_classes cl ON c.class_id = cl.id
       LEFT JOIN website_currencies cur ON c.currency_id = cur.id
       WHERE c.id = $1 AND c.website_id = $2
       LIMIT 1`,
      [courseId, websiteId]
    ),
    queryDb(
      `SELECT * FROM website_course_contents
       WHERE website_id = $1 AND course_id = $2
       ORDER BY order_no ASC, id ASC`,
      [websiteId, courseId]
    ),
    queryDb(
      `SELECT * FROM website_course_videos
       WHERE website_id = $1 AND course_id = $2
       ORDER BY order_no ASC, id ASC`,
      [websiteId, courseId]
    ),
    queryDb(
      `SELECT * FROM website_course_files
       WHERE website_id = $1 AND course_id = $2
       ORDER BY order_no ASC, id ASC`,
      [websiteId, courseId]
    ),
    queryDb(
      `SELECT e.id, e.enrollment_code, e.status, e.payment_status, e.progress_percent, e.enrolled_at,
              l.id AS learner_id, l.name, l.email, l.phone, l.enrollment_uid, l.student_id,
              ws.registration_no AS student_code
       FROM website_course_enrollments e
       JOIN website_course_learners l ON l.id = e.learner_id
       LEFT JOIN website_students ws ON ws.id = e.student_id
       WHERE e.website_id = $1 AND e.course_id = $2
       ORDER BY e.created_at DESC`,
      [websiteId, courseId]
    ),
  ]);

  return {
    course: courseRes.rows[0] || null,
    contents: contentsRes.rows,
    videos: videosRes.rows,
    files: filesRes.rows,
    enrollments: learnersRes.rows,
  };
}

export async function handleCourseContentMultipart({
  formData,
  websiteId,
  teacherId = null,
}: {
  formData: FormData;
  websiteId: any;
  teacherId?: number | null;
}) {
  const action = String(formData.get('action') || '');
  const courseId = Number(formData.get('course_id'));
  const contentIdRaw = formData.get('content_id');
  const contentId = contentIdRaw ? Number(contentIdRaw) : null;
  const title = String(formData.get('title') || '').trim();
  const orderNo = Number(formData.get('order_no') || 0);
  const file = formData.get('file') as File | null;

  if (!courseId || !title) {
    return { error: 'Course and title are required.', status: 400 };
  }
  if (!file || typeof (file as any).arrayBuffer !== 'function') {
    return { error: 'Upload file is required.', status: 400 };
  }

  if (action === 'upload_video') {
    const uploaded = await uploadToCloudinary(file, `courses/${websiteId}/${courseId}/videos`, {
      resource_type: 'video',
    });
    const durationSeconds = Number(formData.get('duration_seconds') || 0);
    const ins = await queryDb(
      `INSERT INTO website_course_videos (
         website_id, course_id, content_id, title, video_provider, video_url, duration_seconds, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,'cloudinary',$5,$6,$7,$8)
       RETURNING *`,
      [websiteId, courseId, contentId, title, uploaded.secure_url || uploaded.url, durationSeconds, orderNo, teacherId]
    );
    return { status: 201, payload: { success: true, video: ins.rows[0] } };
  }

  if (action === 'upload_file') {
    const uploaded = await uploadToCloudinary(file, `courses/${websiteId}/${courseId}/files`, {
      resource_type: 'auto',
    });
    const ins = await queryDb(
      `INSERT INTO website_course_files (
         website_id, course_id, content_id, title, file_url, file_name, file_type, file_size_bytes, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        websiteId,
        courseId,
        contentId,
        title,
        uploaded.secure_url || uploaded.url,
        (file as any).name || uploaded.original_filename || title,
        (file as any).type || uploaded.format || 'application/octet-stream',
        Number((file as any).size || uploaded.bytes || 0),
        orderNo,
        teacherId,
      ]
    );
    return { status: 201, payload: { success: true, file: ins.rows[0] } };
  }

  return { error: 'Invalid upload action.', status: 400 };
}

export async function handleCourseContentJson({
  body,
  websiteId,
  teacherId = null,
}: {
  body: any;
  websiteId: any;
  teacherId?: number | null;
}) {
  const { action, course_id } = body;
  const cid = Number(course_id);
  if (!cid) return { error: 'Course ID is required.', status: 400 };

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
      return { error: 'Content title is required.', status: 400 };
    }
    const ins = await queryDb(
      `INSERT INTO website_course_contents (
         website_id, course_id, title, description, syllabus_topic, content_type, body, order_no, is_preview, is_published, created_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        websiteId,
        cid,
        String(title).trim(),
        description || null,
        syllabus_topic || null,
        ['lesson', 'video', 'file', 'mixed'].includes(content_type) ? content_type : 'mixed',
        lessonBody || null,
        Number(order_no || 0),
        Boolean(is_preview),
        Boolean(is_published),
        teacherId,
      ]
    );
    return { status: 201, payload: { success: true, content: ins.rows[0] } };
  }

  if (action === 'add_video') {
    const { content_id = null, title, video_url, video_provider = 'url', duration_seconds = 0, order_no = 0 } = body;
    if (!title || !video_url) {
      return { error: 'Video title and URL are required.', status: 400 };
    }
    const provider = ['cloudinary', 'youtube', 'vimeo', 'url', 'hls'].includes(video_provider) ? video_provider : 'url';
    const ins = await queryDb(
      `INSERT INTO website_course_videos (
         website_id, course_id, content_id, title, video_provider, video_url, duration_seconds, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        websiteId,
        cid,
        content_id ? Number(content_id) : null,
        String(title).trim(),
        provider,
        String(video_url).trim(),
        Number(duration_seconds || 0),
        Number(order_no || 0),
        teacherId,
      ]
    );
    return { status: 201, payload: { success: true, video: ins.rows[0] } };
  }

  if (action === 'add_file') {
    const { content_id = null, title, file_url, file_name = '', file_type = 'link', order_no = 0 } = body;
    if (!title || !file_url) {
      return { error: 'File title and URL are required.', status: 400 };
    }
    const ins = await queryDb(
      `INSERT INTO website_course_files (
         website_id, course_id, content_id, title, file_url, file_name, file_type, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        websiteId,
        cid,
        content_id ? Number(content_id) : null,
        String(title).trim(),
        String(file_url).trim(),
        file_name || String(title).trim(),
        file_type || 'link',
        Number(order_no || 0),
        teacherId,
      ]
    );
    return { status: 201, payload: { success: true, file: ins.rows[0] } };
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
      [syllabus, description !== undefined ? description : null, cid, websiteId]
    );
    return { status: 200, payload: { success: true, course: upd.rows[0] } };
  }

  return null;
}

export async function updateCourseContentItem(websiteId: any, body: any) {
  const { course_id, id, title, description, syllabus_topic, content_type, body: lessonBody, order_no, is_preview, is_published } = body;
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
      websiteId,
    ]
  );
  return upd.rows[0] || null;
}

export async function deleteCourseContentItem(websiteId: any, courseId: number, type: string, id: number) {
  const table =
    type === 'video'
      ? 'website_course_videos'
      : type === 'file'
      ? 'website_course_files'
      : 'website_course_contents';

  await queryDb(`DELETE FROM ${table} WHERE id = $1 AND course_id = $2 AND website_id = $3`, [
    id,
    courseId,
    websiteId,
  ]);
}
