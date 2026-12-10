import pool from '@/lib/database/db';
import {
  generateRandomPassword,
  hashLearnerPassword,
  sendLearnerCredentialsEmail,
} from '@/lib/middleware/learners';
import { notifyStaffAllowed } from '@/lib/notifications/service';
import { invalidateCoursesCache } from '@/lib/redis/redisClient';

export function calculateDiscountAmount(discount: any, grossAmount: number) {
  const gross = Math.max(0, Number(grossAmount || 0));
  if (!discount || gross <= 0) {
    return { discountAmount: 0, netAmount: gross };
  }

  let discountAmount = 0;
  if (discount.discount_type === 'percentage') {
    discountAmount = (gross * Number(discount.discount_value || 0)) / 100;
    if (discount.max_discount_amount !== null && discount.max_discount_amount !== undefined) {
      discountAmount = Math.min(discountAmount, Number(discount.max_discount_amount));
    }
  } else {
    discountAmount = Number(discount.discount_value || 0);
  }

  discountAmount = Math.max(0, Math.min(gross, Number(discountAmount.toFixed(2))));
  const netAmount = Math.max(0, Number((gross - discountAmount).toFixed(2)));
  return { discountAmount, netAmount };
}

export async function validateCourseDiscountCode(
  db: any,
  {
    websiteId,
    courseId,
    code,
    isStudent = false,
  }: { websiteId: any; courseId: any; code: string; isStudent?: boolean }
) {
  const trimmed = String(code || '').trim().toUpperCase();
  if (!trimmed) return { valid: false, error: 'Discount code is empty.' };

  const res = await db.query(
    `SELECT *
     FROM website_course_discounts
     WHERE website_id = $1
       AND UPPER(code) = $2
       AND is_active = TRUE
       AND (course_id IS NULL OR course_id = $3)
     ORDER BY CASE WHEN course_id = $3 THEN 1 ELSE 2 END
     LIMIT 1`,
    [websiteId, trimmed, courseId]
  );

  if (res.rows.length === 0) {
    return { valid: false, error: 'Invalid or inactive discount code.' };
  }

  const d = res.rows[0];
  const now = new Date();
  if (d.valid_from && new Date(d.valid_from) > now) {
    return { valid: false, error: 'This discount code is not active yet.' };
  }
  if (d.valid_until && new Date(d.valid_until) < now) {
    return { valid: false, error: 'This discount code has expired.' };
  }
  if (d.max_uses !== null && d.max_uses !== undefined && Number(d.used_count || 0) >= Number(d.max_uses)) {
    return { valid: false, error: 'This discount code has reached its redemption limit.' };
  }
  if (d.audience === 'students' && !isStudent) {
    return { valid: false, error: 'This discount code is exclusive to registered institutional students.' };
  }
  if (d.audience === 'public' && isStudent) {
    return { valid: false, error: 'This discount code is only valid for public/external enrollments.' };
  }

  return { valid: true, discount: d };
}

