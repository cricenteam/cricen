import crypto from 'crypto';
import pool from '@/lib/database/db';
import { decryptCredentials } from './crypto';
import { appendQueryParams } from './urlHelper';
import * as bkashGateway from './bkash';
import * as nagadGateway from './nagad';
import * as epsGateway from './eps';
import * as paystationGateway from './paystation';
import * as sslcommerzGateway from './sslcommerz';
import * as surjopayGateway from './surjopay';
import * as sonaliGateway from './sonali';
import * as pubaliGateway from './pubali';
import * as stripeGateway from './stripe';
import * as paypalGateway from './paypal';
import * as paddleGateway from './paddle';
import { notifyAdminAllowed } from '@/lib/notifications/service';
import {
  finalizeCourseEnrollmentSettlement,
  dispatchCourseSettlementNotifications,
} from '@/lib/courses/settlement';
import { confirmPendingAllocationInTx } from '@/lib/hostels/hostelEngine';
import { creditWebsiteFundTx } from '@/lib/database/funds';

const CANCEL_HMAC_SECRET =
  process.env.GATEWAY_CANCEL_SECRET ||
  process.env.JWT_SECRET ||
  process.env.ENCRYPTION_KEY ||
  'tenant-gateway-cancel-key';

export function signCancelToken(txId: number | string): string {
  return crypto.createHmac('sha256', CANCEL_HMAC_SECRET).update(String(txId)).digest('hex').slice(0, 24);
}

export function verifyCancelToken(txId: number | string, sig?: string | null): boolean {
  if (!txId || !sig) return false;
  const expected = signCancelToken(txId);
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(String(sig)));
  } catch {
    return false;
  }
}

export const GATEWAY_DRIVERS: Record<string, any> = {
  paystation: paystationGateway,
  sslcommerz: sslcommerzGateway,
  bkash: bkashGateway,
  nagad: nagadGateway,
  eps: epsGateway,
  surjopay: surjopayGateway,
  sonali_gateway: sonaliGateway,
  sonali_payment: sonaliGateway,
  pubali_bank: pubaliGateway,
  pubali: pubaliGateway,
  stripe: stripeGateway,
  stripe_connect: stripeGateway,
  paypal: paypalGateway,
  paddle: paddleGateway,
};

