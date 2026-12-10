import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getOfficerSession } from 'src/lib/middleware/officer';
import { hasValidPuckContent } from 'src/lib/templates/documentPuckService';
import { fetchDocumentsCache } from 'src/lib/redis/redisClient';

function resolveTemplateRow(row: any) {
    if (!row) return null;
    const puckFront = hasValidPuckContent(row.custom_puck_data) ? row.custom_puck_data : row.sys_puck_data ?? row.puck_data;
    const puckBack = hasValidPuckContent(row.custom_puck_back_data)
        ? row.custom_puck_back_data
        : row.sys_puck_back_data ?? row.puck_back_data;
    return {
        ...row,
        puck_data: puckFront,
        puck_back_data: puckBack,
    };
}

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }

        const session = await getOfficerSession(request);
        const sessionOfficer = session?.officer || session?.user || session;
        if (!sessionOfficer || !sessionOfficer.id) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized: Active officer session required.' },
                { status: 401 }
            );
        }
        const officerWebsiteId = session?.website_id || sessionOfficer.website_id || sessionOfficer.websiteId;
        if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
            return NextResponse.json(
                { success: false, error: 'Forbidden: Access denied to foreign institution resources.' },
                { status: 403 }
            );
        }

        const cached = await fetchDocumentsCache(
            website.id,
            `officer:id_card:${sessionOfficer.id}`,
            async () => {
                const officer = {
                    ...sessionOfficer,
                    phone: sessionOfficer.phone || sessionOfficer.number,
                    photo_url: sessionOfficer.photo_url || sessionOfficer.photoUrl || null,
                    blood_group: sessionOfficer.blood_group || sessionOfficer.bloodGroup || null,
                    joining_date: sessionOfficer.joining_date || sessionOfficer.joiningDate || null,
                    nid_number: sessionOfficer.nid_number || sessionOfficer.nidNumber || null,
                    date_of_birth: sessionOfficer.date_of_birth || sessionOfficer.dateOfBirth || null,
                };

                let card: any = null;
                try {
                    const cardRes = await queryDb(
                        `SELECT * FROM website_officer_ids WHERE website_id = $1 AND officer_id = $2 ORDER BY id DESC LIMIT 1`,
                        [website.id, officer.id]
                    );
                    if (cardRes.rows.length > 0) {
                        card = cardRes.rows[0];
                    }
                } catch {}

                const isProvided = Boolean(card && card.card_status === 'active');

                let template: any = null;
                const templateSelect = `
                    SELECT wt.id, wt.name,
                           wt.custom_puck_data, wt.custom_puck_back_data,
                           st.puck_data AS sys_puck_data, st.puck_back_data AS sys_puck_back_data,
                           COALESCE(wt.custom_html, st.html_content) AS html_content,
                           COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                           COALESCE(wt.custom_css, st.css_content) AS css_content,
                           COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                           COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                           COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
                    FROM website_officer_id_templates wt
                    LEFT JOIN system_officer_id_templates st ON wt.system_template_id = st.id
                `;

                try {
                    if (card?.template_id) {
                        const cardTplRes = await queryDb(
                            `${templateSelect} WHERE wt.website_id = $1 AND wt.id = $2 AND wt.is_active = TRUE LIMIT 1`,
                            [website.id, card.template_id]
                        );
                        if (cardTplRes.rows.length > 0) {
                            template = resolveTemplateRow(cardTplRes.rows[0]);
                        }
                    }

                    if (!template) {
                        const webTplRes = await queryDb(
                            `${templateSelect} WHERE wt.website_id = $1 AND wt.is_default = TRUE AND wt.is_active = TRUE ORDER BY wt.id ASC LIMIT 1`,
                            [website.id]
                        );
                        if (webTplRes.rows.length > 0) {
                            template = resolveTemplateRow(webTplRes.rows[0]);
                        }
                    }

                    if (!template) {
                        const sysTplRes = await queryDb(
                            `SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                                    dimension_width, dimension_height, dimension_unit
                             FROM system_officer_id_templates
                             WHERE is_active = TRUE
                             ORDER BY is_system_default DESC, id ASC
                             LIMIT 1`
                        );
                        if (sysTplRes.rows.length > 0) {
                            template = sysTplRes.rows[0];
                        }
                    }
                } catch (e) {
                    console.warn('Error loading officer ID template:', e);
                }

                return {
                    success: true,
                    officer,
                    card,
                    template,
                    isProvided,
                    institution: {
                        name: website.name || 'Campus Academic Portal',
                        slug: website.slug,
                        address: website.address || 'Academic Campus',
                        logo_url: website.logo_url || website.logo,
                        phone: website.contact_phone || website.phone || null,
                        email: website.contact_email || website.email || null,
                        domain: website.domain,
                    },
                };
            },
            60
        );

        return NextResponse.json(cached);
    } catch (error: any) {
        console.error('Error fetching officer ID card:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
