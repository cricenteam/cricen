import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, invalidateWebsiteCache } from 'src/lib/middleware/creator';
import { SCHOOL_NAME, LOGO_URL, META_TITLE, META_DESCRIPTION } from 'src/lib/database/secret';
import { uploadImage, deleteImage } from 'src/lib/database/cloudinary';
import { normalizeWebsiteFont } from 'src/lib/themes/fonts';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const schoolName = website.name || SCHOOL_NAME;
        const logoUrl = website.logo || LOGO_URL;
        const faviconUrl = website.favicon || null;
        const metaTitle = `${schoolName} - Academic Excellence & Growth`;
        const metaDescription = `Official portal for ${schoolName}.`;
        const payloadSettings = {
            id: website.id,
            website_id: website.id,
            school_name: schoolName,
            name: schoolName,
            currency: website.currency || 'BDT',
            logo_url: logoUrl,
            logo: logoUrl,
            logo_id: website.logo_id || null,
            favicon: faviconUrl,
            favicon_id: website.favicon_id || null,
            meta_title: metaTitle,
            meta_description: metaDescription,
            contact_phone: website.contact_phone || '',
            contact_email: website.contact_email || '',
            address: website.address || '',
            map_url: '',
            motto: `Excellence in ${website.institution_type || 'Education'}`,
            mission: '',
            vision: '',
            history: '',
            facebook_url: website.facebook_url || '',
            twitter_url: website.twitter_url || '',
            instagram_url: website.instagram_url || '',
            youtube_url: website.youtube_url || '',
            linkedin_url: website.linkedin_url || '',
            primary_color: website.primary_color || '#1e40af',
            secondary_color: website.secondary_color || '#0ea5e9',
            theme: website.theme || 'default',
            font_family: website.font_family || 'Inter',
            heading_font: website.heading_font || website.font_family || 'Inter',
            institution_type: website.institution_type || 'School',
            eiin_number: website.eiin_number || '',
            is_maintenance_mode: Boolean(website.is_maintenance_mode),
            maintenance_message: website.maintenance_message || 'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.',
            status: website.status || 'active',
            subdomain: website.subdomain || '',
            custom_domain: website.custom_domain || '',
            created_at: website.created_at,
            updated_at: website.updated_at,
        };
        return NextResponse.json({
            success: true,
            paylod: {
                settings: payloadSettings,
            },
            payload: {
                settings: payloadSettings,
            },
            settings: payloadSettings,
            website: website,
        });
    }
    catch (error: any) {
        console.error('Error fetching website settings:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const websiteId = website.id;
        let finalLogo = body.logo !== undefined || body.logo_url !== undefined ? (body.logo || body.logo_url || null) : undefined;
        let finalLogoId = body.logo_id !== undefined ? (body.logo_id || null) : undefined;
        if (body.remove_logo || (body.logo === '' && website.logo_id)) {
            if (website.logo_id) {
                try {
                    await deleteImage(website.logo_id);
                }
                catch (e: any) {
                    console.warn(e.message);
                }
            }
            finalLogo = null;
            finalLogoId = null;
        }
        else if (finalLogo && typeof finalLogo === 'string' && finalLogo.startsWith('data:image/')) {
            if (website.logo_id) {
                try {
                    await deleteImage(website.logo_id);
                }
                catch (e: any) {
                    console.warn(e.message);
                }
            }
            const up = await uploadImage(finalLogo, `school/${websiteId}/branding`);
            finalLogo = up.url;
            finalLogoId = up.publicId;
        }
        let finalFavicon = body.favicon !== undefined ? (body.favicon || null) : undefined;
        let finalFaviconId = body.favicon_id !== undefined ? (body.favicon_id || null) : undefined;
        if (body.remove_favicon || (body.favicon === '' && website.favicon_id)) {
            if (website.favicon_id) {
                try {
                    await deleteImage(website.favicon_id);
                }
                catch (e: any) {
                    console.warn(e.message);
                }
            }
            finalFavicon = null;
            finalFaviconId = null;
        }
        else if (finalFavicon && typeof finalFavicon === 'string' && (finalFavicon.startsWith('data:image/') || finalFavicon.startsWith('data:application/'))) {
            if (website.favicon_id) {
                try {
                    await deleteImage(website.favicon_id);
                }
                catch (e: any) {
                    console.warn(e.message);
                }
            }
            const up = await uploadImage(finalFavicon, `school/${websiteId}/branding`);
            finalFavicon = up.url;
            finalFaviconId = up.publicId;
        }
        const res = await queryDb(`UPDATE websites
       SET name = COALESCE($1, name),
           contact_phone = COALESCE($2, contact_phone),
           contact_email = COALESCE($3, contact_email),
           address = COALESCE($4, address),
           theme = COALESCE($5, theme),
           primary_color = COALESCE($6, primary_color),
           secondary_color = COALESCE($7, secondary_color),
           institution_type = COALESCE($8, institution_type),
           eiin_number = COALESCE($9, eiin_number),
           currency = COALESCE($10, currency),
           logo = CASE WHEN $11::boolean THEN $12 ELSE logo END,
           logo_id = CASE WHEN $11::boolean THEN $13 ELSE logo_id END,
           favicon = CASE WHEN $14::boolean THEN $15 ELSE favicon END,
           favicon_id = CASE WHEN $14::boolean THEN $16 ELSE favicon_id END,
           facebook_url = COALESCE($17, facebook_url),
           twitter_url = COALESCE($18, twitter_url),
           instagram_url = COALESCE($19, instagram_url),
           youtube_url = COALESCE($20, youtube_url),
           linkedin_url = COALESCE($21, linkedin_url),
           is_maintenance_mode = COALESCE($17, is_maintenance_mode),
           maintenance_message = COALESCE($18, maintenance_message),
           font_family = COALESCE($19, font_family),
           heading_font = COALESCE($20, heading_font),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $21
       RETURNING *`, [
            body.school_name || body.name || null,
            body.contact_phone || null,
            body.contact_email || null,
            body.address || null,
            body.theme || null,
            body.primary_color || null,
            body.secondary_color || null,
            body.institution_type || null,
            body.eiin_number || null,
            body.currency ? String(body.currency).trim().toUpperCase() : null,
            finalLogo !== undefined,
            finalLogo || null,
            finalLogoId || null,
            finalFavicon !== undefined,
            finalFavicon || null,
            finalFaviconId || null,
            body.facebook_url !== undefined ? String(body.facebook_url).trim() : null,
            body.twitter_url !== undefined ? String(body.twitter_url).trim() : null,
            body.instagram_url !== undefined ? String(body.instagram_url).trim() : null,
            body.youtube_url !== undefined ? String(body.youtube_url).trim() : null,
            body.linkedin_url !== undefined ? String(body.linkedin_url).trim() : null,
            body.is_maintenance_mode !== undefined ? Boolean(body.is_maintenance_mode) : null,
            body.maintenance_message !== undefined ? String(body.maintenance_message).trim() : null,
            (body.font_family !== undefined || body.fontFamily !== undefined)
                ? normalizeWebsiteFont(body.font_family ?? body.fontFamily, 'Inter')
                : null,
            (body.heading_font !== undefined || body.headingFont !== undefined)
                ? normalizeWebsiteFont(body.heading_font ?? body.headingFont, 'Inter')
                : null,
            websiteId,
        ]);
        const updated = res.rows[0];
        const payloadSettings = {
            ...updated,
            school_name: updated.name,
            logo_url: updated.logo,
            meta_title: `${updated.name} - Academic Excellence & Growth`,
            meta_description: `Official portal for ${updated.name}.`,
        };
        await invalidateWebsiteCache(websiteId);
        return NextResponse.json({
            success: true,
            message: 'Website settings updated successfully',
            settings: payloadSettings,
            website: updated,
            payload: { settings: payloadSettings },
            paylod: { settings: payloadSettings },
        });
    }
    catch (error: any) {
        console.error('Error updating website settings:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export const POST = PUT;