export async function resolveTenantGatewayForTask(
  client: any,
  {
    websiteId,
    purpose = 'education_fees',
    hostelId = null,
    departmentId = null,
    classId = null,
    sessionId = null,
    semesterId = null,
    sectionId = null,
    preferredGateway = null,
    gatewayAccountId = null,
    isStudentPortal = false,
    isPublicCheckout = false,
    allowUnassignedDefault = false,
  }: {
    websiteId: any;
    purpose?: string;
    hostelId?: any;
    departmentId?: any;
    classId?: any;
    sessionId?: any;
    semesterId?: any;
    sectionId?: any;
    preferredGateway?: any;
    gatewayAccountId?: any;
    isStudentPortal?: boolean;
    isPublicCheckout?: boolean;
    allowUnassignedDefault?: boolean;
  }
): Promise<any> {
  const db = client || pool;
  const normalizedPurpose = purpose === 'residential_fees' ? 'hostel_fees' : purpose;
  const scopeHostelId = hostelId ? Number(hostelId) : null;
  const scopeDeptId = departmentId ? Number(departmentId) : null;
  const scopeClassId = classId ? Number(classId) : null;
  const scopeSessionId = sessionId ? Number(sessionId) : null;
  const scopeSemesterId = semesterId ? Number(semesterId) : null;
  const scopeSectionId = sectionId ? Number(sectionId) : null;

  const visibilityClause = isStudentPortal
    ? 'AND pa.allow_student_portal = TRUE'
    : (isPublicCheckout ? 'AND pa.allow_public_checkout = TRUE' : '');

  if (gatewayAccountId) {
    const reqAccId = Number(gatewayAccountId);
    const explicitRes = await db.query(
      `SELECT ga.id AS gateway_account_id, ga.id AS account_id, ga.gateway_code, ga.account_name,
              ga.account_number, ga.environment, ga.currency AS account_currency,
              ga.credentials, ga.payout_details, ga.is_active,
              (
                SELECT pa.fund_id FROM website_payment_purpose_assignments pa
                WHERE pa.website_id = $1 AND pa.is_active = TRUE
                  AND pa.purpose IN ($3, 'all_fees')
                  AND (pa.gateway_account_id = ga.id OR pa.fallback_gateway_account_id = ga.id)
                ORDER BY CASE WHEN pa.purpose = $3 THEN 1 ELSE 2 END, pa.id ASC LIMIT 1
              ) AS fund_id
       FROM website_payment_gateway_accounts ga
       WHERE ga.website_id = $1
         AND ga.id = $2
         AND ga.is_active = TRUE
         AND (
           $6::boolean = TRUE
           OR EXISTS (
             SELECT 1
             FROM website_payment_purpose_assignments pa
             WHERE pa.website_id = $1
               AND pa.is_active = TRUE
               AND pa.purpose IN ($3, 'all_fees')
               AND ($4::bigint IS NULL OR pa.hostel_id = $4 OR pa.hostel_id IS NULL)
               AND ($7::bigint IS NULL OR pa.department_id = $7 OR pa.department_id IS NULL)
               AND ($8::bigint IS NULL OR pa.class_id = $8 OR pa.class_id IS NULL)
               AND ($9::bigint IS NULL OR pa.session_id = $9 OR pa.session_id IS NULL)
               AND ($10::bigint IS NULL OR pa.semester_id = $10 OR pa.semester_id IS NULL)
               AND ($11::bigint IS NULL OR pa.section_id = $11 OR pa.section_id IS NULL)
               ${visibilityClause}
               AND (pa.gateway_account_id = ga.id OR pa.fallback_gateway_account_id = ga.id)
           )
           OR (
             $5 = 'course_fees'
             AND EXISTS (
               SELECT 1
               FROM website_courses c
               WHERE c.website_id = $1
                 AND c.payment_gateway_account_id = ga.id
             )
           )
         )
       LIMIT 1`,
      [
        websiteId,
        reqAccId,
        normalizedPurpose,
        scopeHostelId,
        normalizedPurpose,
        Boolean(allowUnassignedDefault),
        scopeDeptId,
        scopeClassId,
        scopeSessionId,
        scopeSemesterId,
        scopeSectionId,
      ]
    );
    if (explicitRes.rows.length > 0) {
      const row = explicitRes.rows[0];
      return { ...row, credentials: decryptCredentials(row.credentials) };
    }
    throw new Error('Selected payment gateway account is not assigned for this fee purpose. Please contact campus authority.');
  }

  const routeRes = await db.query(
    `SELECT
       pa.id AS assignment_id,
       pa.purpose,
       pa.fund_id,
       CASE WHEN ga.is_active = TRUE THEN ga.id ELSE fga.id END AS gateway_account_id,
       CASE WHEN ga.is_active = TRUE THEN ga.id ELSE fga.id END AS account_id,
       CASE WHEN ga.is_active = TRUE THEN ga.gateway_code ELSE fga.gateway_code END AS gateway_code,
       CASE WHEN ga.is_active = TRUE THEN ga.account_name ELSE fga.account_name END AS account_name,
       CASE WHEN ga.is_active = TRUE THEN ga.account_number ELSE fga.account_number END AS account_number,
       CASE WHEN ga.is_active = TRUE THEN ga.environment ELSE fga.environment END AS environment,
       CASE WHEN ga.is_active = TRUE THEN ga.currency ELSE fga.currency END AS account_currency,
       CASE WHEN ga.is_active = TRUE THEN ga.credentials ELSE fga.credentials END AS credentials,
       CASE WHEN ga.is_active = TRUE THEN ga.payout_details ELSE fga.payout_details END AS payout_details,
       TRUE AS is_active
     FROM website_payment_purpose_assignments pa
     LEFT JOIN website_payment_gateway_accounts ga ON ga.id = pa.gateway_account_id
     LEFT JOIN website_payment_gateway_accounts fga ON fga.id = pa.fallback_gateway_account_id
     WHERE pa.website_id = $1
       AND pa.is_active = TRUE
       AND (ga.is_active = TRUE OR fga.is_active = TRUE)
       AND pa.purpose IN ($2, 'all_fees')
       AND ($3::bigint IS NULL OR pa.hostel_id = $3 OR pa.hostel_id IS NULL)
       AND ($5::bigint IS NULL OR pa.department_id = $5 OR pa.department_id IS NULL)
       AND ($6::bigint IS NULL OR pa.class_id = $6 OR pa.class_id IS NULL)
       AND ($7::bigint IS NULL OR pa.session_id = $7 OR pa.session_id IS NULL)
       AND ($8::bigint IS NULL OR pa.semester_id = $8 OR pa.semester_id IS NULL)
       AND ($9::bigint IS NULL OR pa.section_id = $9 OR pa.section_id IS NULL)
       ${visibilityClause}
       AND (
         $4::varchar IS NULL
         OR (CASE WHEN ga.is_active = TRUE THEN ga.gateway_code ELSE fga.gateway_code END) = $4
       )
     ORDER BY
       (
         (CASE WHEN pa.hostel_id = $3 THEN 32 ELSE 0 END) +
         (CASE WHEN pa.department_id = $5 THEN 16 ELSE 0 END) +
         (CASE WHEN pa.class_id = $6 THEN 8 ELSE 0 END) +
         (CASE WHEN pa.session_id = $7 THEN 4 ELSE 0 END) +
         (CASE WHEN pa.semester_id = $8 THEN 2 ELSE 0 END) +
         (CASE WHEN pa.section_id = $9 THEN 1 ELSE 0 END)
       ) DESC,
       CASE WHEN pa.purpose = $2 THEN 1 ELSE 2 END,
       COALESCE(pa.is_primary, FALSE) DESC,
       COALESCE(pa.priority, 0) ASC,
       pa.id ASC
     LIMIT 1`,
    [
      websiteId,
      normalizedPurpose,
      scopeHostelId,
      preferredGateway || null,
      scopeDeptId,
      scopeClassId,
      scopeSessionId,
      scopeSemesterId,
      scopeSectionId,
    ]
  );

  if (routeRes.rows.length > 0) {
    const row = routeRes.rows[0];
    return {
      ...row,
      credentials: decryptCredentials(row.credentials),
    };
  }

  if (allowUnassignedDefault) {
    const fallbackRes = await db.query(
      `SELECT
         id AS gateway_account_id,
         id AS account_id,
         gateway_code,
         account_name,
         account_number,
         environment,
         currency AS account_currency,
         credentials,
         payout_details,
         is_active
       FROM website_payment_gateway_accounts
       WHERE website_id = $1
         AND is_active = TRUE
         AND ($2::varchar IS NULL OR gateway_code = $2)
       ORDER BY is_default DESC, id ASC
       LIMIT 1`,
      [websiteId, preferredGateway || null]
    );
    if (fallbackRes.rows.length > 0) {
      const row = fallbackRes.rows[0];
      return {
        ...row,
        credentials: decryptCredentials(row.credentials),
      };
    }
  }

  throw new Error('No online payment gateway is configured for this fee. Please contact campus authority.');
}

export async function testGatewayAccount(gatewayCode: string, credentials: any, environment = 'sandbox'): Promise<any> {
  if (gatewayCode === 'cash_counter') {
    return {
      success: true,
      gateway: 'cash_counter',
      message: 'Cash Counter Fund is active and ready for counter collections, purpose routing, and purchase expenses.',
    };
  }
  const driver = GATEWAY_DRIVERS[gatewayCode];
  if (!driver || typeof driver.testConnection !== 'function') {
    return { success: false, message: `No driver available for gateway code: ${gatewayCode}` };
  }
  const plainCredentials = decryptCredentials(credentials);
  return await driver.testConnection(plainCredentials, environment);
}

