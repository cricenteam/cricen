import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from '@/lib/middleware/websiteResolver';
import { getTeacherSession } from '@/lib/middleware/teacher';
import { isTeacherAssignedToCourse } from '@/lib/middleware/course_auth';
import { getWebsiteMonthlyUsageAndLimits } from '@/lib/database/usageLimiter';
import { invalidateCoursesCache } from '@/lib/redis/redisClient';
import {
  fetchCourseStudioBundle,
  handleCourseContentMultipart,
  handleCourseContentJson,
  updateCourseContentItem,
  deleteCourseContentItem,
} from '@/lib/courses/contentManager';
import {
  upsertCourseTopic,
  createCoursePeriodWithZoom,
  updateCoursePeriodStatus,
  verifyTeacherCanManageCourseTopic,
} from '@/lib/courses/topicsAndPeriods';

async function authenticateCourseTeacher(request: any, context: any, courseId?: any, requireCourseId = false) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution not found.', status: 404 };
  }
  const limits = await getWebsiteMonthlyUsageAndLimits(website.id);
  const hasAllowance =
    limits.isCourseAllowed ||
    (await hasTenantModuleAllowance(website, 'lms')) ||
    (await hasTenantModuleAllowance(website, 'courses'));
  if (!hasAllowance) {
    return { error: "The LMS & Course module is not enabled for this institution's plan.", status: 403 };
  }

  const teacher = await getTeacherSession(request);
  if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
    return { error: 'Unauthorized: Teacher login required.', status: 401 };
  }

  if (courseId !== undefined && courseId !== null && courseId !== '') {
    const cid = Number(courseId);
    if (!Number.isInteger(cid) || cid <= 0) {
      return { error: 'Invalid course ID.', status: 400 };
    }
    const [assignedCourse, assignedTopic] = await Promise.all([
      isTeacherAssignedToCourse(website.id, teacher.id, cid),
      verifyTeacherCanManageCourseTopic(website.id, teacher.id, cid),
    ]);
    if (!assignedCourse && !assignedTopic) {
      return { error: 'Forbidden: You are not assigned to this course.', status: 403 };
    }
    return { website, teacher, courseId: cid };
  } else if (requireCourseId) {
    return { error: 'Course ID is required.', status: 400 };
  }

  return { website, teacher, courseId: null };
}

