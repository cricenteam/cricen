import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { username } = await context.params;
        if (!username) {
            return NextResponse.json({ success: false, error: 'Teacher identifier required' }, { status: 400 });
        }
        const teacherRes = await queryDb(`SELECT t.id,
              t.website_id,
              t.name,
              t.email,
              t.number,
              t.emergency_contact,
              t.gender,
              t.blood_group,
              t.date_of_birth,
              t.religion,
              t.address,
              t.permanent_address,
              t.joining_date,
              t.photo_url,
              t.photo_url AS image,
              t.designation_id,
              des.title AS designation_title,
              des.title AS designation,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_teachers t
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
       WHERE t.website_id = $1
         AND (t.id::text = $2 OR LOWER(split_part(t.email, '@', 1)) = LOWER($2) OR LOWER(t.email) = LOWER($2))
       LIMIT 1`, [website.id, username]);
        if (teacherRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher profile not found' }, { status: 404 });
        }
        const teacher = teacherRes.rows[0];
        const qualRes = await queryDb(`SELECT id, degree, institute, board, passing_year, result
       FROM website_teacher_qualifications
       WHERE website_id = $1 AND teacher_id = $2
       ORDER BY passing_year DESC NULLS LAST, id ASC`, [website.id, teacher.id]);
        const subjRes = await queryDb(`SELECT DISTINCT s.id, s.name, s.code
       FROM website_teacher_academics wta
       JOIN website_subjects s ON s.id = wta.subject_id AND s.website_id = wta.website_id
       WHERE wta.website_id = $1 AND wta.teacher_id = $2 AND wta.subject_id IS NOT NULL
       ORDER BY s.name ASC`, [website.id, teacher.id]);
        const fullTeacher = {
            ...teacher,
            qualifications: qualRes.rows,
            subjects: subjRes.rows,
        };
        return NextResponse.json({
            success: true,
            teacher: fullTeacher,
            payload: { teacher: fullTeacher },
            paylod: { teacher: fullTeacher },
        });
    }
    catch (error: any) {
        console.error('Error fetching teacher profile:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
