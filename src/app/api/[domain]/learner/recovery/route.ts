import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { hashLearnerPassword, revokeAllLearnerSessions } from 'src/lib/middleware/learners';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { generateSecureOtp } from 'src/lib/security/shield';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const { recovery_token, token, new_password, password, identifier, email } = body;
    const resetCode = String(recovery_token || token || '').trim();
    const resetPassword = String(new_password || password || '');

    if (resetCode && resetPassword) {
      if (resetPassword.length < 6) {
        return NextResponse.json({ success: false, error: 'Password must be at least 6 characters.' }, { status: 400 });
      }
      const res = await queryDb(
        `SELECT id, name, email FROM website_course_learners
         WHERE website_id = $1 AND recovery_token = $2 AND recovery_token_expires > CURRENT_TIMESTAMP
         LIMIT 1`,
        [website.id, resetCode]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Invalid or expired recovery code.' }, { status: 400 });
      }
      const learner = res.rows[0];
      const hashed = await hashLearnerPassword(resetPassword);
      await queryDb(
        `UPDATE website_course_learners
         SET password = $1, recovery_token = NULL, recovery_token_expires = NULL, failed_login_attempts = 0, locked_until = NULL, updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [hashed, learner.id]
      );
      await revokeAllLearnerSessions(website.id, learner.id);
      return NextResponse.json({
        success: true,
        message: 'Your learner account password has been reset. You can now sign in.',
      });
    }

    const cleanId = String(identifier || email || '').trim().toLowerCase();
    if (!cleanId) {
      return NextResponse.json({ success: false, error: 'Enrollment ID or email address is required.' }, { status: 400 });
    }

    const findRes = await queryDb(
      `SELECT l.id, l.name, l.email, l.enrollment_uid
       FROM website_course_learners l
       WHERE l.website_id = $1 AND (
         LOWER(l.email) = $2
         OR LOWER(l.enrollment_uid) = $2
         OR EXISTS (
           SELECT 1 FROM website_course_enrollments e
           WHERE e.learner_id = l.id AND e.website_id = l.website_id AND LOWER(e.enrollment_code) = $2
         )
       )
       LIMIT 1`,
      [website.id, cleanId]
    );

    if (findRes.rows.length === 0) {
      return NextResponse.json({
        success: true,
        message: 'If an account matches those details, a recovery code has been sent to the registered email.',
      });
    }

    const learner = findRes.rows[0];
    const otp = generateSecureOtp(6);
    const expires = new Date(Date.now() + 60 * 60 * 1000);
    await queryDb(
      `UPDATE website_course_learners
       SET recovery_token = $1, recovery_token_expires = $2, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3`,
      [otp, expires, learner.id]
    );

    const institutionName = website.name || 'Course Portal';
    const base = getWebsiteUrl(website, request);
    const recoveryUrl = `${base}/auth/learner/recovery?token=${encodeURIComponent(otp)}`;

    try {
      const html = buildStyledEmail({
        title: 'Course Learner Account Recovery',
        subtitle: `${institutionName} • Learner Support`,
        institutionName,
        recipientName: learner.name || 'Learner',
        bodyParagraphs: [
          `We received a password reset request for your Course Learner account (${learner.enrollment_uid}).`,
          'Enter the 6-digit recovery code below or click the reset link to set a new password. This code expires in 60 minutes.',
        ],
        code: otp,
        codeLabel: 'Recovery Code',
        actionUrl: recoveryUrl,
        actionText: 'Reset Learner Password',
      });
      await sendEmail({
        to: learner.email,
        toName: learner.name || 'Learner',
        fromName: institutionName,
        subject: `${institutionName} — Learner Password Recovery Code [${otp}]`,
        html,
        text: `Your Learner Account recovery code is: ${otp}. Reset URL: ${recoveryUrl}`,
        websiteId: website.id,
        recipientType: 'student',
        recipientId: learner.id,
        purpose: 'learner_recovery',
      });
    } catch (mailErr: any) {
      console.warn('Failed sending learner recovery email:', mailErr?.message);
    }

    return NextResponse.json({
      success: true,
      message: 'Recovery code dispatched to your registered email address.',
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Recovery failed.' }, { status: 500 });
  }
}
