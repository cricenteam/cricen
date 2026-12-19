import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchTeachersListCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema, sanitizeSafeUrl } from 'src/lib/themes/validation';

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

        const cached = await fetchTeachersListCache(
            website.id,
            `public:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
            async () => {
                const params: any[] = [website.id];
                let whereSql = `
                  FROM website_teachers t
                  LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                  WHERE t.website_id = $1 AND t.is_active = true
                `;
                if (search) {
                    params.push(`%${search}%`);
                    whereSql += ` AND (t.name ILIKE $${params.length} OR COALESCE(des.title, '') ILIKE $${params.length})`;
                }

                const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
                const total = Number(countRes.rows[0]?.total || 0);

                const listParams = [...params, limit, offset];
                const result = await queryDb(
                    `SELECT t.id,
                            t.website_id,
                            t.name,
                            t.email,
                            t.number,
                            t.gender,
                            t.blood_group,
                            t.joining_date,
                            t.photo_url,
                            t.photo_url AS image,
                            t.designation_id,
                            des.title AS designation_title,
                            des.title AS designation,
                            des.display_order,
                            COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
                     ${whereSql}
                     ORDER BY des.display_order ASC NULLS LAST, t.name ${orderDir}, t.id ${orderDir}
                     LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
                    listParams
                );
                const rows = (result.rows || []).map((r: any) => ({
                    ...r,
                    photo_url: r.photo_url ? sanitizeSafeUrl(r.photo_url, '', { allowDataImage: true }) : null,
                    image: r.image ? sanitizeSafeUrl(r.image, '', { allowDataImage: true }) : null,
                }));
                return { teachers: rows, total };
            },
            120
        );

        const data = Array.isArray(cached.teachers) ? cached.teachers : [];
        const total = Number(cached.total ?? data.length);

        return NextResponse.json({
            success: true,
            data,
            meta: {
                total,
                limit,
                offset,
                hasMore: offset + data.length < total,
            },
            teachers: data,
            payload: { teachers: data },
            paylod: { teachers: data },
            total,
        });
    } catch (error: any) {
        console.error('Error fetching teachers in home/teachers:', error);
        return NextResponse.json({ success: false, error: 'Failed to load teachers.' }, { status: 500 });
    }
}
