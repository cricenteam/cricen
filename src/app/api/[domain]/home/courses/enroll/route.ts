import { NextResponse } from 'next/server';
import pool from '@/lib/database/db';
import { resolveWebsiteFromRequest } from '@/lib/middleware/websiteResolver';
import { getStudentSession } from '@/lib/middleware/students';
import {
  getLearnerSession,
  generateRandomPassword,
  hashLearnerPassword,
  generateLearnerUid,
  generateEnrollmentCode,
} from '@/lib/middleware/learners';
import { initiatePayment } from '@/lib/tenant-gateways/dispatcher';
import { fetchAssignedGatewaysForPurpose } from '@/lib/database/paymentGateways';
import { invalidateCoursesCache } from '@/lib/redis/redisClient';
import {
  calculateDiscountAmount,
  validateCourseDiscountCode,
  finalizeCourseEnrollmentSettlement,
  dispatchCourseSettlementNotifications,
} from '@/lib/courses/settlement';

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ error: 'Educational institution not found.' }, { status: 404 });
    }
    if (website.is_course_allowed === false) {
      return NextResponse.json(
        { error: "Courses are not enabled on this institution's current subscription plan." },
        { status: 403 }
      );
    }
    const websiteId = website.id;
    const { domain } = await context.params;
    const body = await request.json();

    const {
      course_id,
      name,
      email,
      phone = '',
      promo_code = '',
      payment_mode = 'gateway', // 'gateway' | 'offline_invoice'
      preferred_gateway = null,
      gateway_account_id = null,
    } = body;

    const courseIdNum = Number(course_id);
    if (!Number.isInteger(courseIdNum) || courseIdNum <= 0) {
      return NextResponse.json({ error: 'Valid Course ID is required.' }, { status: 400 });
    }

    const [studentSession, learnerSession] = await Promise.all([
      getStudentSession(request),
      getLearnerSession(request),
    ]);

    const isVerifiedStudent = Boolean(
      studentSession &&
        studentSession.isActive &&
        studentSession.isVerified &&
        (!studentSession.website_id || String(studentSession.website_id) === String(websiteId))
    );

    if (learnerSession && learnerSession.website_id && String(learnerSession.website_id) !== String(websiteId)) {
      return NextResponse.json({ error: 'Forbidden: Cross-tenant learner session rejected.' }, { status: 403 });
    }

    await client.query('BEGIN');

    // Lock course row to safely verify capacity & prevent overselling under concurrent requests
    const courseRes = await client.query(
      `SELECT * FROM website_courses WHERE id = $1 AND website_id = $2 AND is_published = TRUE FOR UPDATE`,
      [courseIdNum, websiteId]
    );
    if (courseRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Course not found or unpublished.' }, { status: 404 });
    }
    const course = courseRes.rows[0];

    if (course.audience === 'students' && !isVerifiedStudent) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'This course is restricted to registered students. Please login to the Student Portal first.' },
        { status: 403 }
      );
    }

    const enrolleeName = isVerifiedStudent
      ? studentSession.name
      : learnerSession
      ? learnerSession.name
      : String(name || '').trim();
    const enrolleeEmail = isVerifiedStudent
      ? String(studentSession.email || '').trim().toLowerCase()
      : learnerSession
      ? String(learnerSession.email || '').trim().toLowerCase()
      : String(email || '').trim().toLowerCase();
    const enrolleePhone = isVerifiedStudent
      ? studentSession.phone || String(phone || '').trim() || null
      : learnerSession
      ? learnerSession.phone || String(phone || '').trim() || null
      : String(phone || '').trim() || null;

    if (!enrolleeName || !enrolleeEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(enrolleeEmail)) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'Full name and a valid email address are required to enroll.' }, { status: 400 });
    }

    // Check seat limit BEFORE creating learner or payment records
    if (course.seat_limit !== null && course.seat_limit !== undefined) {
      const occupiedRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM website_course_enrollments
         WHERE website_id = $1 AND course_id = $2 AND status IN ('active', 'completed')`,
        [websiteId, course.id]
      );
      if ((occupiedRes.rows[0]?.cnt || 0) >= Number(course.seat_limit)) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'All seats for this course are full.' }, { status: 409 });
      }
    }

    // Reuse existing learner account if email already exists; otherwise create one cleanly
    let learner: any = null;
    let plainPassword: string | null = null;
    let isNewAccount = false;
    let matchedExistingGuestEmail = false;

    if (isVerifiedStudent) {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners
         WHERE website_id = $1 AND (student_id = $2 OR LOWER(email) = LOWER($3))
         ORDER BY CASE WHEN student_id = $2 THEN 1 ELSE 2 END LIMIT 1`,
        [websiteId, studentSession.id, enrolleeEmail]
      );
      if (lRes.rows.length > 0) {
        learner = lRes.rows[0];
        if (learner.student_id && String(learner.student_id) !== String(studentSession.id)) {
          await client.query('ROLLBACK');
          return NextResponse.json({ error: 'This learner email is already linked to another student account.' }, { status: 409 });
        }
        if (!learner.student_id) {
          const upd = await client.query(
            `UPDATE website_course_learners SET student_id = $1, updated_at = NOW() WHERE id = $2 RETURNING *`,
            [studentSession.id, learner.id]
          );
          learner = upd.rows[0];
        }
      } else {
        plainPassword = generateRandomPassword(10);
        const hashed = await hashLearnerPassword(plainPassword);
        const uid = generateLearnerUid();
        const ins = await client.query(
          `INSERT INTO website_course_learners (
             website_id, student_id, enrollment_uid, name, email, phone, password, is_active, is_verified
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, TRUE, TRUE)
           ON CONFLICT (website_id, email) DO NOTHING
           RETURNING *`,
          [websiteId, studentSession.id, uid, enrolleeName, enrolleeEmail, enrolleePhone, hashed]
        );
        if (ins.rows.length > 0) {
          learner = ins.rows[0];
          isNewAccount = true;
        } else {
          const refetch = await client.query(
            `SELECT * FROM website_course_learners WHERE website_id = $1 AND LOWER(email) = LOWER($2) LIMIT 1`,
            [websiteId, enrolleeEmail]
          );
          learner = refetch.rows[0];
        }
      }
    } else if (learnerSession) {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [learnerSession.id, websiteId]
      );
      if (lRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Learner account not found.' }, { status: 404 });
      }
      learner = lRes.rows[0];
    } else {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners WHERE website_id = $1 AND LOWER(email) = LOWER($2) LIMIT 1`,
        [websiteId, enrolleeEmail]
      );
      if (lRes.rows.length > 0) {
        const existingLearner = lRes.rows[0];
        if (existingLearner.student_id) {
          await client.query('ROLLBACK');
          return NextResponse.json(
            { error: 'An institutional student account is registered with this email. Please sign in to the Student Portal first.' },
            { status: 403 }
          );
        }
        matchedExistingGuestEmail = true;
        learner = existingLearner;
      } else {
        plainPassword = generateRandomPassword(10);
        const hashed = await hashLearnerPassword(plainPassword);
        const uid = generateLearnerUid();
        const ins = await client.query(
          `INSERT INTO website_course_learners (
             website_id, student_id, enrollment_uid, name, email, phone, password, is_active, is_verified
           ) VALUES ($1, NULL, $2, $3, $4, $5, $6, TRUE, TRUE)
           ON CONFLICT (website_id, email) DO NOTHING
           RETURNING *`,
          [websiteId, uid, enrolleeName, enrolleeEmail, enrolleePhone, hashed]
        );
        if (ins.rows.length > 0) {
          learner = ins.rows[0];
          isNewAccount = true;
        } else {
          const refetch = await client.query(
            `SELECT * FROM website_course_learners WHERE website_id = $1 AND LOWER(email) = LOWER($2) LIMIT 1`,
            [websiteId, enrolleeEmail]
          );
          learner = refetch.rows[0];
        }
      }
    }

    const existingEnrRes = await client.query(
      `SELECT * FROM website_course_enrollments WHERE website_id = $1 AND course_id = $2 AND learner_id = $3 LIMIT 1`,
      [websiteId, course.id, learner.id]
    );

    if (existingEnrRes.rows.length > 0 && ['active', 'completed'].includes(existingEnrRes.rows[0].status)) {
      if (matchedExistingGuestEmail) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: 'This email is already enrolled in this course. Please sign in to the Learner Portal to access it.' },
          { status: 409 }
        );
      }
      await client.query('COMMIT');
      return NextResponse.json({
        success: true,
        alreadyEnrolled: true,
        enrollment: existingEnrRes.rows[0],
        learner: {
          id: learner.id,
          enrollment_uid: learner.enrollment_uid,
          name: learner.name,
          email: learner.email,
          student_id: learner.student_id,
        },
        message: 'You are already enrolled in this course.',
      });
    }

    const grossAmount = course.is_free ? 0 : Number(course.price || 0);
    let discountRow: any = null;
    if (promo_code && grossAmount > 0) {
      const validDiscount = await validateCourseDiscountCode(client, {
        websiteId,
        courseId: course.id,
        code: promo_code,
        isStudent: isVerifiedStudent,
      });
      if (!validDiscount.valid) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: validDiscount.error }, { status: 400 });
      }
      discountRow = validDiscount.discount;
    }

    const { discountAmount, netAmount } = calculateDiscountAmount(discountRow, grossAmount);
    // Security: NEVER allow client payment_mode='free' to bypass paid courses
    const isEffectivelyFree = netAmount <= 0;

    if (isEffectivelyFree && matchedExistingGuestEmail) {
      await client.query('ROLLBACK');
      return NextResponse.json(
        { error: 'An existing learner account uses this email. Please sign in to the Learner Portal to enroll.' },
        { status: 401 }
      );
    }

    let enrollment: any = existingEnrRes.rows[0] || null;
    if (!enrollment) {
      const code = generateEnrollmentCode();
      const enrIns = await client.query(
        `INSERT INTO website_course_enrollments (
           website_id, course_id, learner_id, student_id, enrollment_code, status, payment_status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`,
        [
          websiteId,
          course.id,
          learner.id,
          isVerifiedStudent ? studentSession.id : learner.student_id || null,
          code,
          isEffectivelyFree ? 'active' : 'pending_payment',
          isEffectivelyFree ? 'free' : 'unpaid',
        ]
      );
      enrollment = enrIns.rows[0];
    }

    const invoiceNo = `INV-CRS-${websiteId}-${Date.now().toString(36).toUpperCase()}`;
    let coursePayment: any = null;
    const oldPayRes = await client.query(
      `SELECT * FROM website_course_payments WHERE enrollment_id = $1 AND payment_status <> 'paid' ORDER BY id DESC LIMIT 1`,
      [enrollment.id]
    );
    if (oldPayRes.rows.length > 0) {
      const updPay = await client.query(
        `UPDATE website_course_payments
         SET discount_id = $1, discount_code = $2, gross_amount = $3, discount_amount = $4, net_amount = $5,
             currency_code = $6, updated_at = NOW()
         WHERE id = $7 RETURNING *`,
        [
          discountRow?.id || null,
          discountRow?.code || null,
          grossAmount,
          discountAmount,
          netAmount,
          course.currency_code || website.currency || 'BDT',
          oldPayRes.rows[0].id,
        ]
      );
      coursePayment = updPay.rows[0];
    } else {
      const payIns = await client.query(
        `INSERT INTO website_course_payments (
           website_id, course_id, enrollment_id, learner_id, student_id,
           discount_id, discount_code, invoice_no, currency_code,
           gross_amount, discount_amount, net_amount, paid_amount, payment_status
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,0,'unpaid')
         RETURNING *`,
        [
          websiteId,
          course.id,
          enrollment.id,
          learner.id,
          isVerifiedStudent ? studentSession.id : learner.student_id || null,
          discountRow?.id || null,
          discountRow?.code || null,
          invoiceNo,
          course.currency_code || website.currency || 'BDT',
          grossAmount,
          discountAmount,
          netAmount,
        ]
      );
      coursePayment = payIns.rows[0];
    }

    if (isEffectivelyFree) {
      const settlement = await finalizeCourseEnrollmentSettlement(client, {
        websiteId,
        coursePaymentId: coursePayment.id,
        gatewayCode: 'free_enrollment',
        paidAmount: 0,
        currency: course.currency_code || website.currency || 'BDT',
        notes: discountRow ? `100% Discount (${discountRow.code})` : 'Free Course Enrollment',
        knownPlainPassword: isNewAccount ? plainPassword : null,
      });
      await client.query('COMMIT');
      await dispatchCourseSettlementNotifications(websiteId, settlement, request);
      await invalidateCoursesCache(websiteId);

      return NextResponse.json({
        success: true,
        requiresPayment: false,
        enrolled: true,
        isNewAccount,
        enrollment: settlement?.enrollment || enrollment,
        learner: {
          id: learner.id,
          enrollment_uid: learner.enrollment_uid,
          name: learner.name,
          email: learner.email,
          student_id: learner.student_id,
        },
        credentialsSent: isNewAccount,
        loginUrl: learner.student_id ? `/${domain}/student/courses` : `/${domain}/auth/learner/login`,
        message: isNewAccount
          ? 'Enrollment activated and learner account created! Login instructions have been sent to your email.'
          : 'Enrollment activated on your existing learner account!',
      });
    }

    if (payment_mode === 'offline_invoice') {
      await client.query('COMMIT');
      await invalidateCoursesCache(websiteId);
      return NextResponse.json({
        success: true,
        requiresPayment: true,
        offlineInvoice: true,
        invoiceNo: coursePayment.invoice_no,
        netAmount,
        currency: coursePayment.currency_code,
        enrollment,
        learner: {
          id: learner.id,
          enrollment_uid: learner.enrollment_uid,
          email: learner.email,
        },
        message: 'Enrollment invoice created. Pay at the campus office to activate access and receive portal credentials.',
      });
    }

    // Resolve and enforce allocated payment gateway for this course
    let resolvedGatewayAccountId: number | null = course.payment_gateway_account_id
      ? Number(course.payment_gateway_account_id)
      : null;

    if (!resolvedGatewayAccountId && gateway_account_id) {
      const allowedGateways = await fetchAssignedGatewaysForPurpose(websiteId, 'course_fees', {
        isStudentPortal: isVerifiedStudent,
        isPublicCheckout: !isVerifiedStudent,
      });
      const requestedId = Number(gateway_account_id);
      const found = allowedGateways.find((g: any) => Number(g.gateway_account_id || g.id) === requestedId);
      if (!found) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'Selected payment gateway is not authorized for course fees.' }, { status: 400 });
      }
      resolvedGatewayAccountId = requestedId;
    }

    const appOrigin = process.env.NEXT_PUBLIC_APP_URL || new URL(request.url).origin;
    const paymentInit = await initiatePayment({
      client,
      websiteId,
      domain,
      purpose: 'course_fees',
      invoiceRef: coursePayment.invoice_no,
      studentId: isVerifiedStudent ? studentSession.id : null,
      amount: netAmount,
      currency: coursePayment.currency_code,
      payerName: learner.name,
      payerEmail: learner.email,
      payerPhone: learner.phone,
      preferredGateway: resolvedGatewayAccountId ? null : preferred_gateway,
      gatewayAccountId: resolvedGatewayAccountId,
      isStudentPortal: isVerifiedStudent,
      isPublicCheckout: !isVerifiedStudent,
      applyTransactionFee: true,
      callbackUrl: `${appOrigin}/api/${domain}/home/pay/callback`,
      cancelUrl: `${appOrigin}/${domain}/courses/${course.slug}?payment=cancelled`,
    });

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      requiresPayment: true,
      isNewAccount,
      checkoutUrl: paymentInit.checkoutUrl,
      transactionRecordId: paymentInit.transactionRecordId,
      invoiceNo: coursePayment.invoice_no,
      gateway: paymentInit.gateway,
      netAmount,
      currency: paymentInit.currency,
      enrollment,
      learner: matchedExistingGuestEmail
        ? { email: learner.email }
        : {
            id: learner.id,
            enrollment_uid: learner.enrollment_uid,
            email: learner.email,
          },
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Course enroll POST error:', err);
    return NextResponse.json({ error: err?.message || 'Failed to process course enrollment.' }, { status: 500 });
  } finally {
    client.release();
  }
}
