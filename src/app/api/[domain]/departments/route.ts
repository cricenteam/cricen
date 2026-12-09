import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const result = await queryDb(`SELECT d.id,
              d.name,
              COALESCE(d.slug, LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(d.name), '[^a-zA-Z0-9\\s-]', '', 'g'), '\\s+', '-', 'g'))) AS slug,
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
                  'username', COALESCE(split_part(t.email, '@', 1), t.id::text)
                )
                FROM website_academic_head ah
                JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
                LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                WHERE ah.department_id = d.id AND ah.website_id = d.website_id AND ah.is_active = TRUE AND t.is_active = TRUE
                ORDER BY (ah.class_id IS NULL AND ah.section_id IS NULL) DESC, ah.id ASC
                LIMIT 1
              ) AS dept_head
       FROM website_departments d
       LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
       WHERE d.website_id = $1 AND d.is_active = TRUE
       ORDER BY d.order_no ASC, d.name ASC, d.id ASC`, [website.id]);
        return NextResponse.json({
            success: true,
            departments: result.rows,
            payload: { departments: result.rows },
            paylod: { departments: result.rows },
            total: result.rowCount,
        });
    }
    catch (error: any) {
        console.error('Error fetching public departments:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