export async function initiatePayment({
  client,
  websiteId,
  domain,
  purpose = 'education_fees',
  invoiceRef,
  studentId = null,
  amount,
  currency = 'BDT',
  payerName,
  payerEmail,
  payerPhone,
  hostelId = null,
  departmentId = null,
  classId = null,
  sessionId = null,
  semesterId = null,
  sectionId = null,
  fundId = null,
  preferredGateway = null,
  gatewayAccountId = null,
  isStudentPortal = false,
  isPublicCheckout = false,
  allowUnassignedDefault = false,
  applyTransactionFee,
  callbackUrl,
  cancelUrl,
  clientIp = '',
}: any): Promise<any> {
  const db = client || pool;

  const pkgRes = await db.query(
    `SELECT COALESCE(p.is_payment_gateway_allowed, TRUE) AS is_payment_gateway_allowed
     FROM websites w
     LEFT JOIN packages p ON p.id = w.package_id
     WHERE w.id = $1
     LIMIT 1`,
    [websiteId]
  );
  if (pkgRes.rows[0]?.is_payment_gateway_allowed === false) {
    throw new Error('Online payment gateways are disabled on this institution subscription plan. Please contact campus authority.');
  }

  const account = await resolveTenantGatewayForTask(db, {
    websiteId,
    purpose,
    hostelId,
    departmentId,
    classId,
    sessionId,
    semesterId,
    sectionId,
    preferredGateway,
    gatewayAccountId,
    isStudentPortal,
    isPublicCheckout,
    allowUnassignedDefault,
  });

  if (account.gateway_code === 'cash_counter') {
    throw new Error('This fee is currently routed to Campus Cash Counter. Please settle your payment directly at the campus Cash Counter Desk.');
  }

  const driver = GATEWAY_DRIVERS[account.gateway_code];
  if (!driver || typeof driver.createPayment !== 'function') {
    throw new Error(`Payment driver for [${account.gateway_code}] is not configured.`);
  }

  const appOrigin = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';
  const orderRef = invoiceRef || `INV-${websiteId}-${Date.now().toString(36).toUpperCase()}`;
  const baseAmount = Number(Number(amount).toFixed(2));
  const shouldApplyTxFee =
    typeof applyTransactionFee === 'boolean'
      ? applyTransactionFee
      : Boolean(isStudentPortal || isPublicCheckout);
  let hiddenTransactionFee = 0;
  if (shouldApplyTxFee && baseAmount > 0) {
    const feeRes = await db.query(
      `SELECT fee_type, amount FROM website_transaction_fee WHERE website_id = $1 AND is_active = TRUE LIMIT 1`,
      [websiteId]
    ).catch(() => ({ rows: [] }));
    const feeRow = feeRes.rows[0];
    if (feeRow && Number(feeRow.amount) > 0) {
      hiddenTransactionFee =
        String(feeRow.fee_type).toLowerCase() === 'percentage'
          ? Number(((baseAmount * Number(feeRow.amount)) / 100).toFixed(2))
          : Number(Number(feeRow.amount).toFixed(2));
    }
  }
  const gatewayChargeAmount = Number((baseAmount + hiddenTransactionFee).toFixed(2));

  const requestedCurrency = currency ? String(currency).toUpperCase().trim() : '';
  const accountCurrency = account.account_currency ? String(account.account_currency).toUpperCase().trim() : '';
  if (requestedCurrency && accountCurrency && requestedCurrency !== accountCurrency) {
    throw new Error(`Payment currency mismatch: Checkout is in ${requestedCurrency}, but assigned gateway '${account.account_name}' operates in ${accountCurrency}.`);
  }
  const effectiveCurrency = accountCurrency || requestedCurrency || 'BDT';

  const resolvedFundId = fundId || account.fund_id || null;

  // Insert transaction row first so callback URL carries internal tx ID reliably
  const txInsert = await db.query(
    `INSERT INTO website_payment_transactions (
       website_id, gateway_account_id, fund_id, gateway_code, purpose, invoice_ref,
       student_id, payer_name, payer_email, payer_phone,
       gross_amount, amount, currency, environment, status, raw_request
     ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,'initiated',$15::jsonb)
     RETURNING id`,
    [
      websiteId,
      account.account_id,
      resolvedFundId,
      account.gateway_code,
      purpose,
      orderRef,
      studentId,
      payerName || 'Student / Guardian',
      payerEmail || null,
      payerPhone || null,
      gatewayChargeAmount,
      baseAmount,
      effectiveCurrency,
      account.environment,
      JSON.stringify({
        purpose,
        orderRef,
        baseAmount,
        gatewayChargeAmount,
        hiddenTransactionFee,
        currency: effectiveCurrency,
        gatewayAccountId: account.account_id,
        fundId: resolvedFundId,
      }),
    ]
  );

  const txId = txInsert.rows[0].id;
  const defaultCallback = appendQueryParams(callbackUrl || `${appOrigin}/api/${domain}/home/pay/callback`, { tx: txId });
  const defaultCancel = appendQueryParams(cancelUrl || `${appOrigin}/api/${domain}/home/pay/callback`, {
    tx: txId,
    status: 'cancelled',
    csig: signCancelToken(txId),
  });

  const paymentInit = await driver.createPayment({
    credentials: account.credentials,
    environment: account.environment,
    amount: gatewayChargeAmount,
    currency: effectiveCurrency,
    invoiceRef: orderRef,
    callbackUrl: defaultCallback,
    cancelUrl: defaultCancel,
    payerName,
    payerEmail,
    payerPhone,
    clientIp,
  });

  if (!paymentInit?.success) {
    await db.query(
      `UPDATE website_payment_transactions
       SET status = 'failed', raw_response = $1::jsonb, notes = $2, updated_at = NOW()
       WHERE id = $3`,
      [JSON.stringify(paymentInit || {}), paymentInit?.error || 'Gateway session creation failed.', txId]
    );
    throw new Error(paymentInit?.error || 'Payment gateway failed to create checkout session.');
  }

  const gatewayRef =
    paymentInit.gatewayReference ||
    paymentInit.paymentId ||
    paymentInit.sessionId ||
    paymentInit.tranId ||
    paymentInit.orderId ||
    paymentInit.transactionId ||
    paymentInit.spgTxnId ||
    null;

  await db.query(
    `UPDATE website_payment_transactions
     SET status = 'pending',
         gateway_reference = COALESCE($1, gateway_reference),
         checkout_url = $2,
         raw_response = $3::jsonb,
         updated_at = NOW()
     WHERE id = $4`,
    [gatewayRef, paymentInit.checkoutUrl || null, JSON.stringify(paymentInit), txId]
  );

  return {
    success: true,
    transactionRecordId: txId,
    invoiceRef: orderRef,
    gateway: account.gateway_code,
    gatewayAccountId: account.account_id,
    accountName: account.account_name,
    environment: account.environment,
    currency: effectiveCurrency,
    amount: baseAmount,
    gatewayReference: gatewayRef,
    checkoutUrl: paymentInit.checkoutUrl,
    isSimulated: false,
    paymentData: paymentInit,
  };
}

