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
            `SELECT was.id,
                    was.class_id,
                    was.department_id,
                    was.session_id,
                    was.section_id,
                    was.subject_id,
                    was.full_marks,
                    was.pass_marks,
                    was.is_optional,
                    c.name AS class_name,
                    c.code AS class_code,
                    d.name AS department_name,
                    ses.name AS session_name,
                    sec.name AS section_name,
                    s.name AS subject_name,
                    s.code AS subject_code,
                    s.type AS subject_type
             FROM website_academic_subject was
             JOIN website_subjects s ON s.id = was.subject_id AND s.website_id = was.website_id
             LEFT JOIN website_classes c ON c.id = was.class_id AND c.website_id = was.website_id
             LEFT JOIN website_departments d ON d.id = was.department_id AND d.website_id = was.website_id
             LEFT JOIN website_sessions ses ON ses.id = was.session_id AND ses.website_id = was.website_id
             LEFT JOIN website_sections sec ON sec.id = was.section_id AND sec.website_id = was.website_id
             WHERE was.website_id = $1
             ORDER BY c.name ASC NULLS FIRST, ses.name DESC NULLS FIRST, s.name ASC`,
            [website.id]
        );

        return NextResponse.json({
            success: true,
            academic_subjects: result.rows,
            assignments: result.rows,
            payload: { academic_subjects: result.rows, assignments: result.rows },
            paylod: { academic_subjects: result.rows, assignments: result.rows },
        });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Internal server error';
        console.error('Error fetching academic subjects:', error);
        return NextResponse.json({ success: false, error: message }, { status: 500 });
    }
}