export async function GET(request: any, context: any) {
  try {
    const { searchParams } = new URL(request.url);
    const courseIdParam = searchParams.get('courseId');
    const auth = await authenticateCourseTeacher(request, context, courseIdParam);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher, courseId } = auth as any;

    if (courseId) {
      const bundle = await fetchCourseStudioBundle(website.id, courseId, { includeLearnerContact: false });
      if (!bundle.course) {
        return NextResponse.json({ error: 'Course not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, ...bundle });
    }

    const listRes = await queryDb(
      `SELECT c.*,
              s.name AS subject_name,
              cl.name AS class_name,
              cur.symbol AS currency_symbol,
              (SELECT COUNT(*)::int FROM website_course_contents cc WHERE cc.course_id = c.id) AS contents_count,
              (SELECT COUNT(*)::int FROM website_course_playlists cp WHERE cp.course_id = c.id) AS playlists_count,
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
           OR EXISTS (
             SELECT 1 FROM course_topic_mentor ctm
             WHERE ctm.course_id = c.id AND ctm.website_id = c.website_id AND ctm.teacher_id = $2
           )
         )
       ORDER BY c.created_at DESC`,
      [website.id, teacher.id]
    );

    return NextResponse.json({ success: true, courses: listRes.rows });
  } catch (err: any) {
    console.error('Teacher courses GET error:', err);
    return NextResponse.json({ error: 'Failed to load teacher courses.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
      const formData = await request.formData();
      const courseId = formData.get('course_id');
      const auth = await authenticateCourseTeacher(request, context, courseId, true);
      if (auth.error) {
        return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
      }
      const { website, teacher } = auth as any;
      const result = await handleCourseContentMultipart({
        formData,
        websiteId: website.id,
        teacherId: teacher.id,
      });
      if ('error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      await invalidateCoursesCache(website.id);
      return NextResponse.json(result.payload, { status: result.status });
    }

    const body = await request.json();
    const auth = await authenticateCourseTeacher(request, context, body.course_id, true);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher, courseId } = auth as any;
    const action = body.action || 'create_content';

    if (action === 'save_topic') {
      const topic = await upsertCourseTopic(website.id, {
        id: body.id ? Number(body.id) : null,
        course_id: courseId,
        title: body.title,
        description: body.description,
        sort_order: body.sort_order,
        is_published: body.is_published,
      });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true, topic }, { status: 201 });
    }

    if (action === 'create_period') {
      const period = await createCoursePeriodWithZoom(website.id, {
        course_id: courseId,
        topic_id: body.topic_id ? Number(body.topic_id) : null,
        title: body.title,
        start_time: body.start_time,
        end_time: body.end_time,
        duration_minutes: body.duration_minutes,
        password: body.password,
        teacher_id: teacher.id,
      });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true, period }, { status: 201 });
    }

    const result = await handleCourseContentJson({
      body: { ...body, action },
      websiteId: website.id,
      teacherId: teacher.id,
    });
    if (!result) {
      return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
    }
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    await invalidateCoursesCache(website.id);
    return NextResponse.json(result.payload, { status: result.status });
  } catch (err: any) {
    console.error('Teacher courses POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save course content.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const body = await request.json();
    const auth = await authenticateCourseTeacher(request, context, body.course_id, true);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher } = auth as any;
    const action = body.action || 'update_content';

    if (['update_playlist', 'update_video', 'update_file', 'update_syllabus'].includes(action)) {
      const result = await handleCourseContentJson({
        body: { ...body, action },
        websiteId: website.id,
        teacherId: teacher.id,
      });
      if (result && 'error' in result) {
        return NextResponse.json({ error: result.error }, { status: result.status });
      }
      if (result) {
        await invalidateCoursesCache(website.id);
        return NextResponse.json(result.payload, { status: result.status });
      }
    }

    if (action === 'save_topic') {
      const topic = await upsertCourseTopic(website.id, {
        id: body.id ? Number(body.id) : null,
        course_id: Number(body.course_id),
        title: body.title,
        description: body.description,
        sort_order: body.sort_order,
        is_published: body.is_published,
      });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true, topic });
    }

    if (action === 'update_period_status') {
      const pid = Number(body.id);
      const status = String(body.status || '').toLowerCase() as any;
      if (!Number.isInteger(pid) || !['scheduled', 'live', 'ended', 'cancelled'].includes(status)) {
        return NextResponse.json({ error: 'Valid period ID and status required.' }, { status: 400 });
      }
      const period = await updateCoursePeriodStatus(website.id, {
        id: pid,
        status,
        teacher_id: teacher.id,
        isAdmin: false,
      });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true, period });
    }

    if (action === 'update_content') {
      const updated = await updateCourseContentItem(website.id, body);
      if (!updated) {
        return NextResponse.json({ error: 'Course lesson not found.' }, { status: 404 });
      }
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true, content: updated });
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
    const id = Number(searchParams.get('id'));
    const courseIdParam = searchParams.get('courseId');

    const auth = await authenticateCourseTeacher(request, context, courseIdParam, true);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, courseId } = auth as any;
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ error: 'Valid record ID is required.' }, { status: 400 });
    }

    if (type === 'topic') {
      const del = await queryDb(
        `DELETE FROM website_course_topics WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING id`,
        [id, courseId, website.id]
      );
      if (del.rows.length === 0) return NextResponse.json({ error: 'Course topic not found.' }, { status: 404 });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true });
    }
    if (type === 'period') {
      const del = await queryDb(
        `DELETE FROM website_course_periods WHERE id = $1 AND course_id = $2 AND website_id = $3 RETURNING id`,
        [id, courseId, website.id]
      );
      if (del.rows.length === 0) return NextResponse.json({ error: 'Live period not found.' }, { status: 404 });
      await invalidateCoursesCache(website.id);
      return NextResponse.json({ success: true });
    }

    const deleted = await deleteCourseContentItem(website.id, courseId, type, id);
    if (!deleted) {
      return NextResponse.json({ error: `${type} item not found.` }, { status: 404 });
    }
    await invalidateCoursesCache(website.id);
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Teacher courses DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete item.' }, { status: 500 });
  }
}
