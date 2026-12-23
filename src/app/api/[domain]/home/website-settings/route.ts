import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, invalidateWebsiteCache, getCreatorSession } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
import { SCHOOL_NAME, LOGO_URL } from 'src/lib/database/secret';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { normalizeWebsiteFont } from 'src/lib/themes/fonts';
import { ensureWebsiteCustomThemeExtracted } from 'src/lib/themes/themeService';
import { normalizeLocale } from 'src/lib/i18n/dictionaries';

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
            slug: website.slug,
            domain: website.domain || website.subdomain || website.slug,
            currency: website.currency || 'BDT',
            default_language: website.default_language || 'en',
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
            facebook_url: website.facebook_url || '',
            twitter_url: website.twitter_url || '',
            instagram_url: website.instagram_url || '',
            youtube_url: website.youtube_url || '',
            linkedin_url: website.linkedin_url || '',
            primary_color: website.primary_color || '#1e40af',
            secondary_color: website.secondary_color || '#0ea5e9',
            theme_id: website.theme_id ? Number(website.theme_id) : null,
            active_custom_theme_id: website.active_custom_theme_id ? Number(website.active_custom_theme_id) : null,
            font_family: website.font_family || 'Inter',
            heading_font: website.heading_font || website.font_family || 'Inter',
            institution_type: website.institution_type || 'School',
            eiin_number: website.eiin_number || '',
            is_maintenance_mode: Boolean(website.is_maintenance_mode),
            maintenance_message: website.maintenance_message || 'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.',
            status: website.status || 'active',
            subdomain: website.subdomain || '',
            custom_domain: website.custom_domain || '',
            is_available_student_panel: website.is_available_student_panel !== false,
            is_available_teacher_panel: website.is_available_teacher_panel !== false,
            is_available_admin_panel: website.is_available_admin_panel !== false,
            is_available_officer_panel: website.is_available_officer_panel !== false,
            is_available_applicant_panel: website.is_available_applicant_panel !== false,
            is_available_learner_panel: website.is_available_learner_panel !== false,
            is_course_allowed: Boolean(website.is_course_allowed),
            is_payment_gateway_allowed: website.is_payment_gateway_allowed !== false,
            is_available_custom_domain: Boolean(website.is_available_custom_domain),
            created_at: website.created_at,
            updated_at: website.updated_at,
        };
        return NextResponse.json({
            success: true,
            payload: {
                settings: payloadSettings,
            },
            settings: payloadSettings,
        });
    }
    catch (error: any) {
        console.error('Error fetching website settings:', error);
        return NextResponse.json({ success: false, error: 'Failed to load website settings' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
        }

        const [creatorSession, adminSession] = await Promise.all([
            getCreatorSession(request).catch(() => null),
            getAdminSession(request).catch(() => null),
        ]);
        const isCreatorOwner = creatorSession?.id && Number(creatorSession.id) === Number(website.creator_id);
        const adminSiteId = adminSession?.website_id || adminSession?.websiteId || adminSession?.admin?.website_id;
        const isAuthorizedAdmin = adminSession?.id && (!adminSiteId || String(adminSiteId) === String(website.id));

        if (!isCreatorOwner && !isAuthorizedAdmin) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Creator or admin authentication required' }, { status: 401 });
        }

        const body = await request.json().catch(() => ({}));
        const websiteId = Number(website.id);
        let finalLogo = body.logo !== undefined || body.logo_url !== undefined ? (body.logo || body.logo_url || null) : undefined;
        let finalLogoId = body.logo_id !== undefined ? (body.logo_id || null) : undefined;
        if (body.remove_logo || (body.logo === '' && website.logo_id)) {
            if (website.logo_id) {
                await deleteImage(website.logo_id).catch(() => {});
            }
            finalLogo = null;
            finalLogoId = null;
        } else if (finalLogo && typeof finalLogo === 'string' && finalLogo.startsWith('data:image/')) {
            if (website.logo_id) {
                await deleteImage(website.logo_id).catch(() => {});
            }
            const up = await uploadImage(finalLogo, CLOUDINARY_FOLDERS.website(websiteId).images.branding);
            finalLogo = up.url;
            finalLogoId = up.publicId;
        }
        let finalFavicon = body.favicon !== undefined ? (body.favicon || null) : undefined;
        let finalFaviconId = body.favicon_id !== undefined ? (body.favicon_id || null) : undefined;
        if (body.remove_favicon || (body.favicon === '' && website.favicon_id)) {
            if (website.favicon_id) {
                await deleteImage(website.favicon_id).catch(() => {});
            }
            finalFavicon = null;
            finalFaviconId = null;
        } else if (finalFavicon && typeof finalFavicon === 'string' && (finalFavicon.startsWith('data:image/') || finalFavicon.startsWith('data:application/'))) {
            if (website.favicon_id) {
                await deleteImage(website.favicon_id).catch(() => {});
            }
            const up = await uploadImage(finalFavicon, CLOUDINARY_FOLDERS.website(websiteId).images.branding);
            finalFavicon = up.url;
            finalFaviconId = up.publicId;
        }

        const themeIdParam = body.theme_id ? Number(body.theme_id) : null;
        const nextLang = body.default_language !== undefined ? normalizeLocale(body.default_language) : null;

        const res = await queryDb(
            `UPDATE websites
             SET name = COALESCE($1, name),
                 contact_phone = COALESCE($2, contact_phone),
                 contact_email = COALESCE($3, contact_email),
                 address = COALESCE($4, address),
                 primary_color = COALESCE($5, primary_color),
                 secondary_color = COALESCE($6, secondary_color),
                 institution_type = COALESCE($7, institution_type),
                 eiin_number = COALESCE($8, eiin_number),
                 currency = COALESCE($9, currency),
                 default_language = COALESCE($10, default_language),
                 logo = CASE WHEN $11::boolean THEN $12 ELSE logo END,
                 logo_id = CASE WHEN $11::boolean THEN $13 ELSE logo_id END,
                 favicon = CASE WHEN $14::boolean THEN $15 ELSE favicon END,
                 favicon_id = CASE WHEN $14::boolean THEN $16 ELSE favicon_id END,
                 facebook_url = COALESCE($17, facebook_url),
                 twitter_url = COALESCE($18, twitter_url),
                 instagram_url = COALESCE($19, instagram_url),
                 youtube_url = COALESCE($20, youtube_url),
                 linkedin_url = COALESCE($21, linkedin_url),
                 is_maintenance_mode = COALESCE($22, is_maintenance_mode),
                 maintenance_message = COALESCE($23, maintenance_message),
                 font_family = COALESCE($24, font_family),
                 heading_font = COALESCE($25, heading_font),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $26
             RETURNING *`,
            [
                body.school_name || body.name || null,
                body.contact_phone || null,
                body.contact_email || null,
                body.address || null,
                body.primary_color || null,
                body.secondary_color || null,
                body.institution_type || null,
                body.eiin_number || null,
                body.currency ? String(body.currency).trim().toUpperCase() : null,
                nextLang,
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
            ]
        );

        let updated = res.rows[0];
        if (themeIdParam && updated) {
            await ensureWebsiteCustomThemeExtracted({
                websiteId,
                creatorId: Number(updated.creator_id),
                themeId: themeIdParam,
            });
            const reFetched = await queryDb(`SELECT * FROM websites WHERE id = $1 LIMIT 1`, [websiteId]);
            if (reFetched.rows[0]) updated = reFetched.rows[0];
        }

        const payloadSettings = {
            id: updated.id,
            website_id: updated.id,
            name: updated.name,
            school_name: updated.name,
            slug: updated.slug,
            logo_url: updated.logo,
            logo: updated.logo,
            favicon: updated.favicon,
            primary_color: updated.primary_color,
            secondary_color: updated.secondary_color,
            theme_id: updated.theme_id ? Number(updated.theme_id) : null,
            active_custom_theme_id: updated.active_custom_theme_id ? Number(updated.active_custom_theme_id) : null,
            default_language: updated.default_language || 'en',
            font_family: updated.font_family || 'Inter',
            heading_font: updated.heading_font || updated.font_family || 'Inter',
            currency: updated.currency || 'BDT',
            meta_title: `${updated.name} - Academic Excellence & Growth`,
            meta_description: `Official portal for ${updated.name}.`,
        };
        await invalidateWebsiteCache(websiteId);
        return NextResponse.json({
            success: true,
            message: 'Website settings updated successfully',
            settings: payloadSettings,
            payload: { settings: payloadSettings },
        });
    }
    catch (error: any) {
        console.error('Error updating website settings:', error);
        return NextResponse.json({ success: false, error: 'Failed to update website settings' }, { status: 500 });
    }
}
export const POST = PUT;
