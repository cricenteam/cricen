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
    const websiteId = website.id;
    const { domain } = await context.params;
    const body = await request.json();

    const {
      course_id,
      name,
      email,
      phone = '',
      promo_code = '',
      payment_mode = 'gateway', // 'gateway' | 'free' | 'offline_invoice'
      preferred_gateway = null,
      gateway_account_id = null,
    } = body;

    if (!course_id) {
      return NextResponse.json({ error: 'Course ID is required.' }, { status: 400 });
    }

    const studentSession = await getStudentSession(request);
    const learnerSession = await getLearnerSession(request);
    const isVerifiedStudent = Boolean(
      studentSession &&
        studentSession.isActive &&
        studentSession.isVerified &&
        (!studentSession.website_id || String(studentSession.website_id) === String(websiteId))
    );

    // Fetch course
    const courseRes = await client.query(
      `SELECT * FROM website_courses WHERE id = $1 AND website_id = $2 AND is_published = TRUE LIMIT 1`,
      [Number(course_id), websiteId]
    );
    if (courseRes.rows.length === 0) {
      return NextResponse.json({ error: 'Course not found or unpublished.' }, { status: 404 });
    }
    const course = courseRes.rows[0];

    if (course.audience === 'students' && !isVerifiedStudent) {
      return NextResponse.json(
        { error: 'This course is restricted to registered students. Please login to the Student Portal first.' },
        { status: 403 }
      );
    }

    // Resolve enrollee identity
    const enrolleeName = isVerifiedStudent
      ? studentSession.name
      : learnerSession
      ? learnerSession.name
      : String(name || '').trim();
    const enrolleeEmail = isVerifiedStudent
      ? studentSession.email
      : learnerSession
      ? learnerSession.email
      : String(email || '').trim().toLowerCase();
    const enrolleePhone = isVerifiedStudent
      ? studentSession.phone || phone || null
      : learnerSession
      ? learnerSession.phone || phone || null
      : String(phone || '').trim() || null;

    if (!enrolleeName || !enrolleeEmail) {
      return NextResponse.json({ error: 'Full name and email address are required to enroll.' }, { status: 400 });
    }

    await client.query('BEGIN');

    // Find or create website_course_learners row
    let learner: any = null;
    let plainPassword: string | null = null;
    let isNewAccount = false;

    if (isVerifiedStudent) {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners
         WHERE website_id = $1 AND (student_id = $2 OR LOWER(email) = LOWER($3))
         ORDER BY CASE WHEN student_id = $2 THEN 1 ELSE 2 END LIMIT 1`,
        [websiteId, studentSession.id, enrolleeEmail]
      );
      if (lRes.rows.length > 0) {
        learner = lRes.rows[0];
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
           RETURNING *`,
          [websiteId, studentSession.id, uid, enrolleeName, enrolleeEmail, enrolleePhone, hashed]
        );
        learner = ins.rows[0];
        isNewAccount = true;
      }
    } else if (learnerSession) {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [learnerSession.id, websiteId]
      );
      learner = lRes.rows[0];
    } else {
      const lRes = await client.query(
        `SELECT * FROM website_course_learners WHERE website_id = $1 AND LOWER(email) = LOWER($2) LIMIT 1`,
        [websiteId, enrolleeEmail]
      );
      if (lRes.rows.length > 0) {
        learner = lRes.rows[0];
      } else {
        plainPassword = generateRandomPassword(10);
        const hashed = await hashLearnerPassword(plainPassword);
        const uid = generateLearnerUid();
        const ins = await client.query(
          `INSERT INTO website_course_learners (
             website_id, student_id, enrollment_uid, name, email, phone, password, is_active, is_verified
           ) VALUES ($1, NULL, $2, $3, $4, $5, $6, TRUE, TRUE)
           RETURNING *`,
          [websiteId, uid, enrolleeName, enrolleeEmail, enrolleePhone, hashed]
        );
        learner = ins.rows[0];
        isNewAccount = true;
      }
    }

    // Check existing enrollment
    const existingEnrRes = await client.query(
      `SELECT * FROM website_course_enrollments WHERE website_id = $1 AND course_id = $2 AND learner_id = $3 LIMIT 1`,
      [websiteId, course.id, learner.id]
    );

    if (existingEnrRes.rows.length > 0 && ['active', 'completed'].includes(existingEnrRes.rows[0].status)) {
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

    // Compute pricing & discount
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
    const isEffectivelyFree = netAmount <= 0;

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
    // Upsert/create payment invoice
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

    // 1. Free or 100% discounted -> Settle immediately
    if (isEffectivelyFree || payment_mode === 'free') {
      const settlement = await finalizeCourseEnrollmentSettlement(client, {
        websiteId,
        coursePaymentId: coursePayment.id,
        gatewayCode: 'free_enrollment',
        paidAmount: 0,
        currency: course.currency_code || website.currency || 'BDT',
        notes: discountRow ? `100% Discount (${discountRow.code})` : 'Free Course Enrollment',
        knownPlainPassword: plainPassword,
      });
      await client.query('COMMIT');
      await dispatchCourseSettlementNotifications(websiteId, settlement, request);

      return NextResponse.json({
        success: true,
        requiresPayment: false,
        enrolled: true,
        enrollment: settlement?.enrollment || enrollment,
        learner: {
          id: learner.id,
          enrollment_uid: learner.enrollment_uid,
          name: learner.name,
          email: learner.email,
          student_id: learner.student_id,
        },
        credentialsSent: true,
        loginUrl: learner.student_id ? `/${domain}/student/courses` : `/${domain}/auth/learner/login`,
        message: 'Enrollment activated! Confirmation and login instructions sent to your email.',
      });
    }

    // 2. Offline / Pay Later Invoice option
    if (payment_mode === 'offline_invoice') {
      await client.query('COMMIT');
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
        message: 'Enrollment invoice created. Pay at the campus office or wait for staff verification to receive portal credentials.',
      });
    }

    // 3. Initiate Tenant Payment Gateway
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
      preferredGateway: preferred_gateway,
      gatewayAccountId: gateway_account_id ? Number(gateway_account_id) : null,
      callbackUrl: `${appOrigin}/api/${domain}/pay/callback`,
      cancelUrl: `${appOrigin}/${domain}/courses/${course.slug}?payment=cancelled`,
    });

    await client.query('COMMIT');
    return NextResponse.json({
      success: true,
      requiresPayment: true,
      checkoutUrl: paymentInit.checkoutUrl,
      transactionRecordId: paymentInit.transactionRecordId,
      invoiceNo: coursePayment.invoice_no,
      gateway: paymentInit.gateway,
      netAmount,
      currency: paymentInit.currency,
      enrollment,
      learner: {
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
