import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getResolvedPrimaryCol } from 'src/lib/modules/academicNavbarHelper';
import { fetchWithCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    if (getResolvedPrimaryCol(academicConfig) !== 'department') {
      return NextResponse.json({ success: false, error: 'Departments are not enabled for this institution.' }, { status: 404 });
    }

    const { slug } = await context.params;
    const rawSlug = slug ? decodeURIComponent(String(slug)).trim().toLowerCase() : '';
    if (!rawSlug) {
      return NextResponse.json({ success: false, error: 'Department identifier required.' }, { status: 400 });
    }

    const fullDept = await fetchWithCache(
      `website:${website.id}:departments:detail:${rawSlug}`,
      async () => {
        const deptRes = await queryDb(
          `SELECT d.id,
                  d.name,
                  COALESCE(NULLIF(d.slug, ''), NULLIF(d.short_name, ''), NULLIF(d.code, ''), LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(d.name), '[^a-zA-Z0-9\\s-]', '', 'g'), '\\s+', '-', 'g'))) AS slug,
                  COALESCE(NULLIF(d.short_name, ''), d.code) AS short_name,
                  d.code,
                  COALESCE(di.description, d.description) AS description,
                  COALESCE(di.description, d.description) AS detailed_description,
                  d.order_no,
                  di.motto,
                  di.summary,
                  COALESCE(di.expected_cost, 0.00) AS expected_cost
           FROM website_departments d
           LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
           WHERE d.website_id = $1
             AND d.is_active = TRUE
             AND (
               LOWER(COALESCE(d.slug, '')) = $2
               OR LOWER(COALESCE(d.short_name, '')) = $2
               OR LOWER(COALESCE(d.code, '')) = $2
               OR d.id::text = $2
             )
           LIMIT 1`,
          [website.id, rawSlug]
        );
        if (deptRes.rows.length === 0) return null;
        const dept = deptRes.rows[0];

        const [headRes, teachersRes, expensesRes] = await Promise.all([
          queryDb(
            `SELECT ah.id, ah.website_id, ah.teacher_id, ah.department_id, ah.session_id, ah.class_id, ah.section_id,
                    COALESCE(ah.role, 'Head of Department') AS role,
                    t.name, t.photo_url AS image,
                    COALESCE(des.title, 'Faculty Member') AS designation,
                    t.email, COALESCE(t.phone, t.number) AS phone, t.joining_date,
                    COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username
             FROM website_academic_head ah
             JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
             WHERE ah.website_id = $1 AND ah.department_id = $2 AND ah.is_active = TRUE AND t.is_active = TRUE
             ORDER BY (ah.class_id IS NULL AND ah.section_id IS NULL) DESC, ah.id ASC
             LIMIT 1`,
            [website.id, dept.id]
          ),
          queryDb(
            `SELECT t.id, t.name, t.email, t.number, t.photo_url, t.photo_url AS image,
                    des.title AS designation_title, des.title AS designation,
                    COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username
             FROM website_teachers t
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
             WHERE t.website_id = $1
               AND t.is_active = TRUE
               AND EXISTS (
                 SELECT 1 FROM website_teacher_academics wta
                 WHERE wta.website_id = t.website_id AND wta.teacher_id = t.id AND wta.department_id = $2
               )
             ORDER BY des.display_order ASC NULLS LAST, t.name ASC`,
            [website.id, dept.id]
          ),
          queryDb(
            `SELECT id, title, expense_type, frequency, amount, currency, description, is_featured, display_order
             FROM website_academic_expenses
             WHERE website_id = $1 AND status = 'active' AND (department_id = $2 OR department_id IS NULL)
             ORDER BY is_featured DESC, display_order ASC, id ASC`,
            [website.id, dept.id]
          ).catch(() => ({ rows: [] })),
        ]);

        return {
          ...dept,
          dept_head: headRes.rows[0] || null,
          teachers: teachersRes.rows || [],
          academic_expenses: expensesRes.rows || [],
        };
      },
      120
    );

    if (!fullDept) {
      return NextResponse.json({ success: false, error: 'Department not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: [fullDept],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      department: fullDept,
      dept_head: fullDept.dept_head,
      payload: { department: fullDept, dept_head: fullDept.dept_head, teachers: fullDept.teachers },
    });
  } catch (err) {
    console.error('Error fetching department detail:', err);
    return NextResponse.json({ success: false, error: 'Failed to load department details.' }, { status: 500 });
  }
}
