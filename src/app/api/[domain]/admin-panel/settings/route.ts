import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, getCreatorSession, invalidateWebsiteCache } from 'src/lib/middleware/creator';
import { getAdminSession, hasAdminModulePermission } from 'src/lib/middleware/admin';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { ensureWebsiteCurrencies, setWebsiteBaseCurrency, getGatewaysForCurrency } from 'src/lib/database/paymentGateways';
import { ensureWebsiteCustomThemeExtracted } from 'src/lib/themes/themeService';
import { invalidateWebsiteThemeAndPagesCache } from 'src/lib/redis/redisClient';
async function authorizeSettingsAccess(request: any, website: any, action: any = 'view') {
    const adminSession = await getAdminSession(request);
    if (adminSession) {
        const adminWebsiteId = adminSession?.website_id ||
            adminSession?.websiteId ||
            adminSession?.admin?.websiteId ||
            adminSession?.admin?.website_id;
        if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
            return { authorized: false, error: 'Forbidden: Cross-tenant access denied.', status: 403 };
        }
        if (action === 'edit') {
            const isSuper = Boolean(adminSession.is_superadmin ||
                adminSession.is_admin ||
                adminSession.admin?.is_superadmin ||
                adminSession.admin?.is_admin);
            const hasPerm = isSuper ||
                hasAdminModulePermission(adminSession, 'settings', 'edit') ||
                hasAdminModulePermission(adminSession, 'fees', 'edit') ||
                hasAdminModulePermission(adminSession, 'accounting', 'edit');
            if (!hasPerm) {
                return {
                    authorized: false,
                    error: 'Forbidden: Insufficient privileges. You do not have permission to modify institutional settings or currency.',
                    status: 403
                };
            }
        } else {
            const isSuper = Boolean(adminSession.is_superadmin ||
                adminSession.is_admin ||
                adminSession.admin?.is_superadmin ||
                adminSession.admin?.is_admin);
            const hasView = isSuper ||
                hasAdminModulePermission(adminSession, 'settings', 'view') ||
                hasAdminModulePermission(adminSession, 'system', 'view') ||
                hasAdminModulePermission(adminSession, 'fees', 'view') ||
                hasAdminModulePermission(adminSession, 'accounting', 'view');
            if (!hasView) {
                return {
                    authorized: false,
                    error: 'Forbidden: You do not have view permission for institutional settings.',
                    status: 403
                };
            }
        }
        return { authorized: true, user: adminSession, role: 'admin' };
    }
    const creatorSession = await getCreatorSession(request);
    if (creatorSession) {
        const creatorId = creatorSession?.id || creatorSession?.creator?.id;
        const isOwner = website.creator_id && String(website.creator_id) === String(creatorId);
        const isAdmin = Boolean(creatorSession.is_admin ||
            creatorSession.is_superadmin ||
            creatorSession.creator?.is_admin);
        if (isOwner || isAdmin) {
            return { authorized: true, user: creatorSession, role: 'creator' };
        }
        return { authorized: false, error: 'Forbidden: Institution tenant ownership mismatch.', status: 403 };
    }
    return {
        authorized: false,
        error: 'Unauthorized: Admin or administrator authentication required to access website settings.',
        status: 401
    };
}
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const auth = await authorizeSettingsAccess(request, website, 'view');
        if (!auth.authorized) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const baseCurrency = String(website.currency || 'BDT').toUpperCase().trim();
        const currencies = await ensureWebsiteCurrencies(website.id, baseCurrency);
        const compatibleGateways = await getGatewaysForCurrency(baseCurrency);
        const allGatewaysRes = await queryDb(`SELECT code, name, category, description, logo_icon, website_url, supported_currencies, is_active
       FROM website_payment_gateways
       WHERE is_active = TRUE
       ORDER BY category ASC, name ASC`);
        const mergedSettings = {
            id: website.id,
            name: website.name || '',
            institution_type: website.institution_type || 'School',
            eiin_number: website.eiin_number || '',
            currency: baseCurrency,
            logo: website.logo || '',
            logo_id: website.logo_id || '',
            favicon: website.favicon || '',
            favicon_id: website.favicon_id || '',
            theme: website.theme || 'default',
            font_family: website.font_family || 'Inter',
            heading_font: website.heading_font || website.font_family || 'Inter',
            primary_color: website.primary_color || '#1e40af',
            secondary_color: website.secondary_color || '#0ea5e9',
            is_maintenance_mode: Boolean(website.is_maintenance_mode),
            maintenance_message: website.maintenance_message ||
                'Our campus portal is temporarily under scheduled maintenance. Please check back shortly.',
            status: website.status || 'active',
            subdomain: website.subdomain || '',
            custom_domain: website.custom_domain || '',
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
            updated_at: website.updated_at,
        };
        return NextResponse.json({
            success: true,
            settings: mergedSettings,
            currencies,
            compatible_gateways: compatibleGateways,
            all_gateways: allGatewaysRes.rows,
            payload: { settings: mergedSettings },
            paylod: { settings: mergedSettings },
        });
    }
    catch (error: any) {
        console.error('Error fetching website settings in admin API:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error fetching website settings.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const auth = await authorizeSettingsAccess(request, website, 'edit');
        if (!auth.authorized) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const data = body.data || body;
        let finalLogo = data.logo !== undefined ? (data.logo ? String(data.logo).trim() : null) : undefined;
        let finalLogoId = data.logo_id !== undefined ? (data.logo_id ? String(data.logo_id).trim() : null) : undefined;
        if (data.remove_logo || (data.logo === '' && website.logo_id)) {
            if (website.logo_id) {
                try {
                    await deleteImage(website.logo_id);
                }
                catch (e: any) {
                    console.warn('Could not delete old logo from Cloudinary:', e.message);
                }
            }
            finalLogo = null;
            finalLogoId = null;
        }
        else if (data.logo && typeof data.logo === 'string' && data.logo.startsWith('data:image/')) {
            try {
                if (website.logo_id) {
                    try {
                        await deleteImage(website.logo_id);
                    }
                    catch (e: any) {
                        console.warn('Could not delete old logo before replacement:', e.message);
                    }
                }
                const uploadRes = await uploadImage(data.logo, CLOUDINARY_FOLDERS.website(website.id).images.branding);
                finalLogo = uploadRes.url;
                finalLogoId = uploadRes.publicId;
            }
            catch (uploadErr: any) {
                console.error('Failed to upload logo to Cloudinary:', uploadErr);
                return NextResponse.json({ success: false, error: `Failed to upload logo to Cloudinary: ${uploadErr.message}` }, { status: 500 });
            }
        }
        let finalFavicon = data.favicon !== undefined ? (data.favicon ? String(data.favicon).trim() : null) : undefined;
        let finalFaviconId = data.favicon_id !== undefined ? (data.favicon_id ? String(data.favicon_id).trim() : null) : undefined;
        if (data.remove_favicon || (data.favicon === '' && website.favicon_id)) {
            if (website.favicon_id) {
                try {
                    await deleteImage(website.favicon_id);
                }
                catch (e: any) {
                    console.warn('Could not delete old favicon from Cloudinary:', e.message);
                }
            }
            finalFavicon = null;
            finalFaviconId = null;
        }
        else if (data.favicon &&
            typeof data.favicon === 'string' &&
            (data.favicon.startsWith('data:image/') || data.favicon.startsWith('data:application/'))) {
            try {
                if (website.favicon_id) {
                    try {
                        await deleteImage(website.favicon_id);
                    }
                    catch (e: any) {
                        console.warn('Could not delete old favicon before replacement:', e.message);
                    }
                }
                const uploadRes = await uploadImage(data.favicon, CLOUDINARY_FOLDERS.website(website.id).images.branding);
                finalFavicon = uploadRes.url;
                finalFaviconId = uploadRes.publicId;
            }
            catch (uploadErr: any) {
                console.error('Failed to upload favicon to Cloudinary:', uploadErr);
                return NextResponse.json({ success: false, error: `Failed to upload favicon to Cloudinary: ${uploadErr.message}` }, { status: 500 });
            }
        }
        let cleanCurrency = null;
        if (data.currency !== undefined && String(data.currency).trim()) {
            cleanCurrency = String(data.currency).trim().toUpperCase();
            await setWebsiteBaseCurrency(website.id, cleanCurrency);
        }
        const cleanThemeId = data.theme_id ? Number(data.theme_id) : null;
        const cleanLang = data.default_language !== undefined && String(data.default_language).trim()
            ? String(data.default_language).trim().toLowerCase()
            : null;
        const webRes = await queryDb(`UPDATE websites
       SET name = COALESCE($1, name),
           institution_type = COALESCE($2, institution_type),
           eiin_number = COALESCE($3, eiin_number),
           currency = COALESCE($4, currency),
           logo = CASE WHEN $5::boolean THEN $6 ELSE logo END,
           logo_id = CASE WHEN $5::boolean THEN $7 ELSE logo_id END,
           favicon = CASE WHEN $8::boolean THEN $9 ELSE favicon END,
           favicon_id = CASE WHEN $8::boolean THEN $10 ELSE favicon_id END,
           theme_id = COALESCE($11, theme_id),
           primary_color = COALESCE($12, primary_color),
           secondary_color = COALESCE($13, secondary_color),
           contact_email = COALESCE($14, contact_email),
           contact_phone = COALESCE($15, contact_phone),
           address = COALESCE($16, address),
           is_maintenance_mode = COALESCE($17, is_maintenance_mode),
           maintenance_message = COALESCE($18, maintenance_message),
           facebook_url = COALESCE($19, facebook_url),
           twitter_url = COALESCE($20, twitter_url),
           instagram_url = COALESCE($21, instagram_url),
           youtube_url = COALESCE($22, youtube_url),
           linkedin_url = COALESCE($23, linkedin_url),
           font_family = COALESCE($24, font_family),
           heading_font = COALESCE($25, heading_font),
           default_language = COALESCE($26, default_language),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $27
       RETURNING *`, [
            data.name !== undefined ? String(data.name).trim() : null,
            data.institution_type !== undefined ? String(data.institution_type).trim() : null,
            data.eiin_number !== undefined ? String(data.eiin_number).trim() : null,
            cleanCurrency,
            finalLogo !== undefined,
            finalLogo || null,
            finalLogoId || null,
            finalFavicon !== undefined,
            finalFavicon || null,
            finalFaviconId || null,
            cleanThemeId,
            data.primary_color !== undefined ? String(data.primary_color).trim() : null,
            data.secondary_color !== undefined ? String(data.secondary_color).trim() : null,
            data.contact_email !== undefined ? String(data.contact_email).trim() : null,
            data.contact_phone !== undefined ? String(data.contact_phone).trim() : null,
            data.address !== undefined ? String(data.address).trim() : null,
            data.is_maintenance_mode !== undefined ? Boolean(data.is_maintenance_mode) : null,
            data.maintenance_message !== undefined ? String(data.maintenance_message).trim() : null,
            data.facebook_url !== undefined ? String(data.facebook_url).trim() : null,
            data.twitter_url !== undefined ? String(data.twitter_url).trim() : null,
            data.instagram_url !== undefined ? String(data.instagram_url).trim() : null,
            data.youtube_url !== undefined ? String(data.youtube_url).trim() : null,
            data.linkedin_url !== undefined ? String(data.linkedin_url).trim() : null,
            data.font_family !== undefined ? String(data.font_family).trim() : null,
            data.heading_font !== undefined ? String(data.heading_font).trim() : null,
            cleanLang,
            website.id,
        ]);
        const updatedWebsite = webRes.rows[0];
        if (cleanThemeId && updatedWebsite?.creator_id) {
            await ensureWebsiteCustomThemeExtracted({
                websiteId: website.id,
                creatorId: Number(updatedWebsite.creator_id),
                themeId: cleanThemeId,
                syncColors: false,
            }).catch(() => null);
        }
        await invalidateWebsiteThemeAndPagesCache(website.id).catch(() => {});
        const updatedCurrency = updatedWebsite.currency || 'BDT';
        const updatedCurrencies = await ensureWebsiteCurrencies(website.id, updatedCurrency);
        const compatibleGateways = await getGatewaysForCurrency(updatedCurrency);
        const merged = {
            ...updatedWebsite,
            school_name: updatedWebsite.name,
            logo_url: updatedWebsite.logo,
            meta_title: `${updatedWebsite.name} - Academic Excellence & Growth`,
            meta_description: `Official portal for ${updatedWebsite.name}.`,
        };
        await invalidateWebsiteCache(website.id);
        return NextResponse.json({
            success: true,
            message: `Website settings and operating currency (${updatedCurrency}) updated successfully.`,
            settings: merged,
            currencies: updatedCurrencies,
            compatible_gateways: compatibleGateways,
            payload: { settings: merged },
            paylod: { settings: merged },
        });
    }
    catch (error: any) {
        console.error('Error updating website settings via admin route:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal Server Error updating website settings.' }, { status: 500 });
    }
}
