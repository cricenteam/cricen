import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchInstitutionCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters, sanitizeRowMediaUrls } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 50,
      defaultSort: 'asc',
      allowedOrderBy: {
        name: 'h.name',
        id: 'h.id',
        monthly_fee: 'h.monthly_fee',
        capacity: 'h.capacity',
        created_at: 'h.created_at',
      },
      defaultOrderByKey: 'name',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const filters = parsed.data;
    const { searchParams } = new URL(request.url);
    const type = (searchParams.get('type') || filters.category || '').trim().toLowerCase();

    // Public home route exposes ONLY non-PII aggregate capacity & hostel metadata.
    const cached = await fetchInstitutionCache(
      website.id,
      `public:hostels:tp=${type || 'all'}:${filters.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `WHERE h.website_id = $1 AND h.is_active = TRUE`;

        if (filters.id) {
          params.push(filters.id);
          whereSql += ` AND h.id = $${params.length}`;
        }
        if (type && type !== 'all') {
          params.push(type);
          whereSql += ` AND LOWER(COALESCE(h.gender, '')) = $${params.length}`;
        }
        if (filters.search) {
          params.push(`%${filters.search}%`);
          whereSql += ` AND (h.name ILIKE $${params.length} OR COALESCE(h.code, '') ILIKE $${params.length} OR COALESCE(h.location, '') ILIKE $${params.length} OR COALESCE(h.description, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total FROM website_hostels h ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, filters.limit, filters.offset];
        const result = await queryDb(
          `SELECT
            h.id,
            h.name,
            h.code,
            h.gender,
            h.gender AS type,
            h.provost_teacher_id,
            provost.name AS provost_name,
            provost.name AS warden_name,
            h.contact_number,
            COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
            h.email,
            COALESCE(h.email, provost.email) AS warden_email,
            h.location,
            h.location AS address,
            h.description,
            h.image,
            h.total_floors,
            h.monthly_fee,
            h.is_active,
            CASE WHEN h.is_active THEN 'active' ELSE 'inactive' END AS status,
            COUNT(DISTINCT r.id)::int AS total_room,
            COUNT(DISTINCT r.id)::int AS total_rooms,
            GREATEST(COUNT(DISTINCT s.id)::int, h.capacity)::int AS capacity,
            GREATEST(COUNT(DISTINCT s.id)::int, h.capacity)::int AS total_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS available_seats
          FROM website_hostels h
          LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
          LEFT JOIN website_hostel_rooms r ON r.hostel_id = h.id AND r.website_id = h.website_id AND r.is_active = TRUE
          LEFT JOIN website_hostel_seats s ON s.hostel_id = h.id AND s.website_id = h.website_id AND s.is_active = TRUE
          ${whereSql}
          GROUP BY h.id, provost.name, provost.phone, provost.number, provost.email
          ORDER BY ${filters.orderColSql} ${filters.orderDir}, h.id ${filters.orderDir}
          LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = (result.rows || []).map((r: any) => sanitizeRowMediaUrls(r, ['image']));
        return { rows, total };
      },
      120
    );

    const rows = Array.isArray(cached.rows) ? cached.rows : [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, filters, {
        hostels: rows,
        payload: { hostels: rows },
      })
    );
  } catch (error) {
    console.error('Error in home/hostels API:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch hostels.' }, { status: 500 });
  }
}
