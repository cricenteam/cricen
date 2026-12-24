import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hashPassword } from 'src/lib/middleware/developer';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { SITE_NAME, getBaseUrl } from 'src/lib/database/secret';
import { getClientIp, inspectMalwareAndAttacks, checkRateLimit, checkOtpDispatchRateLimit, recordOtpDispatch, generateSecureOtp } from 'src/lib/security/shield';
import { invalidateDeveloperCache, invalidateDeveloperLoginSessionCache } from 'src/lib/redis/redisClient';
export async function POST(request: any) {
    try {
        const body = await request.json().catch(() => ({}));
        const attackInspection = await inspectMalwareAndAttacks(request, body);
        if (attackInspection.isBlocked) {
            return NextResponse.json({ success: false, error: attackInspection.error }, { status: attackInspection.status || 403 });
        }
        const ip = getClientIp(request);
        const { action = 'request_token', token, newPassword } = body;
        const raw = String(body.identifier || body.email || body.phone || '').trim();
        if (!raw) {
            return NextResponse.json({ success: false, error: 'Email or phone number is required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        if (action === 'reset_password' || (token && newPassword)) {
            const resetRate = await checkRateLimit({
                ip,
                identifier: cleanEmail,
                action: 'dev_reset_pw',
                maxAttempts: 5,
                windowSeconds: 600,
                blockDurationSeconds: 900,
            });
            if (!resetRate.isAllowed) {
                return NextResponse.json({ success: false, error: resetRate.error }, { status: 429 });
            }
            if (!token || !newPassword) {
                return NextResponse.json({ success: false, error: 'Token and new password are required.' }, { status: 400 });
            }
            if (String(newPassword).length < 6) {
                return NextResponse.json({ success: false, error: 'Password must be at least 6 characters long.' }, { status: 400 });
            }
            const adminRes = await queryDb(`SELECT * FROM developers 
         WHERE (LOWER(email) = $1 
            OR phone = $2 
            OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10)))
           AND recovery_token = $4 
           AND recovery_token_expires > CURRENT_TIMESTAMP 
         LIMIT 1`, [cleanEmail, raw, phoneDigits, token.trim()]);
            if (adminRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Invalid or expired recovery token.' }, { status: 400 });
            }
            if (adminRes.rows[0].is_active === false) {
                return NextResponse.json({ success: false, error: 'This developer account has been deactivated.' }, { status: 403 });
            }
            const hashedPassword = await hashPassword(newPassword.trim());
            await queryDb(`UPDATE developers 
         SET password = $1, 
             recovery_token = NULL, 
             recovery_token_expires = NULL,
             verification_token = NULL,
             verification_token_expires = NULL,
             two_factor_code = NULL,
             two_factor_expires = NULL,
             failed_login_attempts = 0,
             locked_until = NULL,
             email_verified = TRUE,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`, [hashedPassword, adminRes.rows[0].id]);
            try {
                await queryDb('UPDATE developer_login_sessions SET is_active = FALSE WHERE developer_id = $1', [adminRes.rows[0].id]);
                await invalidateDeveloperLoginSessionCache(adminRes.rows[0].id);
                await invalidateDeveloperCache(adminRes.rows[0].id, adminRes.rows[0].email);
            }
            catch (_: any) { }
            return NextResponse.json({
                success: true,
                message: 'Password reset successfully. You may now login.',
            });
        }
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail,
            action: 'dev_recovery_request',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 1800,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        const otpRate = await checkOtpDispatchRateLimit({
            identifier: cleanEmail,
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
        const dbAdmin = await queryDb(`SELECT * FROM developers 
       WHERE LOWER(email) = $1 
          OR phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`, [cleanEmail, raw, phoneDigits]);
        if (dbAdmin.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No developer account found with this email or phone number.' }, { status: 404 });
        }
        const admin = dbAdmin.rows[0];
        const targetEmail = admin.email;
        const targetPhone = admin.phone;
        const generatedToken = generateSecureOtp(6);
        await queryDb(`UPDATE developers 
       SET recovery_token = $1, recovery_token_expires = CURRENT_TIMESTAMP + INTERVAL '1 hour', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`, [generatedToken, admin.id]);
        const recoveryUrl = `${getBaseUrl(request)}/developer-auth/recovery?token=${encodeURIComponent(generatedToken)}&email=${encodeURIComponent(targetEmail)}`;
        try {
            const emailHtml = buildStyledEmail({
                title: 'Reset Developer Password',
                subtitle: `${SITE_NAME} — Developer Security Recovery`,
                recipientName: admin.name || 'Developer',
                bodyParagraphs: [
                    'We received a password recovery request for your platform developer account.',
                ],
                code: generatedToken,
                codeLabel: '6-Digit Recovery Token',
                steps: [
                    'Click "Reset Developer Password" below to open the recovery screen with your email and token pre-filled, OR enter the 6-digit token manually.',
                    'Set your new password (at least 6 characters).',
                    'Keep this token private and never share it with anyone.',
                ],
                expiryText: 'Valid for 60 minutes',
                actionUrl: recoveryUrl,
                actionText: 'Reset Developer Password',
                footerNote: 'If you did not request this recovery token, your current password remains unchanged.',
            });
            await sendEmail({
                to: targetEmail,
                toName: admin.name || 'Developer',
                subject: `Developer Security Recovery Token - ${SITE_NAME}`,
                html: emailHtml,
                text: `Your security recovery token is: ${generatedToken}.\nOr reset directly using this link: ${recoveryUrl}\nValid for 60 minutes.`,
                recipientType: 'developer',
                recipientId: admin.id,
                purpose: 'developer_recovery',
                ip,
            });
            await recordOtpDispatch({
                identifier: targetEmail,
                phone: targetPhone,
                email: targetEmail,
                channel: 'email',
                purpose: 'recovery',
                ip,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: `Failed to send recovery email: ${mailErr.message || 'Email delivery failed'}` }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'A security recovery token has been sent to your registered email address.',
            channel: 'email',
            cooldownSeconds: 60,
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Error processing recovery request.' }, { status: 500 });
    }
}
