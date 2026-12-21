import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchInstitutionCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const facilityType = (searchParams.get('facility_type') || '').trim().slice(0, 80);
    const parsed = PaginatedQuerySchema.safeParse({
      limit: searchParams.get('limit') ?? 50,
      offset: searchParams.get('offset'),
      sort: searchParams.get('sort') ?? 'asc',
      search: searchParams.get('search'),
    });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
    }
    const { limit, offset, sort, search } = parsed.data;
    const orderDir = sort === 'desc' ? 'DESC' : 'ASC';

    const cached = await fetchInstitutionCache(
      website.id,
      `public:facilities:ft=${facilityType.toLowerCase() || 'all'}:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `FROM website_facilities WHERE website_id = $1 AND is_active = TRUE`;
        if (facilityType && facilityType !== 'all') {
          params.push(facilityType);
          whereSql += ` AND facility_type = $${params.length}`;
        }
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (title ILIKE $${params.length} OR COALESCE(description, '') ILIKE $${params.length} OR COALESCE(facility_type, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const result = await queryDb(
          `SELECT id, title, facility_type, description, image, image_id, icon, order_no, created_at, updated_at
           ${whereSql}
           ORDER BY order_no ${orderDir}, id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (result.rows || []).map((r: any) => ({
          ...r,
          image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
        }));
        return { rows, total };
      },
      180
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      facilities: data,
      payload: { facilities: data },
    });
  } catch (err) {
    console.error('Error fetching public facilities:', err);
    return NextResponse.json({ success: false, error: 'Failed to load facilities.' }, { status: 500 });
  }
}
