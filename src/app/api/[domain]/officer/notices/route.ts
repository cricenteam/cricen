import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({ success: false, error: 'Notices module is not enabled.' }, { status: 403 });
    }

    const session = await getOfficerSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please sign in.' }, { status: 401 });
    }
    const offWebsiteId = session.website_id || session.websiteId || session.officer?.website_id;
    if (offWebsiteId && String(offWebsiteId) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const canManage = {
      canView: hasOfficerModulePermission(session, 'notices', 'view'),
      canCreate: hasOfficerModulePermission(session, 'notices', 'create'),
      canEdit: hasOfficerModulePermission(session, 'notices', 'edit'),
      canDelete: hasOfficerModulePermission(session, 'notices', 'delete'),
    };

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    const cacheKey = `officer:mgr=${canManage.canView ? 1 : 0}:q=${search.toLowerCase()}`;
    const notices = await fetchNoticesCache(website.id, cacheKey, async () => {
      const params: any[] = [website.id];
      let sql = `
        SELECT n.*,
               COALESCE(n.pdf_url, n.drive_url) AS file_url,
               wd.name AS department_name,
               wses.name AS session_name,
               wc.name AS class_name,
               wsec.name AS section_name
        FROM website_notices n
        LEFT JOIN website_departments wd ON wd.id = n.department_id
        LEFT JOIN website_sessions wses ON wses.id = n.session_id
        LEFT JOIN website_classes wc ON wc.id = n.class_id
        LEFT JOIN website_sections wsec ON wsec.id = n.section_id
        WHERE n.website_id = $1
          AND n.is_active = TRUE
          AND (n.expiry_date IS NULL OR n.expiry_date >= CURRENT_DATE)
      `;
      if (!canManage.canView) {
        sql += ` AND LOWER(COALESCE(n.target_audience, 'all')) IN ('all', 'public', 'officers', 'officer', 'staff')`;
      }
      if (search) {
        params.push(`%${search}%`);
        sql += ` AND (n.title ILIKE $${params.length} OR COALESCE(n.description, '') ILIKE $${params.length})`;
      }
      sql += ` ORDER BY n.is_pinned DESC, n.published_date DESC, n.id DESC`;

      const res = await queryDb(sql, params);
      return res.rows;
    });

    return NextResponse.json({
      success: true,
      notices,
      canManage,
      academicConfig,
      total: notices.length,
    });
  } catch (error: any) {
    console.error('Error fetching officer notices:', error);
    return NextResponse.json({ success: false, error: 'Failed to load notices.' }, { status: 500 });
  }
}
