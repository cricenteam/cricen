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
      return NextResponse.json({ success: true, clubs: [], payload: { clubs: [] }, total: 0 });
    }

    const clubs = await fetchClubsCache(website.id, 'public:list', async () => {
      const result = await queryDb(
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
                COALESCE((SELECT COUNT(*) FROM website_student_club_members scm WHERE scm.club_id = c.id AND scm.status = 'active'), 0)::int AS member_count,
                COALESCE((SELECT COUNT(*) FROM website_club_news cn WHERE cn.club_id = c.id AND cn.is_published = TRUE), 0)::int AS news_count,
                COALESCE((SELECT COUNT(*) FROM website_club_notices cno WHERE cno.club_id = c.id AND cno.is_active = TRUE), 0)::int AS notices_count
         FROM website_clubs c
         LEFT JOIN website_teachers t ON t.id = c.moderator_teacher_id
         WHERE c.website_id = $1 AND c.is_active = TRUE
         ORDER BY c.name ASC`,
        [website.id]
      );
      return result.rows;
    });

    return NextResponse.json({
      success: true,
      clubs,
      payload: { clubs },
      total: clubs.length,
    });
  } catch (error: any) {
    console.error('Error fetching public clubs:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