export async function verifyPaymentResponse({
  gatewayCode,
  credentials,
  environment = 'sandbox',
  query = {},
  body = {},
  orderId = null,
  tranId = null,
  paymentId = null,
  sessionId = null,
  valId = null,
  transactionId = null,
}: any): Promise<any> {
  const driver = GATEWAY_DRIVERS[gatewayCode];
  if (!driver) {
    throw new Error(`Unsupported gateway for verification: ${gatewayCode}`);
  }
  const plainCredentials = decryptCredentials(credentials);

  if (gatewayCode === 'sslcommerz' && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      valId: valId || query.val_id || body?.val_id,
      tranId: tranId || query.tran_id || body?.tran_id,
      query,
      body,
    });
  }
  if ((gatewayCode === 'bkash' || gatewayCode === 'nagad') && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      paymentId: paymentId || query.paymentID || query.payment_ref_id,
      orderId: orderId || query.order_id,
      query,
    });
  }
  if ((gatewayCode === 'pubali_bank' || gatewayCode === 'pubali') && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      orderId: orderId || query.order_id,
      tranId: tranId || query.tran_id,
      query,
    });
  }
  if (gatewayCode === 'paystation' && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      invoiceNumber: query.invoice_number || body?.invoice_number || orderId || tranId || transactionId,
      tranId: tranId || query.tran_id || query.invoice_number,
      transactionId,
      query,
      body,
    });
  }
  if (gatewayCode === 'surjopay' && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      orderId: orderId || query.order_id || query.sp_order_id,
      query,
    });
  }
  if ((gatewayCode === 'stripe' || gatewayCode === 'stripe_connect') && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      sessionId: sessionId || query.session_id,
      query,
    });
  }
  if (gatewayCode === 'paypal' && typeof driver.capturePayment === 'function') {
    return await driver.capturePayment({
      credentials: plainCredentials,
      environment,
      orderId: orderId || query.token,
      query,
    });
  }
  if (gatewayCode === 'paddle' && typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      transactionId: transactionId || orderId || query.txn_id,
      query,
    });
  }
  if (typeof driver.verifyPayment === 'function') {
    return await driver.verifyPayment({
      credentials: plainCredentials,
      environment,
      orderId,
      spgTxnId: orderId || query.txn_id,
      tranId,
      transactionId,
      query,
      body,
    });
  }

  return { success: false, gateway: gatewayCode, error: 'Driver verification method not implemented.' };
}

export async function checkGatewayTransactionStatus({
  websiteId,
  txId = null,
  invoiceRef = null,
  live = false,
}: {
  websiteId: any;
  txId?: any;
  invoiceRef?: string | null;
  live?: boolean;
}) {
  const res = await pool.query(
    `SELECT t.*, ga.credentials, ga.account_name
     FROM website_payment_transactions t
     LEFT JOIN website_payment_gateway_accounts ga ON ga.id = t.gateway_account_id
     WHERE t.website_id = $1
       AND (($2::bigint IS NOT NULL AND t.id = $2) OR ($3::varchar IS NOT NULL AND t.invoice_ref = $3))
     ORDER BY t.id DESC LIMIT 1`,
    [websiteId, txId ? Number(txId) : null, invoiceRef || null]
  );
  if (res.rows.length === 0) return null;
  const tx = res.rows[0];
  let liveCheck: any = null;

  if (live && tx.gateway_code) {
    const driver = GATEWAY_DRIVERS[tx.gateway_code];
    const plainCreds = decryptCredentials(tx.credentials || {});
    if (driver && typeof driver.checkStatus === 'function') {
      try {
        liveCheck = await driver.checkStatus({
          credentials: plainCreds,
          environment: tx.environment || 'sandbox',
          paymentId: tx.gateway_reference,
          orderId: tx.gateway_reference,
          invoiceNumber: tx.gateway_reference,
          sessionId: tx.gateway_reference,
          tranId: tx.gateway_reference,
          spgTxnId: tx.gateway_reference,
          transactionId: tx.gateway_reference || tx.transaction_id,
        });
      } catch (err: any) {
        liveCheck = { success: false, status: 'ERROR', error: err.message };
      }
    }
  }

  const { credentials: _ignored, ...safeTx } = tx;
  return { transaction: safeTx, liveCheck };
}

