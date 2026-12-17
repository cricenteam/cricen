import {
  PAYSTATION_MERCHANT_ID,
  PAYSTATION_PASSWORD,
  PAYSTATION_IS_LIVE,
  PAYSTATION_CHARGE_FOR_CUSTOMER,
  PAYSTATION_ALLOWED_CURRENCIES,
  getBaseUrl,
} from '../database/secret';
import { queryDb, withTransaction } from '../database/db';
import {
  normalizePaystationCurrency,
  getPackageMonthlyRate,
  PAYSTATION_CATALOG_CURRENCIES,
} from './currencies';
import {
  invalidateCreatorCache,
  invalidateSubscriptionModulesCache,
  invalidateWebsiteModulesCache,
  invalidateWishlistCache,
} from '../redis/redisClient';

const PAYSTATION_LIVE_BASE_URL = 'https://api.paystation.com.bd';
const ALLOWED_CODE_SET = new Set(PAYSTATION_CATALOG_CURRENCIES.map((c) => c.code));

export async function getAllowedPaystationCurrencies(): Promise<string[]> {
  try {
    const res = await queryDb(
      `SELECT UPPER(code) AS code FROM currencies WHERE is_active = TRUE ORDER BY is_default DESC, id ASC`
    );
    const dbCodes = res.rows
      .map((r: any) => String(r.code || '').toUpperCase().trim())
      .filter((code: string) => ALLOWED_CODE_SET.has(code as any));
    if (dbCodes.length > 0) {
      const configured = new Set(PAYSTATION_ALLOWED_CURRENCIES);
      const intersected = dbCodes.filter((code: string) => configured.has(code));
      if (intersected.length > 0) return intersected;
      return dbCodes;
    }
  } catch {
    // Fallback to environment allowed list
  }
  return [...PAYSTATION_ALLOWED_CURRENCIES];
}

export async function assertAllowedPaystationCurrency(currencyInput?: string | null): Promise<{
  currency: string;
  allowedCurrencies: string[];
}> {
  const allowedCurrencies = await getAllowedPaystationCurrencies();
  const normalized = normalizePaystationCurrency(currencyInput, allowedCurrencies[0] || 'BDT');
  if (!allowedCurrencies.includes(normalized)) {
    const err = new Error(
      `Currency "${normalized}" is not enabled for PayStation payments. Allowed currencies: ${allowedCurrencies.join(', ')}.`
    ) as any;
    err.status = 400;
    err.code = 'UNSUPPORTED_CURRENCY';
    throw err;
  }
  return { currency: normalized, allowedCurrencies };
}

export function resolveAuthoritativePackagePricing({
  pkg,
  currency,
  billingCycle,
  promo,
}: {
  pkg: any;
  currency: string;
  billingCycle: 'monthly' | 'yearly' | 'trial';
  promo?: any | null;
}) {
  const isTrial = Boolean(pkg?.is_trial) || Number(pkg?.bdt_per_month ?? -1) === 0 || billingCycle === 'trial';
  const normalizedCurrency = normalizePaystationCurrency(currency, 'BDT');
  const effectiveCycle: 'monthly' | 'yearly' | 'trial' = isTrial ? 'trial' : billingCycle;
  const monthlyRate = isTrial ? 0 : getPackageMonthlyRate(pkg, normalizedCurrency);

  if (!isTrial && (!Number.isFinite(monthlyRate) || monthlyRate <= 0)) {
    const err = new Error(
      `Pricing for "${pkg?.name || 'Selected plan'}" is not configured in ${normalizedCurrency}. Please choose another currency.`
    ) as any;
    err.status = 400;
    err.code = 'CURRENCY_PRICE_NOT_CONFIGURED';
    throw err;
  }

  const baseAmount = Number((effectiveCycle === 'yearly' ? monthlyRate * 12 : monthlyRate).toFixed(2));
  const discountPct = promo ? Number(promo.discount_percentage || 0) : 0;
  const discountAmount = promo ? Number(((baseAmount * discountPct) / 100).toFixed(2)) : 0;
  const totalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));

  return {
    currency: normalizedCurrency,
    billingCycle: effectiveCycle,
    monthlyRate,
    baseAmount,
    discountAmount,
    totalAmount,
    isTrial,
  };
}

export function getPaystationConfig() {
  const merchantId = String(PAYSTATION_MERCHANT_ID || '').trim();
  const password = String(PAYSTATION_PASSWORD || '').trim();
  const isConfigured = Boolean(merchantId && password);
  const isLive = isConfigured && Boolean(PAYSTATION_IS_LIVE);

  return {
    merchantId,
    password,
    isLive,
    isConfigured,
    chargeForCustomer: PAYSTATION_CHARGE_FOR_CUSTOMER,
    mode: isConfigured ? 'live' : 'unconfigured',
    baseUrl: PAYSTATION_LIVE_BASE_URL,
  };
}

