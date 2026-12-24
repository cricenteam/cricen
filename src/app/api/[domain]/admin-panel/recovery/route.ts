import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { hashPassword, revokeAllAdminSessions } from 'src/lib/middleware/admin';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { getClientIp, inspectMalwareAndAttacks, checkRateLimit, checkOtpDispatchRateLimit, recordOtpDispatch, generateSecureOtp, } from 'src/lib/security/shield';
function buildAdminRecoveryUrl(website: any, token: any, request: any) {
    const origin = getWebsiteUrl(website, request);
    return `${origin}/auth/access/admin/recovery?token=${encodeURIComponent(token)}`;
}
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
        const raw = String(body.identifier || body.email || body.phone || body.number || '').trim();
        if (!raw) {
            return NextResponse.json({ success: false, error: 'Email address or phone number is required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail || raw,
            action: 'admin_recovery_request',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 1800,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        const otpRate = await checkOtpDispatchRateLimit({
            identifier: cleanEmail || raw,
            phone: phoneDigits,
            email: cleanEmail,
            ip,
        });
        if (!otpRate.isAllowed) {
            return NextResponse.json({
                success: false,
                error: otpRate.error,
                waitSeconds: otpRate.waitSeconds,
                remainingMinutes: otpRate.remainingMinutes,
            }, { status: 429 });
        }
        const adminRes = await queryDb(`SELECT ws.id, ws.name, ws.email, ws.number, COALESCE(ws.phone, ws.number) AS phone,
              ws.is_active, ws.recovery_token_expires
       FROM website_admins ws
       WHERE ws.website_id = $1 
         AND (
           LOWER(ws.email) = $2 
           OR ws.number = $3 
           OR ws.phone = $3 
           OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(ws.phone, ws.number, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
         )
       LIMIT 1`, [website.id, cleanEmail, raw, phoneDigits]);
        if (adminRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No admin account found with this email or phone number on this campus.' }, { status: 404 });
        }
        const admin = adminRes.rows[0];
        if (!admin.is_active) {
            return NextResponse.json({ success: false, error: 'This admin account is deactivated. Please contact campus administration.' }, { status: 403 });
        }
        if (!admin.email) {
            return NextResponse.json({ success: false, error: 'No email address registered on this admin account.' }, { status: 400 });
        }
        const generatedToken = generateSecureOtp(6);
        await queryDb(`UPDATE website_admins
       SET recovery_token = $1, 
           recovery_token_expires = CURRENT_TIMESTAMP + INTERVAL '1 hour',
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`, [generatedToken, admin.id]);
        const channel = 'email';
        await recordOtpDispatch({
            identifier: admin.email,
            phone: admin.phone || admin.number,
            email: admin.email,
            channel,
            purpose: 'admin_recovery',
            ip,
        });
        const recoveryUrl = buildAdminRecoveryUrl(website, generatedToken, request);
        try {
            const html = buildStyledEmail({
                title: 'Reset Admin Portal Password',
                subtitle: `${website.name} — Admin Operations Portal`,
                institutionName: website.name,
                recipientName: admin.name,
                bodyParagraphs: [
                    'We received a request to reset the password for your institutional admin account.',
                ],
                code: generatedToken,
                codeLabel: '6-Digit Password Recovery Code',
                steps: [
                    'Click "Reset Admin Password" below to open the reset form, OR enter the 6-digit recovery code on the Admin Recovery page.',
                    'Choose a strong new password and save your changes.',
                    'Sign in again using your updated credentials.',
                ],
                expiryText: 'Valid for 1 hour',
                actionUrl: recoveryUrl,
                actionText: 'Reset Admin Password',
                footerNote: 'If you did not request this reset, you can safely ignore this email; your current password remains secure.',
            });
            await sendEmail({
                to: admin.email,
                toName: admin.name,
                fromName: website.name || undefined,
                subject: `${website.name} - Admin Password Recovery Code`,
                html,
                text: `Your admin password recovery code is: ${generatedToken}.\nOr reset directly using this link: ${recoveryUrl}\nValid for 60 minutes.`,
                websiteId: website.id,
                recipientType: 'admin',
                recipientId: admin.id,
                purpose: 'admin_recovery',
                ip,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: mailErr.message || 'Failed to dispatch recovery email.' }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'Password recovery code and link sent via email. Please check your inbox.',
            channel,
            hasPhone: Boolean(admin.phone || admin.number),
            hasEmail: Boolean(admin.email),
        });
    }
    catch (error: any) {
        console.error('Error during admin recovery request:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error during password recovery request.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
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
        const { token } = body;
        const newPassword = body.password || body.newPassword;
        const raw = String(body.identifier || body.email || body.phone || body.number || '').trim();
        if (!token) {
            return NextResponse.json({ success: false, error: 'Password recovery code or token is required.' }, { status: 400 });
        }
        const resetRate = await checkRateLimit({
            ip,
            identifier: String(token).trim(),
            action: 'admin_reset_pw',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 900,
        });
        if (!resetRate.isAllowed) {
            return NextResponse.json({ success: false, error: resetRate.error }, { status: 429 });
        }
        if (!newPassword || String(newPassword).length < 6) {
            return NextResponse.json({ success: false, error: 'New password must be at least 6 characters in length.' }, { status: 400 });
        }
        const cleanToken = String(token).trim();
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        let queryText = `
      SELECT id, name, recovery_token_expires
      FROM website_admins
      WHERE website_id = $1 AND recovery_token = $2
    `;
        const queryParams = [website.id, cleanToken];
        if (raw) {
            queryText += ` AND (
        LOWER(email) = $3 
        OR number = $4 
        OR phone = $4 
        OR (LENGTH($5) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(phone, number, ''), '\\D', '', 'g'), 10) = RIGHT($5, 10))
      )`;
            queryParams.push(cleanEmail, raw, phoneDigits);
        }
        queryText += ' LIMIT 1';
        const adminRes = await queryDb(queryText, queryParams);
        if (adminRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Invalid or unrecognized recovery code.' }, { status: 404 });
        }
        const admin = adminRes.rows[0];
        if (admin.recovery_token_expires && new Date(admin.recovery_token_expires) < new Date()) {
            return NextResponse.json({ success: false, error: 'This password recovery code has expired. Please request a new one.' }, { status: 410 });
        }
        const hashedPassword = await hashPassword(String(newPassword).trim());
        await queryDb(`UPDATE website_admins
       SET password = $1, 
           recovery_token = NULL, 
           recovery_token_expires = NULL, 
           failed_login_attempts = 0,
           locked_until = NULL,
           is_active = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`, [hashedPassword, admin.id]);
        await revokeAllAdminSessions(admin.id, website.id);
        return NextResponse.json({
            success: true,
            message: 'Password reset successfully. You may now log in with your new credentials.',
        });
    }
    catch (error: any) {
        console.error('Error during admin password reset:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error during password reset.' }, { status: 500 });
    }
}
