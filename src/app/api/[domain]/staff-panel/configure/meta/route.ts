import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, getCreatorSession } from 'src/lib/middleware/creator';
import { getStaffSession, hasStaffModulePermission } from 'src/lib/middleware/staff';
async function verifyStaffAccess(request: any, context: any, action: 'view' | 'edit' | 'delete' = 'view') {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    const staffSession = await getStaffSession(request);
    if (staffSession) {
        const staffWebsiteId = staffSession?.website_id || staffSession?.websiteId || staffSession?.staff?.websiteId || staffSession?.staff?.website_id;
        if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
            return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
        }
        const hasPerm =
            hasStaffModulePermission(staffSession, ['configure-meta', 'settings', 'communications'], action) ||
            (action === 'edit' && hasStaffModulePermission(staffSession, ['configure-meta', 'settings', 'communications'], 'create'));
        if (!hasPerm) {
            return { error: `Forbidden: Insufficient privileges to ${action} Meta configuration.`, status: 403 };
        }
        return { website, staffSession };
    }
    const creatorSession = await getCreatorSession(request);
    if (creatorSession) {
        const creatorId = creatorSession?.id || creatorSession?.creator?.id;
        const isOwner = website.creator_id && String(website.creator_id) === String(creatorId);
        const isAdmin = Boolean(creatorSession.is_admin || creatorSession.is_superadmin || creatorSession.isDeveloper || creatorSession.creator?.is_admin);
        if (isOwner || isAdmin) {
            return { website, staffSession: null, creatorSession };
        }
    }
    return { error: 'Unauthorized: Staff or administrator access required.', status: 401 };
}
function maskSecret(val: any) {
    if (!val)
        return '';
    if (val.length <= 8)
        return '••••••••';
    return val.slice(0, 6) + '••••••••••••••••' + val.slice(-4);
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const result = await queryDb(`SELECT id, website_id, meta_webhook_verify_token, meta_app_secret, meta_app_id,
              meta_page_access_token, whatsapp_phone_number_id, is_active, created_at, updated_at
       FROM website_meta
       WHERE website_id = $1
       LIMIT 1`, [auth.website.id]);
        const host = request.headers.get('x-forwarded-host') || request.headers.get('host') || 'localhost:3000';
        const forwardedProto = request.headers.get('x-forwarded-proto');
        const protocol = forwardedProto ? forwardedProto.split(',')[0].trim() : (host.includes('localhost') || host.includes('127.0.0.1') ? 'http' : 'https');
        const webhookCallbackUrl = `${protocol}://${host}/api/marketing/meta/webhook`;
        if (result.rows.length === 0) {
            return NextResponse.json({
                success: true,
                configured: false,
                meta: null,
                webhookCallbackUrl,
                message: 'No custom Meta environment keys configured yet.'
            });
        }
        const row = result.rows[0];
        return NextResponse.json({
            success: true,
            configured: true,
            webhookCallbackUrl,
            meta: {
                id: row.id,
                website_id: row.website_id,
                meta_webhook_verify_token: row.meta_webhook_verify_token || '',
                meta_app_secret: maskSecret(row.meta_app_secret),
                meta_app_secret_masked: maskSecret(row.meta_app_secret),
                has_app_secret: Boolean(row.meta_app_secret),
                meta_app_id: row.meta_app_id || '',
                meta_page_access_token: maskSecret(row.meta_page_access_token),
                meta_page_access_token_masked: maskSecret(row.meta_page_access_token),
                has_page_token: Boolean(row.meta_page_access_token),
                whatsapp_phone_number_id: row.whatsapp_phone_number_id || '',
                is_active: Boolean(row.is_active),
                created_at: row.created_at,
                updated_at: row.updated_at
            }
        });
    }
    catch (error: any) {
        console.error('Error in GET /configure/meta:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    return handleSaveMeta(request, context);
}
export async function PUT(request: any, context: any) {
    return handleSaveMeta(request, context);
}
async function handleSaveMeta(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json().catch(() => ({}));
        const { meta_webhook_verify_token, meta_app_secret, meta_app_id, meta_page_access_token, whatsapp_phone_number_id, is_active } = body;
        const existing = await queryDb(`SELECT meta_app_secret, meta_page_access_token FROM website_meta WHERE website_id = $1 LIMIT 1`, [auth.website.id]);
        let finalAppSecret = meta_app_secret !== undefined ? String(meta_app_secret).trim() : null;
        let finalPageToken = meta_page_access_token !== undefined ? String(meta_page_access_token).trim() : null;
        if (existing.rows.length > 0) {
            const prev = existing.rows[0];
            if (!finalAppSecret || finalAppSecret.includes('••••')) {
                finalAppSecret = prev.meta_app_secret;
            }
            if (!finalPageToken || finalPageToken.includes('••••')) {
                finalPageToken = prev.meta_page_access_token;
            }
        }
        const upsertRes = await queryDb(`INSERT INTO website_meta (
         website_id,
         meta_webhook_verify_token,
         meta_app_secret,
         meta_app_id,
         meta_page_access_token,
         whatsapp_phone_number_id,
         is_active,
         updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP)
       ON CONFLICT (website_id) DO UPDATE SET
         meta_webhook_verify_token = EXCLUDED.meta_webhook_verify_token,
         meta_app_secret = EXCLUDED.meta_app_secret,
         meta_app_id = EXCLUDED.meta_app_id,
         meta_page_access_token = EXCLUDED.meta_page_access_token,
         whatsapp_phone_number_id = EXCLUDED.whatsapp_phone_number_id,
         is_active = EXCLUDED.is_active,
         updated_at = CURRENT_TIMESTAMP
       RETURNING *`, [
            auth.website.id,
            meta_webhook_verify_token ? String(meta_webhook_verify_token).trim() : null,
            finalAppSecret,
            meta_app_id ? String(meta_app_id).trim() : null,
            finalPageToken,
            whatsapp_phone_number_id ? String(whatsapp_phone_number_id).trim() : null,
            is_active !== undefined ? Boolean(is_active) : true
        ]);
        const row = upsertRes.rows[0];
        return NextResponse.json({
            success: true,
            message: 'Meta environment configuration saved successfully.',
            meta: {
                id: row.id,
                website_id: row.website_id,
                meta_webhook_verify_token: row.meta_webhook_verify_token || '',
                meta_app_secret: maskSecret(row.meta_app_secret),
                meta_app_secret_masked: maskSecret(row.meta_app_secret),
                has_app_secret: Boolean(row.meta_app_secret),
                meta_app_id: row.meta_app_id || '',
                meta_page_access_token: maskSecret(row.meta_page_access_token),
                meta_page_access_token_masked: maskSecret(row.meta_page_access_token),
                has_page_token: Boolean(row.meta_page_access_token),
                whatsapp_phone_number_id: row.whatsapp_phone_number_id || '',
                is_active: Boolean(row.is_active),
                created_at: row.created_at,
                updated_at: row.updated_at
            }
        });
    }
    catch (error: any) {
        console.error('Error in save /configure/meta:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'delete');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        await queryDb(`DELETE FROM website_meta WHERE website_id = $1`, [auth.website.id]);
        return NextResponse.json({
            success: true,
            message: 'Meta configuration cleared successfully.'
        });
    }
    catch (error: any) {
        console.error('Error in DELETE /configure/meta:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