export function getPublicMerchantGatewayStatus(allowedCurrencies: string[] = PAYSTATION_ALLOWED_CURRENCIES) {
  const cfg = getPaystationConfig();
  return {
    merchantConfigured: cfg.isConfigured,
    gateway: 'paystation',
    mode: cfg.mode,
    isLive: cfg.isLive,
    allowedCurrencies,
  };
}

function createMerchantNotConfiguredError() {
  const err = new Error(
    'PayStation online payment gateway is not configured yet. Please contact the support panel to complete your payment.'
  ) as any;
  err.code = 'MERCHANT_NOT_CONFIGURED';
  err.status = 503;
  return err;
}

export async function extractPaystationParams(request: any): Promise<Record<string, string>> {
  const params: Record<string, string> = {};
  try {
    const url = new URL(request.url);
    url.searchParams.forEach((value, key) => {
      params[key] = value;
    });
  } catch {
    // ignore URL search parse error
  }

  const contentType = String(request.headers?.get?.('content-type') || '').toLowerCase();
  try {
    if (contentType.includes('application/json')) {
      const json = await request.json();
      if (json && typeof json === 'object') {
        for (const [k, v] of Object.entries(json)) {
          if (v !== undefined && v !== null) {
            params[k] = String(v);
          }
        }
      }
    } else if (
      contentType.includes('application/x-www-form-urlencoded') ||
      contentType.includes('multipart/form-data')
    ) {
      const fd = await request.formData();
      fd.forEach((value: any, key: string) => {
        if (typeof value === 'string') {
          params[key] = value;
        }
      });
    } else if (request.method === 'POST') {
      const rawText = await request.text();
      if (rawText) {
        try {
          const parsed = JSON.parse(rawText);
          if (parsed && typeof parsed === 'object') {
            for (const [k, v] of Object.entries(parsed)) {
              if (v !== undefined && v !== null) params[k] = String(v);
            }
          }
        } catch {
          const sp = new URLSearchParams(rawText);
          sp.forEach((value, key) => {
            params[key] = value;
          });
        }
      }
    }
  } catch {
    // Ignore empty or already consumed body
  }

  return params;
}

export interface PaystationInitiateParams {
  purchaseId?: number | string | null;
  paymentId: number | string;
  creatorId: number | string;
  packageId?: number | string | null;
  amount: number;
  currency: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  productName?: string;
  request?: any;
}

