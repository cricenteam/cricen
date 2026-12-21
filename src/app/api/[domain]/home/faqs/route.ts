import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchWithCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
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

    const cached = await fetchWithCache(
      `website:${website.id}:faqs:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        try {
          const params: any[] = [];
          let whereSql = `FROM faq WHERE 1=1`;
          if (search) {
            params.push(`%${search}%`);
            whereSql += ` AND (question ILIKE $${params.length} OR answer ILIKE $${params.length})`;
          }
          const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
          const total = Number(countRes.rows[0]?.total || 0);

          const listParams = [...params, limit, offset];
          const res = await queryDb(
            `SELECT id, question, answer, created_at, updated_at
             ${whereSql}
             ORDER BY id ${orderDir}
             LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
            listParams
          );
          return { faqs: res.rows || [], total };
        } catch (dbErr: any) {
          console.warn('FAQ table query error, returning empty list:', dbErr?.message);
          return { faqs: [], total: 0 };
        }
      },
      180
    );

    const data = cached.faqs || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      faqs: data,
      payload: { faqs: data },
    });
  } catch (err) {
    console.error('Error in home/faqs API:', err);
    return NextResponse.json({ success: false, error: 'Failed to load FAQs.' }, { status: 500 });
  }
}
