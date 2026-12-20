import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyCourseStaffAccess } from '@/lib/middleware/course_auth';
import { invalidateCoursesCache } from '@/lib/redis/redisClient';
import { getWebsiteMonthlyUsageAndLimits } from '@/lib/database/usageLimiter';

function slugify(text: any) {
  const base = String(text || '')
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${base || 'course'}-${Date.now().toString(36).slice(-4)}`;
}

async function resolveUniqueSlug(websiteId: any, raw: any) {
  const base = String(raw || '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '') || slugify('course');
  const chk = await queryDb(`SELECT id FROM website_courses WHERE website_id = $1 AND slug = $2 LIMIT 1`, [websiteId, base]);
  if (chk.rows.length === 0) return base;
  return `${base}-${Math.random().toString(36).slice(2, 6)}`;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error, code: auth.code }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const [coursesRes, liveRes, videosRes, classesRes, teachersRes] = await Promise.all([
      queryDb(
        `SELECT c.*,
                (SELECT COUNT(*)::int FROM website_course_contents m WHERE m.course_id = c.id) AS module_count,
                (SELECT COUNT(*)::int FROM website_course_videos v WHERE v.course_id = c.id) AS lesson_count
         FROM website_courses c
         WHERE c.website_id = $1
         ORDER BY c.created_at DESC`,
        [websiteId]
      ),
      queryDb(
        `SELECT lc.*, c.title AS course_title, t.name AS teacher_name
         FROM website_live_classes lc
         LEFT JOIN website_courses c ON c.id = lc.course_id
         LEFT JOIN website_teachers t ON t.id = lc.teacher_id
         WHERE lc.website_id = $1
         ORDER BY lc.start_time DESC`,
        [websiteId]
      ),
      queryDb(`SELECT * FROM website_video_assets WHERE website_id = $1 ORDER BY created_at DESC LIMIT 30`, [websiteId]),
      queryDb(`SELECT id, name FROM website_classes WHERE website_id = $1 ORDER BY id`, [websiteId]),
      queryDb(`SELECT id, name FROM website_teachers WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
    ]);

    return NextResponse.json({
      success: true,
      courses: coursesRes.rows || [],
      live_classes: liveRes.rows || [],
      video_assets: videosRes.rows || [],
      classes: classesRes.rows || [],
      teachers: teachersRes.rows || [],
    });
  } catch (error: any) {
    console.error('Error in lms-courses GET:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const body = await request.json();
    const { action } = body;
    const websiteId = auth.website.id;

    if (action === 'create_course') {
      const limits = auth.limits || (await getWebsiteMonthlyUsageAndLimits(websiteId));
      const cntRes = await queryDb(`SELECT COUNT(*)::int AS cnt FROM website_courses WHERE website_id = $1`, [websiteId]);
      const currentCourses = Number(cntRes.rows[0]?.cnt || 0);
      if (limits.maxCourses > 0 && currentCourses >= limits.maxCourses) {
        return NextResponse.json(
          { success: false, error: `Course limit reached (${currentCourses}/${limits.maxCourses} courses in your current package).` },
          { status: 403 }
        );
      }
      const { title, slug, class_id, instructor_id, description, thumbnail_url, is_published } = body;
      if (!title || !String(title).trim()) {
        return NextResponse.json({ success: false, error: 'Course title is required' }, { status: 400 });
      }
      if (class_id) {
        const clsChk = await queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [Number(class_id), websiteId]);
        if (clsChk.rows.length === 0) return NextResponse.json({ success: false, error: 'Class not found for this institution.' }, { status: 400 });
      }
      if (instructor_id) {
        const tChk = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [Number(instructor_id), websiteId]);
        if (tChk.rows.length === 0) return NextResponse.json({ success: false, error: 'Instructor not found for this institution.' }, { status: 400 });
      }
      const courseSlug = await resolveUniqueSlug(websiteId, slug || title);
      const staffCreatorId = auth.actor?.type === 'staff' && !auth.isCreator ? auth.actor.id : null;
      const res = await queryDb(
        `INSERT INTO website_courses (website_id, title, slug, class_id, instructor_id, description, thumbnail_url, is_published, created_by_staff_id)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [websiteId, title.trim(), courseSlug, class_id ? Number(class_id) : null, instructor_id ? Number(instructor_id) : null, description || null, thumbnail_url || null, Boolean(is_published), staffCreatorId]
      );
      if (instructor_id) {
        await queryDb(
          `INSERT INTO website_course_instructors (website_id, course_id, teacher_id, role, is_primary)
           VALUES ($1, $2, $3, 'lead_instructor', TRUE)
           ON CONFLICT (course_id, teacher_id) DO UPDATE SET is_primary = TRUE`,
          [websiteId, res.rows[0].id, Number(instructor_id)]
        );
      }
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, message: 'Course created', course: res.rows[0] });
    }

    if (action === 'schedule_live_class') {
      const { title, course_id, class_id, teacher_id, provider, join_url, meeting_id, meeting_password, start_time, duration_minutes } = body;
      if (!title || !join_url || !start_time) {
        return NextResponse.json({ success: false, error: 'Title, join URL, and start time are required' }, { status: 400 });
      }
      if (course_id) {
        const cChk = await queryDb(`SELECT id FROM website_courses WHERE id = $1 AND website_id = $2`, [Number(course_id), websiteId]);
        if (cChk.rows.length === 0) return NextResponse.json({ success: false, error: 'Course not found.' }, { status: 400 });
      }
      if (teacher_id) {
        const tChk = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [Number(teacher_id), websiteId]);
        if (tChk.rows.length === 0) return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 400 });
      }
      const res = await queryDb(
        `INSERT INTO website_live_classes (website_id, title, course_id, class_id, teacher_id, provider, join_url, meeting_id, meeting_password, start_time, duration_minutes, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'scheduled')
         RETURNING *`,
        [
          websiteId,
          title.trim(),
          course_id ? Number(course_id) : null,
          class_id ? Number(class_id) : null,
          teacher_id ? Number(teacher_id) : null,
          ['zoom', 'google_meet', 'agora', 'jitsi'].includes(provider) ? provider : 'zoom',
          join_url.trim(),
          meeting_id || null,
          meeting_password || null,
          start_time,
          parseInt(duration_minutes || 45, 10),
        ]
      );
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, message: 'Live class scheduled', live_class: res.rows[0] });
    }

    return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in lms-courses POST:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyCourseStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const { searchParams } = new URL(request.url);
    const courseId = searchParams.get('course_id');
    const liveId = searchParams.get('live_id');
    const websiteId = auth.website.id;

    if (courseId) {
      const cid = Number(courseId);
      if (!Number.isInteger(cid) || cid <= 0) return NextResponse.json({ success: false, error: 'Invalid course ID' }, { status: 400 });
      const del = await queryDb(`DELETE FROM website_courses WHERE id = $1 AND website_id = $2 RETURNING id`, [cid, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ success: false, error: 'Course not found' }, { status: 404 });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, message: 'Course deleted' });
    }

    if (liveId) {
      const lid = Number(liveId);
      if (!Number.isInteger(lid) || lid <= 0) return NextResponse.json({ success: false, error: 'Invalid live class ID' }, { status: 400 });
      const del = await queryDb(`DELETE FROM website_live_classes WHERE id = $1 AND website_id = $2 RETURNING id`, [lid, websiteId]);
      if (del.rows.length === 0) return NextResponse.json({ success: false, error: 'Live class not found' }, { status: 404 });
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({ success: true, message: 'Live class removed' });
    }

    return NextResponse.json({ success: false, error: 'Target ID not provided' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in lms-courses DELETE:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
