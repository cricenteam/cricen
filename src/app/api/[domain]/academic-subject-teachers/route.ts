import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';

export async function GET(request: Request, context: { params: Promise<{ domain: string }> }) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }

        const result = await queryDb(
            `SELECT DISTINCT
                    wta.id,
                    COALESCE(wta.academic_subject_id, was.id) AS academic_subject_id,
                    COALESCE(wta.subject_id, was.subject_id) AS subject_id,
                    COALESCE(wta.department_id, was.department_id) AS department_id,
                    COALESCE(wta.session_id, was.session_id) AS session_id,
                    COALESCE(wta.class_id, was.class_id) AS class_id,
                    COALESCE(wta.section_id, was.section_id) AS section_id,
                    wta.role,
                    wta.is_primary,
                    t.id AS teacher_id,
                    t.name AS teacher_name,
                    t.email AS teacher_email,
                    t.photo_url,
                    t.photo_url AS image,
                    des.title AS designation_title,
                    des.title AS designation,
                    COALESCE(split_part(t.email, '@', 1), t.id::text) AS username
             FROM website_teacher_academics wta
             JOIN website_teachers t ON t.id = wta.teacher_id AND t.website_id = wta.website_id
             LEFT JOIN website_academic_subject was ON was.id = wta.academic_subject_id AND was.website_id = wta.website_id
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
             WHERE wta.website_id = $1
               AND (wta.academic_subject_id IS NOT NULL OR wta.subject_id IS NOT NULL)
               AND t.is_active = true
             ORDER BY t.name ASC`,
            [website.id]
        );

        return NextResponse.json({
            success: true,
            assignments: result.rows,
            payload: { assignments: result.rows },
            paylod: { assignments: result.rows },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Internal server error';
        console.error('Error fetching academic subject teachers:', error);
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
