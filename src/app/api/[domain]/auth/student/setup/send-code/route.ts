import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { checkInstitutionEmailAvailability } from 'src/lib/database/emailUniqueness';
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const body = await request.json();
        const { email, registration_no, student_id } = body;
        if (!email?.trim()) {
            return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
        }
        const cleanEmail = email.trim().toLowerCase();
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(cleanEmail)) {
            return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
        }
        const cleanRegNo = registration_no?.trim() || null;
        const parsedStudentId = student_id ? parseInt(String(student_id), 10) : null;
        let studentRes = await queryDb(`SELECT s.id, s.registration_no, s.roll_no, s.is_completed,
              COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
              COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
              COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
              s.admission_fee_payment_id,
              ef.invoice_no AS admission_fee_invoice_no,
              COALESCE(i.is_active, FALSE) AS is_active,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.is_registered, FALSE) AS is_registered,
              COALESCE(i.is_verified, FALSE) AS is_verified,
              c.name AS class_name, ses.name AS session_name, d.name AS department_name
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       LEFT JOIN website_departments d ON s.department_id = d.id
       LEFT JOIN website_classes c ON s.class_id = c.id
       LEFT JOIN website_sessions ses ON s.session_id = ses.id
       LEFT JOIN website_education_fee_payments ef ON ef.id = s.admission_fee_payment_id
       WHERE s.website_id = $1
         AND (
           ($2::bigint IS NOT NULL AND s.id = $2)
           OR ($3::text IS NOT NULL AND (LOWER(TRIM(s.registration_no)) = LOWER(TRIM($3)) OR s.roll_no = $3 OR i.student_unique_id = $3))
           OR ($2::bigint IS NULL AND $3::text IS NULL AND LOWER(TRIM(COALESCE(i.email, i.data->>'email'))) = $4)
         )
       LIMIT 1`, [website.id, parsedStudentId || null, cleanRegNo, cleanEmail]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: cleanRegNo || parsedStudentId
                    ? 'No student record found matching this registration record.'
                    : 'No student record found matching this email address. Please verify your registration number first.'
            }, { status: 404 });
        }
        const student = studentRes.rows[0];
        if (student.admission_fee_required && !student.admission_fee_paid) {
            return NextResponse.json({
                success: false,
                admissionFeePending: true,
                invoice_no: student.admission_fee_invoice_no || null,
                amount: Number(student.admission_fee_amount || 0),
                error: 'Admission fee payment is required before verifying your account and completing student setup.',
            }, { status: 402 });
        }
        if (student.is_completed) {
            return NextResponse.json({
                success: false,
                already_completed: true,
                error: 'Your student account setup is already completed. Please proceed to the student login page.'
            }, { status: 403 });
        }
        const registeredEmail = (student.email || '').trim().toLowerCase();
        const maskEmailHint = (em: string) => {
            const parts = String(em || '').split('@');
            if (parts.length !== 2) return '***@***';
            const [u, d] = parts;
            return `${u.slice(0, Math.min(2, u.length))}***@${d}`;
        };
        if (registeredEmail && registeredEmail !== cleanEmail) {
            return NextResponse.json({
                success: false,
                error: `Registration record matches pre-registered email (${maskEmailHint(registeredEmail)}). Please enter that email address.`
            }, { status: 400 });
        }
        if (!registeredEmail) {
            const avail = await checkInstitutionEmailAvailability(website.id, cleanEmail, {
                excludeRole: 'student',
                excludeId: student.id,
            });
            if (!avail.available) {
                return NextResponse.json({
                    success: false,
                    error: avail.message || 'This email address is already registered to another user in this institution.'
                }, { status: 409 });
            }
        }
        const recentOtpRes = await queryDb(`
      SELECT created_at FROM website_email_verifications
      WHERE website_id = $1 AND LOWER(email) = $2 AND purpose = 'student_setup'
        AND created_at > (CURRENT_TIMESTAMP - INTERVAL '60 seconds')
      LIMIT 1
    `, [website.id, cleanEmail]);
        if (recentOtpRes.rows.length > 0) {
            return NextResponse.json({
                success: false,
                error: 'Please wait at least 60 seconds before requesting another verification code.'
            }, { status: 429 });
        }
        const verificationOtp = crypto.randomInt(100000, 1000000).toString();
        const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
        await queryDb(`INSERT INTO website_student_info (
           website_id, student_id, two_factor_code, two_factor_expires, updated_at
         ) VALUES ($1, $2, $3, $4, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
           two_factor_code = EXCLUDED.two_factor_code,
           two_factor_expires = EXCLUDED.two_factor_expires,
           updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, verificationOtp, expiresAt]);
        try {
            await queryDb(`INSERT INTO website_email_verifications (website_id, email, otp_code, purpose, expires_at)
         VALUES ($1, $2, $3, 'student_setup', $4)`, [website.id, cleanEmail, verificationOtp, expiresAt]);
        }
        catch (verErr: any) {
            console.warn('Notice inserting into website_email_verifications:', verErr.message);
        }
        let emailDispatched = false;
        let dispatchError = null;
        try {
            const emailHtml = buildStyledEmail({
                title: 'Student Account Setup Verification',
                previewText: `Your verification code is ${verificationOtp}`,
                websiteName: website.name || 'Student Portal',
                bodyHtml: `
          <p>Dear <strong>${student.name || 'Student'}</strong>,</p>
          <p>Welcome to <strong>${website.name || 'the Institution'}</strong>! We received a request to initialize and setup your student portal account.</p>
          <p>To ensure security, please verify your registered institutional email address using the one-time code below:</p>
          <div style="background-color: #f8fafc; border: 2px dashed #0284c7; border-radius: 8px; padding: 20px; text-align: center; margin: 24px 0;">
            <span style="font-size: 32px; font-weight: 800; font-family: monospace; letter-spacing: 8px; color: #0284c7;">
              ${verificationOtp}
            </span>
            <p style="font-size: 11px; color: #64748b; margin-top: 10px; margin-bottom: 0;">This code is valid for 15 minutes.</p>
          </div>
          <p style="font-size: 13px; color: #475569;">
            <strong>Student Details:</strong><br/>
            Registration No: <code>${student.registration_no}</code><br/>
            Class: ${student.class_name || 'N/A'} | Session: ${student.session_name || 'N/A'}
          </p>
          <p style="font-size: 12px; color: #94a3b8; margin-top: 20px;">If you did not request this setup code, please contact your school administrator immediately.</p>
        `
            });
            await sendEmail({
                to: cleanEmail,
                toName: student.name || 'Student',
                subject: `Your Student Setup Verification Code: ${verificationOtp}`,
                html: emailHtml,
                fromName: website.name || 'Campus Administration',
                websiteId: website.id,
                recipientType: 'student',
                recipientId: student.id,
                purpose: 'student_setup',
            });
            emailDispatched = true;
        }
        catch (mailErr: any) {
            console.warn(`[StudentSetup] Email dispatch warning for ${cleanEmail}:`, mailErr.message);
            dispatchError = mailErr.message;
        }
        return NextResponse.json({
            success: true,
            message: emailDispatched
                ? `A 6-digit verification code has been dispatched to ${cleanEmail}. Please enter it to continue setup.`
                : `A verification code was requested. Please check your email inbox to proceed.`,
            payload: {
                student_id: student.id,
                registration_no: student.registration_no,
                email: cleanEmail,
                student_name: student.name,
                expires_in_minutes: 15
            }
        });
    }
    catch (error: any) {
        console.error('Error in student setup send-code route:', error);
        return NextResponse.json({ success: false, error: 'Failed to dispatch verification code.' }, { status: 500 });
    }
}
