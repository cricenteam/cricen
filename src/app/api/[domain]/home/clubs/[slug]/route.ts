import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { fetchClubsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const hasAllowance = (await hasTenantModuleAllowance(website, 'clubs')) || (await hasTenantModuleAllowance(website, 'club'));
    if (!hasAllowance) {
      return NextResponse.json({ success: false, error: 'Clubs module is not enabled.' }, { status: 404 });
    }

    const { slug } = await context.params;
    if (!slug) {
      return NextResponse.json({ success: false, error: 'Club identifier required' }, { status: 400 });
    }

    const data = await fetchClubsCache(website.id, `public-detail:${String(slug).toLowerCase()}`, async () => {
      const clubRes = await queryDb(
        `SELECT c.id,
                c.website_id,
                c.name,
                COALESCE(NULLIF(c.slug, ''), LOWER(REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) AS slug,
                c.motto,
                c.category,
                c.description,
                c.logo_url,
                c.logo_url AS image,
                c.moderator_teacher_id,
                c.is_active,
                c.created_at,
                c.updated_at,
                t.name AS moderator_teacher_name,
                t.email AS moderator_teacher_email,
                t.photo_url AS moderator_photo_url,
                des.title AS moderator_designation,
                COALESCE((SELECT COUNT(*) FROM website_student_club_members scm WHERE scm.club_id = c.id AND scm.status = 'active'), 0)::int AS member_count
         FROM website_clubs c
         LEFT JOIN website_teachers t ON t.id = c.moderator_teacher_id
         LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
         WHERE c.website_id = $1
           AND c.is_active = TRUE
           AND (
             c.id::text = $2
             OR LOWER(COALESCE(c.slug, '')) = LOWER($2)
             OR LOWER(c.name) = LOWER($2)
             OR LOWER(TRIM(BOTH '-' FROM REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) = LOWER($2)
           )
         LIMIT 1`,
        [website.id, slug]
      );
      if (clubRes.rows.length === 0) return null;

      const club = clubRes.rows[0];
      const [execsRes, noticesRes, newsRes] = await Promise.all([
        queryDb(
          `SELECT scm.id,
                  scm.role,
                  scm.joined_date,
                  s.registration_no,
                  COALESCE(si.name, si.data->>'name') AS student_name,
                  cl.name AS class_name,
                  dept.name AS department_name
           FROM website_student_club_members scm
           JOIN website_students s ON s.id = scm.student_id AND s.website_id = scm.website_id
           LEFT JOIN website_student_info si ON si.student_id = s.id
           LEFT JOIN website_classes cl ON cl.id = s.class_id
           LEFT JOIN website_departments dept ON dept.id = s.department_id
           WHERE scm.website_id = $1 AND scm.club_id = $2 AND scm.status = 'active'
           ORDER BY CASE scm.role
                      WHEN 'president' THEN 1
                      WHEN 'vice_president' THEN 2
                      WHEN 'general_secretary' THEN 3
                      WHEN 'secretary' THEN 4
                      WHEN 'treasurer' THEN 5
                      WHEN 'executive' THEN 6
                      ELSE 7
                    END ASC, scm.joined_date ASC`,
          [website.id, club.id]
        ),
        queryDb(
          `SELECT id, title, slug, description, attachment_url, published_date, created_at
           FROM website_club_notices
           WHERE website_id = $1 AND club_id = $2 AND is_active = TRUE
           ORDER BY published_date DESC, id DESC
           LIMIT 20`,
          [website.id, club.id]
        ),
        queryDb(
          `SELECT id, title, slug, summary, content, image_url, image_url AS image, published_date, created_at
           FROM website_club_news
           WHERE website_id = $1 AND club_id = $2 AND is_published = TRUE
           ORDER BY published_date DESC, id DESC
           LIMIT 20`,
          [website.id, club.id]
        ),
      ]);

      const fullClub = {
        ...club,
        executives: execsRes.rows,
        notices: noticesRes.rows,
        news: newsRes.rows,
      };
      return { club: fullClub, executives: execsRes.rows, notices: noticesRes.rows, news: newsRes.rows };
    });

    if (!data) {
      return NextResponse.json({ success: false, error: 'Club not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      club: data.club,
      payload: data,
    });
  } catch (error: any) {
    console.error('Error fetching club detail:', error);
    return NextResponse.json({ success: false, error: 'Failed to load club details.' }, { status: 500 });
  }
}
