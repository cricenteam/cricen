import { queryDb } from '@/lib/database/db';
import { uploadToCloudinary, deleteImage } from '@/lib/database/cloudinary';
import { listCourseTopicsWithMentorsAndPeriods } from '@/lib/courses/topicsAndPeriods';

export function validateHttpUrl(raw: string): boolean {
  const val = String(raw || '').trim();
  if (!val) return false;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function extractYouTubeInfo(rawUrl: string): { videoId: string | null; playlistId: string | null } {
  const urlStr = String(rawUrl || '').trim();
  if (!urlStr) return { videoId: null, playlistId: null };
  let videoId: string | null = null;
  let playlistId: string | null = null;

  try {
    const parsed = new URL(urlStr);
    const listParam = parsed.searchParams.get('list');
    if (listParam && /^[A-Za-z0-9_-]{6,}$/.test(listParam)) {
      playlistId = listParam;
    }
    const vParam = parsed.searchParams.get('v');
    if (vParam && /^[A-Za-z0-9_-]{6,}$/.test(vParam)) {
      videoId = vParam;
    }
    if (!videoId) {
      if (parsed.hostname.includes('youtu.be')) {
        const seg = parsed.pathname.split('/').filter(Boolean)[0];
        if (seg && /^[A-Za-z0-9_-]{6,}$/.test(seg)) videoId = seg;
      } else {
        const m = parsed.pathname.match(/\/(?:embed|shorts|live)\/([A-Za-z0-9_-]{6,})/);
        if (m?.[1]) videoId = m[1];
      }
    }
  } catch {
    const m = urlStr.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{6,})/);
    if (m?.[1]) videoId = m[1];
    const lm = urlStr.match(/[?&]list=([A-Za-z0-9_-]{6,})/);
    if (lm?.[1]) playlistId = lm[1];
  }

  return { videoId, playlistId };
}

