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

    const { searchParams } = new URL(request.url);
    const includeInactive = searchParams.get('history') === 'true';

    const parsed = parseHomeFilters(request, {
      defaultLimit: 10,
      defaultSort: 'desc',
      allowedOrderBy: {
        start_date: 'h.start_date',
        id: 'h.id',
        title: 'h.title',
        name: 't.name',
        created_at: 'h.created_at',
      },
      defaultOrderByKey: 'start_date',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const cached = await fetchInstitutionCache(
      website.id,
      `public:institution-heads:hist=${includeInactive ? 1 : 0}:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const conds: string[] = ['h.website_id = $1', 't.is_active = TRUE'];

        if (!includeInactive) {
          conds.push(`h.is_active = TRUE`);
        }
        if (f.id) {
          params.push(f.id);
          conds.push(`h.id = $${params.length}`);
        }
        if (f.slug) {
          params.push(f.slug);
          conds.push(`(LOWER(COALESCE(t.username, '')) = $${params.length} OR LOWER(split_part(t.email, '@', 1)) = $${params.length} OR t.id::text = $${params.length})`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          conds.push(`(t.name ILIKE $${params.length} OR h.title ILIKE $${params.length} OR COALESCE(h.message, '') ILIKE $${params.length})`);
        }
        if (f.fromDate) {
          params.push(f.fromDate);
          conds.push(`h.start_date >= $${params.length}::date`);
        }
        if (f.toDate) {
          params.push(f.toDate);
          conds.push(`h.end_date <= $${params.length}::date`);
        }

        const whereSql = `
          FROM website_institution_heads h
          JOIN website_teachers t ON t.id = h.teacher_id AND t.website_id = h.website_id
          LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
          WHERE ${conds.join(' AND ')}
        `;

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const rowsRes = await queryDb(
          `SELECT h.id,
                  h.website_id,
                  h.teacher_id,
                  h.title,
                  h.message,
                  h.start_date,
                  h.end_date,
                  h.is_active,
                  h.created_at,
                  h.updated_at,
                  t.name,
                  t.name AS full_name,
                  t.email,
                  COALESCE(t.phone, t.number) AS phone,
                  COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username,
                  COALESCE(des.title, 'Faculty') AS designation,
                  COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS photo_url,
                  COALESCE(NULLIF(h.photo_url, ''), t.photo_url) AS image
           ${whereSql}
           ORDER BY h.is_active DESC, ${f.orderColSql} ${f.orderDir} NULLS LAST, h.id ${f.orderDir}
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
        head: rows[0] || null,
        heads: rows,
        payload: { head: rows[0] || null, heads: rows },
      })
    );
  } catch (err) {
    console.error('GET /api/[domain]/home/institution-heads error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load institution heads.' }, { status: 500 });
  }
}
