import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';

const PUBLIC_ALLOWED_AUDIENCES = `LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')`;

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({ success: true, notices: [], payload: { notices: [] }, total: 0 });
    }

    const { searchParams } = new URL(request.url);
    const limitParam = searchParams.get('limit');
    const isHome = searchParams.get('home') === 'true';
    const audience = searchParams.get('audience')?.trim() || '';
    const search = searchParams.get('search')?.trim() || '';

    const parsedLimit =
      limitParam && !isNaN(parseInt(limitParam, 10))
        ? Math.min(100, Math.max(1, parseInt(limitParam, 10)))
        : isHome
        ? 6
        : null;

    const cacheKey = `public:h=${isHome ? 1 : 0}:lim=${parsedLimit || 'all'}:aud=${audience.toLowerCase() || 'all'}:q=${search.toLowerCase()}`;
    const notices = await fetchNoticesCache(website.id, cacheKey, async () => {
      const params: any[] = [website.id];
      let sql = `
        SELECT id, website_id, title, slug, pdf_url, pdf_id, file_name, file_size, drive_url,
               COALESCE(pdf_url, drive_url) AS file_url,
               description, target_audience, is_pinned, published_date, expiry_date, views_count,
               is_active, created_at, updated_at
        FROM website_notices
        WHERE website_id = $1
          AND is_active = TRUE
          AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
          AND ${PUBLIC_ALLOWED_AUDIENCES}
      `;

      if (audience && audience.toLowerCase() !== 'all') {
        params.push(audience);
        sql += ` AND LOWER(COALESCE(target_audience, 'all')) = LOWER($${params.length})`;
      }
      if (search) {
        params.push(`%${search}%`);
        sql += ` AND (title ILIKE $${params.length} OR slug ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length})`;
      }

      sql += ` ORDER BY is_pinned DESC, published_date DESC, id DESC`;
      if (parsedLimit) {
        params.push(parsedLimit);
        sql += ` LIMIT $${params.length}`;
      }

      const result = await queryDb(sql, params);
      return result.rows;
    });

    return NextResponse.json({
      success: true,
      notices,
      payload: { notices },
      total: notices.length,
    });
  } catch (error: any) {
    console.error('Error fetching public notices:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
