import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({ success: true, announcement: null, payload: { announcement: null } });
    }

    const announcement = await fetchNoticesCache(website.id, 'public-announcement', async () => {
      const noticeRes = await queryDb(
        `SELECT id, title AS name, description AS content, slug, drive_url, pdf_url, published_date, created_at
         FROM website_notices
         WHERE website_id = $1
           AND is_active = TRUE
           AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
           AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
         ORDER BY is_pinned DESC, published_date DESC, id DESC
         LIMIT 1`,
        [website.id]
      );
      return noticeRes.rows[0] || null;
    }, 90);

    return NextResponse.json({
      success: true,
      announcement,
      payload: { announcement },
    });
  } catch (error: any) {
    console.error('Error fetching announcement:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
