import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
import { getWebsiteHeadcountUsageAndLimits } from 'src/lib/database/usageLimiter';
async function verifyAdminAccess(request: any, context: any) {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    const adminSession = await getAdminSession(request);
    if (!adminSession) {
        return { error: 'Unauthorized: Admin access required.', status: 401 };
    }
    const adminWebsiteId = adminSession?.website_id ||
        adminSession?.websiteId ||
        adminSession?.admin?.websiteId ||
        adminSession?.admin?.website_id;
    if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    return { website, adminSession };
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const websiteId = auth.website.id;
        const domainsRes = await queryDb(`SELECT * FROM website_domains WHERE website_id = $1 ORDER BY is_primary DESC, created_at DESC`, [websiteId]);
        const storageRes = await queryDb(`SELECT * FROM website_storage_usages WHERE website_id = $1 ORDER BY storage_type ASC`, [websiteId]);
        let quotasRes = await queryDb(`SELECT * FROM website_usage_quotas WHERE website_id = $1`, [websiteId]);
        if (quotasRes.rows.length === 0) {
            const initQuota = await queryDb(`INSERT INTO website_usage_quotas (website_id, max_storage_bytes, sms_credits_total, sms_credits_used, email_credits_total, max_students, max_admins, max_custom_domains)
         VALUES ($1, 5368709120, 1000, 0, 5000, 500, 50, 2)
         RETURNING *`, [websiteId]);
            quotasRes = initQuota;
        }
        const [flagsRes, headcount] = await Promise.all([
            queryDb(`SELECT * FROM website_feature_flags WHERE website_id = $1 ORDER BY feature_key ASC`, [websiteId]),
            getWebsiteHeadcountUsageAndLimits(websiteId),
        ]);
        return NextResponse.json({
            success: true,
            domains: domainsRes.rows || [],
            storage_usages: storageRes.rows || [],
            quotas: {
                ...(quotasRes.rows[0] || {}),
                max_students: headcount.maxStudents,
                max_teachers: headcount.maxTeachers,
                max_admins: headcount.maxAdmins,
                max_officers: headcount.maxOfficers,
                active_students: headcount.activeStudents,
                total_students: headcount.totalStudents,
                exited_students: headcount.exitedStudents,
                active_teachers: headcount.activeTeachers,
                active_admin: headcount.activeAdmins,
                active_officers: headcount.activeOfficers,
            },
            headcount,
            feature_flags: flagsRes.rows || [],
        });
    }
    catch (error: any) {
        console.error('Error in tenant-quotas GET:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json();
        const { action } = body;
        const websiteId = auth.website.id;
        if (action === 'add_domain') {
            const { domain, is_primary } = body;
            if (!domain) {
                return NextResponse.json({ success: false, error: 'Domain name is required' }, { status: 400 });
            }
            const cleanDomain = String(domain).toLowerCase().trim().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
            const verificationToken = `sii-verify-${Math.random().toString(36).substring(2, 15)}`;
            const res = await queryDb(`INSERT INTO website_domains (website_id, domain, is_primary, ssl_status, verification_token, is_verified)
         VALUES ($1, $2, $3, 'pending', $4, FALSE)
         RETURNING *`, [websiteId, cleanDomain, Boolean(is_primary), verificationToken]);
            return NextResponse.json({ success: true, message: 'Domain registered successfully', domain: res.rows[0] });
        }
        if (action === 'toggle_flag') {
            const { feature_key, is_enabled, description, config } = body;
            if (!feature_key) {
                return NextResponse.json({ success: false, error: 'Feature key is required' }, { status: 400 });
            }
            const res = await queryDb(`INSERT INTO website_feature_flags (website_id, feature_key, is_enabled, description, config)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT (website_id, feature_key)
         DO UPDATE SET is_enabled = EXCLUDED.is_enabled,
                       description = COALESCE(EXCLUDED.description, website_feature_flags.description),
                       config = COALESCE(EXCLUDED.config, website_feature_flags.config),
                       updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [websiteId, feature_key.trim(), Boolean(is_enabled), description || null, JSON.stringify(config || {})]);
            return NextResponse.json({ success: true, message: 'Feature flag updated', flag: res.rows[0] });
        }
        return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in tenant-quotas POST:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const domainId = searchParams.get('domain_id');
        const flagKey = searchParams.get('feature_key');
        const websiteId = auth.website.id;
        if (domainId) {
            await queryDb(`DELETE FROM website_domains WHERE id = $1 AND website_id = $2`, [domainId, websiteId]);
            return NextResponse.json({ success: true, message: 'Domain deleted successfully' });
        }
        if (flagKey) {
            await queryDb(`DELETE FROM website_feature_flags WHERE feature_key = $1 AND website_id = $2`, [flagKey, websiteId]);
            return NextResponse.json({ success: true, message: 'Feature flag removed' });
        }
        return NextResponse.json({ success: false, error: 'Target ID not provided' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in tenant-quotas DELETE:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
