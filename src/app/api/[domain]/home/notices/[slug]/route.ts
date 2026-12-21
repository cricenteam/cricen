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
      return NextResponse.json({ success: false, error: 'Notices module is not enabled.' }, { status: 404 });
    }

    const { slug } = await context.params;
    if (!slug) {
      return NextResponse.json({ success: false, error: 'Notice identifier required' }, { status: 400 });
    }

    const notice = await fetchNoticesCache(website.id, `public-detail:${String(slug).toLowerCase()}`, async () => {
      const result = await queryDb(
        `SELECT id, website_id, title, slug, pdf_url, pdf_id, file_name, file_size, drive_url,
                COALESCE(pdf_url, drive_url) AS file_url,
                description, target_audience, is_pinned, published_date, expiry_date, views_count,
                is_active, created_at, updated_at
         FROM website_notices
         WHERE website_id = $1
           AND (LOWER(slug) = LOWER($2) OR id::text = $2)
           AND is_active = TRUE
           AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
           AND ${PUBLIC_ALLOWED_AUDIENCES}
         LIMIT 1`,
        [website.id, slug]
      );
      return result.rows[0] || null;
    }, 60);

    if (!notice) {
      return NextResponse.json({ success: false, error: 'Notice not found or expired.' }, { status: 404 });
    }

    queryDb(`UPDATE website_notices SET views_count = COALESCE(views_count, 0) + 1 WHERE id = $1`, [notice.id]).catch(() => {});

    return NextResponse.json({
      success: true,
      notice,
      payload: { notice },
    });
  } catch (error: any) {
    console.error('Error fetching notice detail:', error);
    return NextResponse.json({ success: false, error: 'Failed to load notice.' }, { status: 500 });
  }
}
