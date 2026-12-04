import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getTeacherSession } from '@/lib/middleware/teacher';
import { isTeacherAssignedToCourse } from '@/lib/middleware/course_auth';
import {
  fetchCourseStudioBundle,
  handleCourseContentMultipart,
  handleCourseContentJson,
  updateCourseContentItem,
  deleteCourseContentItem,
} from '@/lib/courses/contentManager';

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
      const bundle = await fetchCourseStudioBundle(website.id, Number(courseId));
      return NextResponse.json({ success: true, ...bundle });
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
      const auth = await authenticateCourseTeacher(request, context, courseId);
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
      return NextResponse.json(result.payload, { status: result.status });
    }

    const body = await request.json();
    const auth = await authenticateCourseTeacher(request, context, body.course_id);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website, teacher } = auth as any;
    const result = await handleCourseContentJson({
      body: { ...body, action: body.action || 'create_content' },
      websiteId: website.id,
      teacherId: teacher.id,
    });
    if (!result) {
      return NextResponse.json({ error: 'Unsupported action.' }, { status: 400 });
    }
    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.status });
    }
    return NextResponse.json(result.payload, { status: result.status });
  } catch (err: any) {
    console.error('Teacher courses POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to save course content.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const body = await request.json();
    const auth = await authenticateCourseTeacher(request, context, body.course_id);
    if (auth.error) {
      return NextResponse.json({ error: auth.error }, { status: auth.status || 401 });
    }
    const { website } = auth as any;
    if ((body.action || 'update_content') === 'update_content') {
      const updated = await updateCourseContentItem(website.id, body);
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

    await deleteCourseContentItem(website.id, Number(courseId), type, Number(id));
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Teacher courses DELETE error:', err);
    return NextResponse.json({ error: 'Failed to delete item.' }, { status: 500 });
  }
}