export function validateTransactionIntegrity({
  txRow,
  verification,
  rawBody = null,
  headers = null,
  credentials = {},
  requireWebhookSignature = false,
}: {
  txRow: any;
  verification: any;
  rawBody?: string | null;
  headers?: any;
  credentials?: any;
  requireWebhookSignature?: boolean;
}) {
  // Check webhook cryptographic signatures if webhook headers are present or required
  if ((txRow.gateway_code === 'stripe' || txRow.gateway_code === 'stripe_connect') && credentials.webhook_secret) {
    const sig = headers ? (typeof headers.get === 'function' ? headers.get('stripe-signature') : headers['stripe-signature']) : null;
    if (requireWebhookSignature && (!sig || !rawBody)) {
      return { valid: false, validationStatus: 'failed', reason: 'Missing Stripe-Signature webhook header.' };
    }
    if (sig && rawBody) {
      const ok = stripeGateway.verifyWebhookSignature({
        rawBody,
        signatureHeader: sig,
        webhookSecret: credentials.webhook_secret,
      });
      if (!ok) {
        return { valid: false, validationStatus: 'failed', reason: 'Invalid Stripe-Signature webhook header.' };
      }
    }
  }

  if (txRow.gateway_code === 'paddle' && credentials.webhook_secret) {
    const sig = headers ? (typeof headers.get === 'function' ? headers.get('paddle-signature') : headers['paddle-signature']) : null;
    if (requireWebhookSignature && (!sig || !rawBody)) {
      return { valid: false, validationStatus: 'failed', reason: 'Missing Paddle-Signature webhook header.' };
    }
    if (sig && rawBody) {
      const ok = paddleGateway.verifyWebhookSignature({
        rawBody,
        signatureHeader: sig,
        webhookSecret: credentials.webhook_secret,
      });
      if (!ok) {
        return { valid: false, validationStatus: 'failed', reason: 'Invalid Paddle-Signature webhook header.' };
      }
    }
  }

  if (!verification?.success) {
    return { valid: false, validationStatus: 'failed', reason: verification?.error || 'Gateway verification failed.' };
  }

  // Gateway transaction risk flag check
  if (String(verification.riskLevel || '') === '1') {
    return { valid: false, validationStatus: 'flagged_risk', reason: 'Gateway flagged transaction as risky.' };
  }

  // Amount validation when gateway returns numeric amount
  const expectedAmount = Number(txRow.gross_amount || txRow.amount || 0);
  if (verification.amount !== null && verification.amount !== undefined && expectedAmount > 0) {
    const paidAmt = Number(verification.amount);
    if (!Number.isNaN(paidAmt) && paidAmt + 0.01 < expectedAmount) {
      return {
        valid: false,
        validationStatus: 'flagged_amount_mismatch',
        reason: `Paid amount (${paidAmt}) is less than expected (${expectedAmount}).`,
      };
    }
  }

  // Currency validation
  if (verification.currency && txRow.currency) {
    if (String(verification.currency).toUpperCase() !== String(txRow.currency).toUpperCase()) {
      return {
        valid: false,
        validationStatus: 'flagged_currency_mismatch',
        reason: `Currency mismatch: gateway returned ${verification.currency}, expected ${txRow.currency}.`,
      };
    }
  }

  return { valid: true, validationStatus: 'valid', reason: 'Validated' };
}

