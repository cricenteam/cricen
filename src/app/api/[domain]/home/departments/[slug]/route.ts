import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { slug } = await context.params;
        if (!slug) {
            return NextResponse.json({ success: false, error: 'Department identifier required' }, { status: 400 });
        }
        const deptRes = await queryDb(`SELECT d.id,
              d.name,
              COALESCE(d.slug, LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(d.name), '[^a-zA-Z0-9\\s-]', '', 'g'), '\\s+', '-', 'g'))) AS slug,
              d.code,
              COALESCE(di.description, d.description) AS description,
              COALESCE(di.description, d.description) AS detailed_description,
              d.order_no,
              di.motto,
              di.summary,
              COALESCE(di.expected_cost, 0.00) AS expected_cost
       FROM website_departments d
       LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
       WHERE d.website_id = $1 AND (d.slug = $2 OR LOWER(d.slug) = LOWER($2) OR LOWER(d.code) = LOWER($2) OR d.id::text = $2)
       LIMIT 1`, [website.id, slug]);
        if (deptRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Department not found' }, { status: 404 });
        }
        const dept = deptRes.rows[0];
        const headRes = await queryDb(`SELECT ah.id,
              ah.website_id,
              ah.teacher_id,
              ah.department_id,
              ah.session_id,
              ah.class_id,
              ah.section_id,
              COALESCE(ah.role, 'Head of Department') AS role,
              t.name,
              t.photo_url AS image,
              COALESCE(des.title, 'Faculty Member') AS designation,
              t.email,
              t.email AS teacher_account_email,
              COALESCE(t.phone, t.number) AS phone,
              t.joining_date,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_academic_head ah
       JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
       WHERE ah.website_id = $1 AND ah.department_id = $2 AND ah.is_active = true AND t.is_active = true
       ORDER BY (ah.class_id IS NULL AND ah.section_id IS NULL) DESC, ah.id ASC
       LIMIT 1`, [website.id, dept.id]);
        const deptHead = headRes.rows[0] || null;
        const teachersRes = await queryDb(`SELECT t.id,
              t.name,
              t.email,
              t.number,
              t.photo_url,
              t.photo_url AS image,
              des.title AS designation_title,
              des.title AS designation,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_teachers t
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
       WHERE t.website_id = $1
         AND t.is_active = true
         AND EXISTS (
           SELECT 1
           FROM website_teacher_academics wta
           WHERE wta.website_id = t.website_id AND wta.teacher_id = t.id AND wta.department_id = $2
         )
       ORDER BY des.display_order ASC NULLS LAST, t.name ASC`, [website.id, dept.id]);
        const fullDept = {
            ...dept,
            dept_head: deptHead,
            teachers: teachersRes.rows,
        };
        return NextResponse.json({
            success: true,
            department: fullDept,
            dept_head: deptHead,
            payload: { department: fullDept, dept_head: deptHead, teachers: teachersRes.rows },
            paylod: { department: fullDept, dept_head: deptHead, teachers: teachersRes.rows },
        });
    }
    catch (error: any) {
        console.error('Error fetching department detail:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
