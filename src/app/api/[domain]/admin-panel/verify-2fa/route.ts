import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { generateToken, createAdminSession, setAdminSessionCookie, } from 'src/lib/middleware/admin';
import { getClientIp, getUserAgent, inspectMalwareAndAttacks, checkRateLimit, recordSuccessfulLogin, } from 'src/lib/security/shield';
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const attackInspection = await inspectMalwareAndAttacks(request, body);
        if (attackInspection.isBlocked) {
            return NextResponse.json({ success: false, error: attackInspection.error }, { status: attackInspection.status || 403 });
        }
        const ip = getClientIp(request);
        const userAgent = getUserAgent(request);
        const raw = String(body.identifier || body.email || body.phone || body.number || '').trim();
        const code = String(body.code || body.twoFactorCode || '').trim();
        if (!raw || !code) {
            return NextResponse.json({ success: false, error: 'Identifier and 6-digit security code are required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail || raw,
            action: 'admin_2fa_verify',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 900,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        const adminRes = await queryDb(`SELECT ws.id, ws.website_id, ws.name, ws.email, ws.number, COALESCE(ws.phone, ws.number) AS phone,
              ws.address, ws.is_active, ws.is_registered, ws.is_two_factor_enabled,
              ws.two_factor_code, ws.two_factor_expires,
              ws.grade_id, ws.username, ws.bio,
              gp.name AS grade_name
       FROM website_admins ws
       LEFT JOIN website_admin_pay_scale gp ON gp.id = ws.grade_id
       WHERE ws.website_id = $1 
         AND (
           LOWER(ws.email) = $2 
           OR ws.number = $3 
           OR ws.phone = $3 
           OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(ws.phone, ws.number, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
         )
       LIMIT 1`, [website.id, cleanEmail, raw, phoneDigits]);
        if (adminRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admin account not found.' }, { status: 404 });
        }
        const admin = adminRes.rows[0];
        if (!admin.is_active) {
            return NextResponse.json({ success: false, error: 'Admin account is currently deactivated.' }, { status: 403 });
        }
        if (!admin.two_factor_code || admin.two_factor_code !== code) {
            return NextResponse.json({ success: false, error: 'Invalid security code. Please check and try again.' }, { status: 400 });
        }
        if (!admin.two_factor_expires || new Date(admin.two_factor_expires) < new Date()) {
            return NextResponse.json({ success: false, error: 'Security code has expired. Please request a new code.' }, { status: 410 });
        }
        await queryDb(`UPDATE website_admins
       SET two_factor_code = NULL, two_factor_expires = NULL, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`, [admin.id]);
        await recordSuccessfulLogin({
            table: 'website_admins',
            id: admin.id,
            websiteId: website.id,
            ip,
            userAgent,
        });
        const token = generateToken({
            id: admin.id,
            email: admin.email,
            websiteId: website.id,
            name: admin.name,
        });
        await createAdminSession({
            websiteId: website.id,
            adminId: admin.id,
            token,
            request,
        });
        const adminData = {
            id: admin.id,
            name: admin.name,
            email: admin.email,
            number: admin.number,
            phone: admin.phone || admin.number,
            address: admin.address,
            username: admin.username,
            gradeId: admin.grade_id,
            gradeName: admin.grade_name || null,
            designation: admin.grade_name || 'Admin Member',
            isTwoFactorEnabled: Boolean(admin.is_two_factor_enabled),
            isActive: Boolean(admin.is_active),
        };
        const response = NextResponse.json({
            success: true,
            message: 'Two-factor verification successful.',
            token,
            admin: adminData,
            payload: { admin: adminData },
            paylod: { admin: adminData },
        });
        await setAdminSessionCookie(response, token, request, website.subdomain || website.slug);
        const tenantSlug = website.subdomain || website.slug || '';
        if (tenantSlug) {
            response.cookies.set('x-website-domain', tenantSlug, { path: '/', maxAge: 7 * 86400 });
            response.cookies.set('x-domain', tenantSlug, { path: '/', maxAge: 7 * 86400 });
        }
        return response;
    }
    catch (error: any) {
        console.error('Error during admin 2FA verification:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error during 2FA verification.' }, { status: 500 });
    }
}