export function buildSecureVideoForViewer(videoRow: any, stripRawPrivateUrl = true) {
  const provider = String(videoRow.video_provider || 'url').toLowerCase();
  const rawUrl = String(videoRow.video_url || '').trim();
  const isPrivate = videoRow.is_private !== false;

  if (provider === 'youtube' || provider === 'youtube_playlist' || /youtube\.com|youtu\.be/i.test(rawUrl)) {
    const { videoId, playlistId } = extractYouTubeInfo(rawUrl);
    let embedSrc: string | null = null;
    if (videoId && playlistId) {
      embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?list=${encodeURIComponent(playlistId)}&rel=0&modestbranding=1&iv_load_policy=3`;
    } else if (playlistId) {
      embedSrc = `https://www.youtube-nocookie.com/embed/videoseries?list=${encodeURIComponent(playlistId)}&rel=0&modestbranding=1&iv_load_policy=3`;
    } else if (videoId) {
      embedSrc = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?rel=0&modestbranding=1&iv_load_policy=3`;
    }
    return {
      ...videoRow,
      video_url: stripRawPrivateUrl && isPrivate ? null : rawUrl,
      embed_src: embedSrc,
      stream_url: null,
      is_private: isPrivate,
    };
  }

  if (provider === 'vimeo' || /vimeo\.com/i.test(rawUrl)) {
    const match = rawUrl.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    const embedSrc = match?.[1] ? `https://player.vimeo.com/video/${match[1]}?dnt=1&title=0&byline=0` : null;
    return {
      ...videoRow,
      video_url: stripRawPrivateUrl && isPrivate ? null : rawUrl,
      embed_src: embedSrc,
      stream_url: null,
      is_private: isPrivate,
    };
  }

  return {
    ...videoRow,
    video_url: stripRawPrivateUrl && isPrivate ? null : rawUrl,
    embed_src: null,
    stream_url: rawUrl,
    is_private: isPrivate,
  };
}

async function ensureCourseBelongsToWebsite(websiteId: any, courseId: number) {
  const res = await queryDb(
    `SELECT id FROM website_courses WHERE id = $1 AND website_id = $2 LIMIT 1`,
    [courseId, websiteId]
  );
  return res.rows.length > 0;
}

async function ensureContentBelongsToCourse(websiteId: any, courseId: number, contentId: number | null) {
  if (!contentId) return true;
  const res = await queryDb(
    `SELECT id FROM website_course_contents WHERE id = $1 AND course_id = $2 AND website_id = $3 LIMIT 1`,
    [contentId, courseId, websiteId]
  );
  return res.rows.length > 0;
}

async function ensurePlaylistBelongsToCourse(websiteId: any, courseId: number, playlistId: number | null) {
  if (!playlistId) return true;
  const res = await queryDb(
    `SELECT id FROM website_course_playlists WHERE id = $1 AND course_id = $2 AND website_id = $3 LIMIT 1`,
    [playlistId, courseId, websiteId]
  );
  return res.rows.length > 0;
}

export async function fetchCourseStudioBundle(
  websiteId: any,
  courseId: number,
  options: { includeLearnerContact?: boolean } = { includeLearnerContact: true }
) {
  const includeContact = options?.includeLearnerContact !== false;
  const learnerSelect = includeContact
    ? `l.id AS learner_id, l.name, l.email, l.phone, l.enrollment_uid, l.student_id,`
    : `l.id AS learner_id, l.name, NULL::varchar AS email, NULL::varchar AS phone, l.enrollment_uid, l.student_id,`;

  const [courseRes, contentsRes, playlistsRes, videosRes, filesRes, learnersRes, topicsBundle, teachersRes] = await Promise.all([
    queryDb(
      `SELECT c.*,
              s.name AS subject_name,
              cl.name AS class_name,
              cur.symbol AS currency_symbol,
              ga.account_name AS gateway_account_name,
              ga.gateway_code AS gateway_code
       FROM website_courses c
       LEFT JOIN website_subjects s ON c.subject_id = s.id
       LEFT JOIN website_classes cl ON c.class_id = cl.id
       LEFT JOIN website_currencies cur ON c.currency_id = cur.id
       LEFT JOIN website_payment_gateway_accounts ga ON ga.id = c.payment_gateway_account_id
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
      `SELECT * FROM website_course_playlists
       WHERE website_id = $1 AND course_id = $2
       ORDER BY order_no ASC, id ASC`,
      [websiteId, courseId]
    ),
    queryDb(
      `SELECT v.*, p.title AS playlist_title
       FROM website_course_videos v
       LEFT JOIN website_course_playlists p ON p.id = v.playlist_id
       WHERE v.website_id = $1 AND v.course_id = $2
       ORDER BY COALESCE(p.order_no, 999999) ASC, v.order_no ASC, v.id ASC`,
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
              ${learnerSelect}
              ws.registration_no AS student_code
       FROM website_course_enrollments e
       JOIN website_course_learners l ON l.id = e.learner_id
       LEFT JOIN website_students ws ON ws.id = e.student_id
       WHERE e.website_id = $1 AND e.course_id = $2
       ORDER BY e.created_at DESC`,
      [websiteId, courseId]
    ),
    listCourseTopicsWithMentorsAndPeriods(websiteId, courseId, { includeHostUrls: true }),
    queryDb(
      `SELECT t.id, t.name, t.email, td.title AS designation
       FROM website_teachers t
       LEFT JOIN website_teacher_designation td ON td.id = t.designation_id AND td.website_id = t.website_id
       WHERE t.website_id = $1 AND t.is_active = TRUE
       ORDER BY t.name ASC`,
      [websiteId]
    ).catch(() => ({ rows: [] as any[] })),
  ]);

  return {
    course: courseRes.rows[0] || null,
    contents: contentsRes.rows,
    playlists: playlistsRes.rows,
    videos: videosRes.rows,
    files: filesRes.rows,
    enrollments: learnersRes.rows,
    topics: topicsBundle.topics || [],
    mentors: topicsBundle.mentors || [],
    periods: topicsBundle.periods || [],
    available_teachers: teachersRes.rows || [],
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
  const playlistIdRaw = formData.get('playlist_id');
  const playlistId = playlistIdRaw ? Number(playlistIdRaw) : null;
  const isPrivate = formData.get('is_private') !== 'false';
  const title = String(formData.get('title') || '').trim();
  const orderNo = Number(formData.get('order_no') || 0);
  const file = formData.get('file') as File | null;

  if (!Number.isFinite(courseId) || courseId <= 0 || !title) {
    return { error: 'Valid course ID and title are required.', status: 400 };
  }
  if (!file || typeof (file as any).arrayBuffer !== 'function') {
    return { error: 'Upload file is required.', status: 400 };
  }
  if (!(await ensureCourseBelongsToWebsite(websiteId, courseId))) {
    return { error: 'Course not found for this institution.', status: 404 };
  }
  if (!(await ensureContentBelongsToCourse(websiteId, courseId, contentId))) {
    return { error: 'Selected lesson does not belong to this course.', status: 400 };
  }
  if (!(await ensurePlaylistBelongsToCourse(websiteId, courseId, playlistId))) {
    return { error: 'Selected playlist does not belong to this course.', status: 400 };
  }

  if (action === 'upload_video') {
    const uploaded = await uploadToCloudinary(file, `courses/${websiteId}/${courseId}/videos`, {
      resource_type: 'video',
    });
    const durationSeconds = Number(formData.get('duration_seconds') || 0);
    const ins = await queryDb(
      `INSERT INTO website_course_videos (
         website_id, course_id, content_id, playlist_id, title, video_provider, video_url, is_private, duration_seconds, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,'cloudinary',$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        websiteId,
        courseId,
        contentId,
        playlistId,
        title,
        uploaded.secure_url || uploaded.url,
        isPrivate,
        durationSeconds,
        orderNo,
        teacherId,
      ]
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
  if (!Number.isFinite(cid) || cid <= 0) {
    return { error: 'Valid course ID is required.', status: 400 };
  }
  if (!(await ensureCourseBelongsToWebsite(websiteId, cid))) {
    return { error: 'Course not found for this institution.', status: 404 };
  }

  if (action === 'create_playlist') {
    const { title, description = '', order_no = 0, is_published = true } = body;
    if (!title || !String(title).trim()) {
      return { error: 'Playlist title is required.', status: 400 };
    }
    const ins = await queryDb(
      `INSERT INTO website_course_playlists (
         website_id, course_id, title, description, order_no, is_published, created_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7)
       RETURNING *`,
      [websiteId, cid, String(title).trim(), description ? String(description).trim() : null, Number(order_no || 0), Boolean(is_published), teacherId]
    );
    return { status: 201, payload: { success: true, playlist: ins.rows[0] } };
  }

  if (action === 'update_playlist') {
    const { id, title, description, order_no, is_published } = body;
    const pid = Number(id);
    if (!Number.isFinite(pid) || pid <= 0) {
      return { error: 'Valid playlist ID is required.', status: 400 };
    }
    const upd = await queryDb(
      `UPDATE website_course_playlists
       SET title = COALESCE($1, title),
           description = COALESCE($2, description),
           order_no = COALESCE($3, order_no),
           is_published = COALESCE($4, is_published),
           updated_at = NOW()
       WHERE id = $5 AND course_id = $6 AND website_id = $7
       RETURNING *`,
      [
        title !== undefined ? String(title).trim() : null,
        description !== undefined ? (description ? String(description).trim() : null) : null,
        order_no !== undefined ? Number(order_no) : null,
        is_published !== undefined ? Boolean(is_published) : null,
        pid,
        cid,
        websiteId,
      ]
    );
    if (upd.rows.length === 0) return { error: 'Playlist not found.', status: 404 };
    return { status: 200, payload: { success: true, playlist: upd.rows[0] } };
  }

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
    const {
      content_id = null,
      playlist_id = null,
      title,
      video_url,
      video_provider = 'youtube',
      is_private = true,
      duration_seconds = 0,
      order_no = 0,
    } = body;
    if (!title || !String(title).trim() || !video_url || !validateHttpUrl(video_url)) {
      return { error: 'Video title and a valid HTTP/HTTPS video URL are required.', status: 400 };
    }
    const contentIdNum = content_id ? Number(content_id) : null;
    const playlistIdNum = playlist_id ? Number(playlist_id) : null;
    if (!(await ensureContentBelongsToCourse(websiteId, cid, contentIdNum))) {
      return { error: 'Selected lesson does not belong to this course.', status: 400 };
    }
    if (!(await ensurePlaylistBelongsToCourse(websiteId, cid, playlistIdNum))) {
      return { error: 'Selected playlist does not belong to this course.', status: 400 };
    }
    let provider = ['cloudinary', 'youtube', 'youtube_playlist', 'vimeo', 'url', 'hls'].includes(video_provider)
      ? video_provider
      : 'url';
    if (provider === 'youtube' && String(video_url).includes('list=') && !String(video_url).includes('v=')) {
      provider = 'youtube_playlist';
    }
    if ((provider === 'youtube' || provider === 'youtube_playlist') && !extractYouTubeInfo(video_url).videoId && !extractYouTubeInfo(video_url).playlistId) {
      return { error: 'Please provide a valid YouTube video or playlist URL.', status: 400 };
    }
    const ins = await queryDb(
      `INSERT INTO website_course_videos (
         website_id, course_id, content_id, playlist_id, title, video_provider, video_url, is_private, duration_seconds, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        websiteId,
        cid,
        contentIdNum,
        playlistIdNum,
        String(title).trim(),
        provider,
        String(video_url).trim(),
        is_private !== false,
        Number(duration_seconds || 0),
        Number(order_no || 0),
        teacherId,
      ]
    );
    return { status: 201, payload: { success: true, video: ins.rows[0] } };
  }

  if (action === 'update_video') {
    const { id, title, content_id, playlist_id, video_provider, video_url, is_private, order_no } = body;
    const vid = Number(id);
    if (!Number.isFinite(vid) || vid <= 0) {
      return { error: 'Valid video ID is required.', status: 400 };
    }
    if (video_url !== undefined && !validateHttpUrl(video_url)) {
      return { error: 'Valid HTTP/HTTPS video URL is required.', status: 400 };
    }
    const contentIdNum = content_id === '' || content_id === null ? null : content_id !== undefined ? Number(content_id) : undefined;
    const playlistIdNum = playlist_id === '' || playlist_id === null ? null : playlist_id !== undefined ? Number(playlist_id) : undefined;
    if (contentIdNum && !(await ensureContentBelongsToCourse(websiteId, cid, contentIdNum))) {
      return { error: 'Selected lesson does not belong to this course.', status: 400 };
    }
    if (playlistIdNum && !(await ensurePlaylistBelongsToCourse(websiteId, cid, playlistIdNum))) {
      return { error: 'Selected playlist does not belong to this course.', status: 400 };
    }
    const upd = await queryDb(
      `UPDATE website_course_videos
       SET title = COALESCE($1, title),
           content_id = CASE WHEN $2::boolean THEN $3::bigint ELSE content_id END,
           playlist_id = CASE WHEN $4::boolean THEN $5::bigint ELSE playlist_id END,
           video_provider = COALESCE($6, video_provider),
           video_url = COALESCE($7, video_url),
           is_private = COALESCE($8, is_private),
           order_no = COALESCE($9, order_no),
           updated_at = NOW()
       WHERE id = $10 AND course_id = $11 AND website_id = $12
       RETURNING *`,
      [
        title !== undefined ? String(title).trim() : null,
        contentIdNum !== undefined,
        contentIdNum ?? null,
        playlistIdNum !== undefined,
        playlistIdNum ?? null,
        video_provider ?? null,
        video_url ? String(video_url).trim() : null,
        is_private !== undefined ? Boolean(is_private) : null,
        order_no !== undefined ? Number(order_no) : null,
        vid,
        cid,
        websiteId,
      ]
    );
    if (upd.rows.length === 0) return { error: 'Video not found.', status: 404 };
    return { status: 200, payload: { success: true, video: upd.rows[0] } };
  }

  if (action === 'add_file') {
    const { content_id = null, title, file_url, file_name = '', file_type = 'link', order_no = 0 } = body;
    if (!title || !String(title).trim() || !file_url || !validateHttpUrl(file_url)) {
      return { error: 'File title and a valid HTTP/HTTPS URL are required.', status: 400 };
    }
    const contentIdNum = content_id ? Number(content_id) : null;
    if (!(await ensureContentBelongsToCourse(websiteId, cid, contentIdNum))) {
      return { error: 'Selected lesson does not belong to this course.', status: 400 };
    }
    const ins = await queryDb(
      `INSERT INTO website_course_files (
         website_id, course_id, content_id, title, file_url, file_name, file_type, order_no, uploaded_by_teacher_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        websiteId,
        cid,
        contentIdNum,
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

  if (action === 'update_file') {
    const { id, title, content_id, file_url, file_name, order_no } = body;
    const fid = Number(id);
    if (!Number.isFinite(fid) || fid <= 0) {
      return { error: 'Valid file ID is required.', status: 400 };
    }
    if (file_url !== undefined && !validateHttpUrl(file_url)) {
      return { error: 'Valid HTTP/HTTPS URL is required.', status: 400 };
    }
    const contentIdNum = content_id === '' || content_id === null ? null : content_id !== undefined ? Number(content_id) : undefined;
    if (contentIdNum && !(await ensureContentBelongsToCourse(websiteId, cid, contentIdNum))) {
      return { error: 'Selected lesson does not belong to this course.', status: 400 };
    }
    const upd = await queryDb(
      `UPDATE website_course_files
       SET title = COALESCE($1, title),
           content_id = CASE WHEN $2::boolean THEN $3::bigint ELSE content_id END,
           file_url = COALESCE($4, file_url),
           file_name = COALESCE($5, file_name),
           order_no = COALESCE($6, order_no),
           updated_at = NOW()
       WHERE id = $7 AND course_id = $8 AND website_id = $9
       RETURNING *`,
      [
        title !== undefined ? String(title).trim() : null,
        contentIdNum !== undefined,
        contentIdNum ?? null,
        file_url ? String(file_url).trim() : null,
        file_name !== undefined ? String(file_name).trim() : null,
        order_no !== undefined ? Number(order_no) : null,
        fid,
        cid,
        websiteId,
      ]
    );
    if (upd.rows.length === 0) return { error: 'File not found.', status: 404 };
    return { status: 200, payload: { success: true, file: upd.rows[0] } };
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
  const cid = Number(course_id);
  const itemId = Number(id);
  if (!Number.isFinite(cid) || cid <= 0 || !Number.isFinite(itemId) || itemId <= 0) {
    return null;
  }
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
      content_type && ['lesson', 'video', 'file', 'mixed'].includes(content_type) ? content_type : null,
      lessonBody ?? null,
      order_no !== undefined ? Number(order_no) : null,
      is_preview !== undefined ? Boolean(is_preview) : null,
      is_published !== undefined ? Boolean(is_published) : null,
      itemId,
      cid,
      websiteId,
    ]
  );
  return upd.rows[0] || null;
}

export async function deleteCourseContentItem(websiteId: any, courseId: number, type: string, id: number): Promise<boolean> {
  if (!Number.isFinite(courseId) || courseId <= 0 || !Number.isFinite(id) || id <= 0) {
    return false;
  }
  if (type === 'video') {
    const del = await queryDb(
      `DELETE FROM website_course_videos WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING video_provider, video_url`,
      [id, courseId, websiteId]
    );
    if (del.rows[0]?.video_provider === 'cloudinary' && del.rows[0]?.video_url) {
      deleteImage(del.rows[0].video_url).catch(() => {});
    }
    return del.rows.length > 0;
  }
  if (type === 'file') {
    const del = await queryDb(
      `DELETE FROM website_course_files WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING file_url`,
      [id, courseId, websiteId]
    );
    if (del.rows[0]?.file_url && String(del.rows[0].file_url).includes('cloudinary.com')) {
      deleteImage(del.rows[0].file_url).catch(() => {});
    }
    return del.rows.length > 0;
  }
  if (type === 'playlist') {
    const del = await queryDb(
      `DELETE FROM website_course_playlists WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING id`,
      [id, courseId, websiteId]
    );
    return del.rows.length > 0;
  }
  const del = await queryDb(
    `DELETE FROM website_course_contents WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING id`,
    [id, courseId, websiteId]
  );
  return del.rows.length > 0;
}
