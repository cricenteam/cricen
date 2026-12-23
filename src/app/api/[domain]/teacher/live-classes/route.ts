import { NextResponse } from 'next/server';
import { queryDb } from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getTeacherSession } from '@/lib/middleware/teacher';
import { isTeacherAssignedToCourse } from '@/lib/middleware/course_auth';
import { verifyTeacherClassroomAccess } from '@/lib/middleware/classroom_auth';
import { createZoomMeetingForInstitution, endZoomMeetingForInstitution, getMaskedZoomSettings } from '@/lib/zoom/service';
import { invalidateClassroomsCache, invalidateCoursesCache } from '@/lib/redis/redisClient';

async function fetchAssignedTeacherClassrooms(websiteId: number | string, teacherId: number | string) {
  const res = await queryDb(
    `SELECT cr.id, cr.name, cr.room_number, cr.academic_subject_id,
            COALESCE(cr.subject_id, was.subject_id) AS subject_id,
            COALESCE(cr.department_id, was.department_id) AS department_id,
            COALESCE(cr.session_id, was.session_id) AS session_id,
            COALESCE(cr.semester_id, was.semester_id) AS semester_id,
            COALESCE(cr.class_id, was.class_id) AS class_id,
            COALESCE(cr.section_id, was.section_id) AS section_id,
            ws.name AS subject_name, ws.code AS subject_code,
            wd.name AS department_name, wses.name AS session_name, wsem.name AS semester_name,
            wc.name AS class_name, wsec.name AS section_name
     FROM website_classrooms cr
     LEFT JOIN website_academic_subject was ON was.id = cr.academic_subject_id
     LEFT JOIN website_subjects ws ON ws.id = COALESCE(cr.subject_id, was.subject_id)
     LEFT JOIN website_departments wd ON wd.id = COALESCE(cr.department_id, was.department_id)
     LEFT JOIN website_sessions wses ON wses.id = COALESCE(cr.session_id, was.session_id)
     LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(cr.semester_id, was.semester_id)
     LEFT JOIN website_classes wc ON wc.id = COALESCE(cr.class_id, was.class_id)
     LEFT JOIN website_sections wsec ON wsec.id = COALESCE(cr.section_id, was.section_id)
     WHERE cr.website_id = $1
       AND cr.is_active = TRUE
       AND (
         cr.created_by_teacher_id = $2
         OR EXISTS (
           SELECT 1 FROM website_teacher_academics wta
           WHERE wta.website_id = cr.website_id
             AND wta.teacher_id = $2
             AND (
               (cr.academic_subject_id IS NOT NULL AND wta.academic_subject_id = cr.academic_subject_id)
               OR (
                 wta.academic_subject_id IS NULL
                 AND (COALESCE(cr.subject_id, was.subject_id) IS NULL OR wta.subject_id = COALESCE(cr.subject_id, was.subject_id))
                 AND (wta.department_id IS NULL OR COALESCE(cr.department_id, was.department_id) IS NULL OR wta.department_id = COALESCE(cr.department_id, was.department_id))
                 AND (wta.session_id IS NULL OR COALESCE(cr.session_id, was.session_id) IS NULL OR wta.session_id = COALESCE(cr.session_id, was.session_id))
                 AND (wta.semester_id IS NULL OR COALESCE(cr.semester_id, was.semester_id) IS NULL OR wta.semester_id = COALESCE(cr.semester_id, was.semester_id))
                 AND (wta.class_id IS NULL OR COALESCE(cr.class_id, was.class_id) IS NULL OR wta.class_id = COALESCE(cr.class_id, was.class_id))
                 AND (wta.section_id IS NULL OR COALESCE(cr.section_id, was.section_id) IS NULL OR wta.section_id = COALESCE(cr.section_id, was.section_id))
               )
             )
         )
       )
     ORDER BY ws.name ASC NULLS LAST, cr.name ASC`,
    [websiteId, teacherId]
  );
  return res.rows || [];
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const teacher = await getTeacherSession(request);
    if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Teacher login required.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const classroomId = searchParams.get('classroomId');
    const courseId = searchParams.get('courseId');

    const params: any[] = [website.id, teacher.id];
    const conds = ['lc.website_id = $1', 'lc.teacher_id = $2'];
    if (classroomId && classroomId !== 'all') {
      params.push(Number(classroomId));
      conds.push(`lc.classroom_id = $${params.length}`);
    }
    if (courseId && courseId !== 'all') {
      params.push(Number(courseId));
      conds.push(`lc.course_id = $${params.length}`);
    }

    const [liveRes, classrooms, coursesRes, zoomSettings] = await Promise.all([
      queryDb(
        `SELECT lc.*,
                cr.name AS classroom_name,
                c.title AS course_title,
                c.slug AS course_slug,
                wd.name AS department_name,
                wses.name AS session_name,
                wsem.name AS semester_name,
                wc.name AS class_name
         FROM website_live_classes lc
         LEFT JOIN website_classrooms cr ON cr.id = lc.classroom_id
         LEFT JOIN website_courses c ON c.id = lc.course_id
         LEFT JOIN website_departments wd ON wd.id = lc.department_id
         LEFT JOIN website_sessions wses ON wses.id = lc.session_id
         LEFT JOIN website_semesters wsem ON wsem.id = lc.semester_id
         LEFT JOIN website_classes wc ON wc.id = lc.class_id
         WHERE ${conds.join(' AND ')}
         ORDER BY CASE WHEN lc.status = 'live' THEN 0 WHEN lc.status = 'scheduled' THEN 1 ELSE 2 END,
                  lc.start_time DESC NULLS LAST, lc.id DESC`,
        params
      ),
      fetchAssignedTeacherClassrooms(website.id, teacher.id),
      queryDb(
        `SELECT c.id, c.title, c.slug, s.name AS subject_name
         FROM website_courses c
         LEFT JOIN website_subjects s ON s.id = c.subject_id
         WHERE c.website_id = $1
           AND (
             c.instructor_id = $2
             OR EXISTS (SELECT 1 FROM website_course_instructors ci WHERE ci.course_id = c.id AND ci.website_id = c.website_id AND ci.teacher_id = $2)
           )
         ORDER BY c.title ASC`,
        [website.id, teacher.id]
      ),
      getMaskedZoomSettings(website.id),
    ]);

    return NextResponse.json({
      success: true,
      live_classes: liveRes.rows || [],
      classrooms,
      courses: coursesRes.rows || [],
      zoom: zoomSettings
        ? {
            is_active: Boolean(zoomSettings.is_active),
            is_verified: Boolean(zoomSettings.is_verified),
            account_name: zoomSettings.account_name,
          }
        : null,
    });
  } catch (err: any) {
    console.error('Teacher live-classes GET error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load live classes.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const teacher = await getTeacherSession(request);
    if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Teacher login required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const targetType = body.target_type === 'course' ? 'course' : 'classroom';
    const title = String(body.title || '').trim();
    const startTimeRaw = body.start_time;
    const durationMinutes = Math.min(480, Math.max(15, parseInt(String(body.duration_minutes || 45), 10) || 45));
    const meetingPassword = String(body.meeting_password || '').trim();
    const alsoPostTopic = body.also_post_to_classroom !== false;

    if (!title || !startTimeRaw) {
      return NextResponse.json({ success: false, error: 'Session title and start date/time are required.' }, { status: 400 });
    }
    const parsedStart = new Date(startTimeRaw);
    if (Number.isNaN(parsedStart.getTime())) {
      return NextResponse.json({ success: false, error: 'Valid start date/time is required.' }, { status: 400 });
    }

    let classroomId: number | null = null;
    let courseId: number | null = null;
    let academicSubjectId: number | null = null;
    let departmentId: number | null = null;
    let sessionId: number | null = null;
    let semesterId: number | null = null;
    let classId: number | null = null;
    let subjectId: number | null = null;
    let agendaText = String(body.agenda || '').trim();

    if (targetType === 'classroom') {
      classroomId = Number(body.classroom_id);
      if (!Number.isInteger(classroomId) || classroomId <= 0) {
        return NextResponse.json({ success: false, error: 'Valid classroom ID is required.' }, { status: 400 });
      }
      const clsAuth = await verifyTeacherClassroomAccess(request, context, 'edit', String(classroomId));
      if (clsAuth.error) {
        return NextResponse.json({ success: false, error: clsAuth.error }, { status: clsAuth.status || 403 });
      }
      const cr = clsAuth.classroom;
      academicSubjectId = cr.academic_subject_id || null;
      departmentId = cr.effective_department_id || cr.department_id || null;
      sessionId = cr.effective_session_id || cr.session_id || null;
      semesterId = cr.effective_semester_id || cr.semester_id || null;
      classId = cr.effective_class_id || cr.class_id || null;
      subjectId = cr.effective_subject_id || cr.subject_id || null;
      if (!agendaText) agendaText = `Live Classroom Session for ${cr.name}`;
    } else {
      courseId = Number(body.course_id);
      if (!Number.isInteger(courseId) || courseId <= 0) {
        return NextResponse.json({ success: false, error: 'Valid course ID is required.' }, { status: 400 });
      }
      const assigned = await isTeacherAssignedToCourse(website.id, teacher.id, courseId);
      if (!assigned) {
        return NextResponse.json({ success: false, error: 'Forbidden: You are not assigned to this course.' }, { status: 403 });
      }
      const crsRes = await queryDb(
        `SELECT id, title, academic_subject_id, department_id, session_id, semester_id, class_id, subject_id
         FROM website_courses WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [courseId, website.id]
      );
      if (crsRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Course not found.' }, { status: 404 });
      }
      const c = crsRes.rows[0];
      academicSubjectId = c.academic_subject_id || null;
      departmentId = c.department_id || null;
      sessionId = c.session_id || null;
      semesterId = c.semester_id || null;
      classId = c.class_id || null;
      subjectId = c.subject_id || null;
      if (!agendaText) agendaText = `Live Course Class for ${c.title}`;
    }

    const zoomMeeting = await createZoomMeetingForInstitution(website.id, {
      topic: title,
      startTime: parsedStart.toISOString(),
      durationMinutes,
      agenda: agendaText,
      password: meetingPassword || undefined,
    });

    const ins = await queryDb(
      `INSERT INTO website_live_classes (
         website_id, target_type, classroom_id, course_id, academic_subject_id,
         department_id, session_id, semester_id, class_id, teacher_id,
         title, provider, zoom_meeting_id, meeting_id, meeting_password,
         join_url, start_url, start_time, duration_minutes, status
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'zoom', $12, $13, $14, $15, $16, $17, $18, 'scheduled')
       RETURNING *`,
      [
        website.id,
        targetType,
        classroomId,
        courseId,
        academicSubjectId,
        departmentId,
        sessionId,
        semesterId,
        classId,
        teacher.id,
        title,
        zoomMeeting.zoomMeetingId,
        zoomMeeting.zoomMeetingId,
        zoomMeeting.password || null,
        zoomMeeting.joinUrl,
        zoomMeeting.startUrl,
        parsedStart.toISOString(),
        durationMinutes,
      ]
    );
    const liveClass = ins.rows[0];

    if (targetType === 'classroom' && classroomId && alsoPostTopic) {
      const links = JSON.stringify([
        { label: `Join Zoom Live Class (${durationMinutes} mins)`, url: zoomMeeting.joinUrl, type: 'zoom' },
      ]);
      await queryDb(
        `INSERT INTO website_classroom_topics (
           website_id, classroom_id, subject_id, topic_order, title, description, links, is_published, created_by_teacher_id
         ) VALUES ($1, $2, $3, 0, $4, $5, $6::jsonb, TRUE, $7)`,
        [
          website.id,
          classroomId,
          subjectId,
          `Live Zoom Class: ${title}`,
          `Scheduled for ${parsedStart.toLocaleString()} (${durationMinutes} mins)${
            zoomMeeting.password ? ` • Passcode: ${zoomMeeting.password}` : ''
          }`,
          links,
          teacher.id,
        ]
      ).catch(() => {});
    }

    await Promise.all([
      invalidateClassroomsCache(website.id),
      invalidateCoursesCache(website.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        live_class: liveClass,
        message: 'Zoom live class created and published to students/learners.',
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('Teacher live-classes POST error:', err);
    return NextResponse.json(
      {
        success: false,
        zoomNotConfigured: Boolean(err?.zoomNotConfigured),
        error: err?.message || 'Failed to schedule Zoom live class.',
      },
      { status: err?.zoomNotConfigured ? 400 : 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const teacher = await getTeacherSession(request);
    if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Teacher login required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid live class ID is required.' }, { status: 400 });
    }

    const allowedStatuses = ['scheduled', 'live', 'ended', 'cancelled'];
    const nextStatus = body.status && allowedStatuses.includes(body.status) ? body.status : null;

    const existingRes = await queryDb(
      `SELECT id, zoom_meeting_id, status FROM website_live_classes WHERE id = $1 AND website_id = $2 AND teacher_id = $3 LIMIT 1`,
      [id, website.id, teacher.id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Live class session not found.' }, { status: 404 });
    }
    if (nextStatus === 'ended' && existingRes.rows[0].zoom_meeting_id) {
      await endZoomMeetingForInstitution(website.id, existingRes.rows[0].zoom_meeting_id).catch(() => {});
    }

    const upd = await queryDb(
      `UPDATE website_live_classes
       SET status = COALESCE($1, status),
           title = COALESCE(NULLIF($2, ''), title),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND website_id = $4 AND teacher_id = $5
       RETURNING *`,
      [nextStatus, body.title ? String(body.title).trim() : '', id, website.id, teacher.id]
    );

    await Promise.all([
      invalidateClassroomsCache(website.id),
      invalidateCoursesCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      live_class: upd.rows[0],
      message: `Live class marked as ${upd.rows[0].status}.`,
    });
  } catch (err: any) {
    console.error('Teacher live-classes PUT error:', err);
    return NextResponse.json({ success: false, error: 'Failed to update live class.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }
    const teacher = await getTeacherSession(request);
    if (!teacher || (teacher.website_id && String(teacher.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Teacher login required.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid live class ID is required.' }, { status: 400 });
    }

    const del = await queryDb(
      `DELETE FROM website_live_classes WHERE id = $1 AND website_id = $2 AND teacher_id = $3 RETURNING id`,
      [id, website.id, teacher.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Live class not found.' }, { status: 404 });
    }

    await Promise.all([
      invalidateClassroomsCache(website.id),
      invalidateCoursesCache(website.id),
    ]);

    return NextResponse.json({ success: true, message: 'Live class removed.' });
  } catch (err: any) {
    console.error('Teacher live-classes DELETE error:', err);
    return NextResponse.json({ success: false, error: 'Failed to remove live class.' }, { status: 500 });
  }
}
