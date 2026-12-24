import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getResolvedPrimaryCol } from 'src/lib/modules/academicNavbarHelper';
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

    const academicConfig = await getWebsiteAcademicConfig(website);
    const deptEnabled = getResolvedPrimaryCol(academicConfig) === 'department';
    if (!deptEnabled) {
      return NextResponse.json({
        success: true,
        enabled: false,
        data: [],
        meta: { total: 0, limit, offset, hasMore: false },
        departments: [],
        payload: { departments: [] },
        total: 0,
      });
    }

    const cached = await fetchWithCache(
      `website:${website.id}:departments:list:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}`,
      async () => {
        const params: any[] = [website.id];
        let whereSql = `
          FROM website_departments d
          LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
          WHERE d.website_id = $1 AND d.is_active = TRUE
        `;
        if (search) {
          params.push(`%${search}%`);
          whereSql += ` AND (d.name ILIKE $${params.length} OR COALESCE(d.code, '') ILIKE $${params.length} OR COALESCE(d.short_name, '') ILIKE $${params.length})`;
        }

        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);

        const listParams = [...params, limit, offset];
        const result = await queryDb(
          `SELECT d.id,
                  d.name,
                  COALESCE(NULLIF(d.slug, ''), NULLIF(d.short_name, ''), NULLIF(d.code, ''), LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(d.name), '[^a-zA-Z0-9\\s-]', '', 'g'), '\\s+', '-', 'g'))) AS slug,
                  COALESCE(NULLIF(d.short_name, ''), d.code) AS short_name,
                  d.code,
                  d.description,
                  d.order_no,
                  di.motto,
                  di.summary,
                  COALESCE(di.description, d.description) AS detailed_description,
                  COALESCE(di.expected_cost, 0.00) AS expected_cost,
                  (
                    SELECT json_build_object(
                      'id', ah.id,
                      'teacher_id', t.id,
                      'department_id', ah.department_id,
                      'name', t.name,
                      'designation', COALESCE(des.title, 'Faculty Member'),
                      'role', COALESCE(ah.role, 'Head of Department'),
                      'image', t.photo_url,
                      'email', t.email,
                      'phone', COALESCE(t.phone, t.number),
                      'joining_date', t.joining_date,
                      'username', COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text)
                    )
                    FROM website_academic_head ah
                    JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
                    LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                    WHERE ah.department_id = d.id AND ah.website_id = d.website_id AND ah.is_active = TRUE AND t.is_active = TRUE
                    ORDER BY (ah.class_id IS NULL AND ah.section_id IS NULL) DESC, ah.id ASC
                    LIMIT 1
                  ) AS dept_head
           ${whereSql}
           ORDER BY d.order_no ${orderDir}, d.name ${orderDir}, d.id ${orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: result.rows || [], total };
      },
      120
    );

    const data = cached.rows || [];
    const total = Number(cached.total ?? data.length);
    return NextResponse.json({
      success: true,
      enabled: true,
      data,
      meta: { total, limit, offset, hasMore: offset + data.length < total },
      departments: data,
      payload: { departments: data },
      total,
    });
  } catch (err) {
    console.error('Error fetching public departments:', err);
    return NextResponse.json({ success: false, error: 'Failed to load departments.' }, { status: 500 });
  }
}