export async function upsertUnpaidPackageOrder({
  creatorId,
  packageId,
  subscriptionId = null,
  websiteId = null,
  billingCycle,
  currency,
  baseAmount,
  discountAmount,
  totalAmount,
  promoId = null,
  paymentMethod = 'paystation',
  payerEmail = null,
  payerPhone = null,
  notes,
}: {
  creatorId: number;
  packageId: number;
  subscriptionId?: number | null;
  websiteId?: number | null;
  billingCycle: 'monthly' | 'yearly' | 'trial' | string;
  currency: string;
  baseAmount: number;
  discountAmount: number;
  totalAmount: number;
  promoId?: number | null;
  paymentMethod?: string;
  payerEmail?: string | null;
  payerPhone?: string | null;
  notes?: string;
}) {
  return await withTransaction(async (txQuery) => {
    const existingPurchaseRes = await txQuery(
      `SELECT id, purchase_code, status
       FROM purchases
       WHERE creator_id = $1
         AND package_id = $2
         AND status NOT IN ('completed', 'refunded', 'cancelled')
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [creatorId, packageId]
    );

    let purchase: any = existingPurchaseRes.rows[0] || null;
    let existingPayment: any = null;

    if (purchase) {
      const linkedPayRes = await txQuery(
        `SELECT *
         FROM payments
         WHERE purchase_id = $1
           AND creator_id = $2
           AND status NOT IN ('successful', 'completed', 'paid')
         ORDER BY id DESC
         LIMIT 1
         FOR UPDATE`,
        [purchase.id, creatorId]
      );
      existingPayment = linkedPayRes.rows[0] || null;
    } else {
      const orphanPayRes = await txQuery(
        `SELECT *
         FROM payments
         WHERE creator_id = $1
           AND package_id = $2
           AND purchase_id IS NULL
           AND status NOT IN ('successful', 'completed', 'paid')
         ORDER BY id DESC
         LIMIT 1
         FOR UPDATE`,
        [creatorId, packageId]
      );
      existingPayment = orphanPayRes.rows[0] || null;
    }

    const orderNotes = notes || `Package checkout (${billingCycle})`;

    if (purchase) {
      const updPu = await txQuery(
        `UPDATE purchases
         SET promo_id = $1,
             website_id = COALESCE($2, website_id),
             billing_cycle = $3,
             currency = $4,
             base_amount = $5,
             discount_amount = $6,
             total_amount = $7,
             status = 'pending',
             notes = COALESCE($8, notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $9
         RETURNING *`,
        [promoId, websiteId || null, billingCycle, currency, baseAmount, discountAmount, totalAmount, orderNotes, purchase.id]
      );
      purchase = updPu.rows[0];
    } else {
      const purchaseCode = `PUR-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const insPu = await txQuery(
        `INSERT INTO purchases (
           creator_id, package_id, website_id, promo_id, purchase_code, billing_cycle,
           currency, base_amount, discount_amount, tax_amount, total_amount,
           status, notes
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, 0.00, $10,
           'pending', $11
         ) RETURNING *`,
        [creatorId, packageId, websiteId || null, promoId, purchaseCode, billingCycle, currency, baseAmount, discountAmount, totalAmount, orderNotes]
      );
      purchase = insPu.rows[0];
    }

    let payment: any = null;
    const gwMetaJson = subscriptionId
      ? JSON.stringify({ target_subscription_id: Number(subscriptionId) })
      : null;

    if (existingPayment) {
      const updPay = await txQuery(
        `UPDATE payments
         SET purchase_id = $1,
             package_id = $2,
             gateway_response = CASE
               WHEN $3::jsonb IS NOT NULL THEN COALESCE(gateway_response, '{}'::jsonb) || $3::jsonb
               ELSE gateway_response
             END,
             promo_id = $4,
             billing_cycle = $5,
             amount = $6,
             base_amount = $7,
             discount_amount = $8,
             currency = $9,
             payment_method = $10,
             payment_gateway = 'paystation',
             payer_email = COALESCE($11, payer_email),
             payer_phone = COALESCE($12, payer_phone),
             status = 'unpaid',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $13
         RETURNING *`,
        [
          purchase.id,
          packageId,
          gwMetaJson,
          promoId,
          billingCycle,
          totalAmount,
          baseAmount,
          discountAmount,
          currency,
          paymentMethod,
          payerEmail,
          payerPhone,
          existingPayment.id,
        ]
      );
      payment = updPay.rows[0];
    } else {
      const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const initTxId = `PS-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const insPay = await txQuery(
        `INSERT INTO payments (
           purchase_id, creator_id, package_id, gateway_response, promo_id, billing_cycle,
           invoice_no, transaction_id, amount, base_amount, discount_amount,
           currency, payment_method, payment_gateway, status,
           payer_email, payer_phone
         ) VALUES (
           $1, $2, $3, $4::jsonb, $5, $6,
           $7, $8, $9, $10, $11,
           $12, $13, 'paystation', 'unpaid',
           $14, $15
         ) RETURNING *`,
        [
          purchase.id,
          creatorId,
          packageId,
          gwMetaJson,
          promoId,
          billingCycle,
          invoiceNo,
          initTxId,
          totalAmount,
          baseAmount,
          discountAmount,
          currency,
          paymentMethod,
          payerEmail,
          payerPhone,
        ]
      );
      payment = insPay.rows[0];
    }

    return { purchase, payment, overwritten: Boolean(existingPurchaseRes.rows[0]) };
  });
}

export async function initiatePaystationPayment(params: PaystationInitiateParams) {
  const config = getPaystationConfig();
  if (!config.isConfigured) {
    throw createMerchantNotConfiguredError();
  }

  const {
    purchaseId,
    paymentId,
    creatorId,
    amount,
    currency = 'BDT',
    customerName = 'Creator Customer',
    customerEmail = 'billing@cricen.com',
    customerPhone = '01700000000',
    customerAddress = 'Dhaka, Bangladesh',
    productName = 'SaaS Platform Subscription',
    request,
  } = params;

  const { currency: normalizedCurrency } = await assertAllowedPaystationCurrency(currency);
  const rawAmount = Number(amount);
  if (!Number.isFinite(rawAmount) || rawAmount <= 0) {
    const err = new Error('Invalid payment amount for PayStation checkout.') as any;
    err.status = 400;
    throw err;
  }
  const formattedAmount = Number(rawAmount.toFixed(2));
  const origin = getBaseUrl(request);

  // PayStation requires a unique invoice_number per attempt (duplicate returns status_code 1008)
  const invoiceNumber = `PS-${paymentId}-${Date.now()}`;
  const cleanPhone = String(customerPhone || '01700000000').replace(/[^\d+]/g, '') || '01700000000';

  const existingMetaRes = await queryDb(`SELECT gateway_response FROM payments WHERE id = $1 LIMIT 1`, [Number(paymentId)]);
  const prevMeta = existingMetaRes.rows[0]?.gateway_response && typeof existingMetaRes.rows[0].gateway_response === 'object'
    ? existingMetaRes.rows[0].gateway_response
    : {};
  const initMeta = {
    ...(prevMeta.target_subscription_id ? { target_subscription_id: prevMeta.target_subscription_id } : {}),
    initiated_invoice_number: invoiceNumber,
    initiated_currency: normalizedCurrency,
    initiated_amount: formattedAmount,
    initiated_at: new Date().toISOString(),
  };

  await queryDb(
    `UPDATE payments
     SET transaction_id = $1,
         gateway_order_id = $1,
         payment_gateway = 'paystation',
         amount = $2,
         currency = $3,
         gateway_response = $4::jsonb,
         updated_at = CURRENT_TIMESTAMP
     WHERE id = $5 AND status NOT IN ('successful', 'completed', 'paid')`,
    [invoiceNumber, formattedAmount, normalizedCurrency, JSON.stringify(initMeta), Number(paymentId)]
  );

  const payload = {
    merchantId: config.merchantId,
    password: config.password,
    invoice_number: invoiceNumber,
    currency: normalizedCurrency,
    payment_amount: formattedAmount,
    pay_with_charge: config.chargeForCustomer,
    reference: `PAY-${paymentId}`,
    cust_name: String(customerName || 'Creator Customer').slice(0, 100),
    cust_phone: cleanPhone.slice(0, 30),
    cust_email: String(customerEmail || 'billing@cricen.com').slice(0, 100),
    cust_address: String(customerAddress || 'Dhaka, Bangladesh').slice(0, 200),
    callback_url: `${origin}/api/payment/paystation/callback`,
    checkout_items: JSON.stringify([
      {
        name: String(productName || 'SaaS Platform Subscription').slice(0, 120),
        qty: 1,
        amount: formattedAmount,
      },
    ]),
    opt_a: String(creatorId),
    opt_b: String(paymentId),
    opt_c: purchaseId ? String(purchaseId) : '',
  };

  const response = await fetch(`${config.baseUrl}/initiate-payment`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify(payload),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  const data = await response.json().catch(() => ({} as any));
  const okCode = String(data?.status_code || '') === '200';
  const okStatus = String(data?.status || '').toLowerCase() === 'success';
  const paymentUrl = String(data?.payment_url || '').trim();

  if (!response.ok || !okCode || !okStatus || !paymentUrl) {
    throw new Error(data?.message || data?.error || 'PayStation payment session initialization failed.');
  }

  let parsedRedirectUrl: URL;
  try {
    parsedRedirectUrl = new URL(paymentUrl);
  } catch {
    throw new Error('PayStation returned an invalid payment redirect URL.');
  }
  if (!['https:', 'http:'].includes(parsedRedirectUrl.protocol)) {
    throw new Error('Blocked unsafe redirect URL returned by PayStation.');
  }

  return {
    gatewayUrl: parsedRedirectUrl.toString(),
    invoiceNumber: String(data?.invoice_number || invoiceNumber),
    tranId: String(data?.invoice_number || invoiceNumber),
    mode: config.mode,
    amount: formattedAmount,
    currency: normalizedCurrency,
  };
}

export async function verifyPaystationTransactionStatus(invoiceNumber: string) {
  const config = getPaystationConfig();
  if (!config.isConfigured) {
    throw createMerchantNotConfiguredError();
  }

  const cleanInvoice = String(invoiceNumber || '').trim();
  if (!cleanInvoice) {
    throw new Error('Missing PayStation invoice_number for verification.');
  }

  const res = await fetch(`${config.baseUrl}/transaction-status`, {
    method: 'POST',
    headers: {
      merchantId: config.merchantId,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    },
    body: JSON.stringify({
      invoice_number: cleanInvoice,
    }),
    cache: 'no-store',
    signal: AbortSignal.timeout(15000),
  });

  const payload = await res.json().catch(() => ({} as any));
  const statusCode = String(payload?.status_code || '');
  const apiStatus = String(payload?.status || '').toLowerCase();
  const txData = payload?.data && typeof payload.data === 'object' ? payload.data : {};
  const trxStatus = String(txData?.trx_status || '').trim().toLowerCase();
  const reportedCurrency = txData?.currency ? String(txData.currency).toUpperCase().trim() : null;

  if (!res.ok || statusCode !== '200' || apiStatus !== 'success') {
    return {
      isSuccess: false,
      isPending: trxStatus === 'processing' || trxStatus === 'pending',
      statusCode,
      trxStatus: trxStatus || 'failed',
      invoiceNumber: cleanInvoice,
      trxId: txData?.trx_id ? String(txData.trx_id) : null,
      amount: Number(txData?.payment_amount || 0),
      currency: reportedCurrency,
      paymentMethod: txData?.payment_method ? String(txData.payment_method) : null,
      payerMobileNo: txData?.payer_mobile_no ? String(txData.payer_mobile_no) : null,
      raw: payload,
    };
  }

  const isSuccess = trxStatus === 'success' || trxStatus === 'successful';
  const isPending = trxStatus === 'processing' || trxStatus === 'pending';

  return {
    isSuccess,
    isPending,
    statusCode,
    trxStatus,
    invoiceNumber: String(txData?.invoice_number || cleanInvoice),
    trxId: txData?.trx_id ? String(txData.trx_id) : null,
    amount: Number(txData?.payment_amount || 0),
    currency: reportedCurrency,
    paymentMethod: txData?.payment_method ? String(txData.payment_method) : null,
    payerMobileNo: txData?.payer_mobile_no ? String(txData.payer_mobile_no) : null,
    raw: payload,
  };
}

export async function verifyAndResolvePaystationPayment(
  verification: Awaited<ReturnType<typeof verifyPaystationTransactionStatus>>,
  hintedPaymentId?: number | null,
  hintedInvoiceNumber?: string | null,
  hintedTrxId?: string | null
) {
  if (!verification.isSuccess) {
    throw new Error(`PayStation verification returned status "${verification.trxStatus || 'failed'}".`);
  }

  const cleanHintTrx = hintedTrxId ? String(hintedTrxId).trim() : '';
  if (cleanHintTrx && verification.trxId && cleanHintTrx !== verification.trxId) {
    throw new Error('Callback transaction ID does not match verified PayStation transaction.');
  }

  const resolvedInvoice = verification.invoiceNumber || String(hintedInvoiceNumber || '').trim();
  let paymentRow: any = null;

  if (hintedPaymentId) {
    const byId = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [Number(hintedPaymentId)]);
    paymentRow = byId.rows[0] || null;
  }

  if (!paymentRow && resolvedInvoice) {
    const byTran = await queryDb(
      `SELECT * FROM payments WHERE transaction_id = $1 OR gateway_order_id = $1 ORDER BY id DESC LIMIT 1`,
      [resolvedInvoice]
    );
    paymentRow = byTran.rows[0] || null;
  }

  if (!paymentRow) {
    throw new Error(`Unable to locate invoice record matching PayStation transaction (${resolvedInvoice || 'N/A'}).`);
  }

  if (hintedPaymentId && Number(paymentRow.id) !== Number(hintedPaymentId)) {
    throw new Error('Verified payment ID does not match the returned invoice reference.');
  }

  if (resolvedInvoice && paymentRow.transaction_id && String(paymentRow.transaction_id) !== String(resolvedInvoice)) {
    throw new Error('Verified invoice number does not match the initiated PayStation reference.');
  }

  const expectedAmount = Number(paymentRow.amount || 0);
  const paidAmount = Number(verification.amount || 0);
  const expectedCurrency = String(paymentRow.currency || 'BDT').toUpperCase().trim();
  const paidCurrency = verification.currency ? String(verification.currency).toUpperCase().trim() : null;
  const initiatedMetaCurr =
    paymentRow.gateway_response && typeof paymentRow.gateway_response === 'object' && paymentRow.gateway_response.initiated_currency
      ? String(paymentRow.gateway_response.initiated_currency).toUpperCase().trim()
      : null;

  if (initiatedMetaCurr && initiatedMetaCurr !== expectedCurrency) {
    throw new Error(`Currency lock mismatch: initiated ${initiatedMetaCurr}, invoice ${expectedCurrency}.`);
  }
  if (paidCurrency && paidCurrency !== expectedCurrency) {
    throw new Error(`Currency mismatch: expected ${expectedCurrency}, received ${paidCurrency}.`);
  }
  if (expectedAmount > 0 && (!Number.isFinite(paidAmount) || paidAmount <= 0 || paidAmount + 0.05 < expectedAmount)) {
    throw new Error(`Paid amount mismatch: expected ${expectedAmount} ${expectedCurrency}, received ${paidAmount} ${paidCurrency || expectedCurrency}.`);
  }

  if (verification.trxId) {
    const replayRes = await queryDb(
      `SELECT payment_id
       FROM payment_transactions
       WHERE (gateway_transaction_id = $1 OR bank_tran_id = $1)
         AND payment_id != $2
         AND status = 'successful'
       LIMIT 1`,
      [verification.trxId, Number(paymentRow.id)]
    );
    if (replayRes.rows.length > 0) {
      throw new Error(`PayStation trx_id replay detected: transaction already applied to payment #${replayRes.rows[0].payment_id}.`);
    }
  }

  return {
    payment: paymentRow,
    paymentId: Number(paymentRow.id),
    purchaseId: paymentRow.purchase_id ? Number(paymentRow.purchase_id) : null,
    tranId: resolvedInvoice,
    trxId: verification.trxId || resolvedInvoice,
  };
}

export async function processSuccessfulPayment({
  paymentId,
  purchaseId,
  tranId,
  valId,
  bankTranId,
  cardType,
  cardBrand,
  cardIssuer,
  gatewayResponse,
  processedByDeveloperId,
  paymentMethod = 'paystation',
  manualNotes,
}: {
  paymentId?: number;
  purchaseId?: number;
  tranId?: string;
  valId?: string;
  bankTranId?: string;
  cardType?: string;
  cardBrand?: string;
  cardIssuer?: string;
  gatewayResponse?: any;
  processedByDeveloperId?: number;
  paymentMethod?: string;
  manualNotes?: string;
}) {
  const result = await withTransaction(async (txQuery) => {
    let payment: any = null;

    if (paymentId) {
      const res = await txQuery(`SELECT * FROM payments WHERE id = $1 FOR UPDATE`, [paymentId]);
      payment = res.rows[0] || null;
    }
    if (!payment && tranId) {
      const res = await txQuery(
        `SELECT * FROM payments WHERE transaction_id = $1 OR gateway_order_id = $1 ORDER BY id DESC LIMIT 1 FOR UPDATE`,
        [tranId]
      );
      payment = res.rows[0] || null;
    }
    if (!payment && purchaseId) {
      const res = await txQuery(`SELECT * FROM payments WHERE purchase_id = $1 ORDER BY id DESC LIMIT 1 FOR UPDATE`, [purchaseId]);
      payment = res.rows[0] || null;
    }

    if (!payment) {
      throw new Error('Payment record not found for processing');
    }

    const wasAlreadyPaid = ['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase());
    const finalPurchaseId = purchaseId || payment.purchase_id;
    const finalTxId = tranId || payment.transaction_id || `TXN-${payment.id}-${Date.now()}`;
    const finalAmount = Number(payment.amount || 0);
    const finalCurrency = payment.currency || 'BDT';
    const isManual = Boolean(processedByDeveloperId);
    const finalPaymentGateway = isManual
      ? 'manual_payment'
      : (payment.payment_gateway || 'paystation');
    const prevGwResp = payment.gateway_response && typeof payment.gateway_response === 'object'
      ? payment.gateway_response
      : {};
    const targetSubId = prevGwResp?.target_subscription_id ? Number(prevGwResp.target_subscription_id) : null;
    const mergedGatewayResp = gatewayResponse
      ? { ...prevGwResp, ...(typeof gatewayResponse === 'object' ? gatewayResponse : { raw: gatewayResponse }) }
      : prevGwResp;

    const updatedPaymentRes = await txQuery(
      `UPDATE payments
       SET status = 'successful',
           transaction_id = $1,
           payment_method = COALESCE($2, payment_method),
           payment_gateway = COALESCE($3, payment_gateway),
           gateway_order_id = COALESCE($4, gateway_order_id),
           gateway_response = COALESCE($5::jsonb, gateway_response),
           processed_by_developer_id = COALESCE($6, processed_by_developer_id),
           manual_payment_notes = COALESCE($7, manual_payment_notes),
           payment_date = COALESCE(payment_date, CURRENT_TIMESTAMP),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *`,
      [
        finalTxId,
        paymentMethod,
        finalPaymentGateway,
        valId || finalTxId,
        Object.keys(mergedGatewayResp).length > 0 ? JSON.stringify(mergedGatewayResp) : null,
        processedByDeveloperId || null,
        manualNotes || null,
        payment.id,
      ]
    );
    const updatedPayment = updatedPaymentRes.rows[0];

    const existingTx = await txQuery(`SELECT id FROM payment_transactions WHERE payment_id = $1 AND status = 'successful' LIMIT 1`, [payment.id]);
    if (existingTx.rows.length === 0) {
      await txQuery(
        `INSERT INTO payment_transactions (
          payment_id, creator_id, transaction_id, amount, currency,
          payment_gateway, payment_method, gateway_transaction_id,
          gateway_order_id, bank_tran_id, card_type, card_brand, card_issuer,
          gateway_response, processed_by_developer_id, manual_payment_notes, status, paid_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, $8,
          $9, $10, $11, $12, $13,
          $14::jsonb, $15, $16, 'successful', CURRENT_TIMESTAMP
        )`,
        [
          payment.id,
          payment.creator_id,
          finalTxId,
          finalAmount,
          finalCurrency,
          finalPaymentGateway,
          paymentMethod,
          valId || bankTranId || finalTxId,
          valId || finalTxId,
          bankTranId || null,
          cardType || null,
          cardBrand || null,
          cardIssuer || null,
          Object.keys(mergedGatewayResp).length > 0 ? JSON.stringify(mergedGatewayResp) : null,
          processedByDeveloperId || null,
          manualNotes || null,
        ]
      );
    }

    if (payment.promo_id) {
      const promoUsed = await txQuery(`SELECT id FROM promo_usages WHERE payment_id = $1 LIMIT 1`, [payment.id]);
      if (promoUsed.rows.length === 0) {
        await txQuery(
          `INSERT INTO promo_usages (promo_id, creator_id, payment_id, purchase_id, discount_amount)
           VALUES ($1, $2, $3, $4, $5)`,
          [
            payment.promo_id,
            payment.creator_id,
            payment.id,
            finalPurchaseId || null,
            Number(payment.discount_amount || 0),
          ]
        );
      }
    }

    let purchase: any = null;
    let resolvedPackageId = payment.package_id ? Number(payment.package_id) : null;
    const rawPayCycle = String(payment.billing_cycle || 'monthly').toLowerCase();
    let resolvedCycle = rawPayCycle === 'yearly' ? 'yearly' : rawPayCycle === 'trial' ? 'trial' : 'monthly';
    let days = resolvedCycle === 'yearly' ? 365 : 30;
    let periodStart = new Date();
    let periodEnd = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

    if (finalPurchaseId) {
      const puRes = await txQuery(`SELECT * FROM purchases WHERE id = $1 FOR UPDATE`, [finalPurchaseId]);
      purchase = puRes.rows[0] || null;
      if (purchase) {
        resolvedPackageId = resolvedPackageId || Number(purchase.package_id);
        const rawPuCycle = String(purchase.billing_cycle || resolvedCycle).toLowerCase();
        resolvedCycle = rawPuCycle === 'yearly' ? 'yearly' : rawPuCycle === 'trial' ? 'trial' : 'monthly';
        const puDays = resolvedCycle === 'yearly' ? 365 : 30;
        days = puDays;
        periodStart = purchase.period_start ? new Date(purchase.period_start) : new Date();
        periodEnd = purchase.period_end ? new Date(purchase.period_end) : new Date(periodStart.getTime() + puDays * 24 * 60 * 60 * 1000);

        const updPu = await txQuery(
          `UPDATE purchases
           SET status = 'completed',
               period_start = COALESCE(period_start, $1),
               period_end = COALESCE(period_end, $2),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $3
           RETURNING *`,
          [periodStart, periodEnd, purchase.id]
        );
        purchase = updPu.rows[0];
      }
    }

    let subscription: any = null;
    if (resolvedPackageId) {
      if (targetSubId) {
        const subByTarget = await txQuery(
          `SELECT * FROM subscriptions WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
          [targetSubId, payment.creator_id]
        );
        if (subByTarget.rows.length > 0) {
          subscription = subByTarget.rows[0];
          const oldEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : new Date();
          const isUpgradePackage = Number(subscription.package_id) !== Number(resolvedPackageId);
          const baseDate = isUpgradePackage || oldEnd < new Date() ? new Date() : oldEnd;
          const extendedEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET package_id = $1,
                 purchase_id = COALESCE($2, purchase_id),
                 status = 'active',
                 is_trial = CASE WHEN $6 = 'trial' THEN TRUE ELSE FALSE END,
                 billing_cycle = $3,
                 current_period_end = $4,
                 cancel_at_period_end = FALSE,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING *`,
            [resolvedPackageId, finalPurchaseId || null, resolvedCycle, extendedEnd, subscription.id, resolvedCycle]
          );
          subscription = updSub.rows[0];
        }
      }

      const subByPu = finalPurchaseId
        ? await txQuery(`SELECT * FROM subscriptions WHERE purchase_id = $1 FOR UPDATE`, [finalPurchaseId])
        : { rows: [] };

      if (!subscription && subByPu.rows.length > 0) {
        subscription = subByPu.rows[0];
        const updSub = await txQuery(
          `UPDATE subscriptions
           SET status = 'active',
               is_trial = CASE WHEN $5 = 'trial' THEN TRUE ELSE FALSE END,
               billing_cycle = $1,
               current_period_start = COALESCE(current_period_start, $2),
               current_period_end = COALESCE(current_period_end, $3),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4
           RETURNING *`,
          [resolvedCycle, periodStart, periodEnd, subscription.id, resolvedCycle]
        );
        subscription = updSub.rows[0];
      } else if (!subscription && purchase?.website_id) {
        const subBySite = await txQuery(`SELECT * FROM subscriptions WHERE website_id = $1 AND creator_id = $2 ORDER BY id DESC LIMIT 1 FOR UPDATE`, [
          purchase.website_id,
          payment.creator_id,
        ]);
        if (subBySite.rows.length > 0) {
          subscription = subBySite.rows[0];
          const oldEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : new Date();
          const isUpgradePackage = Number(subscription.package_id) !== Number(resolvedPackageId);
          const baseDate = isUpgradePackage || oldEnd < new Date() ? new Date() : oldEnd;
          const extendedEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET package_id = $1,
                 purchase_id = COALESCE($2, purchase_id),
                 status = 'active',
                 is_trial = CASE WHEN $6 = 'trial' THEN TRUE ELSE FALSE END,
                 billing_cycle = $3,
                 current_period_end = $4,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING *`,
            [resolvedPackageId, finalPurchaseId || null, resolvedCycle, extendedEnd, subscription.id, resolvedCycle]
          );
          subscription = updSub.rows[0];
        }
      }

      if (!subscription) {
        const activeCreatorSub = await txQuery(
          `SELECT * FROM subscriptions WHERE creator_id = $1 AND package_id = $2 AND status IN ('active', 'unpaid', 'pending', 'expired', 'past_due') ORDER BY id DESC LIMIT 1 FOR UPDATE`,
          [payment.creator_id, resolvedPackageId]
        );
        if (activeCreatorSub.rows.length > 0) {
          subscription = activeCreatorSub.rows[0];
          const oldEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : new Date();
          const baseDate = oldEnd > new Date() && subscription.status === 'active' ? oldEnd : new Date();
          const extendedEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET status = 'active',
                 is_trial = CASE WHEN $5 = 'trial' THEN TRUE ELSE FALSE END,
                 purchase_id = COALESCE($1, purchase_id),
                 billing_cycle = $2,
                 current_period_end = $3,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $4
             RETURNING *`,
            [finalPurchaseId || null, resolvedCycle, extendedEnd, subscription.id, resolvedCycle]
          );
          subscription = updSub.rows[0];
        } else {
          const insSub = await txQuery(
            `INSERT INTO subscriptions (
              creator_id, package_id, website_id, purchase_id, status, is_trial, billing_cycle,
              current_period_start, current_period_end, cancel_at_period_end
            ) VALUES (
              $1, $2, $3, $4, 'active', $8, $5, $6, $7, FALSE
            ) RETURNING *`,
            [
              payment.creator_id,
              resolvedPackageId,
              purchase?.website_id || null,
              finalPurchaseId || null,
              resolvedCycle,
              periodStart,
              periodEnd,
              resolvedCycle === 'trial',
            ]
          );
          subscription = insSub.rows[0];
        }
      }
    }

    if (subscription?.id) {
      await txQuery(
        `UPDATE websites
         SET status = CASE
               WHEN status IN ('maintenance', 'suspended', 'pending_payment') THEN 'active'
               ELSE status
             END,
             is_active = CASE
               WHEN status IN ('maintenance', 'suspended', 'pending_payment') THEN TRUE
               ELSE is_active
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE subscription_id = $1`,
        [subscription.id]
      );

      if (resolvedCycle !== 'trial' && resolvedPackageId) {
        await txQuery(
          `UPDATE package_trials
           SET status = 'upgraded',
               upgraded_to_package_id = $1,
               upgraded_at = CURRENT_TIMESTAMP,
               updated_at = CURRENT_TIMESTAMP
           WHERE creator_id = $2
             AND status IN ('active', 'expired')`,
          [resolvedPackageId, payment.creator_id]
        ).catch(() => {});
      }
    }

    await txQuery(`DELETE FROM wishlists WHERE creator_id = $1`, [payment.creator_id]).catch(() => {});

    if (!wasAlreadyPaid && finalAmount > 0) {
      const existingCf = await txQuery(
        `SELECT id FROM cashflows WHERE reference_type = 'payment' AND reference_id = $1 LIMIT 1`,
        [payment.id]
      );
      if (existingCf.rows.length === 0) {
        const lastCf = await txQuery(
          `SELECT balance_after FROM cashflows WHERE currency = $1 ORDER BY id DESC LIMIT 1 FOR UPDATE`,
          [finalCurrency]
        );
        const prevBalance = Number(lastCf.rows[0]?.balance_after || 0);
        const newBalance = Number((prevBalance + finalAmount).toFixed(2));

        await txQuery(
          `INSERT INTO cashflows (
            title, category, flow_type, amount, currency, balance_after,
            reference_type, reference_id, creator_id, developer_id, payment_method, metadata
          ) VALUES (
            $1, 'subscription', 'inflow', $2, $3, $4,
            'payment', $5, $6, $7, $8, $9::jsonb
          )`,
          [
            `Subscription Payment (${payment.invoice_no || finalTxId})`,
            finalAmount,
            finalCurrency,
            newBalance,
            payment.id,
            payment.creator_id,
            processedByDeveloperId || null,
            paymentMethod,
            JSON.stringify({
              original_amount: finalAmount,
              original_currency: finalCurrency,
              transaction_id: finalTxId,
              payment_gateway: finalPaymentGateway,
            }),
          ]
        );

        await txQuery(
          `INSERT INTO platform_balances (currency, total_revenue, available_balance, pending_balance, total_withdrawn)
           VALUES ($1, $2, $2, 0.00, 0.00)
           ON CONFLICT (currency) DO UPDATE
           SET total_revenue = platform_balances.total_revenue + EXCLUDED.total_revenue,
               available_balance = platform_balances.available_balance + EXCLUDED.available_balance,
               updated_at = CURRENT_TIMESTAMP`,
          [finalCurrency, finalAmount]
        );
      }
    }

    return {
      payment: updatedPayment,
      purchase,
      subscription,
      alreadyProcessed: wasAlreadyPaid,
    };
  });

  if (result.subscription?.id) {
    await invalidateSubscriptionModulesCache(result.subscription.id).catch(() => {});
    const linkedSitesRes = await queryDb(
      `SELECT id FROM websites WHERE subscription_id = $1`,
      [result.subscription.id]
    ).catch(() => ({ rows: [] }));
    await Promise.all(
      linkedSitesRes.rows.map((w: any) => invalidateWebsiteModulesCache(w.id).catch(() => {}))
    );
  }
  if (result.payment?.creator_id) {
    await invalidateCreatorCache(Number(result.payment.creator_id)).catch(() => {});
    await invalidateWishlistCache(Number(result.payment.creator_id)).catch(() => {});
  }

  return result;
}
