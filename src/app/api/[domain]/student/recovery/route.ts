import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { hashPassword, revokeAllStudentSessions } from 'src/lib/middleware/students';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { buildStudentRecoveryUrl } from 'src/lib/student/urls';
import { inspectMalwareAndAttacks, checkRateLimit, checkOtpDispatchRateLimit, recordOtpDispatch, generateSecureOtp, extractClientIp, } from 'src/lib/security/shield';
export async function POST(request: any, context: any) {
    try {
        const attackCheck = await inspectMalwareAndAttacks(request);
        if (attackCheck.blocked) {
            return NextResponse.json({ success: false, error: 'Suspicious request payload detected.' }, { status: 403 });
        }
        const clientIp = extractClientIp(request);
        const rateCheck = await checkRateLimit(`student_recovery_req:${clientIp}`, {
            windowMs: 60 * 1000,
            max: 10,
        });
        if (rateCheck.limited) {
            return NextResponse.json({ success: false, error: 'Too many recovery requests. Please wait a moment.' }, { status: 429 });
        }
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const { recovery_token, token, new_password, password } = body;
        const resetCode = recovery_token || token;
        const resetPassword = new_password || password;
        if (resetCode && resetPassword) {
            return handlePasswordReset(website, resetCode, resetPassword);
        }
        const rawIdentifier = body.identifier || body.email || body.phone || body.registration_number || body.registration_no || '';
        const cleanId = String(rawIdentifier).trim();
        if (!cleanId) {
            return NextResponse.json({ success: false, error: 'Registration number, email address, or phone number is required.' }, { status: 400 });
        }
        const cleanLower = cleanId.toLowerCase();
        const raw = cleanId;
        const digits = raw.replace(/\D/g, '');
        const studentRes = await queryDb(`SELECT s.id, s.registration_no, COALESCE(i.is_active, FALSE) AS is_active,
              COALESCE(i.name, i.data->>'name', 'Student') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.phone, i.number) AS phone,
              i.number,
              i.recovery_token_expires
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE s.website_id = $1 AND (
         LOWER(s.registration_no) = $2
         OR LOWER(COALESCE(i.email, i.data->>'email')) = $2
         OR LOWER(i.student_unique_id) = $2
         OR i.number = $3
         OR i.phone = $3
         OR (LENGTH($4) >= 8 AND RIGHT(REGEXP_REPLACE(COALESCE(i.phone, i.number, ''), '\\D', '', 'g'), 10) = RIGHT($4, 10))
       )
       LIMIT 1`, [website.id, cleanLower, raw, digits]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({
                success: true,
                message: 'If an account exists with these credentials, a verification code has been dispatched.',
            });
        }
        const student = studentRes.rows[0];
        if (!student.email) {
            return NextResponse.json({ success: false, error: 'No email address registered on your student profile. Please contact campus registrar.' }, { status: 400 });
        }
        const targetPhone = student.phone || student.number;
        const selectedChannel = 'email';
        const dispatchLimitCheck = await checkOtpDispatchRateLimit({
            identifier: student.email || student.registration_no,
            phone: targetPhone,
            email: student.email,
            ip: clientIp,
        });
        if (!dispatchLimitCheck.isAllowed) {
            return NextResponse.json({ success: false, error: dispatchLimitCheck.error }, { status: 429 });
        }
        const sixDigitCode = generateSecureOtp(6);
        const expiresAt = new Date(Date.now() + 60 * 60 * 1000);
        await queryDb(`UPDATE website_student_info
       SET recovery_token = $1,
           recovery_token_expires = $2,
           updated_at = CURRENT_TIMESTAMP
       WHERE student_id = $3 AND website_id = $4`, [sixDigitCode, expiresAt, student.id, website.id]);
        await recordOtpDispatch({
            identifier: student.email || student.registration_no,
            phone: targetPhone,
            email: student.email,
            channel: selectedChannel,
            purpose: 'student_recovery',
            ip: clientIp,
        });
        const institutionName = website.name || 'Institutional Management Portal';
        const recoveryUrl = buildStudentRecoveryUrl(website, sixDigitCode, request);
        try {
            const emailHtml = buildStyledEmail({
                title: 'Reset Student Portal Password',
                subtitle: `${institutionName} — Student Services Desk`,
                institutionName,
                recipientName: student.name || 'Student',
                bodyParagraphs: [
                    'We received a request to reset the password for your Student Portal account.',
                ],
                code: sixDigitCode,
                codeLabel: '6-Digit Recovery Passcode',
                steps: [
                    'Click "Reset Student Password" below OR open the Student Recovery page and enter the 6-digit passcode above.',
                    'Set your new Student Portal password.',
                    'Sign in with your Registration No or email and new password.',
                ],
                expiryText: 'Valid for 60 minutes',
                actionUrl: recoveryUrl,
                actionText: 'Reset Student Password',
                footerNote: 'If you did not request a password reset, you can safely ignore this message.',
            });
            await sendEmail({
                to: student.email,
                toName: student.name || 'Student',
                fromName: institutionName,
                subject: `${institutionName} - Student Account Verification Code [${sixDigitCode}]`,
                html: emailHtml,
                text: `Your student password recovery code is: ${sixDigitCode}.\nOr reset directly using this link: ${recoveryUrl}\nValid for 60 minutes.`,
                websiteId: website.id,
                recipientType: 'student',
                recipientId: student.id,
                purpose: 'student_recovery',
                ip: clientIp,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: mailErr.message || 'Failed to dispatch recovery email.' }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'Verification code and recovery link sent to your registered email address.',
            channel: selectedChannel,
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: 'Internal server error processing password recovery.' }, { status: 500 });
    }
}
async function handlePasswordReset(website: any, codeOrToken: any, newPassword: any) {
    if (!codeOrToken || !newPassword) {
        return NextResponse.json({ success: false, error: 'Verification code and new password are required.' }, { status: 400 });
    }
    if (String(newPassword).length < 6) {
        return NextResponse.json({ success: false, error: 'Password must be at least 6 characters in length.' }, { status: 400 });
    }
    const cleanToken = String(codeOrToken).trim();
    const studentRes = await queryDb(`SELECT s.id, i.name, i.email, i.recovery_token_expires
     FROM website_students s
     JOIN website_student_info i ON i.student_id = s.id
     WHERE s.website_id = $1 AND i.recovery_token = $2
     LIMIT 1`, [website.id, cleanToken]);
    if (studentRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Invalid or unrecognized recovery verification code.' }, { status: 404 });
    }
    const student = studentRes.rows[0];
    if (student.recovery_token_expires && new Date(student.recovery_token_expires) < new Date()) {
        return NextResponse.json({ success: false, error: 'Verification code has expired. Please request a new code.' }, { status: 410 });
    }
    const hashedPassword = await hashPassword(String(newPassword).trim());
    await queryDb(`UPDATE website_student_info
     SET password = $1,
         recovery_token = NULL,
         recovery_token_expires = NULL,
         failed_login_attempts = 0,
         locked_until = NULL,
         updated_at = CURRENT_TIMESTAMP
     WHERE student_id = $2 AND website_id = $3`, [hashedPassword, student.id, website.id]);
    await revokeAllStudentSessions(website.id, student.id);
    return NextResponse.json({
        success: true,
        message: 'Password reset successfully! You can now log into your student account.',
    });
}
export async function PUT(request: any, context: any) {
    try {
        const attackCheck = await inspectMalwareAndAttacks(request);
        if (attackCheck.blocked) {
            return NextResponse.json({ success: false, error: 'Suspicious request payload detected.' }, { status: 403 });
        }
        const clientIp = extractClientIp(request);
        const rateCheck = await checkRateLimit(`student_recovery_put:${clientIp}`, {
            windowMs: 60 * 1000,
            max: 10,
        });
        if (rateCheck.limited) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a moment.' }, { status: 429 });
        }
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const code = body.recovery_token || body.token || body.code;
        const password = body.new_password || body.password;
        return handlePasswordReset(website, code, password);
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: 'Internal server error resetting password.' }, { status: 500 });
    }
}
