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
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }

        const cached = await fetchDocumentsCache(website.id, `student:id_card:${session.id}`, async () => {
            const studentId = session.id;
            const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no, i.student_unique_id,
                  s.department_id, s.class_id, s.section_id, s.session_id,
                  COALESCE(i.name, i.data->>'name') AS name,
                  COALESCE(i.email, i.data->>'email') AS email,
                  COALESCE(i.number, i.phone, i.data->>'number') AS number,
                  COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
                  COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
                  COALESCE(i.admission_date, (i.data->>'admission_date')::date) AS admission_date,
                  d.name AS department_name,
                  c.name AS class_name,
                  sec.name AS section_name,
                  ses.name AS session_name,
                  p.image_url AS photo_url,
                  sig.signature_url,
                  g.data->>'father_name' AS father_name,
                  COALESCE(g.data->>'guardian_phone', i.number, i.phone) AS emergency_phone
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           LEFT JOIN website_departments d ON d.id = s.department_id
           LEFT JOIN website_classes c ON c.id = s.class_id
           LEFT JOIN website_sections sec ON sec.id = s.section_id
           LEFT JOIN website_sessions ses ON ses.id = s.session_id
           LEFT JOIN website_student_pictures p ON p.student_id = s.id AND p.is_primary = TRUE
           LEFT JOIN website_student_signatures sig ON sig.student_id = s.id
           LEFT JOIN website_student_guardians g ON g.student_id = s.id
           WHERE s.id = $1 AND s.website_id = $2
           LIMIT 1`, [studentId, website.id]);
            if (studentRes.rows.length === 0) {
                return { notFound: true };
            }
            const student = studentRes.rows[0];
            let card = null;
            try {
                const cardRes = await queryDb(
                    `SELECT * FROM website_student_ids WHERE website_id = $1 AND student_id = $2 ORDER BY id DESC LIMIT 1`,
                    [website.id, studentId]
                );
                if (cardRes.rows.length > 0) {
                    card = cardRes.rows[0];
                }
            } catch {}

            const isProvided = Boolean(card && card.card_status !== 'revoked');
            const idCard = card
                ? {
                    id_card_no: card.card_number,
                    issue_date: card.issue_date,
                    expiry_date: card.expiry_date,
                    valid_upto: card.valid_upto,
                    status: card.card_status,
                    barcode_data: card.barcode_data,
                }
                : null;

            const formattedStudent = {
                ...student,
                roll: student.roll_no,
                registration_number: student.registration_no,
            };

            let template = null;
            try {
                if (card?.template_id) {
                    const issuedTplRes = await queryDb(
                        `SELECT wt.id, wt.name,
                                COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                                COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                                wt.custom_puck_data, wt.custom_puck_back_data,
                                COALESCE(wt.custom_html, st.html_content) AS html_content,
                                COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                                COALESCE(wt.custom_css, st.css_content) AS css_content,
                                COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                                COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                                COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
                         FROM website_student_id_templates wt
                         LEFT JOIN system_student_id_templates st ON wt.system_template_id = st.id
                         WHERE wt.website_id = $1 AND wt.id = $2 AND wt.is_active = TRUE
                         LIMIT 1`,
                        [website.id, card.template_id]
                    );
                    if (issuedTplRes.rows.length > 0) {
                        template = issuedTplRes.rows[0];
                    }
                }
                if (!template && student.class_id) {
                    const classTplRes = await queryDb(`SELECT st.id, st.name, st.puck_data, st.puck_back_data,
                      st.html_content, st.html_back_content, st.css_content,
                      st.dimension_width, st.dimension_height, st.dimension_unit
               FROM website_class_student_id_templates ct
               JOIN system_student_id_templates st ON st.id = ct.system_template_id
               WHERE ct.website_id = $1 AND ct.class_id = $2
               LIMIT 1`, [website.id, student.class_id]);
                    if (classTplRes.rows.length > 0) {
                        template = classTplRes.rows[0];
                    }
                }
                if (!template) {
                    const webTplRes = await queryDb(`SELECT wt.id, wt.name,
                      COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                      COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                      wt.custom_puck_data, wt.custom_puck_back_data,
                      COALESCE(wt.custom_html, st.html_content) AS html_content,
                      COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                      COALESCE(wt.custom_css, st.css_content) AS css_content,
                      COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                      COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                      COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
               FROM website_student_id_templates wt
               LEFT JOIN system_student_id_templates st ON wt.system_template_id = st.id
               WHERE wt.website_id = $1 AND wt.is_default = TRUE
               LIMIT 1`, [website.id]);
                    if (webTplRes.rows.length > 0) {
                        template = webTplRes.rows[0];
                    }
                }
                if (!template) {
                    const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                      dimension_width, dimension_height, dimension_unit
               FROM system_student_id_templates
               WHERE is_active = TRUE
               ORDER BY is_system_default DESC, id ASC
               LIMIT 1`);
                    if (sysTplRes.rows.length > 0) {
                        template = sysTplRes.rows[0];
                    }
                }
            }
            catch (e: any) {
                console.warn('Error resolving student ID template:', e);
            }

            const innerPayload = {
                card,
                idCard,
                student: formattedStudent,
                template,
                isProvided,
                institution: {
                    name: website.name || 'Campus Academic Portal',
                    slug: website.slug,
                    address: website.address || 'Academic Campus',
                    logo: website.logo_icon || website.logo,
                    logo_url: website.logo_url || website.logo,
                    phone: website.phone,
                    email: website.email,
                    domain: website.domain,
                },
            };
            return {
                success: true,
                ...innerPayload,
                payload: innerPayload,
            };
        }, 60);

        if ((cached as any)?.notFound) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        return NextResponse.json(cached);
    }
    catch (error: any) {
        console.error('Error fetching student ID card:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
