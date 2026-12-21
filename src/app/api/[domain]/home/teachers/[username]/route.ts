import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchTeachersListCache } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { username } = await context.params;
    const rawKey = username ? decodeURIComponent(String(username)).trim().toLowerCase() : '';
    if (!rawKey) {
      return NextResponse.json({ success: false, error: 'Teacher identifier required.' }, { status: 400 });
    }

    const fullTeacher = await fetchTeachersListCache(
      website.id,
      `public:detail:${rawKey}`,
      async () => {
        const teacherRes = await queryDb(
          `SELECT t.id,
                  t.website_id,
                  t.name,
                  t.email,
                  t.number,
                  t.gender,
                  t.blood_group,
                  t.joining_date,
                  t.photo_url,
                  t.photo_url AS image,
                  t.designation_id,
                  des.title AS designation_title,
                  des.title AS designation,
                  COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username
           FROM website_teachers t
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           WHERE t.website_id = $1
             AND t.is_active = TRUE
             AND (
               LOWER(COALESCE(NULLIF(t.username, ''), '')) = $2
               OR t.id::text = $2
               OR LOWER(split_part(t.email, '@', 1)) = $2
               OR LOWER(t.email) = $2
             )
           LIMIT 1`,
          [website.id, rawKey]
        );
        if (teacherRes.rows.length === 0) return null;
        const teacher = teacherRes.rows[0];

        const [qualRes, subjRes] = await Promise.all([
          queryDb(
            `SELECT id, degree, institute, board, passing_year, result
             FROM website_teacher_qualifications
             WHERE website_id = $1 AND teacher_id = $2
             ORDER BY passing_year DESC NULLS LAST, id ASC`,
            [website.id, teacher.id]
          ),
          queryDb(
            `SELECT DISTINCT s.id, s.name, s.code
             FROM website_teacher_academics wta
             JOIN website_subjects s ON s.id = wta.subject_id AND s.website_id = wta.website_id
             WHERE wta.website_id = $1 AND wta.teacher_id = $2 AND wta.subject_id IS NOT NULL
             ORDER BY s.name ASC`,
            [website.id, teacher.id]
          ),
        ]);

        return {
          ...teacher,
          photo_url: teacher.photo_url ? sanitizeSafeUrl(teacher.photo_url, '', { allowDataImage: true }) : null,
          image: teacher.image ? sanitizeSafeUrl(teacher.image, '', { allowDataImage: true }) : null,
          qualifications: qualRes.rows || [],
          subjects: subjRes.rows || [],
        };
      },
      120
    );

    if (!fullTeacher) {
      return NextResponse.json({ success: false, error: 'Teacher profile not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: [fullTeacher],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      teacher: fullTeacher,
      payload: { teacher: fullTeacher },
    });
  } catch (err) {
    console.error('Error fetching teacher profile:', err);
    return NextResponse.json({ success: false, error: 'Failed to load teacher profile.' }, { status: 500 });
  }
}
