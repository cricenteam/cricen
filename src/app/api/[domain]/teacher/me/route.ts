import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession, requireTeacher } from 'src/lib/middleware/teacher';
import { getAcademicHeadScope } from 'src/lib/academic/academicHeadScope';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const session = await getTeacherSession(request);
        if (!session || !session.id) {
            return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
        }
        const teacherRes = await queryDb(`SELECT wt.id, wt.website_id, wt.designation_id, wt.name, wt.email, wt.number,
              wt.emergency_contact, wt.gender, wt.blood_group, wt.date_of_birth, wt.religion,
              wt.address, wt.permanent_address, wt.joining_date, wt.salary, wt.photo_url,
              wt.photo_id, wt.is_active, wt.is_registered, wt.created_at, wt.updated_at,
              wd.title AS designation_title, wd.display_order AS designation_order,
              (
                SELECT dept.name
                FROM website_teacher_academics wta
                JOIN website_departments dept ON dept.id = wta.department_id
                WHERE wta.website_id = wt.website_id AND wta.teacher_id = wt.id
                ORDER BY wta.is_primary DESC, wta.id ASC
                LIMIT 1
              ) AS department_name
       FROM website_teachers wt
       LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id
       WHERE wt.id = $1 AND wt.website_id = $2
       LIMIT 1`, [session.id, website.id]);
        if (teacherRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher profile not found.' }, { status: 404 });
        }
        const teacher = teacherRes.rows[0];
        const [statsRes, qualRes, acadRes, headScope] = await Promise.all([
            queryDb(`SELECT 
           (SELECT COUNT(*)::int FROM website_teacher_academics WHERE website_id = $1 AND teacher_id = $2 AND subject_id IS NOT NULL) AS subjects_count,
           (SELECT COUNT(*)::int FROM website_routines wr
            JOIN website_academic_subject was ON was.id = wr.academic_subject_id
            WHERE wr.website_id = $1 AND (
              wr.teacher_id = $2 OR (
                wr.teacher_id IS NULL AND EXISTS (
                  SELECT 1 FROM website_teacher_academics wta
                  WHERE wta.website_id = wr.website_id
                    AND wta.teacher_id = $2
                    AND (
                      wta.academic_subject_id = was.id
                      OR (
                        wta.subject_id = was.subject_id
                        AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                        AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                        AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                        AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                      )
                    )
                )
              )
            )) AS periods_count,
           (SELECT COUNT(*)::int FROM website_teacher_attendance WHERE website_id = $1 AND teacher_id = $2 AND status = 'present') AS days_present`, [website.id, teacher.id]),
            queryDb(`SELECT id, degree, institute, board, passing_year, result, certificate_url
         FROM website_teacher_qualifications
         WHERE website_id = $1 AND teacher_id = $2
         ORDER BY passing_year DESC NULLS LAST`, [website.id, teacher.id]),
            queryDb(`SELECT wta.*, wd.name AS department_name, wses.name AS session_name, wc.name AS class_name, wsec.name AS section_name, ws.name AS subject_name, ws.code AS subject_code
         FROM website_teacher_academics wta
         LEFT JOIN website_departments wd ON wd.id = wta.department_id
         LEFT JOIN website_sessions wses ON wses.id = wta.session_id
         LEFT JOIN website_classes wc ON wc.id = wta.class_id
         LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
         LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
         WHERE wta.website_id = $1 AND wta.teacher_id = $2
         ORDER BY wta.is_primary DESC, ws.name ASC NULLS LAST`, [website.id, teacher.id]),
            getAcademicHeadScope(website.id, teacher.id).catch(() => null),
        ]);
        const stats = statsRes.rows[0] || {};
        teacher.qualifications = qualRes.rows || [];
        teacher.academics = acadRes.rows || [];
        teacher.stats = stats;
        teacher.designation = teacher.designation_title || 'Faculty Member';
        return NextResponse.json({
            success: true,
            teacher,
            isAcademicHead: Boolean(headScope?.isAcademicHead),
            academicHeadScope: headScope,
            payload: {
                teacher,
                stats,
                isAcademicHead: Boolean(headScope?.isAcademicHead),
                academicHeadScope: headScope,
            },
            paylod: {
                teacher,
                stats,
                isAcademicHead: Boolean(headScope?.isAcademicHead),
                academicHeadScope: headScope,
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching teacher profile /api/[domain]/teacher/me:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error fetching teacher profile.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const auth = await requireTeacher(request);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const teacherId = auth.teacher.id;
        const body = await request.json().catch(() => ({}));
        const { name, number, emergency_contact, blood_group, religion, address, permanent_address, photo_url, photo_id, } = body;
        const updateRes = await queryDb(`UPDATE website_teachers
       SET name = COALESCE($1, name),
           number = COALESCE($2, number),
           emergency_contact = COALESCE($3, emergency_contact),
           blood_group = COALESCE($4, blood_group),
           religion = COALESCE($5, religion),
           address = COALESCE($6, address),
           permanent_address = COALESCE($7, permanent_address),
           photo_url = COALESCE($8, photo_url),
           photo_id = COALESCE($9, photo_id),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND website_id = $11
       RETURNING id, name, email, number, address, photo_url`, [
            name?.trim() || null,
            number?.trim() || null,
            emergency_contact?.trim() || null,
            blood_group?.trim() || null,
            religion?.trim() || null,
            address?.trim() || null,
            permanent_address?.trim() || null,
            photo_url?.trim() || null,
            photo_id?.trim() || null,
            teacherId,
            website.id,
        ]);
        return NextResponse.json({
            success: true,
            teacher: updateRes.rows[0],
            message: 'Profile updated successfully.',
        });
    }
    catch (error: any) {
        console.error('Error updating teacher profile:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error updating profile.' }, { status: 500 });
    }
}
