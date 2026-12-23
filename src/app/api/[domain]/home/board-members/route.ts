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
        sort_order: 'sort_order',
        order_no: 'sort_order',
        name: 'name',
        designation: 'designation',
        created_at: 'created_at',
        id: 'id',
      },
      defaultOrderByKey: 'sort_order',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const cached = await fetchInstitutionCache(
      website.id,
      `public:board-members:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const filterConds: string[] = [];

        if (f.id) {
          params.push(f.id);
          filterConds.push(`id = $${params.length}`);
        }
        if (f.category) {
          params.push(f.category);
          filterConds.push(`LOWER(COALESCE(designation, '')) = LOWER($${params.length})`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          filterConds.push(`(COALESCE(full_name, name, '') ILIKE $${params.length} OR COALESCE(designation, '') ILIKE $${params.length} OR COALESCE(organization, '') ILIKE $${params.length} OR COALESCE(bio, '') ILIKE $${params.length})`);
        }

        const extraWhere = filterConds.length ? `WHERE ${filterConds.join(' AND ')}` : '';
        const unionCte = `
          WITH merged_board AS (
            SELECT b.id,
                   b.website_id,
                   b.teacher_id,
                   COALESCE(NULLIF(b.full_name, ''), t.name) AS full_name,
                   COALESCE(NULLIF(b.full_name, ''), t.name) AS name,
                   b.designation,
                   b.designation AS title,
                   b.organization,
                   COALESCE(NULLIF(b.email, ''), t.email) AS email,
                   COALESCE(NULLIF(b.phone, ''), t.phone, t.number) AS phone,
                   b.bio,
                   COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS photo_url,
                   COALESCE(NULLIF(b.photo_url, ''), t.photo_url) AS image,
                   b.sort_order,
                   b.is_active,
                   b.created_at,
                   b.updated_at,
                   CASE WHEN t.id IS NOT NULL THEN COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) ELSE NULL END AS teacher_username,
                   des.title AS teacher_designation
            FROM website_institution_board b
            LEFT JOIN website_teachers t ON t.id = b.teacher_id AND t.website_id = b.website_id AND t.is_active = TRUE
            LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
            WHERE b.website_id = $1 AND b.is_active = TRUE
            UNION ALL
            SELECT (bm.id + 1000000) AS id,
                   bm.website_id,
                   NULL::bigint AS teacher_id,
                   bm.name AS full_name,
                   bm.name AS name,
                   COALESCE(NULLIF(bm.designation, ''), bm.title) AS designation,
                   COALESCE(NULLIF(bm.title, ''), bm.designation) AS title,
                   NULL::text AS organization,
                   NULL::text AS email,
                   NULL::text AS phone,
                   bm.bio,
                   bm.image AS photo_url,
                   bm.image AS image,
                   COALESCE(bm.order_no, 0) AS sort_order,
                   bm.is_active,
                   bm.created_at,
                   bm.updated_at,
                   NULL::text AS teacher_username,
                   NULL::text AS teacher_designation
            FROM website_board_members bm
            WHERE bm.website_id = $1 AND bm.is_active = TRUE
              AND NOT EXISTS (
                SELECT 1 FROM website_institution_board ib
                WHERE ib.website_id = bm.website_id AND ib.is_active = TRUE
                  AND LOWER(COALESCE(ib.full_name, '')) = LOWER(COALESCE(bm.name, ''))
              )
          )
        `;

        const countRes = await queryDb(`${unionCte} SELECT COUNT(*)::int AS total FROM merged_board ${extraWhere}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const rowsRes = await queryDb(
          `${unionCte}
           SELECT * FROM merged_board
           ${extraWhere}
           ORDER BY ${f.orderColSql} ${f.orderDir}, id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );

        const rows = (rowsRes.rows || []).map((r: any) => sanitizeRowMediaUrls(r, ['photo_url', 'image']));
        return { rows, total };
      },
      120
    );

    const rows = cached.rows || [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, f, {
        board_members: rows,
        payload: { board_members: rows },
      })
    );
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/home/board-members:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch board members.' }, { status: 500 });
  }
}
