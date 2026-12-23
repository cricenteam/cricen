import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAdmissionsListCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 10,
      defaultSort: 'desc',
      allowedOrderBy: {
        end_date: 'a.end_date',
        start_date: 'a.start_date',
        created_at: 'a.created_at',
        id: 'a.id',
      },
      defaultOrderByKey: 'end_date',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const payload = await fetchAdmissionsListCache(
      website.id,
      `public:admission-status:${f.cacheKeySuffix}`,
      async () => {
        const params: any[] = [website.id];
        const conds: string[] = [
          'a.website_id = $1',
          'a.is_published = TRUE',
          `(a.end_date IS NULL OR a.end_date >= CURRENT_DATE)`,
        ];
        if (f.id) {
          params.push(f.id);
          conds.push(`a.id = $${params.length}`);
        }
        if (f.status) {
          params.push(f.status);
          conds.push(`LOWER(a.status) = $${params.length}`);
        } else {
          conds.push(`a.status IN ('open', 'upcoming')`);
        }
        if (f.search) {
          params.push(`%${f.search}%`);
          conds.push(`(a.title ILIKE $${params.length} OR COALESCE(a.description, '') ILIKE $${params.length})`);
        }
        if (f.fromDate) {
          params.push(f.fromDate);
          conds.push(`a.start_date >= $${params.length}::date`);
        }
        if (f.toDate) {
          params.push(f.toDate);
          conds.push(`a.end_date <= $${params.length}::date`);
        }

        const whereSql = `
          FROM website_admissions a
          LEFT JOIN website_departments d ON d.id = a.department_id
          LEFT JOIN website_classes c ON c.id = a.class_id
          LEFT JOIN website_sessions s ON s.id = a.session_id
          WHERE ${conds.join(' AND ')}
        `;

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, f.limit, f.offset];
        const rowsRes = await queryDb(
          `SELECT a.id, a.website_id, a.title, a.description, a.start_date, a.end_date,
                  a.exam_date, a.result_date, a.capacity, a.status, a.selection_method,
                  a.is_result_published,
                  d.name AS department_name,
                  c.name AS class_name,
                  s.name AS session_name
           ${whereSql}
           ORDER BY (a.status = 'open') DESC, ${f.orderColSql} ${f.orderDir} NULLS LAST, a.id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        const rows = rowsRes.rows || [];
        const hasOpen = rows.some((r: any) => r.status === 'open');
        const hasUpcoming = rows.some((r: any) => r.status === 'upcoming');
        return {
          circulars: rows,
          total,
          hasOpen,
          hasUpcoming,
          admissionStatus: hasOpen ? 'open' : hasUpcoming ? 'upcoming' : 'closed',
        };
      },
      60
    );

    const rows = Array.isArray(payload.circulars) ? payload.circulars : [];
    const total = Number(payload.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, f, {
        status: payload.admissionStatus || 'closed',
        hasOpen: Boolean(payload.hasOpen),
        hasUpcoming: Boolean(payload.hasUpcoming),
        activeWindow: rows[0] || null,
        circulars: rows,
      })
    );
  } catch (error: any) {
    console.error('Error fetching public admission status:', error);
    return NextResponse.json({ success: false, error: 'Failed to load admission status.' }, { status: 500 });
  }
}
