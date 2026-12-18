import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { fetchDocumentsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getTeacherSession(request);
        const sessionTeacher = session?.teacher || session;
        if (!session || !sessionTeacher?.id || !session.isActive) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active teacher session required.' }, { status: 401 });
        }
        const teacherWebsiteId = session.website_id || sessionTeacher.website_id || sessionTeacher.websiteId;
        if (teacherWebsiteId && String(teacherWebsiteId) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }

        const cached = await fetchDocumentsCache(website.id, `teacher:id_card:${sessionTeacher.id}`, async () => {
            const teaRes = await queryDb(`SELECT wt.id, wt.website_id, wt.designation_id, wt.name, wt.email,
                  COALESCE(wt.phone, wt.number) AS phone, wt.number, wt.emergency_contact,
                  wt.gender, wt.blood_group, wt.date_of_birth, wt.joining_date,
                  wt.address, wt.permanent_address, wt.photo_url,
                  wd.title AS designation_title,
                  (
                    SELECT dept.name
                    FROM website_teacher_academics wta
                    JOIN website_departments dept ON dept.id = wta.department_id
                    WHERE wta.website_id = wt.website_id AND wta.teacher_id = wt.id AND wta.department_id IS NOT NULL
                    ORDER BY wta.is_primary DESC, wta.id ASC
                    LIMIT 1
                  ) AS department_name
           FROM website_teachers wt
           LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id AND wd.website_id = wt.website_id
           WHERE wt.id = $1 AND wt.website_id = $2
           LIMIT 1`, [sessionTeacher.id, website.id]);
            const liveTeacher = teaRes.rows[0] || sessionTeacher;

            let card = null;
            try {
                const cardRes = await queryDb(
                    `SELECT tid.*, dept.name AS card_department_name, desig.title AS card_designation_name
                     FROM website_teacher_ids tid
                     LEFT JOIN website_departments dept ON dept.id = tid.department_id
                     LEFT JOIN website_teacher_designation desig ON desig.id = tid.designation_id
                     WHERE tid.website_id = $1 AND tid.teacher_id = $2
                     ORDER BY tid.id DESC LIMIT 1`,
                    [website.id, liveTeacher.id]
                );
                if (cardRes.rows.length > 0) {
                    card = cardRes.rows[0];
                }
            } catch {}

            const resolvedTeacher = {
                ...liveTeacher,
                designation: card?.card_designation_name || liveTeacher.designation_title || liveTeacher.designation || 'Faculty',
                department_name: card?.card_department_name || liveTeacher.department_name || null,
            };

            const isProvided = Boolean(card && card.card_status !== 'revoked');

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
                         FROM website_teacher_id_templates wt
                         LEFT JOIN system_teacher_id_templates st ON wt.system_template_id = st.id
                         WHERE wt.website_id = $1 AND wt.id = $2 AND wt.is_active = TRUE
                         LIMIT 1`,
                        [website.id, card.template_id]
                    );
                    if (issuedTplRes.rows.length > 0) {
                        template = issuedTplRes.rows[0];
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
             FROM website_teacher_id_templates wt
             LEFT JOIN system_teacher_id_templates st ON wt.system_template_id = st.id
             WHERE wt.website_id = $1 AND wt.is_default = TRUE
             LIMIT 1`, [website.id]);
                    if (webTplRes.rows.length > 0) {
                        template = webTplRes.rows[0];
                    }
                }
                if (!template) {
                    const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                      dimension_width, dimension_height, dimension_unit
               FROM system_teacher_id_templates
               WHERE is_active = TRUE
               ORDER BY is_system_default DESC, id ASC
               LIMIT 1`);
                    if (sysTplRes.rows.length > 0) {
                        template = sysTplRes.rows[0];
                    }
                }
            }
            catch (e: any) {
                console.warn('Error loading teacher ID template:', e);
            }

            return {
                success: true,
                teacher: resolvedTeacher,
                card,
                template,
                isProvided,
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

        return NextResponse.json(cached);
    }
    catch (error: any) {
        console.error('Error fetching teacher ID card:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
