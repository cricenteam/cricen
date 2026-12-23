import { queryDb } from '@/lib/database/db';
import { createZoomMeetingForInstitution, endZoomMeetingForInstitution } from '@/lib/zoom/service';

export async function verifyTeacherCanManageCourseTopic(
  websiteId: number | string,
  teacherId: number | string,
  courseId: number | string,
  topicId?: number | string | null
): Promise<boolean> {
  const crsRes = await queryDb(
    `SELECT 1 FROM website_courses c
     WHERE c.id = $1 AND c.website_id = $2
       AND (
         c.instructor_id = $3
         OR EXISTS (
           SELECT 1 FROM website_course_instructors ci
           WHERE ci.course_id = c.id AND ci.website_id = c.website_id AND ci.teacher_id = $3
         )
         OR EXISTS (
           SELECT 1 FROM course_topic_mentor ctm
           WHERE ctm.course_id = c.id AND ctm.website_id = c.website_id AND ctm.teacher_id = $3
             AND ($4::bigint IS NULL OR ctm.topic_id = $4)
         )
       )
     LIMIT 1`,
    [courseId, websiteId, teacherId, topicId || null]
  );
  return crsRes.rows.length > 0;
}

export async function listCourseTopicsWithMentorsAndPeriods(
  websiteId: number | string,
  courseId: number | string,
  options: { includeHostUrls: boolean; onlyPublishedTopics?: boolean } = { includeHostUrls: false }
) {
  const { includeHostUrls, onlyPublishedTopics = false } = options;

  const periodColumns = includeHostUrls
    ? `cp.id, cp.website_id, cp.course_id, cp.topic_id, cp.title, cp.start_time, cp.end_time,
       cp.zoom_meeting_id, cp.zoom_join_url, cp.zoom_start_url, cp.zoom_password,
       cp.status, cp.created_by_teacher_id, cp.created_at, cp.updated_at`
    : `cp.id, cp.website_id, cp.course_id, cp.topic_id, cp.title, cp.start_time, cp.end_time,
       cp.zoom_meeting_id, cp.zoom_join_url,
       cp.status, cp.created_by_teacher_id, cp.created_at, cp.updated_at`;

  const [topicsRes, mentorsRes, periodsRes] = await Promise.all([
    queryDb(
      `SELECT id, website_id, course_id, title, description, sort_order, is_published, created_at, updated_at
       FROM website_course_topics
       WHERE website_id = $1 AND course_id = $2
         ${onlyPublishedTopics ? 'AND is_published = TRUE' : ''}
       ORDER BY sort_order ASC, id ASC`,
      [websiteId, courseId]
    ).catch(() => ({ rows: [] as any[] })),
    queryDb(
      `SELECT ctm.id, ctm.topic_id, ctm.course_id, ctm.teacher_id,
              t.name AS teacher_name, t.email AS teacher_email, t.photo_url AS teacher_photo,
              td.title AS designation
       FROM course_topic_mentor ctm
       JOIN website_teachers t ON t.id = ctm.teacher_id AND t.website_id = ctm.website_id
       LEFT JOIN website_teacher_designation td ON td.id = t.designation_id AND td.website_id = t.website_id
       WHERE ctm.website_id = $1 AND ctm.course_id = $2
       ORDER BY t.name ASC`,
      [websiteId, courseId]
    ).catch(() => ({ rows: [] as any[] })),
    queryDb(
      `SELECT ${periodColumns},
              t.name AS host_teacher_name,
              ct.title AS topic_title
       FROM website_course_periods cp
       LEFT JOIN website_teachers t ON t.id = cp.created_by_teacher_id AND t.website_id = cp.website_id
       LEFT JOIN website_course_topics ct ON ct.id = cp.topic_id AND ct.website_id = cp.website_id
       WHERE cp.website_id = $1 AND cp.course_id = $2
         ${onlyPublishedTopics ? "AND cp.status IN ('scheduled', 'live')" : ''}
       ORDER BY CASE WHEN cp.status = 'live' THEN 0 WHEN cp.status = 'scheduled' THEN 1 ELSE 2 END,
                cp.start_time ASC NULLS LAST, cp.id DESC`,
      [websiteId, courseId]
    ).catch(() => ({ rows: [] as any[] })),
  ]);

  const mentorsByTopic = new Map<number, any[]>();
  for (const m of mentorsRes.rows || []) {
    const tid = Number(m.topic_id);
    if (!mentorsByTopic.has(tid)) mentorsByTopic.set(tid, []);
    mentorsByTopic.get(tid)!.push(m);
  }

  const periodsByTopic = new Map<number, any[]>();
  for (const p of periodsRes.rows || []) {
    if (!p.topic_id) continue;
    const tid = Number(p.topic_id);
    if (!periodsByTopic.has(tid)) periodsByTopic.set(tid, []);
    periodsByTopic.get(tid)!.push(p);
  }

  const topics = (topicsRes.rows || []).map((topic: any) => ({
    ...topic,
    mentors: mentorsByTopic.get(Number(topic.id)) || [],
    periods: periodsByTopic.get(Number(topic.id)) || [],
  }));

  return {
    topics,
    mentors: mentorsRes.rows || [],
    periods: periodsRes.rows || [],
  };
}

