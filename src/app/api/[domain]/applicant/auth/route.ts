import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkInstitutionEmailAvailability } from 'src/lib/database/emailUniqueness';
import { buildStyledEmail, sendEmail } from 'src/lib/database/mailer';
import {
  requireApplicant,
  hashApplicantPassword,
  compareApplicantPassword,
  generateApplicantToken,
  setApplicantSessionCookie,
  clearApplicantSessionCookie,
  createApplicantLoginSession,
  invalidateApplicantSession,
} from 'src/lib/middleware/applicant';
import {
  inspectMalwareAndAttacks,
  checkRateLimit,
  checkOtpDispatchRateLimit,
  recordOtpDispatch,
  generateSecureOtp,
  extractClientIp,
  getUserAgent,
} from 'src/lib/security/shield';
import { getWebsiteUrl } from 'src/lib/database/secret';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json(
        { success: false, authenticated: false, error: auth.error || 'Unauthorized' },
        { status: auth.status }
      );
    }
    if (auth.website.is_available_applicant_panel === false) {
      return NextResponse.json(
        { success: false, authenticated: false, error: 'Applicant portal is not enabled on the current subscription plan.' },
        { status: 403 }
      );
    }
    const domain = auth.website.subdomain || auth.website.slug || '';
    const appCountRes = await queryDb(
      `SELECT COUNT(*)::int AS total FROM website_admission_applicants
       WHERE website_id = $1 AND (applicant_account_id = $2 OR LOWER(TRIM(email)) = LOWER($3))`,
      [auth.website.id, auth.applicant.id, auth.applicant.email]
    ).catch(() => ({ rows: [{ total: 0 }] }));

    return NextResponse.json({
      success: true,
      authenticated: true,
      applicant: {
        ...auth.applicant,
        applications_count: appCountRes.rows[0]?.total || 0,
      },
      website: {
        id: auth.website.id,
        name: auth.website.name,
        logo: auth.website.logo,
        domain,
        contact_phone: auth.website.contact_phone || auth.website.phone || null,
        contact_email: auth.website.contact_email || auth.website.email || null,
      },
    });
  } catch (err: any) {
    console.error('GET /applicant/auth error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    if (website.is_available_applicant_panel === false) {
      return NextResponse.json({ success: false, error: 'Applicant portal is not enabled on the current subscription plan.' }, { status: 403 });
    }

    const body = await request.json().catch(() => ({}));
    const attack = await inspectMalwareAndAttacks(request, body);
    if (attack.blocked) {
      return NextResponse.json({ success: false, error: attack.error || 'Request rejected by security filter.' }, { status: 403 });
    }

    const action = String(body.action || 'login').toLowerCase().trim();
    const domain = website.subdomain || website.slug || '';
    const ip = extractClientIp(request);
    const ua = getUserAgent(request);

    if (action === 'logout') {
      const auth = await requireApplicant(request, context);
      const headerTok = request?.headers?.get?.('authorization')?.replace(/^Bearer\s+/i, '') || null;
      await invalidateApplicantSession(headerTok, auth.applicant?.id || null);
      const res = NextResponse.json({ success: true, message: 'Signed out successfully.' });
      await clearApplicantSessionCookie(res, request, domain);
      return res;
    }

    if (action === 'register') {
      const name = String(body.name || '').trim();
      const email = String(body.email || '').toLowerCase().trim();
      const phone = String(body.phone || '').trim();
      const password = String(body.password || '');

      if (!name || !email || !email.includes('@') || !phone) {
        return NextResponse.json(
          { success: false, error: 'Full name, valid email address, and mobile number are required.' },
          { status: 400 }
        );
      }
      if (password.length < 8) {
        return NextResponse.json(
          { success: false, error: 'Password must be at least 8 characters long.' },
          { status: 400 }
        );
      }

      const rateCheck = await checkRateLimit({ ip, action: 'applicant_reg', maxAttempts: 15, windowSeconds: 600 });
      if (!rateCheck.allowed) {
        return NextResponse.json({ success: false, error: 'Too many registration requests. Please wait a few minutes.' }, { status: 429 });
      }

      const existingAccRes = await queryDb(
        `SELECT id, email_verified, is_active FROM website_applicant_accounts
         WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [website.id, email]
      );
      if (existingAccRes.rows.length > 0) {
        return NextResponse.json(
          {
            success: false,
            alreadyExists: true,
            requiresVerification: !existingAccRes.rows[0].email_verified,
            error: existingAccRes.rows[0].email_verified
              ? 'An applicant account with this email already exists. Please sign in.'
              : 'This email is registered but awaiting OTP verification.',
          },
          { status: 409 }
        );
      }

      const availability = await checkInstitutionEmailAvailability(website.id, email, { excludeRole: 'applicant' });
      if (!availability.available) {
        return NextResponse.json({ success: false, error: availability.message }, { status: 409 });
      }

      const otpLimit = await checkOtpDispatchRateLimit({ email, ip });
      if (!otpLimit.allowed) {
        return NextResponse.json({ success: false, error: otpLimit.error || 'Please wait before requesting another OTP.' }, { status: 429 });
      }

      const hashedPassword = await hashApplicantPassword(password);
      const otp = generateSecureOtp(6);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);

      const ins = await queryDb(
        `INSERT INTO website_applicant_accounts
         (website_id, name, email, phone, password, email_verified, verification_token, verification_token_expires, is_active)
         VALUES ($1, $2, $3, $4, $5, FALSE, $6, $7, TRUE)
         RETURNING id, name, email, phone`,
        [website.id, name, email, phone, hashedPassword, otp, expiresAt]
      );

      await recordOtpDispatch({ email, ip });

      const baseUrl = getWebsiteUrl(website, request);
      const verifyUrl = `${baseUrl}/auth/applicant/verify?email=${encodeURIComponent(email)}&code=${otp}`;
      const html = buildStyledEmail({
        institutionName: website.name || 'Campus Admissions',
        title: 'Verify Your Applicant Account',
        recipientName: name,
        bodyParagraphs: [
          `Welcome to the ${website.name || 'Campus'} Admission Portal.`,
        ],
        code: otp,
        codeLabel: '6-Digit Email Verification Code',
        steps: [
          'Click "Verify Email Address" below OR open the Applicant Verification page.',
          'Confirm the 6-digit code shown above to verify your email address.',
          'Once verified, sign in to apply for open admission circulars and download admit cards.',
        ],
        expiryText: 'Valid for 30 minutes',
        actionUrl: verifyUrl,
        actionText: 'Verify Email Address',
        footerNote: 'If you did not create this applicant account, you can safely ignore this email.',
      });
      await sendEmail({
        to: email,
        toName: name,
        subject: `${website.name || 'Campus'} — Verify Your Applicant Account (${otp})`,
        html,
        websiteId: website.id,
        purpose: 'verification',
        recipientType: 'applicant',
        recipientId: ins.rows[0].id,
      }).catch((e: any) => console.error('Applicant verify email send failed:', e?.message));

      return NextResponse.json({
        success: true,
        requiresVerification: true,
        email,
        message: 'Applicant account created. Please enter the 6-digit verification code sent to your email.',
      }, { status: 201 });
    }

    if (action === 'verify') {
      const email = String(body.email || '').toLowerCase().trim();
      const code = String(body.code || '').trim();
      if (!email || !code) {
        return NextResponse.json({ success: false, error: 'Email address and verification code are required.' }, { status: 400 });
      }

      const rateCheck = await checkRateLimit({ ip, identifier: email, action: 'applicant_verify', maxAttempts: 10, windowSeconds: 600 });
      if (!rateCheck.allowed) {
        return NextResponse.json({ success: false, error: 'Too many verification attempts. Please try again later.' }, { status: 429 });
      }

      const res = await queryDb(
        `SELECT * FROM website_applicant_accounts WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [website.id, email]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Applicant account not found.' }, { status: 404 });
      }
      const acc = res.rows[0];
      if (!acc.verification_token || String(acc.verification_token) !== code) {
        return NextResponse.json({ success: false, error: 'Invalid verification code.' }, { status: 400 });
      }
      if (acc.verification_token_expires && new Date(acc.verification_token_expires) < new Date()) {
        return NextResponse.json({ success: false, error: 'Verification code has expired. Request a new code.' }, { status: 400 });
      }

      await queryDb(
        `UPDATE website_applicant_accounts
         SET email_verified = TRUE,
             verification_token = NULL,
             verification_token_expires = NULL,
             last_login_at = CURRENT_TIMESTAMP,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`,
        [acc.id]
      );

      // Attach any prior guest applications with the same email on this website
      await queryDb(
        `UPDATE website_admission_applicants
         SET applicant_account_id = $1, email_verified = TRUE, updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $2 AND LOWER(TRIM(email)) = $3 AND applicant_account_id IS NULL`,
        [acc.id, website.id, email]
      ).catch(() => {});

      const token = generateApplicantToken({ id: acc.id, websiteId: website.id, email: acc.email });
      await createApplicantLoginSession(acc.id, website.id, token, request);

      const response = NextResponse.json({
        success: true,
        message: 'Email verified successfully. Redirecting to Applicant Portal.',
        applicant: { id: acc.id, name: acc.name, email: acc.email, phone: acc.phone, email_verified: true },
      });
      await setApplicantSessionCookie(response, token, request, domain);
      return response;
    }

    if (action === 'resend_code') {
      const email = String(body.email || '').toLowerCase().trim();
      if (!email) {
        return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
      }
      const otpLimit = await checkOtpDispatchRateLimit({ email, ip });
      if (!otpLimit.allowed) {
        return NextResponse.json({ success: false, error: otpLimit.error || 'Please wait before requesting another code.' }, { status: 429 });
      }

      const res = await queryDb(
        `SELECT id, name, email, email_verified FROM website_applicant_accounts
         WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [website.id, email]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Applicant account not found.' }, { status: 404 });
      }
      const acc = res.rows[0];
      if (acc.email_verified) {
        return NextResponse.json({ success: false, error: 'Email is already verified. Please sign in.' }, { status: 400 });
      }

      const otp = generateSecureOtp(6);
      const expiresAt = new Date(Date.now() + 30 * 60 * 1000);
      await queryDb(
        `UPDATE website_applicant_accounts
         SET verification_token = $1, verification_token_expires = $2, updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`,
        [otp, expiresAt, acc.id]
      );
      await recordOtpDispatch({ email, ip });

      const baseUrl = getWebsiteUrl(website, request);
      const verifyUrl = `${baseUrl}/auth/applicant/verify?email=${encodeURIComponent(email)}&code=${otp}`;
      const html = buildStyledEmail({
        institutionName: website.name || 'Campus Admissions',
        title: 'New Email Verification Code',
        recipientName: acc.name,
        bodyParagraphs: ['Use this new 6-digit code to activate your Applicant Portal account.'],
        code: otp,
        codeLabel: '6-Digit Verification Code',
        steps: [
          'Click "Verify Email" below or enter the 6-digit code on the Applicant Verification page.',
          'Submit before expiry to unlock your applicant dashboard.',
        ],
        expiryText: 'Valid for 30 minutes',
        actionUrl: verifyUrl,
        actionText: 'Verify Email',
      });
      await sendEmail({
        to: email,
        toName: acc.name,
        subject: `${website.name || 'Campus'} — Verification Code (${otp})`,
        html,
        websiteId: website.id,
        purpose: 'verification',
        recipientType: 'applicant',
        recipientId: acc.id,
      }).catch(() => {});

      return NextResponse.json({ success: true, message: 'A new verification code has been emailed to you.' });
    }

    if (action === 'recover') {
      const email = String(body.email || '').toLowerCase().trim();
      if (!email) {
        return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
      }
      const otpLimit = await checkOtpDispatchRateLimit({ email, ip });
      if (!otpLimit.allowed) {
        return NextResponse.json({ success: false, error: otpLimit.error || 'Please wait before requesting another code.' }, { status: 429 });
      }
      const res = await queryDb(
        `SELECT id, name, email FROM website_applicant_accounts
         WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [website.id, email]
      );
      if (res.rows.length > 0) {
        const acc = res.rows[0];
        const otp = generateSecureOtp(6);
        const expiresAt = new Date(Date.now() + 20 * 60 * 1000);
        await queryDb(
          `UPDATE website_applicant_accounts
           SET recovery_token = $1, recovery_token_expires = $2, updated_at = CURRENT_TIMESTAMP
           WHERE id = $3`,
          [otp, expiresAt, acc.id]
        );
        await recordOtpDispatch({ email, ip });
        const baseUrl = getWebsiteUrl(website, request);
        const recoveryUrl = `${baseUrl}/auth/applicant/recovery?email=${encodeURIComponent(email)}&code=${otp}`;
        const html = buildStyledEmail({
          institutionName: website.name || 'Campus Admissions',
          title: 'Reset Applicant Portal Password',
          recipientName: acc.name,
          bodyParagraphs: ['We received a request to reset the password for your Applicant Portal account.'],
          code: otp,
          codeLabel: '6-Digit Recovery Code',
          steps: [
            'Click "Reset Applicant Password" below OR open the Applicant Recovery page and enter the 6-digit code.',
            'Choose and confirm your new account password.',
            'Sign in to continue tracking your applications.',
          ],
          expiryText: 'Valid for 20 minutes',
          actionUrl: recoveryUrl,
          actionText: 'Reset Applicant Password',
          footerNote: 'If you did not request a password reset, you can safely ignore this message.',
        });
        await sendEmail({
          to: email,
          toName: acc.name,
          subject: `${website.name || 'Campus'} — Password Recovery Code`,
          html,
          websiteId: website.id,
          purpose: 'password_reset',
          recipientType: 'applicant',
          recipientId: acc.id,
        }).catch(() => {});
      }
      return NextResponse.json({
        success: true,
        message: 'If an applicant account matches that email, a recovery code has been sent.',
      });
    }

    if (action === 'reset_password') {
      const email = String(body.email || '').toLowerCase().trim();
      const code = String(body.code || '').trim();
      const newPassword = String(body.newPassword || '');
      if (!email || !code || newPassword.length < 8) {
        return NextResponse.json(
          { success: false, error: 'Email, recovery code, and a new password (min 8 characters) are required.' },
          { status: 400 }
        );
      }

      const rateCheck = await checkRateLimit({ ip, identifier: email, action: 'applicant_reset', maxAttempts: 8, windowSeconds: 600 });
      if (!rateCheck.allowed) {
        return NextResponse.json({ success: false, error: 'Too many reset attempts. Try again later.' }, { status: 429 });
      }

      const res = await queryDb(
        `SELECT * FROM website_applicant_accounts
         WHERE website_id = $1 AND LOWER(TRIM(email)) = $2 LIMIT 1`,
        [website.id, email]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Invalid recovery code or account.' }, { status: 400 });
      }
      const acc = res.rows[0];
      if (!acc.recovery_token || String(acc.recovery_token) !== code) {
        return NextResponse.json({ success: false, error: 'Invalid recovery code.' }, { status: 400 });
      }
      if (acc.recovery_token_expires && new Date(acc.recovery_token_expires) < new Date()) {
        return NextResponse.json({ success: false, error: 'Recovery code expired. Please request a new code.' }, { status: 400 });
      }

      const hashed = await hashApplicantPassword(newPassword);
      await queryDb(
        `UPDATE website_applicant_accounts
         SET password = $1,
             email_verified = TRUE,
             recovery_token = NULL,
             recovery_token_expires = NULL,
             failed_login_attempts = 0,
             locked_until = NULL,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [hashed, acc.id]
      );
      await queryDb(`UPDATE website_applicant_sessions SET is_active = FALSE WHERE applicant_account_id = $1`, [acc.id]);
      await invalidateApplicantSession(null, acc.id);

      return NextResponse.json({ success: true, message: 'Password updated successfully. You may now sign in.' });
    }

    // Default: login
    const identifier = String(body.identifier || body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (!identifier || !password) {
      return NextResponse.json({ success: false, error: 'Email/phone and password are required.' }, { status: 400 });
    }

    const res = await queryDb(
      `SELECT * FROM website_applicant_accounts
       WHERE website_id = $1 AND (LOWER(TRIM(email)) = $2 OR TRIM(phone) = $2)
       LIMIT 1`,
      [website.id, identifier]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Invalid email/phone or password.' }, { status: 401 });
    }
    const acc = res.rows[0];
    if (!acc.is_active) {
      return NextResponse.json({ success: false, error: 'This applicant account is suspended. Contact campus authority.' }, { status: 403 });
    }
    if (acc.locked_until && new Date(acc.locked_until) > new Date()) {
      const remainingSeconds = Math.ceil((new Date(acc.locked_until).getTime() - Date.now()) / 1000);
      return NextResponse.json(
        {
          success: false,
          locked: true,
          remainingSeconds,
          error: `Account temporarily locked. Try again in ${Math.ceil(remainingSeconds / 60)} minute(s).`,
        },
        { status: 429 }
      );
    }

    const validPwd = await compareApplicantPassword(password, acc.password);
    if (!validPwd) {
      const upd = await queryDb(
        `UPDATE website_applicant_accounts
         SET failed_login_attempts = COALESCE(failed_login_attempts, 0) + 1,
             locked_until = CASE
               WHEN COALESCE(failed_login_attempts, 0) + 1 >= 5
               THEN CURRENT_TIMESTAMP + INTERVAL '15 minutes'
               ELSE locked_until
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1
         RETURNING failed_login_attempts, locked_until`,
        [acc.id]
      );
      const lockedNow = Boolean(upd.rows[0]?.locked_until && new Date(upd.rows[0].locked_until) > new Date());
      return NextResponse.json(
        {
          success: false,
          locked: lockedNow,
          remainingSeconds: lockedNow ? 900 : undefined,
          error: lockedNow
            ? 'Account locked for 15 minutes due to multiple failed sign-in attempts.'
            : 'Invalid email/phone or password.',
        },
        { status: lockedNow ? 429 : 401 }
      );
    }

    if (!acc.email_verified) {
      return NextResponse.json(
        {
          success: false,
          requiresVerification: true,
          email: acc.email,
          error: 'Please verify your email address before signing in.',
        },
        { status: 403 }
      );
    }

    await queryDb(
      `UPDATE website_applicant_accounts
       SET failed_login_attempts = 0, locked_until = NULL, last_login_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $1`,
      [acc.id]
    );
    await queryDb(
      `UPDATE website_admission_applicants
       SET applicant_account_id = $1, email_verified = TRUE
       WHERE website_id = $2 AND LOWER(TRIM(email)) = LOWER($3) AND applicant_account_id IS NULL`,
      [acc.id, website.id, acc.email]
    ).catch(() => {});

    const token = generateApplicantToken({ id: acc.id, websiteId: website.id, email: acc.email });
    await createApplicantLoginSession(acc.id, website.id, token, request);

    const response = NextResponse.json({
      success: true,
      message: `Welcome back, ${acc.name}!`,
      applicant: {
        id: acc.id,
        name: acc.name,
        email: acc.email,
        phone: acc.phone,
        email_verified: true,
      },
    });
    await setApplicantSessionCookie(response, token, request, domain);
    return response;
  } catch (err: any) {
    console.error('POST /applicant/auth error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
