import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters, sanitizeRowMediaUrls } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 10,
      defaultSort: 'desc',
      allowedOrderBy: { published_date: 'published_date', id: 'id' },
      defaultOrderByKey: 'published_date',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const cached = await fetchWithCache(
      `website:${website.id}:public:summary:${f.cacheKeySuffix}`,
      async () => {
        const [noticesRes, eventsRes, admissionsRes] = await Promise.all([
          queryDb(
            `SELECT id, title, slug, published_date, is_pinned
             FROM website_notices
             WHERE website_id = $1 AND is_active = TRUE
               AND (expiry_date IS NULL OR expiry_date >= CURRENT_DATE)
               AND LOWER(COALESCE(target_audience, 'all')) IN ('all', 'public', 'parents', 'students', 'student')
             ORDER BY is_pinned DESC, published_date DESC, id DESC
             LIMIT $2`,
            [website.id, Math.min(20, f.limit)]
          ).catch(() => ({ rows: [] as any[] })),
          queryDb(
            `SELECT id, title, slug, event_date, location, image
             FROM website_events
             WHERE website_id = $1 AND is_active = TRUE
             ORDER BY event_date DESC NULLS LAST, id DESC
             LIMIT $2`,
            [website.id, Math.min(20, f.limit)]
          ).catch(() => ({ rows: [] as any[] })),
          queryDb(
            `SELECT id, title, status, start_date, end_date
             FROM website_admissions
             WHERE website_id = $1 AND is_published = TRUE AND status IN ('open', 'upcoming')
             ORDER BY (status = 'open') DESC, end_date ASC NULLS LAST
             LIMIT 10`,
            [website.id]
          ).catch(() => ({ rows: [] as any[] })),
        ]);

        const institution = sanitizeRowMediaUrls(
          {
            id: website.id,
            name: website.name,
            slug: website.slug,
            domain: website.domain || website.subdomain || website.slug,
            institution_type: website.institution_type || 'School',
            logo: website.logo || null,
            contact_email: website.contact_email || null,
            contact_phone: website.contact_phone || null,
            address: website.address || null,
            primary_color: website.primary_color || '#1e40af',
            secondary_color: website.secondary_color || '#0f172a',
            is_available_student_panel: website.is_available_student_panel !== false,
            is_available_teacher_panel: website.is_available_teacher_panel !== false,
            is_available_admin_panel: website.is_available_admin_panel !== false,
            is_available_officer_panel: website.is_available_officer_panel !== false,
            is_available_applicant_panel: website.is_available_applicant_panel !== false,
            is_available_learner_panel: website.is_available_learner_panel !== false,
            is_course_allowed: Boolean(website.is_course_allowed),
          },
          ['logo']
        );

        const summaryItems = [
          {
            id: website.id,
            institution,
            notices: noticesRes.rows || [],
            events: (eventsRes.rows || []).map((e: any) => sanitizeRowMediaUrls(e, ['image'])),
            admissions: admissionsRes.rows || [],
          },
        ];

        return summaryItems;
      },
      90
    );

    return NextResponse.json(
      buildHomeListResponse(cached, cached.length, f, {
        institution: cached[0]?.institution || null,
        notices: cached[0]?.notices || [],
        events: cached[0]?.events || [],
        admissions: cached[0]?.admissions || [],
      })
    );
  } catch (err) {
    console.error('GET /api/[domain]/home/public error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load public institution summary.' }, { status: 500 });
  }
}