export async function upsertCourseTopic(
  websiteId: number | string,
  input: {
    id?: number | null;
    course_id: number;
    title: string;
    description?: string | null;
    sort_order?: number;
    is_published?: boolean;
  }
) {
  const title = String(input.title || '').trim().slice(0, 255);
  if (!title) throw new Error('Topic title is required.');

  if (input.id) {
    const upd = await queryDb(
      `UPDATE website_course_topics
       SET title = $1,
           description = $2,
           sort_order = COALESCE($3, sort_order),
           is_published = COALESCE($4, is_published),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 AND website_id = $6 AND course_id = $7
       RETURNING *`,
      [
        title,
        input.description ? String(input.description).trim() : null,
        Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
        typeof input.is_published === 'boolean' ? input.is_published : true,
        input.id,
        websiteId,
        input.course_id,
      ]
    );
    if (upd.rows.length === 0) throw new Error('Course topic not found.');
    return upd.rows[0];
  }

  const ins = await queryDb(
    `INSERT INTO website_course_topics (
       website_id, course_id, title, description, sort_order, is_published
     ) VALUES ($1, $2, $3, $4, $5, $6)
     RETURNING *`,
    [
      websiteId,
      input.course_id,
      title,
      input.description ? String(input.description).trim() : null,
      Number.isFinite(Number(input.sort_order)) ? Number(input.sort_order) : 0,
      input.is_published !== false,
    ]
  );
  return ins.rows[0];
}

export async function assignTopicMentor(
  websiteId: number | string,
  input: { course_id: number; topic_id: number; teacher_id: number }
) {
  const [topicCheck, teacherCheck] = await Promise.all([
    queryDb(
      `SELECT id FROM website_course_topics WHERE id = $1 AND course_id = $2 AND website_id = $3 LIMIT 1`,
      [input.topic_id, input.course_id, websiteId]
    ),
    queryDb(
      `SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
      [input.teacher_id, websiteId]
    ),
  ]);
  if (topicCheck.rows.length === 0) throw new Error('Course topic not found.');
  if (teacherCheck.rows.length === 0) throw new Error('Teacher not found or inactive.');

  const res = await queryDb(
    `INSERT INTO course_topic_mentor (website_id, course_id, topic_id, teacher_id)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (topic_id, teacher_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [websiteId, input.course_id, input.topic_id, input.teacher_id]
  );
  return res.rows[0];
}

export async function createCoursePeriodWithZoom(
  websiteId: number | string,
  input: {
    course_id: number;
    topic_id?: number | null;
    title: string;
    start_time: string;
    end_time?: string | null;
    duration_minutes?: number;
    password?: string | null;
    teacher_id?: number | null;
  }
) {
  const title = String(input.title || '').trim().slice(0, 255);
  if (!title) throw new Error('Period title is required.');

  const startDate = new Date(input.start_time);
  if (Number.isNaN(startDate.getTime())) throw new Error('Valid start date/time is required.');

  const duration = Math.min(480, Math.max(15, Number(input.duration_minutes || 60) || 60));
  const endDate = input.end_time ? new Date(input.end_time) : new Date(startDate.getTime() + duration * 60000);
  if (Number.isNaN(endDate.getTime())) throw new Error('Invalid end date/time.');

  if (input.topic_id) {
    const tCheck = await queryDb(
      `SELECT id FROM website_course_topics WHERE id = $1 AND course_id = $2 AND website_id = $3 LIMIT 1`,
      [input.topic_id, input.course_id, websiteId]
    );
    if (tCheck.rows.length === 0) throw new Error('Selected course topic does not belong to this course.');
  }

  const zoom = await createZoomMeetingForInstitution(websiteId, {
    topic: title,
    startTime: startDate.toISOString(),
    durationMinutes: duration,
    agenda: `Course Live Session: ${title}`,
    password: input.password || undefined,
  });

  const ins = await queryDb(
    `INSERT INTO website_course_periods (
       website_id, course_id, topic_id, title, start_time, end_time,
       zoom_meeting_id, zoom_join_url, zoom_start_url, zoom_password,
       status, created_by_teacher_id
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'scheduled', $11)
     RETURNING *`,
    [
      websiteId,
      input.course_id,
      input.topic_id || null,
      title,
      startDate.toISOString(),
      endDate.toISOString(),
      zoom.zoomMeetingId,
      zoom.joinUrl,
      zoom.startUrl,
      zoom.password || null,
      input.teacher_id || null,
    ]
  );

  return ins.rows[0];
}

export async function updateCoursePeriodStatus(
  websiteId: number | string,
  input: {
    id: number;
    status: 'scheduled' | 'live' | 'ended' | 'cancelled';
    teacher_id?: number | null;
    isAdmin?: boolean;
  }
) {
  const existingRes = await queryDb(
    `SELECT * FROM website_course_periods WHERE id = $1 AND website_id = $2 LIMIT 1`,
    [input.id, websiteId]
  );
  if (existingRes.rows.length === 0) throw new Error('Course live period not found.');
  const row = existingRes.rows[0];

  if (!input.isAdmin && input.teacher_id) {
    const allowed = await verifyTeacherCanManageCourseTopic(
      websiteId,
      input.teacher_id,
      row.course_id,
      row.topic_id
    );
    if (!allowed) throw new Error('Forbidden: You are not assigned to host or manage this period.');
  }

  if (input.status === 'ended' && row.zoom_meeting_id) {
    await endZoomMeetingForInstitution(websiteId, row.zoom_meeting_id).catch(() => {});
  }

  const upd = await queryDb(
    `UPDATE website_course_periods
     SET status = $1, updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND website_id = $3
     RETURNING *`,
    [input.status, input.id, websiteId]
  );
  return upd.rows[0];
}
