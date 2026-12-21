import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { id } = await context.params;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Class identifier required' }, { status: 400 });
        }
        const classRes = await queryDb(`SELECT c.id,
              c.website_id,
              c.name,
              c.code,
              c.max_seats,
              c.description,
              c.created_at,
              c.updated_at,
              ci.motto AS motto,
              ci.summary AS summary,
              COALESCE(ci.description, c.description) AS detailed_description,
              COALESCE(ci.expected_cost, 0.00) AS expected_cost
       FROM website_classes c
       LEFT JOIN website_class_information ci ON ci.class_id = c.id AND ci.website_id = c.website_id
       WHERE c.website_id = $1 AND (c.id::text = $2 OR LOWER(c.code) = LOWER($2))
       LIMIT 1`, [website.id, id]);
        if (classRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Class not found' }, { status: 404 });
        }
        const classData = classRes.rows[0];
        const sectionsRes = await queryDb(`SELECT id, name, capacity, room_number
       FROM website_sections
       WHERE website_id = $1
       ORDER BY name ASC`, [website.id]);
        const subjectsRes = await queryDb(`SELECT was.id AS assignment_id,
              s.id AS subject_id,
              s.name AS subject_name,
              s.code AS subject_code,
              s.description AS subject_description
       FROM website_academic_subject was
       JOIN website_subjects s ON s.id = was.subject_id AND s.website_id = was.website_id
       WHERE was.website_id = $1 AND was.class_id = $2
       ORDER BY s.name ASC`, [website.id, classData.id]);
        const teachersRes = await queryDb(`SELECT t.id,
              t.name,
              t.email,
              t.number,
              t.gender,
              t.photo_url,
              t.photo_url AS image,
              des.title AS designation_title,
              des.title AS designation,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_teachers t
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
       WHERE t.website_id = $1 AND t.is_active = true
       ORDER BY des.display_order ASC NULLS LAST, t.name ASC`, [website.id]);
        const headRes = await queryDb(`SELECT ah.id,
              ah.teacher_id,
              ah.class_id,
              ah.section_id,
              t.name,
              t.photo_url AS image,
              COALESCE(des.title, 'Faculty Member') AS designation,
              COALESCE(ah.role, 'Class Head') AS role,
              t.email,
              COALESCE(t.phone, t.number) AS phone,
              COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
       FROM website_academic_head ah
       JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
       LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
       WHERE ah.website_id = $1 AND ah.class_id = $2 AND ah.is_active = true AND t.is_active = true
       ORDER BY (ah.section_id IS NULL) DESC, ah.id ASC
       LIMIT 1`, [website.id, classData.id]);
        const fullClass = {
            ...classData,
            class_head: headRes.rows[0] || null,
            sections: sectionsRes.rows,
            subjects: subjectsRes.rows,
            teachers: teachersRes.rows,
        };
        return NextResponse.json({
            success: true,
            class: fullClass,
            payload: { class: fullClass, subjects: subjectsRes.rows, sections: sectionsRes.rows, teachers: teachersRes.rows },
            paylod: { class: fullClass, subjects: subjectsRes.rows, sections: sectionsRes.rows, teachers: teachersRes.rows },
        });
    }
    catch (error: any) {
        console.error('Error fetching class detail:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