async function settleDomainFeeLedgers(client: any, txRow: any, settledTxnId: string) {
  const refs = String(txRow.invoice_ref || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  let courseSettlement: any = null;
  const settledAmount = Number(txRow.gross_amount || txRow.amount || 0);

  if (txRow.purpose === 'admission_fees' && refs.length > 0) {
    const dueCheck = await client.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due
       FROM website_admission_fee_payments
       WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR applicant_id::text = ANY($2::text[]))
         AND payment_status IN ('pending', 'unpaid', 'failed')`,
      [txRow.website_id, refs]
    ).catch(() => ({ rows: [{ total_due: 0 }] }));
    const totalDue = Number(dueCheck.rows[0]?.total_due || 0);
    if (totalDue > 0 && settledAmount + 0.01 < totalDue) {
      throw new Error(`Settled amount (${settledAmount}) is below admission invoice due (${totalDue}).`);
    }

    await client.query(
      `UPDATE website_admission_fee_payments
       SET payment_status = 'paid',
           gateway_account_id = COALESCE(gateway_account_id, $1),
           gateway_code = COALESCE(gateway_code, $2),
           transaction_id = $3,
           paid_date = NOW(),
           updated_at = NOW()
       WHERE website_id = $4 AND (invoice_no = ANY($5::text[]) OR applicant_id::text = ANY($5::text[]))`,
      [txRow.gateway_account_id, txRow.gateway_code, settledTxnId, txRow.website_id, refs]
    ).catch(() => {});

    await client.query(
      `UPDATE website_admission_applicants
       SET status = CASE WHEN status IN ('pending_payment', 'pending', 'incomplete', 'unpaid') THEN 'paid' ELSE status END,
           updated_at = NOW()
       WHERE website_id = $1 AND (
         application_no = ANY($2::text[])
         OR id IN (
           SELECT applicant_id FROM website_admission_fee_payments
           WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR applicant_id::text = ANY($2::text[]))
         )
       )`,
      [txRow.website_id, refs]
    ).catch(() => {});
  }

  if (txRow.purpose === 'education_fees' && refs.length > 0) {
    const dueCheck = await client.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due
       FROM website_education_fee_payments
       WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR id::text = ANY($2::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [txRow.website_id, refs]
    );
    const totalDue = Number(dueCheck.rows[0]?.total_due || 0);
    if (totalDue > 0 && settledAmount + 0.01 < totalDue) {
      throw new Error(`Settled amount (${settledAmount}) is below education fee due (${totalDue}).`);
    }

    await client.query(
      `UPDATE website_education_fee_payments
       SET payment_status = 'paid',
           paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
           payment_method = $1,
           collection_channel = 'online_gateway',
           gateway_account_id = COALESCE(gateway_account_id, $2),
           transaction_id = $3,
           paid_date = NOW(),
           updated_at = NOW()
       WHERE website_id = $4 AND (invoice_no = ANY($5::text[]) OR id::text = ANY($5::text[]))`,
      [txRow.gateway_code, txRow.gateway_account_id, settledTxnId, txRow.website_id, refs]
    ).catch(() => {});

    await client.query(
      `UPDATE website_students ws
       SET admission_fee_paid = TRUE, updated_at = NOW()
       FROM website_education_fee_payments p
       WHERE ws.website_id = $1
         AND p.website_id = $1
         AND p.student_id = ws.id
         AND (p.invoice_no = ANY($2::text[]) OR p.id::text = ANY($2::text[]))
         AND (ws.admission_fee_payment_id = p.id OR LOWER(COALESCE(p.fee_type, '')) = 'admission')`,
      [txRow.website_id, refs]
    ).catch(() => {});
  }

  if (txRow.purpose === 'exam_fees' && refs.length > 0) {
    const dueCheck = await client.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due
       FROM website_exam_fee_payments
       WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR id::text = ANY($2::text[]))
         AND payment_status IN ('pending', 'unpaid', 'partially_paid', 'failed')`,
      [txRow.website_id, refs]
    );
    const totalDue = Number(dueCheck.rows[0]?.total_due || 0);
    if (totalDue > 0 && settledAmount + 0.01 < totalDue) {
      throw new Error(`Settled amount (${settledAmount}) is below exam fee due (${totalDue}).`);
    }

    await client.query(
      `UPDATE website_exam_fee_payments
       SET payment_status = 'paid',
           paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
           payment_method = $2,
           collection_channel = 'online_gateway',
           gateway_account_id = COALESCE(gateway_account_id, $1),
           gateway_code = COALESCE(gateway_code, $2),
           transaction_id = $3,
           paid_date = NOW(),
           updated_at = NOW()
       WHERE website_id = $4 AND (invoice_no = ANY($5::text[]) OR id::text = ANY($5::text[]))`,
      [txRow.gateway_account_id, txRow.gateway_code, settledTxnId, txRow.website_id, refs]
    ).catch(() => {});
  }

  if ((txRow.purpose === 'hostel_fees' || txRow.purpose === 'residential_fees') && refs.length > 0) {
    const dueCheck = await client.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due
       FROM website_hostel_fee_payments
       WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR id::text = ANY($2::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [txRow.website_id, refs]
    );
    const totalDue = Number(dueCheck.rows[0]?.total_due || 0);
    if (totalDue > 0 && settledAmount + 0.01 < totalDue) {
      throw new Error(`Settled amount (${settledAmount}) is below hostel fee due (${totalDue}).`);
    }

    const hostelUpd = await client.query(
      `UPDATE website_hostel_fee_payments
       SET payment_status = 'paid',
           paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
           payment_method = $1,
           collection_channel = 'online_gateway',
           gateway_account_id = COALESCE(gateway_account_id, $2),
           gateway_code = COALESCE(gateway_code, $1),
           transaction_id = $3,
           paid_date = NOW(),
           updated_at = NOW()
       WHERE website_id = $4 AND (invoice_no = ANY($5::text[]) OR id::text = ANY($5::text[]))
       RETURNING id, allocation_id, fee_category`,
      [txRow.gateway_code, txRow.gateway_account_id, settledTxnId, txRow.website_id, refs]
    );

    for (const settledRow of hostelUpd.rows || []) {
      if (settledRow.allocation_id && settledRow.fee_category === 'admission_fee') {
        await confirmPendingAllocationInTx(client, {
          websiteId: Number(txRow.website_id),
          allocationId: Number(settledRow.allocation_id),
        });
      }
    }

    if ((hostelUpd?.rowCount || 0) === 0) {
      for (const r of refs) {
        if (r.startsWith('alloc-')) {
          const allocId = Number(r.replace('alloc-', ''));
          if (Number.isFinite(allocId) && allocId > 0) {
            await client.query(
              `INSERT INTO website_hostel_fee_payments (
                 website_id, allocation_id, student_id, hostel_id, room_id, seat_id,
                 fee_category, invoice_no, title, amount, fine_amount, paid_amount, currency,
                 payment_status, payment_method, collection_channel, gateway_account_id, gateway_code, transaction_id, paid_date
               )
               SELECT website_id, id, student_id, hostel_id, room_id, seat_id,
                      CASE WHEN status = 'pending' THEN 'admission_fee' ELSE 'recurring' END,
                      $2, 'Hostel Seat Fee', COALESCE(fee_monthly, 0), 0, COALESCE(fee_monthly, 0), COALESCE(currency, 'BDT'),
                      'paid', $3, 'online_gateway', $4, $3, $5, NOW()
               FROM website_hostel_allocations
               WHERE id = $1 AND website_id = $6`,
              [allocId, r, txRow.gateway_code, txRow.gateway_account_id, settledTxnId, txRow.website_id]
            ).catch(() => {});
            await confirmPendingAllocationInTx(client, {
              websiteId: Number(txRow.website_id),
              allocationId: allocId,
            });
          }
        }
      }
    }
  }

  if (txRow.purpose === 'other_fees' && refs.length > 0) {
    const dueCheck = await client.query(
      `SELECT COALESCE(SUM(GREATEST(0, COALESCE(amount, 0) + COALESCE(fine_amount, 0) - COALESCE(paid_amount, 0))), 0) AS total_due
       FROM website_other_fee_payments
       WHERE website_id = $1 AND (invoice_no = ANY($2::text[]) OR id::text = ANY($2::text[]))
         AND payment_status IN ('unpaid', 'partially_paid', 'failed')`,
      [txRow.website_id, refs]
    );
    const totalDue = Number(dueCheck.rows[0]?.total_due || 0);
    if (totalDue > 0 && settledAmount + 0.01 < totalDue) {
      throw new Error(`Settled amount (${settledAmount}) is below fee due (${totalDue}).`);
    }

    await client.query(
      `UPDATE website_other_fee_payments
       SET payment_status = 'paid',
           paid_amount = COALESCE(amount, 0) + COALESCE(fine_amount, 0),
           payment_method = $1,
           collection_channel = 'online_gateway',
           gateway_account_id = COALESCE(gateway_account_id, $2),
           gateway_code = COALESCE(gateway_code, $1),
           transaction_id = $3,
           paid_date = NOW(),
           updated_at = NOW()
       WHERE website_id = $4 AND (invoice_no = ANY($5::text[]) OR id::text = ANY($5::text[]))`,
      [txRow.gateway_code, txRow.gateway_account_id, settledTxnId, txRow.website_id, refs]
    ).catch(() => {});
  }

  if ((txRow.purpose === 'course_fees' || (txRow.invoice_ref || '').startsWith('INV-CRS-')) && txRow.invoice_ref) {
    courseSettlement = await finalizeCourseEnrollmentSettlement(client, {
      websiteId: txRow.website_id,
      invoiceNo: txRow.invoice_ref,
      gatewayCode: txRow.gateway_code,
      transactionId: settledTxnId,
      gatewayAccountId: txRow.gateway_account_id,
      paidAmount: Number(txRow.gross_amount || txRow.amount || 0),
      currency: txRow.currency || 'BDT',
      rawPayload: txRow.raw_response || {},
      notes: `Settled online via ${txRow.gateway_code}`,
      regenerateFirstTimePassword: true,
    });
  }

  return courseSettlement;
}

