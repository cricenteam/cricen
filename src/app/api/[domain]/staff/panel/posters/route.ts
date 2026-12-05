import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStaffSession } from 'src/lib/middleware/staff';
import { generateStarterFabricJSON } from 'src/lib/templates/fabricTemplates';
import { generateStarterDocumentPuckData } from 'src/lib/templates/documentPuckService';
async function verifyStaffAccess(request: any, context: any) {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    const staffSession = await getStaffSession(request);
    if (!staffSession) {
        return { error: 'Unauthorized: Staff access required.', status: 401 };
    }
    const staffWebsiteId = staffSession?.website_id ||
        staffSession?.websiteId ||
        staffSession?.staff?.websiteId ||
        staffSession?.staff?.website_id;
    if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    return { website, staffSession };
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const res = await queryDb(`SELECT id, website_id, system_template_id, name, description,
              dimension_width, dimension_height, dimension_unit,
              custom_puck_data, custom_fabric_data, custom_html,
              is_default, is_active, created_at, updated_at
       FROM website_poster_templates
       WHERE website_id = $1
       ORDER BY updated_at DESC, id DESC`, [website.id]);
        if (res.rows.length === 0) {
            const starterJSON = generateStarterFabricJSON('poster');
            const starterPuck = generateStarterDocumentPuckData('poster', 'front');
            const defaultName = `${website.name || 'Campus'} Admissions & Event Poster`;
            const insertRes = await queryDb(`INSERT INTO website_poster_templates (
          website_id, name, description, dimension_width, dimension_height,
          dimension_unit, custom_puck_data, custom_fabric_data, is_default, is_active
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE, TRUE)
        RETURNING id, website_id, name, description, dimension_width, dimension_height,
                  dimension_unit, custom_puck_data, custom_fabric_data, custom_html,
                  is_default, is_active, created_at, updated_at`, [
                website.id,
                defaultName,
                `Official promotional poster for ${website.name || 'our institution'}.`,
                1080.00,
                1080.00,
                'px',
                JSON.stringify(starterPuck),
                JSON.stringify(starterJSON),
            ]);
            return NextResponse.json({
                success: true,
                posters: insertRes.rows,
                website: { id: website.id, name: website.name },
            });
        }
        return NextResponse.json({
            success: true,
            posters: res.rows,
            website: { id: website.id, name: website.name },
        });
    }
    catch (error: any) {
        console.error('Error fetching staff posters:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, staffSession } = auth;
        const staffId = staffSession?.staff_id || staffSession?.id || null;
        const body = await request.json();
        const name = (body.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Poster title is required.' }, { status: 400 });
        }
        const description = body.description || '';
        const dimWidth = parseFloat(body.dimension_width) || 1080;
        const dimHeight = parseFloat(body.dimension_height) || 1080;
        const dimUnit = body.dimension_unit || 'px';
        const fabricData = body.fabric_data || body.custom_fabric_data || generateStarterFabricJSON('poster');
        const puckData = body.puck_data || body.custom_puck_data || generateStarterDocumentPuckData('poster', 'front');
        const htmlContent = body.html_content || body.custom_html || '';
        const isDefault = Boolean(body.is_default);
        if (isDefault) {
            await queryDb(`UPDATE website_poster_templates SET is_default = FALSE WHERE website_id = $1`, [website.id]);
        }
        const res = await queryDb(`INSERT INTO website_poster_templates (
        website_id, name, description, dimension_width, dimension_height,
        dimension_unit, custom_puck_data, custom_fabric_data, custom_html,
        is_default, is_active, created_by_staff_id
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11)
      RETURNING id, website_id, name, description, dimension_width, dimension_height,
                dimension_unit, custom_puck_data, custom_fabric_data, custom_html,
                is_default, is_active, created_at, updated_at`, [
            website.id,
            name,
            description,
            dimWidth,
            dimHeight,
            dimUnit,
            JSON.stringify(puckData),
            JSON.stringify(fabricData),
            htmlContent,
            isDefault,
            staffId,
        ]);
        return NextResponse.json({
            success: true,
            message: 'Poster created successfully!',
            poster: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error creating staff poster:', error);
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'A poster with this name already exists for your institution.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