export async function finalizeCourseEnrollmentSettlement(
  client: any,
  {
    websiteId,
    coursePaymentId = null,
    invoiceNo = null,
    gatewayCode = 'manual',
    transactionId,
    gatewayAccountId = null,
    paidAmount = null,
    currency = 'BDT',
    rawPayload = {},
    notes = null,
    knownPlainPassword = null,
    regenerateFirstTimePassword = false,
  }: {
    websiteId: any;
    coursePaymentId?: any;
    invoiceNo?: string | null;
    gatewayCode?: string;
    transactionId?: string;
    gatewayAccountId?: any;
    paidAmount?: number | null;
    currency?: string;
    rawPayload?: any;
    notes?: string | null;
    knownPlainPassword?: string | null;
    regenerateFirstTimePassword?: boolean;
  }
) {
  const payRes = await client.query(
    `SELECT cp.*,
            e.enrollment_code, e.status AS enrollment_status, e.learner_id AS enr_learner_id,
            c.id AS crs_id, c.title AS course_title, c.slug AS course_slug, c.currency_code AS course_currency,
            l.id AS lrn_id, l.student_id AS lrn_student_id, l.enrollment_uid, l.name AS learner_name,
            l.email AS learner_email, l.phone AS learner_phone, l.last_login_at
     FROM website_course_payments cp
     JOIN website_course_enrollments e ON e.id = cp.enrollment_id
     JOIN website_courses c ON c.id = cp.course_id
     JOIN website_course_learners l ON l.id = cp.learner_id
     WHERE cp.website_id = $1
       AND (($2::bigint IS NOT NULL AND cp.id = $2) OR ($3::varchar IS NOT NULL AND cp.invoice_no = $3))
     LIMIT 1`,
    [websiteId, coursePaymentId || null, invoiceNo || null]
  );

  if (payRes.rows.length === 0) {
    return null;
  }

  const row = payRes.rows[0];
  const wasAlreadyPaid = row.payment_status === 'paid' && row.enrollment_status === 'active';
  const settledAmount =
    paidAmount !== null && paidAmount !== undefined
      ? Number(paidAmount)
      : Number(row.net_amount || 0);
  const txnCode = transactionId || `CTXN-${Date.now().toString(36).toUpperCase()}`;

  let plainPasswordForEmail: string | null = knownPlainPassword;
  let isNewAccountCredentials = Boolean(knownPlainPassword);

  if (!wasAlreadyPaid) {
    await client.query(
      `UPDATE website_course_payments
       SET payment_status = 'paid',
           paid_amount = $1,
           payment_method = $2,
           paid_date = NOW(),
           notes = COALESCE($3, notes),
           updated_at = NOW()
       WHERE id = $4`,
      [settledAmount, gatewayCode, notes, row.id]
    );

    await client.query(
      `INSERT INTO website_course_payment_transactions (
         website_id, course_payment_id, enrollment_id, course_id,
         learner_id, student_id, gateway_account_id, gateway_code,
         transaction_id, gateway_reference, amount, currency, status, raw_payload, notes
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'completed', $13::jsonb, $14)`,
      [
        websiteId,
        row.id,
        row.enrollment_id,
        row.course_id,
        row.learner_id,
        row.student_id,
        gatewayAccountId,
        gatewayCode,
        txnCode,
        row.invoice_no,
        settledAmount,
        currency || row.currency_code || row.course_currency || 'BDT',
        JSON.stringify(rawPayload || {}),
        notes || `Paid via ${gatewayCode}`,
      ]
    );

    await client.query(
      `UPDATE website_course_enrollments
       SET status = 'active',
           payment_status = CASE WHEN $1 <= 0 THEN 'free' ELSE 'paid' END,
           activated_at = COALESCE(activated_at, NOW()),
           updated_at = NOW()
       WHERE id = $2`,
      [settledAmount, row.enrollment_id]
    );

    if (row.discount_id) {
      await client.query(
        `UPDATE website_course_discounts
         SET used_count = used_count + 1
         WHERE id = $1`,
        [row.discount_id]
      );
    }

    // If settling asynchronously from gateway webhook/callback and user never logged in & not a student
    if (
      regenerateFirstTimePassword &&
      !plainPasswordForEmail &&
      !row.lrn_student_id &&
      !row.last_login_at
    ) {
      const priorCountRes = await client.query(
        `SELECT COUNT(*)::int AS cnt FROM website_course_enrollments
         WHERE website_id = $1 AND learner_id = $2 AND id <> $3`,
        [websiteId, row.learner_id, row.enrollment_id]
      );
      if ((priorCountRes.rows[0]?.cnt || 0) === 0) {
        const tempPass = generateRandomPassword(10);
        const hashed = await hashLearnerPassword(tempPass);
        await client.query(
          `UPDATE website_course_learners SET password = $1, updated_at = NOW() WHERE id = $2`,
          [hashed, row.learner_id]
        );
        plainPasswordForEmail = tempPass;
        isNewAccountCredentials = true;
      }
    }
  }

  return {
    wasAlreadyPaid,
    paymentId: row.id,
    invoiceNo: row.invoice_no,
    transactionId: txnCode,
    paidAmount: settledAmount,
    course: { id: row.crs_id, title: row.course_title, slug: row.course_slug },
    enrollment: { id: row.enrollment_id, enrollment_code: row.enrollment_code },
    learner: {
      id: row.lrn_id,
      student_id: row.lrn_student_id,
      enrollment_uid: row.enrollment_uid,
      name: row.learner_name,
      email: row.learner_email,
      phone: row.learner_phone,
    },
    plainPasswordForEmail,
    isNewAccountCredentials,
  };
}

export async function dispatchCourseSettlementNotifications(
  websiteId: any,
  settlement: any,
  request: any = null
) {
  if (!settlement || settlement.wasAlreadyPaid) return;
  try {
    await invalidateCoursesCache(websiteId).catch(() => {});
    const webRes = await pool.query(
      `SELECT w.*, (SELECT domain FROM website_domains WHERE website_id = w.id LIMIT 1) AS custom_domain
       FROM websites w WHERE w.id = $1 LIMIT 1`,
      [websiteId]
    );
    const website = webRes.rows[0];
    if (website) {
      await sendLearnerCredentialsEmail({
        website,
        learner: settlement.learner,
        enrollment: settlement.enrollment,
        course: settlement.course,
        plainPassword: settlement.plainPasswordForEmail,
        isNewAccount: settlement.isNewAccountCredentials,
        request,
      });
    }

    await notifyStaffAllowed({
      websiteId,
      moduleSlugs: ['courses', 'lms', 'lms-courses', 'transactions', 'fees'],
      type: 'student_payment',
      title: `Course Enrollment Settled (${settlement.course.title})`,
      message: `${settlement.learner.name} enrolled in ${settlement.course.title} (${settlement.enrollment.enrollment_code}).`,
      link: '/staff-panel/courses',
      referenceType: 'website_course_enrollment',
      referenceId: settlement.enrollment.id,
    }).catch(() => {});
  } catch (err: any) {
    console.warn('Course notification warning:', err?.message);
  }
}
