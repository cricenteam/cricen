import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { inspectMalwareAndAttacks, checkRateLimit, checkOtpDispatchRateLimit, recordOtpDispatch, generateSecureOtp, extractClientIp, } from 'src/lib/security/shield';
export async function POST(request: any, context: any) {
    try {
        const attackCheck = await inspectMalwareAndAttacks(request);
        if (attackCheck.blocked) {
            return NextResponse.json({ success: false, error: 'Suspicious request payload detected.' }, { status: 403 });
        }
        const clientIp = extractClientIp(request);
        const rateCheck = await checkRateLimit(`student_resend_2fa:${clientIp}`, {
            windowMs: 60 * 1000,
            max: 10,
        });
        if (rateCheck.limited) {
            return NextResponse.json({ success: false, error: 'Too many requests. Please wait a moment.' }, { status: 429 });
        }
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const identifier = body.identifier || body.registration_number || body.registration_no || body.email || body.phone || body.number;
        if (!identifier) {
            return NextResponse.json({ success: false, error: 'Student identifier is required.' }, { status: 400 });
        }
        const cleanId = String(identifier).trim();
        const cleanLower = cleanId.toLowerCase();
        const raw = cleanId;
        const digits = raw.replace(/\D/g, '');
        const studentRes = await queryDb(`SELECT s.id, COALESCE(i.name, i.data->>'name', 'Student') AS name,
              COALESCE(i.email, i.data->>'email') AS email, s.registration_no, i.is_active, i.two_factor_expires,
              COALESCE(i.phone, i.number) AS phone, i.number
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
            return NextResponse.json({ success: false, error: 'Student account not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        if (!student.email) {
            return NextResponse.json({ success: false, error: 'No email registered on student profile.' }, { status: 400 });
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
        const secureOtp = generateSecureOtp(6);
        await queryDb(`UPDATE website_student_info
       SET two_factor_code = $1, 
           two_factor_expires = CURRENT_TIMESTAMP + INTERVAL '10 minutes',
           updated_at = CURRENT_TIMESTAMP
       WHERE student_id = $2`, [secureOtp, student.id]);
        await recordOtpDispatch({
            identifier: student.email || student.registration_no,
            phone: targetPhone,
            email: student.email,
            channel: selectedChannel,
            purpose: 'student_2fa',
            ip: clientIp,
        });
        const institutionName = website.name || 'Institution Student Portal';
        try {
            const html = buildStyledEmail({
                title: 'Student Security Verification',
                subtitle: `${institutionName} — Student Services Portal`,
                institutionName,
                recipientName: student.name || 'Student',
                bodyParagraphs: [
                    'A new two-factor authentication code was requested for your student account.',
                    'Please use the code below to complete login. This code is valid for 10 minutes.',
                ],
                code: secureOtp,
                codeLabel: 'Two-Factor Security Code',
            });
            await sendEmail({
                to: student.email,
                toName: student.name || 'Student',
                fromName: institutionName,
                subject: `${institutionName} - New Student Verification Passcode`,
                html,
                text: `Your new ${institutionName} student verification passcode is: ${secureOtp}. Valid for 10 minutes.`,
                websiteId: website.id,
                recipientType: 'student',
                recipientId: student.id,
                purpose: 'student_2fa',
                ip: clientIp,
            });
        }
        catch (mailErr: any) {
            return NextResponse.json({ success: false, error: mailErr.message || 'Failed to dispatch email code.' }, { status: 500 });
        }
        return NextResponse.json({
            success: true,
            message: 'New verification code dispatched to your registered email address.',
            channel: selectedChannel,
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: 'Internal server error dispatching verification code.' }, { status: 500 });
    }
}
