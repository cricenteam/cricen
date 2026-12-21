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
      return NextResponse.json({ success: true, clubNews: [], payload: { clubNews: [] }, total: 0 });
    }

    const { searchParams } = new URL(request.url);
    const clubId = searchParams.get('club_id') || '';
    const limitParam = searchParams.get('limit');
    const parsedLimit = limitParam && !isNaN(parseInt(limitParam, 10)) ? Math.min(100, Math.max(1, parseInt(limitParam, 10))) : 50;

    const clubNews = await fetchClubsCache(website.id, `public-news:c=${clubId || 'all'}:lim=${parsedLimit}`, async () => {
      const params: any[] = [website.id];
      let sql = `
        SELECT cn.id,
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
      `;
      if (clubId) {
        params.push(clubId);
        sql += ` AND cn.club_id = $${params.length}`;
      }
      params.push(parsedLimit);
      sql += ` ORDER BY cn.published_date DESC, cn.id DESC LIMIT $${params.length}`;
      const res = await queryDb(sql, params);
      return res.rows;
    });

    return NextResponse.json({
      success: true,
      clubNews,
      payload: { clubNews },
      total: clubNews.length,
    });
  } catch (error: any) {
    console.error('Error fetching club news:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