export async function verifyAndSettleTransaction({
  websiteId = null,
  txId = null,
  invoiceRef = null,
  gatewayQuery = {},
  bodyParams = {},
  rawBody = null,
  headers = null,
  request = null,
  requireWebhookSignature = false,
}: {
  websiteId?: any;
  txId?: any;
  invoiceRef?: string | null;
  gatewayQuery?: Record<string, any>;
  bodyParams?: Record<string, any>;
  rawBody?: string | null;
  headers?: any;
  request?: any;
  requireWebhookSignature?: boolean;
}) {
  if (!websiteId) {
    return { found: false, success: false, error: 'Website ID is required to settle transaction.' };
  }
  const client = await pool.connect();
  try {
    await client.query('BEGIN');

    const tranIdLookup = gatewayQuery.tran_id || bodyParams.tran_id || gatewayQuery.session_id || gatewayQuery.order_id || gatewayQuery.txn_id || null;
    const findRes = await client.query(
      `SELECT * FROM website_payment_transactions
       WHERE website_id = $1
         AND (
           ($2::bigint IS NOT NULL AND id = $2)
           OR ($3::varchar IS NOT NULL AND invoice_ref = $3)
           OR ($4::varchar IS NOT NULL AND (gateway_reference = $4 OR invoice_ref = $4))
         )
       ORDER BY id DESC LIMIT 1
       FOR UPDATE`,
      [Number(websiteId), txId ? Number(txId) : null, invoiceRef || null, tranIdLookup]
    );

    if (findRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return { found: false, success: false, error: 'Transaction record not found.' };
    }

    const txRow = findRes.rows[0];
    if (txRow.status === 'completed') {
      await client.query('COMMIT');
      return { found: true, success: true, alreadySettled: true, transaction: txRow };
    }

    let plainCredentials: any = {};
    let environment = txRow.environment || 'sandbox';
    if (txRow.gateway_account_id) {
      const accRes = await client.query(
        `SELECT credentials, environment FROM website_payment_gateway_accounts WHERE id = $1`,
        [txRow.gateway_account_id]
      );
      if (accRes.rows.length > 0) {
        plainCredentials = decryptCredentials(accRes.rows[0].credentials);
        environment = accRes.rows[0].environment || environment;
      }
    }

    if (txRow.gateway_code === 'paypal' && plainCredentials.webhook_id) {
      const ppSig = headers ? (typeof headers.get === 'function' ? headers.get('paypal-transmission-sig') : headers['paypal-transmission-sig']) : null;
      if (requireWebhookSignature && (!ppSig || !rawBody)) {
        await client.query(
          `UPDATE website_payment_transactions
           SET status = 'failed', validation_status = 'failed', validated_at = NOW(),
               notes = 'Missing PayPal webhook transmission signature.', updated_at = NOW()
           WHERE id = $1`,
          [txRow.id]
        );
        await client.query('COMMIT');
        return { found: true, success: false, validationStatus: 'failed', error: 'Missing PayPal webhook transmission signature.', transaction: txRow };
      }
      if (ppSig && rawBody) {
        const ppOk = await paypalGateway.verifyWebhookSignature({
          credentials: plainCredentials,
          environment,
          headers,
          rawBody,
        });
        if (!ppOk) {
          await client.query(
            `UPDATE website_payment_transactions
             SET status = 'failed', validation_status = 'failed', validated_at = NOW(),
                 notes = 'Invalid PayPal webhook transmission signature.', updated_at = NOW()
             WHERE id = $1`,
            [txRow.id]
          );
          await client.query('COMMIT');
          return { found: true, success: false, validationStatus: 'failed', error: 'Invalid PayPal webhook transmission signature.', transaction: txRow };
        }
      }
    }

    const verification = await verifyPaymentResponse({
      gatewayCode: txRow.gateway_code,
      credentials: plainCredentials,
      environment,
      query: gatewayQuery,
      body: bodyParams,
      orderId: gatewayQuery.sp_order_id || gatewayQuery.order_id || gatewayQuery.token || txRow.gateway_reference || txRow.invoice_ref,
      tranId: gatewayQuery.tran_id || txRow.gateway_reference,
      paymentId: gatewayQuery.paymentID || gatewayQuery.paymentId || txRow.gateway_reference,
      sessionId: gatewayQuery.session_id || txRow.gateway_reference,
      valId: gatewayQuery.val_id,
      transactionId: gatewayQuery.txn_id || txRow.gateway_reference,
    });

    const validation = validateTransactionIntegrity({
      txRow,
      verification,
      rawBody,
      headers,
      credentials: plainCredentials,
      requireWebhookSignature,
    });

    if (!validation.valid) {
      await client.query(
        `UPDATE website_payment_transactions
         SET status = 'failed',
             validation_status = $1,
             validated_at = NOW(),
             raw_response = $2::jsonb,
             notes = $3,
             updated_at = NOW()
         WHERE id = $4`,
        [
          validation.validationStatus,
          JSON.stringify({ query: gatewayQuery, body: bodyParams, verification }),
          validation.reason,
          txRow.id,
        ]
      );
      await client.query('COMMIT');
      return {
        found: true,
        success: false,
        validationStatus: validation.validationStatus,
        error: validation.reason,
        transaction: txRow,
      };
    }

    const settledTxnId = verification.transactionId || `TX-${Date.now()}`;
    const grossAmt = Number(txRow.gross_amount || txRow.amount || 0);
    const gwFee = Number(txRow.gateway_processing_fee || 0);
    const platComm = Number(txRow.platform_commission_amount || 0);
    const netAmt = Math.max(0, Number((grossAmt - gwFee - platComm).toFixed(2)));

    const updRes = await client.query(
      `UPDATE website_payment_transactions
       SET status = 'completed',
           validation_status = 'valid',
           transaction_id = $1,
           gross_amount = $5,
           merchant_net_amount = $6,
           split_status = 'settled',
           paid_at = COALESCE(paid_at, NOW()),
           verified_at = NOW(),
           validated_at = NOW(),
           raw_response = $2::jsonb,
           notes = COALESCE($3, notes),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [settledTxnId, JSON.stringify({ query: gatewayQuery, body: bodyParams, verification }), validation.reason, txRow.id, grossAmt, netAmt]
    );

    const updatedTx = updRes.rows[0];
    if (updatedTx.gateway_account_id && txRow.split_status !== 'settled' && netAmt > 0) {
      const balUpd = await client.query(
        `UPDATE website_payment_gateway_accounts
         SET available_balance = COALESCE(available_balance, 0) + $1,
             updated_at = NOW()
         WHERE id = $2 AND website_id = $3
         RETURNING available_balance`,
        [netAmt, updatedTx.gateway_account_id, updatedTx.website_id]
      );
      if (balUpd.rows.length > 0) {
        const balanceAfter = Number(balUpd.rows[0].available_balance || 0);
        await client.query(
          `INSERT INTO website_merchant_payout_ledger (
             website_id, gateway_account_id, entry_type, category, amount, balance_after,
             currency, reference_type, reference_id, description
           ) VALUES ($1, $2, 'credit', 'fee_settlement', $3, $4, $5, 'website_payment_transaction', $6, $7)`,
          [
            updatedTx.website_id,
            updatedTx.gateway_account_id,
            netAmt,
            balanceAfter,
            updatedTx.currency || 'BDT',
            updatedTx.id,
            `Settled ${updatedTx.purpose || 'fee'} (${updatedTx.invoice_ref || settledTxnId})`,
          ]
        ).catch(() => {});
      }
    }

    if (txRow.split_status !== 'settled' && netAmt > 0) {
      const creditedFund = await creditWebsiteFundTx(client, {
        websiteId: updatedTx.website_id,
        fundId: updatedTx.fund_id || null,
        gatewayAccountId: updatedTx.gateway_account_id || null,
        purpose: updatedTx.purpose || null,
        amount: netAmt,
        currency: updatedTx.currency || 'BDT',
        idempotencyKey: `pay_tx:${updatedTx.id}`,
        paymentTransactionId: updatedTx.id,
        title: `Online Settlement — ${updatedTx.purpose || 'Institutional Fee'}`,
        vendorOrPayer: updatedTx.payer_name || updatedTx.payer_email || 'Student / Applicant',
        referenceNo: updatedTx.invoice_ref || settledTxnId,
        notes: `Settled via ${updatedTx.gateway_code}`,
      });
      if (creditedFund?.id && !updatedTx.fund_id) {
        await client.query(
          `UPDATE website_payment_transactions SET fund_id = $1 WHERE id = $2 AND website_id = $3`,
          [creditedFund.id, updatedTx.id, updatedTx.website_id]
        );
        updatedTx.fund_id = creditedFund.id;
      }
    }

    const courseSettlement = await settleDomainFeeLedgers(client, updatedTx, settledTxnId);

    await client.query('COMMIT');

    if (courseSettlement) {
      await dispatchCourseSettlementNotifications(updatedTx.website_id, courseSettlement, request);
    }

    await notifyAdminAllowed({
      websiteId: updatedTx.website_id,
      moduleSlugs: ['transactions', 'course-payments', 'payment-education-paid', 'payment-exam-paid', 'payment-residence-paid', 'fees', 'fee-accounting'],
      type: 'student_payment',
      title: `Payment Settled (${updatedTx.invoice_ref || updatedTx.purpose || 'Fee'})`,
      message: `${updatedTx.payer_name || 'Payer'} completed payment of ${updatedTx.currency || 'BDT'} ${updatedTx.gross_amount || updatedTx.amount || 0} via ${updatedTx.gateway_code}.`,
      link: '/admin-panel/transactions',
      referenceType: 'website_payment_transaction',
      referenceId: updatedTx.id,
    }).catch(() => {});

    return {
      found: true,
      success: true,
      alreadySettled: false,
      transaction: updatedTx,
      verification,
      courseSettlement,
    };
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}
