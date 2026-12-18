import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { fetchDocumentsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        if (session.website_id && String(session.website_id) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
        }

        const payload = await fetchDocumentsCache(website.id, `student:certificates:${session.id}`, async () => {
            const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.class_id, s.section_id, s.department_id, s.session_id,
                  COALESCE(i.name, i.data->>'name') AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.number, i.phone, i.data->>'number') AS number,
                  d.name AS department_name,
                  c.name AS class_name, sec.name AS section_name, ses.name AS session_name,
                  wse.exit_type, wse.exit_date, wse.graduation_year,
                  wse.is_login_allowed AS exit_login_allowed, wse.login_allowed_until, wse.login_limit_label
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           LEFT JOIN website_departments d ON d.id = s.department_id AND d.website_id = s.website_id
           LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
           LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
           LEFT JOIN website_sessions ses ON ses.id = s.session_id AND ses.website_id = s.website_id
           LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
           WHERE s.id = $1 AND s.website_id = $2
           LIMIT 1`, [session.id, website.id]);
            if (studentRes.rows.length === 0) {
                return { notFound: true };
            }
            const student = studentRes.rows[0];
            const isGraduated = student.exit_type === 'graduated';
            let certificates: any[] = [];
            if (isGraduated) {
                try {
                    const certRes = await queryDb(`SELECT cert.*, $3::text AS class_name
                 FROM website_student_certificates cert
                 WHERE cert.student_id = $1 AND cert.website_id = $2 AND cert.status = 'issued'
                 ORDER BY cert.id DESC`, [student.id, website.id, student.class_name || null]);
                    certificates = certRes.rows;
                }
                catch (e: any) {
                    console.warn('Error fetching student certificates:', e);
                }
            }
            const canDownloadCertificate = isGraduated && certificates.length > 0;
            let template = null;
            try {
                const tplRes = await queryDb(`SELECT wt.id, wt.name,
                    COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                    COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                    wt.custom_puck_data, wt.custom_puck_back_data,
                    COALESCE(wt.custom_html, st.html_content) AS html_content,
                    COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                    COALESCE(wt.custom_css, st.css_content) AS css_content,
                    COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                    COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                    COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
             FROM website_student_certificate_templates wt
             LEFT JOIN system_student_certificate_templates st ON wt.system_template_id = st.id
             WHERE wt.website_id = $1 AND wt.is_default = TRUE
             LIMIT 1`, [website.id]);
                if (tplRes.rows.length > 0) {
                    template = tplRes.rows[0];
                }
                if (!template) {
                    const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                      dimension_width, dimension_height, dimension_unit
               FROM system_student_certificate_templates
               WHERE is_active = TRUE
               ORDER BY is_system_default DESC, id ASC
               LIMIT 1`);
                    if (sysTplRes.rows.length > 0) {
                        template = sysTplRes.rows[0];
                    }
                }
            }
            catch (e: any) {
                console.warn('Error fetching certificate template:', e);
            }
            return {
                success: true,
                student,
                certificates,
                isGraduated,
                canDownloadCertificate,
                exitType: student.exit_type || null,
                loginAllowedUntil: student.login_allowed_until || null,
                loginLimitLabel: student.login_limit_label || null,
                template,
                institution: {
                    name: website.name || 'Campus Academic Portal',
                    slug: website.slug,
                    address: website.address || 'Academic Campus',
                    logo_url: website.logo_url || website.logo,
                    phone: website.phone,
                    email: website.email,
                    domain: website.domain,
                },
            };
        }, 60);

        if ((payload as any)?.notFound) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        return NextResponse.json(payload);
    }
    catch (error: any) {
        console.error('Error fetching student certificates:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
