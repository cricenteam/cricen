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
      return NextResponse.json({ success: false, error: 'Article identifier required' }, { status: 400 });
    }

    const clubNews = await fetchClubsCache(website.id, `public-news-detail:${String(slug).toLowerCase()}`, async () => {
      const res = await queryDb(
        `SELECT cn.id,
                cn.club_id,
                cn.title,
                cn.slug,
                cn.summary,
                cn.content,
                cn.image_url,
                cn.image_url AS image,
                cn.published_date,
                cn.is_published,
                cn.created_at,
                c.name AS club_name,
                COALESCE(NULLIF(c.slug, ''), LOWER(REGEXP_REPLACE(c.name, '[^a-zA-Z0-9]+', '-', 'g'))) AS club_slug,
                c.category AS category
         FROM website_club_news cn
         JOIN website_clubs c ON c.id = cn.club_id AND c.website_id = cn.website_id
         WHERE cn.website_id = $1
           AND cn.is_published = TRUE
           AND c.is_active = TRUE
           AND (LOWER(cn.slug) = LOWER($2) OR cn.id::text = $2)
         LIMIT 1`,
        [website.id, slug]
      );
      return res.rows[0] || null;
    });

    if (!clubNews) {
      return NextResponse.json({ success: false, error: 'Club article not found' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      clubNews,
      payload: { clubNews },
    });
  } catch (error: any) {
    console.error('Error fetching club news detail:', error);
    return NextResponse.json({ success: false, error: 'Failed to load club news.' }, { status: 500 });
  }
}
