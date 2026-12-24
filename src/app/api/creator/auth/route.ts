import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { SITE_NAME, CREATOR_TOKEN, getBaseUrl } from 'src/lib/database/secret';
import { authenticateCreator, getCreatorSession, getCreatorRequestToken, clearCreatorSessionCookie, setCreatorSessionCookie, generateToken, hashPassword } from 'src/lib/middleware/creator';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getClientIp, getUserAgent, inspectMalwareAndAttacks, checkRateLimit, checkOtpDispatchRateLimit, recordOtpDispatch, enforceOtpCooldown, generateSecureOtp, sanitizeInput } from 'src/lib/security/shield';
import { invalidateCreatorCache, invalidatePanelSessionByToken, invalidatePanelSessionsByTag } from 'src/lib/redis/redisClient';
export async function handleAuthAction(body: any, request: any) {
    const attackCheck = await inspectMalwareAndAttacks(request, body);
    if (attackCheck.isBlocked) {
        return NextResponse.json({ success: false, error: attackCheck.error }, { status: attackCheck.status || 403 });
    }
    const ip = getClientIp(request);
    const userAgent = getUserAgent(request);
    const { action } = body;
    if (action === 'register') {
        const d = body.creatorData || body;
        if (d.hp_website || d.company_fax || d.bot_trap) {
            return NextResponse.json({
                success: true,
                message: 'Account registered successfully! A 6-digit verification code has been sent to your email.',
                creator: { id: 0, name: sanitizeInput(d.name), email: sanitizeInput(d.email), emailVerified: false },
            });
        }
        if (d.reg_timestamp && Date.now() - Number(d.reg_timestamp) < 800) {
            return NextResponse.json({ success: false, error: 'Registration submitted too quickly. Please try again.' }, { status: 429 });
        }
        const rateCheck = await checkRateLimit({
            ip,
            action: 'creator_register',
            maxAttempts: 3,
            windowSeconds: 3600,
            blockDurationSeconds: 3600,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        if (!d.name || !d.email || !d.password || !d.phone) {
            return NextResponse.json({ success: false, error: 'Name, email, phone number, and password are required.' }, { status: 400 });
        }
        const cleanName = sanitizeInput(d.name);
        const cleanEmail = sanitizeInput(d.email).toLowerCase();
        const cleanPhone = sanitizeInput(d.phone);
        if (cleanName.length < 2 || cleanName.length > 100) {
            return NextResponse.json({ success: false, error: 'Name must be between 2 and 100 characters.' }, { status: 400 });
        }
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
        }
        if (cleanPhone.length < 5 || cleanPhone.length > 30) {
            return NextResponse.json({ success: false, error: 'Please enter a valid phone number.' }, { status: 400 });
        }
        if (String(d.password).length < 6) {
            return NextResponse.json({ success: false, error: 'Password must be at least 6 characters long.' }, { status: 400 });
        }
        const phoneDigits = cleanPhone.replace(/\D/g, '');
        const existing = await queryDb(`SELECT id, email, phone FROM creators 
       WHERE LOWER(email) = $1 
          OR phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`, [cleanEmail, cleanPhone, phoneDigits]);
        if (existing.rows.length > 0) {
            const ex = existing.rows[0];
            if (ex.email && ex.email.toLowerCase() === cleanEmail) {
                return NextResponse.json({
                    success: false,
                    error: 'An account with this email already exists. Please log in.',
                    registeredWithPassword: true,
                }, { status: 409 });
            }
            return NextResponse.json({
                success: false,
                error: 'An account with this phone number already exists. Please log in.',
                registeredWithPassword: true,
            }, { status: 409 });
        }
        const hashedPassword = await hashPassword(d.password);
        const verificationCode = generateSecureOtp(6);
        const country = sanitizeInput(d.country) || null;
        const city = sanitizeInput(d.city) || null;
        const address = sanitizeInput(d.address) || null;
        const res = await queryDb(`INSERT INTO creators (name, email, password, phone, country, city, address, email_verified, verification_token, verification_token_expires, is_active, failed_login_attempts)
       VALUES ($1, $2, $3, $4, $5, $6, $7, FALSE, $8, CURRENT_TIMESTAMP + INTERVAL '24 hours', TRUE, 0)
       RETURNING id, name, email, phone, email_verified, is_active, created_at`, [
            cleanName,
            cleanEmail,
            hashedPassword,
            cleanPhone,
            country,
            city,
            address,
            verificationCode,
        ]);
        const newCreator = res.rows[0];
        const verifyUrl = `${getBaseUrl(request)}/creator/verify?token=${encodeURIComponent(verificationCode)}&email=${encodeURIComponent(cleanEmail)}`;
        try {
            await sendEmail({
                to: cleanEmail,
                toName: newCreator.name,
                subject: `Your Verification Code: ${verificationCode} - ${SITE_NAME}`,
                html: buildStyledEmail({
                    title: `Verify Your Creator Account`,
                    subtitle: `${SITE_NAME} — Account Activation`,
                    recipientName: newCreator.name,
                    bodyParagraphs: [
                        `Welcome to ${SITE_NAME}. Before creating your institution website, please verify your email address.`,
                    ],
                    code: verificationCode,
                    codeLabel: '6-Digit Verification Code',
                    steps: [
                        'Click "Verify Creator Account" below to open the verification page with your code pre-filled, OR enter the 6-digit code above manually.',
                        'Once confirmed, sign in to your Creator Workspace to manage packages and websites.',
                    ],
                    expiryText: 'Valid for 24 hours',
                    actionUrl: verifyUrl,
                    actionText: 'Verify Creator Account',
                    footerNote: 'If you did not create a Cricen creator account, you can safely ignore this email.',
                }),
                text: `Hello ${newCreator.name},\n\nYour ${SITE_NAME} creator verification code is: ${verificationCode}\nOr verify directly using this link: ${verifyUrl}\n\nExpires in 24 hours.`,
                recipientType: 'creator',
                recipientId: newCreator.id,
                purpose: 'creator_verification',
                ip,
            });
            await recordOtpDispatch({
                identifier: cleanEmail,
                phone: cleanPhone,
                email: cleanEmail,
                channel: 'email',
                purpose: 'registration',
                ip,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({
                success: false,
                error: `Account created, but failed to send verification email: ${mailErr.message || 'Email delivery failed'}. Please click Resend code.`,
                creator: {
                    id: newCreator.id,
                    name: newCreator.name,
                    email: newCreator.email,
                    emailVerified: false,
                },
            }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'Account registered successfully! A 6-digit verification code has been sent to your email.',
            creator: {
                id: newCreator.id,
                name: newCreator.name,
                email: newCreator.email,
                emailVerified: false,
            },
        });
    }
    if (action === 'verify') {
        const { token, code, email, identifier, phone } = body;
        const candidateCode = String(code || token || '').trim();
        const raw = String(email || identifier || phone || '').trim();
        if (!candidateCode || !raw) {
            return NextResponse.json({ success: false, error: 'Verification code and email or phone number are required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail,
            action: 'creator_verify',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 900,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        const res = await queryDb(`SELECT id, name, email, email_verified, verification_token, verification_token_expires 
       FROM creators 
       WHERE LOWER(email) = $1 
          OR phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`, [cleanEmail, raw, phoneDigits]);
        const creator = res.rows[0];
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Creator account not found.' }, { status: 404 });
        }
        if (creator.email_verified === true) {
            return NextResponse.json({
                success: true,
                message: 'Your account is already verified! You can log in directly.',
                alreadyVerified: true,
                creator: {
                    id: creator.id,
                    name: creator.name,
                    email: creator.email,
                    emailVerified: true,
                },
            });
        }
        if (!creator.verification_token || creator.verification_token.trim() !== candidateCode) {
            return NextResponse.json({ success: false, error: 'Invalid verification code.' }, { status: 400 });
        }
        if (creator.verification_token_expires && new Date(creator.verification_token_expires) < new Date()) {
            return NextResponse.json({ success: false, error: 'This verification code has expired. Please request a new code.', expired: true }, { status: 400 });
        }
        await queryDb(`UPDATE creators 
       SET email_verified = TRUE, 
           verification_token = NULL, 
           verification_token_expires = NULL, 
           failed_login_attempts = 0,
           locked_until = NULL,
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $1`, [creator.id]);
        await invalidateCreatorCache(creator.id, creator.email);
        const sessionToken = generateToken({ id: Number(creator.id), email: creator.email, role: 'creator', type: 'creator' }, '7d');
        await queryDb(`INSERT INTO creator_login_sessions (creator_id, token, ip_address, user_agent, expires_at)
       VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP + INTERVAL '7 days')`, [creator.id, sessionToken, ip, userAgent]).catch(() => { });
        await queryDb(`INSERT INTO creator_login_activities (creator_id, ip_address, user_agent, status)
       VALUES ($1, $2, $3, 'Success')`, [creator.id, ip, userAgent]).catch(() => { });
        const resp = NextResponse.json({
            success: true,
            message: 'Your creator account has been successfully verified! You are now logged in.',
            creator: {
                id: Number(creator.id),
                name: creator.name,
                email: creator.email,
                emailVerified: true,
                isVerified: true,
            },
            token: sessionToken,
        });
        await setCreatorSessionCookie(resp, sessionToken);
        return resp;
    }
    if (action === 'resend_verification') {
        const raw = String(body.email || body.identifier || body.phone || '').trim();
        const channel = 'email';
        if (!raw) {
            return NextResponse.json({ success: false, error: 'Email address or phone number is required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail,
            action: 'creator_resend_otp',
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
        const res = await queryDb(`SELECT id, name, email, phone, is_active, email_verified FROM creators 
       WHERE LOWER(email) = $1 
          OR phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`, [cleanEmail, raw, phoneDigits]);
        const creator = res.rows[0];
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Creator account not found with this email or phone number.' }, { status: 404 });
        }
        if (creator.is_active === false) {
            return NextResponse.json({ success: false, error: 'This account has been deactivated.' }, { status: 403 });
        }
        if (creator.email_verified === true) {
            return NextResponse.json({ success: true, message: 'This account is already verified! You can log in directly.', alreadyVerified: true });
        }
        const newCode = generateSecureOtp(6);
        await queryDb(`UPDATE creators 
       SET verification_token = $1, verification_token_expires = CURRENT_TIMESTAMP + INTERVAL '24 hours', updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`, [newCode, creator.id]);
        await invalidateCreatorCache(creator.id, creator.email);
        const targetEmail = creator.email;
        const targetPhone = creator.phone;
        const verifyUrl = `${getBaseUrl(request)}/creator/verify?token=${encodeURIComponent(newCode)}&email=${encodeURIComponent(targetEmail)}`;
        try {
            await sendEmail({
                to: targetEmail,
                toName: creator.name,
                subject: `Your Verification Code: ${newCode} - ${SITE_NAME}`,
                html: buildStyledEmail({
                    title: 'New Creator Verification Code',
                    subtitle: `${SITE_NAME} — Account Verification`,
                    recipientName: creator.name,
                    bodyParagraphs: [
                        'A new 6-digit verification code has been generated for your creator account.',
                    ],
                    code: newCode,
                    codeLabel: '6-Digit Verification Code',
                    steps: [
                        'Click "Verify Creator Account" below OR enter the 6-digit code on the verification screen.',
                        'Complete verification before the code expires to activate your account.',
                    ],
                    expiryText: 'Valid for 24 hours',
                    actionUrl: verifyUrl,
                    actionText: 'Verify Creator Account',
                    footerNote: 'If you did not request a new code, no further action is needed.',
                }),
                text: `Hello ${creator.name},\n\nYour new verification code is: ${newCode}\nOr verify directly using this link: ${verifyUrl}\n\nExpires in 24 hours.`,
                recipientType: 'creator',
                recipientId: creator.id,
                purpose: 'creator_verification',
                ip,
            });
            await recordOtpDispatch({
                identifier: targetEmail,
                phone: targetPhone,
                email: targetEmail,
                channel,
                purpose: 'verification',
                ip,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: `Failed to send verification email: ${mailErr.message || 'Email delivery failed'}` }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'A new 6-digit verification code and link has been sent to your email.',
            channel,
            cooldownSeconds: 60,
        });
    }
    if (action === 'login') {
        const identifier = (body.identifier || body.email || body.phone || '').trim();
        const { password, twoFactorCode } = body;
        const channel = (body.channel || 'email').trim().toLowerCase();
        const rateCheck = await checkRateLimit({
            ip,
            identifier,
            action: 'creator_login',
            maxAttempts: 5,
            windowSeconds: 900,
            blockDurationSeconds: 900,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({
                success: false,
                error: rateCheck.error,
                rateLimited: true,
                retryAfterSeconds: rateCheck.retryAfterSeconds,
            }, { status: 429, headers: { 'Retry-After': String(rateCheck.retryAfterSeconds || 900) } });
        }
        try {
            const result = await authenticateCreator(identifier, password, { ip, userAgent, twoFactorCode, channel });
            const response = NextResponse.json({
                success: true,
                creator: result.creator,
                token: result.token,
                message: 'Logged in successfully.',
            });
            await setCreatorSessionCookie(response, result.token);
            return response;
        }
        catch (authErr: any) {
            if (authErr.dispatchFailed) {
                return NextResponse.json({
                    success: false,
                    error: authErr.message,
                    dispatchFailed: true,
                }, { status: 500 });
            }
            return NextResponse.json({
                success: false,
                error: authErr.message || 'Authentication failed.',
                twoFactorRequired: Boolean(authErr.twoFactorRequired || authErr.requires2FA),
                requires2FA: Boolean(authErr.requires2FA || authErr.twoFactorRequired),
                twoFactorInvalid: Boolean(authErr.twoFactorInvalid),
                unverified: Boolean(authErr.unverified),
                requiresVerification: Boolean(authErr.unverified),
                email: authErr.email || null,
                deactivated: Boolean(authErr.deactivated),
                locked: Boolean(authErr.locked),
                rateLimited: Boolean(authErr.rateLimited),
                remainingMinutes: authErr.remainingMinutes,
                hasPhone: Boolean(authErr.hasPhone),
                hasEmail: Boolean(authErr.hasEmail),
                channel: authErr.channel || channel,
            }, { status: authErr.locked || authErr.rateLimited ? 429 : authErr.unverified || authErr.deactivated ? 403 : authErr.status || 401 });
        }
    }
    if (action === 'logout') {
        const token = await getCreatorRequestToken(request);
        if (token) {
            await queryDb(`UPDATE creator_login_sessions SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE token = $1`, [token]).catch(() => { });
            await invalidatePanelSessionByToken('creator', token);
        }
        const response = NextResponse.json({ success: true, message: 'Logged out successfully.' });
        await clearCreatorSessionCookie(response);
        return response;
    }
    if (action === 'me') {
        const current = await getCreatorSession(request);
        if (!current) {
            return NextResponse.json({ success: false, error: 'Not authenticated' }, { status: 401 });
        }
        return NextResponse.json({ success: true, creator: current });
    }
    if (action === 'recover') {
        const raw = String(body.identifier || body.email || body.phone || '').trim();
        const channel = 'email';
        if (!raw) {
            return NextResponse.json({ success: false, error: 'Email address or phone number is required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail,
            action: 'creator_recovery_request',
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
        const recoveryCode = generateSecureOtp(6);
        const res = await queryDb(`UPDATE creators 
       SET recovery_token = $1, recovery_token_expires = CURRENT_TIMESTAMP + INTERVAL '1 hour', updated_at = CURRENT_TIMESTAMP
       WHERE id = (
         SELECT id FROM creators 
         WHERE LOWER(email) = $2 
            OR phone = $3 
            OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($4, 10))
         LIMIT 1
       )
       RETURNING id, name, email, phone`, [recoveryCode, cleanEmail, raw, phoneDigits]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No creator account found with this email or phone number.' }, { status: 404 });
        }
        const creator = res.rows[0];
        const targetEmail = creator.email;
        const targetPhone = creator.phone;
        const recoveryUrl = `${getBaseUrl(request)}/creator/recovery?token=${encodeURIComponent(recoveryCode)}&email=${encodeURIComponent(targetEmail)}`;
        try {
            await sendEmail({
                to: targetEmail,
                toName: creator.name,
                subject: `Your Password Reset Code: ${recoveryCode} - ${SITE_NAME}`,
                html: buildStyledEmail({
                    title: 'Reset Your Creator Password',
                    subtitle: `${SITE_NAME} — Account Recovery`,
                    recipientName: creator.name,
                    bodyParagraphs: [
                        `We received a request to reset the password for your ${SITE_NAME} creator account.`,
                    ],
                    code: recoveryCode,
                    codeLabel: '6-Digit Recovery Code',
                    steps: [
                        'Click "Reset Creator Password" below to open the recovery form with your email and code pre-filled, OR enter the 6-digit code on the Creator Recovery page.',
                        'Enter and confirm your new password (minimum 6 characters).',
                        'Sign in again using your updated credentials.',
                    ],
                    expiryText: 'Valid for 1 hour',
                    actionUrl: recoveryUrl,
                    actionText: 'Reset Creator Password',
                    footerNote: 'If you did not request a password reset, your password remains unchanged and you can ignore this message.',
                }),
                text: `Hello ${creator.name},\n\nYour ${SITE_NAME} password reset code is: ${recoveryCode}\nOr reset directly using this link: ${recoveryUrl}\n\nExpires in 1 hour.`,
                recipientType: 'creator',
                recipientId: creator.id,
                purpose: 'creator_recovery',
                ip,
            });
            await recordOtpDispatch({
                identifier: targetEmail,
                phone: targetPhone,
                email: targetEmail,
                channel,
                purpose: 'recovery',
                ip,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: `Failed to send password reset email: ${mailErr.message || 'Email delivery failed'}` }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'A 6-digit password reset code has been sent to your registered email address.',
            channel: 'email',
            cooldownSeconds: 60,
        });
    }
    if (action === 'reset_password') {
        const { email, identifier, phone, code, token, newPassword } = body;
        const recoveryCode = String(code || token || '').trim();
        const raw = String(email || identifier || phone || '').trim();
        if (!raw || !recoveryCode || !newPassword) {
            return NextResponse.json({ success: false, error: 'Email or phone number, recovery code, and new password are required.' }, { status: 400 });
        }
        const cleanEmail = raw.toLowerCase();
        const phoneDigits = raw.replace(/\D/g, '');
        const rateCheck = await checkRateLimit({
            ip,
            identifier: cleanEmail,
            action: 'creator_reset_pw',
            maxAttempts: 5,
            windowSeconds: 600,
            blockDurationSeconds: 900,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error }, { status: 429 });
        }
        if (String(newPassword).length < 6) {
            return NextResponse.json({ success: false, error: 'Password must be at least 6 characters long.' }, { status: 400 });
        }
        const res = await queryDb(`SELECT id, name, email, recovery_token, recovery_token_expires 
       FROM creators 
       WHERE LOWER(email) = $1 
          OR phone = $2 
          OR (LENGTH($3) >= 8 AND RIGHT(REGEXP_REPLACE(phone, '\\D', '', 'g'), 10) = RIGHT($3, 10))
       LIMIT 1`, [cleanEmail, raw, phoneDigits]);
        const creator = res.rows[0];
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Creator account not found.' }, { status: 404 });
        }
        if (!creator.recovery_token || creator.recovery_token.trim() !== recoveryCode) {
            return NextResponse.json({ success: false, error: 'Invalid reset code. Please check the code in your email.' }, { status: 400 });
        }
        if (creator.recovery_token_expires && new Date(creator.recovery_token_expires) < new Date()) {
            return NextResponse.json({ success: false, error: 'This reset code has expired. Please request a new one.' }, { status: 400 });
        }
        const hashedPassword = await hashPassword(newPassword);
        await queryDb(`UPDATE creators 
       SET password = $1, 
           recovery_token = NULL, 
           recovery_token_expires = NULL, 
           failed_login_attempts = 0,
           locked_until = NULL,
           updated_at = CURRENT_TIMESTAMP 
       WHERE id = $2`, [hashedPassword, creator.id]);
        await queryDb(`UPDATE creator_login_sessions SET is_active = FALSE, updated_at = CURRENT_TIMESTAMP WHERE creator_id = $1`, [creator.id]).catch(() => { });
        await invalidateCreatorCache(creator.id, creator.email);
        await invalidatePanelSessionsByTag('creator', `creator:${creator.id}`);
        return NextResponse.json({
            success: true,
            message: 'Your password has been successfully reset. You can now log in with your new password.',
        });
    }
    return NextResponse.json({ success: false, error: `Unknown auth action: ${action}` }, { status: 400 });
}
export async function GET(request: any) {
    try {
        const current = await getCreatorSession(request);
        if (!current) {
            return NextResponse.json({ success: false, creator: null, error: 'Not authenticated' }, { status: 401 });
        }
        return NextResponse.json({ success: true, creator: current });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, creator: null, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const body = await request.json().catch(() => ({}));
        return await handleAuthAction(body, request);
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
