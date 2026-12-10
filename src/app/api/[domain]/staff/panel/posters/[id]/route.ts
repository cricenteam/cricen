import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { generateStarterDocumentPuckData, hasValidPuckContent } from 'src/lib/templates/documentPuckService';
import { fetchTemplatesCache, invalidateTemplatesCache } from 'src/lib/redis/redisClient';

const POSTER_MODULES = ['posters', 'poster-templates', 'documents'];

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, POSTER_MODULES, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { id } = await context.params;
        if (id === 'new') {
            const starterPuck = generateStarterDocumentPuckData('poster', 'front');
            return NextResponse.json({
                success: true,
                poster: {
                    id: 'new',
                    name: `${website.name || 'Campus'} Event Poster`,
                    description: `Custom visual poster for ${website.name || 'our institution'}.`,
                    dimension_width: 1080.00,
                    dimension_height: 1080.00,
                    dimension_unit: 'px',
                    custom_puck_data: starterPuck,
                    puck_data: starterPuck,
                    website_id: website.id,
                },
                website: { id: website.id, name: website.name },
            });
        }
        const posterRow = await fetchTemplatesCache(website.id, `posters:id:${id}`, async () => {
            const res = await queryDb(`SELECT id, website_id, system_template_id, name, description,
                  dimension_width, dimension_height, dimension_unit,
                  custom_puck_data, custom_fabric_data, custom_fabric_data AS fabric_data,
                  custom_html, custom_html AS html_content,
                  is_default, is_active, created_at, updated_at
           FROM website_poster_templates
           WHERE id = $1 AND website_id = $2
           LIMIT 1`, [Number(id), website.id]);
            if (res.rows.length === 0) return null;
            const row = res.rows[0];
            if (!hasValidPuckContent(row.custom_puck_data)) {
                row.custom_puck_data = generateStarterDocumentPuckData('poster', 'front');
            }
            row.puck_data = row.custom_puck_data;
            return row;
        }, 120);
        if (!posterRow) {
            return NextResponse.json({ success: false, error: 'Poster not found for this institution.' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            poster: posterRow,
            website: { id: website.id, name: website.name },
        });
    }
    catch (error: any) {
        console.error('Error fetching poster by ID:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, POSTER_MODULES, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { id } = await context.params;
        const body = await request.json();
        const name = (body.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Poster title is required.' }, { status: 400 });
        }
        const description = body.description || '';
        const dimWidth = parseFloat(body.dimension_width) || 1080;
        const dimHeight = parseFloat(body.dimension_height) || 1080;
        const dimUnit = body.dimension_unit || 'px';
        const fabricData = body.fabric_data || body.custom_fabric_data;
        const puckData = body.puck_data || body.custom_puck_data;
        const htmlContent = body.html_content || body.custom_html || '';
        const isDefault = Boolean(body.is_default);
        if (isDefault) {
            await queryDb(`UPDATE website_poster_templates SET is_default = FALSE WHERE website_id = $1 AND id != $2`, [website.id, Number(id)]);
        }
        const res = await queryDb(`UPDATE website_poster_templates
       SET name = $1,
           description = $2,
           dimension_width = $3,
           dimension_height = $4,
           dimension_unit = $5,
           custom_puck_data = COALESCE($6, custom_puck_data),
           custom_fabric_data = COALESCE($7, custom_fabric_data),
           custom_html = COALESCE($8, custom_html),
           is_default = $9,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $10 AND website_id = $11
       RETURNING id, website_id, name, description, dimension_width, dimension_height,
                 dimension_unit, custom_puck_data, custom_fabric_data, custom_html,
                 is_default, is_active, created_at, updated_at`, [
            name,
            description,
            dimWidth,
            dimHeight,
            dimUnit,
            puckData ? JSON.stringify(puckData) : null,
            fabricData ? JSON.stringify(fabricData) : null,
            htmlContent,
            isDefault,
            Number(id),
            website.id,
        ]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Poster not found or unauthorized.' }, { status: 404 });
        }
        await invalidateTemplatesCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Poster updated successfully!',
            poster: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating staff poster:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, POSTER_MODULES, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { id } = await context.params;
        const res = await queryDb(`DELETE FROM website_poster_templates WHERE id = $1 AND website_id = $2 RETURNING id, name`, [Number(id), website.id]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Poster not found or unauthorized.' }, { status: 404 });
        }
        await invalidateTemplatesCache(website.id);
        return NextResponse.json({
            success: true,
            message: `Poster "${res.rows[0].name}" deleted successfully.`,
        });
    }
    catch (error: any) {
        console.error('Error deleting staff poster:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
