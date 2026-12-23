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
import { buildPackageLimitsSnapshot, getAddonPackageRate } from '../packages/packageSnapshot';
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

export interface CheckoutAddonSelection {
  addon: any;
  quantity: number;
}

export function resolveAuthoritativeCheckoutPricing({
  pkg,
  addons = [],
  currency,
  billingCycle,
  promo,
}: {
  pkg?: any | null;
  addons?: CheckoutAddonSelection[];
  currency: string;
  billingCycle: 'monthly' | 'yearly' | 'trial';
  promo?: any | null;
}) {
  const normalizedCurrency = normalizePaystationCurrency(currency, 'BDT');
  const isTrial = pkg ? (Boolean(pkg.is_trial) || Number(pkg.bdt_per_month ?? -1) === 0 || billingCycle === 'trial') : false;
  const effectiveCycle: 'monthly' | 'yearly' | 'trial' = pkg
    ? (isTrial ? 'trial' : billingCycle === 'yearly' ? 'yearly' : 'monthly')
    : 'monthly';

  let packageBase = 0;
  if (pkg) {
    const monthlyRate = isTrial ? 0 : getPackageMonthlyRate(pkg, normalizedCurrency);
    if (!isTrial && (!Number.isFinite(monthlyRate) || monthlyRate <= 0)) {
      const err = new Error(
        `Pricing for "${pkg?.name || 'Selected plan'}" is not configured in ${normalizedCurrency}. Please choose another currency.`
      ) as any;
      err.status = 400;
      err.code = 'CURRENCY_PRICE_NOT_CONFIGURED';
      throw err;
    }
    packageBase = Number((effectiveCycle === 'yearly' ? monthlyRate * 12 : monthlyRate).toFixed(2));
  }

  const addonItems = (addons || []).map(({ addon, quantity }) => {
    const cleanQty = Math.max(1, parseInt(String(quantity || 1), 10) || 1);
    const unitPrice = Number(getAddonPackageRate(addon, normalizedCurrency).toFixed(2));
    if (!Number.isFinite(unitPrice) || unitPrice <= 0) {
      const err = new Error(
        `Pricing for add-on "${addon?.name || addon?.id}" is not configured in ${normalizedCurrency}. Please choose another currency.`
      ) as any;
      err.status = 400;
      err.code = 'CURRENCY_PRICE_NOT_CONFIGURED';
      throw err;
    }
    const subtotal = Number((unitPrice * cleanQty).toFixed(2));
    return {
      addonPackageId: Number(addon.id),
      addon,
      quantity: cleanQty,
      unitPrice,
      subtotal,
    };
  });

  const addonsBase = addonItems.reduce((sum, item) => sum + item.subtotal, 0);
  const baseAmount = Number((packageBase + addonsBase).toFixed(2));
  const discountPct = promo ? Number(promo.discount_percentage || 0) : 0;
  const discountAmount = promo ? Number(((baseAmount * discountPct) / 100).toFixed(2)) : 0;
  const totalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
  const purchaseType: 'package' | 'addon' | 'bundle' =
    pkg && addonItems.length > 0 ? 'bundle' : pkg ? 'package' : 'addon';

  return {
    purchaseType,
    currency: normalizedCurrency,
    billingCycle: effectiveCycle,
    packageBase,
    addonsBase: Number(addonsBase.toFixed(2)),
    addonItems,
    baseAmount,
    discountAmount,
    totalAmount,
    isTrial: Boolean(pkg && addonItems.length === 0 && isTrial),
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

export interface CheckoutItemPayload {
  itemType: 'package' | 'addon';
  packageId?: number | null;
  addonPackageId?: number | null;
  quantity: number;
  unitPrice: number;
  subtotal: number;
}

export async function upsertUnpaidPackageOrder({
  creatorId,
  packageId = null,
  subscriptionId = null,
  websiteId = null,
  purchaseType = 'package',
  items = [],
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
  packageId?: number | null;
  subscriptionId?: number | null;
  websiteId?: number | null;
  purchaseType?: 'package' | 'addon' | 'bundle';
  items?: CheckoutItemPayload[];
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
    const resolvedType: 'package' | 'addon' | 'bundle' =
      purchaseType === 'addon' || purchaseType === 'bundle' ? purchaseType : 'package';

    const existingPurchaseRes = packageId
      ? await txQuery(
          `SELECT id, purchase_code, status
           FROM purchases
           WHERE creator_id = $1
             AND package_id = $2
             AND ($3::bigint IS NULL OR subscription_id = $3::bigint)
             AND status NOT IN ('completed', 'refunded', 'cancelled')
           ORDER BY id DESC
           LIMIT 1
           FOR UPDATE`,
          [creatorId, packageId, subscriptionId || null]
        )
      : await txQuery(
          `SELECT id, purchase_code, status
           FROM purchases
           WHERE creator_id = $1
             AND purchase_type = 'addon'
             AND ($2::bigint IS NULL OR subscription_id = $2::bigint)
             AND ($3::bigint IS NULL OR website_id = $3::bigint)
             AND status NOT IN ('completed', 'refunded', 'cancelled')
           ORDER BY id DESC
           LIMIT 1
           FOR UPDATE`,
          [creatorId, subscriptionId || null, websiteId || null]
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
    } else if (packageId) {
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

    const orderNotes = notes || `Checkout order (${resolvedType} / ${billingCycle})`;

    if (purchase) {
      const updPu = await txQuery(
        `UPDATE purchases
         SET package_id = $1,
             purchase_type = $2,
             promo_id = $3,
             website_id = COALESCE($4, website_id),
             subscription_id = COALESCE($12, subscription_id),
             billing_cycle = $5,
             currency = $6,
             base_amount = $7,
             discount_amount = $8,
             total_amount = $9,
             status = 'pending',
             notes = COALESCE($10, notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $11
         RETURNING *`,
        [
          packageId || null,
          resolvedType,
          promoId,
          websiteId || null,
          billingCycle,
          currency,
          baseAmount,
          discountAmount,
          totalAmount,
          orderNotes,
          purchase.id,
          subscriptionId || null,
        ]
      );
      purchase = updPu.rows[0];
    } else {
      const purchaseCode = `PUR-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const insPu = await txQuery(
        `INSERT INTO purchases (
           creator_id, package_id, website_id, subscription_id, promo_id, purchase_type, purchase_code, billing_cycle,
           currency, base_amount, discount_amount, tax_amount, total_amount,
           status, notes
         ) VALUES (
           $1, $2, $3, $13, $4, $5, $6, $7,
           $8, $9, $10, 0.00, $11,
           'pending', $12
         ) RETURNING *`,
        [
          creatorId,
          packageId || null,
          websiteId || null,
          promoId,
          resolvedType,
          purchaseCode,
          billingCycle,
          currency,
          baseAmount,
          discountAmount,
          totalAmount,
          orderNotes,
          subscriptionId || null,
        ]
      );
      purchase = insPu.rows[0];
    }

    const effectiveItems: CheckoutItemPayload[] =
      Array.isArray(items) && items.length > 0
        ? items
        : packageId
          ? [
              {
                itemType: 'package',
                packageId,
                addonPackageId: null,
                quantity: 1,
                unitPrice: baseAmount,
                subtotal: baseAmount,
              },
            ]
          : [];

    await txQuery(`DELETE FROM purchase_items WHERE purchase_id = $1`, [purchase.id]);
    for (const item of effectiveItems) {
      await txQuery(
        `INSERT INTO purchase_items (
           purchase_id, subscription_id, item_type, package_id, addon_package_id, quantity, unit_price, subtotal
         ) VALUES ($1, $8, $2, $3, $4, $5, $6, $7)`,
        [
          purchase.id,
          item.itemType,
          item.packageId || null,
          item.addonPackageId || null,
          Math.max(1, Number(item.quantity || 1)),
          Number(item.unitPrice || 0),
          Number(item.subtotal || 0),
          subscriptionId || null,
        ]
      );
    }

    let payment: any = null;
    const gwMetaObj: Record<string, any> = {};
    if (subscriptionId) gwMetaObj.target_subscription_id = Number(subscriptionId);
    if (websiteId) gwMetaObj.target_website_id = Number(websiteId);
    gwMetaObj.purchase_type = resolvedType;
    const gwMetaJson = JSON.stringify(gwMetaObj);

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
    ...prevMeta,
    ...(prevMeta.target_subscription_id ? { target_subscription_id: prevMeta.target_subscription_id } : {}),
    ...(prevMeta.target_website_id ? { target_website_id: prevMeta.target_website_id } : {}),
    ...(prevMeta.purchase_type ? { purchase_type: prevMeta.purchase_type } : {}),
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
    const targetSubId =
      prevGwResp?.target_subscription_id
        ? Number(prevGwResp.target_subscription_id)
        : null;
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
    let resolvedLimitsSnapshot: any = null;
    const effectiveTargetSubId = targetSubId || (purchase?.subscription_id ? Number(purchase.subscription_id) : null);
    if (resolvedPackageId) {
      const pkgRowRes = await txQuery(`SELECT * FROM packages WHERE id = $1 LIMIT 1`, [resolvedPackageId]);
      const pkgRow = pkgRowRes.rows[0] || null;
      const packageNameSnapshot = pkgRow?.name || null;
      resolvedLimitsSnapshot = pkgRow ? buildPackageLimitsSnapshot(pkgRow) : {};
      const limitsSnapshotJson = JSON.stringify(resolvedLimitsSnapshot);
      const featuresJson = JSON.stringify(Array.isArray(resolvedLimitsSnapshot?.features) ? resolvedLimitsSnapshot.features : []);
      const pricePaid = Number(finalAmount || 0);
      const smsCreditsPerMonth =
        resolvedLimitsSnapshot?.is_sms_allowed !== false
          ? Number(resolvedLimitsSnapshot?.monthly_sms_limit ?? 200)
          : 0;
      const emailCreditsPerMonth = Number(resolvedLimitsSnapshot?.monthly_mail_limit ?? 1000);
      const nextCreditsResetAt = new Date();
      nextCreditsResetAt.setMonth(nextCreditsResetAt.getMonth() + 1);
      const snapMaxStudents = Math.max(0, Number(resolvedLimitsSnapshot?.max_students ?? 500));
      const snapMaxTeachers = Math.max(0, Number(resolvedLimitsSnapshot?.max_teachers ?? 30));
      const snapMaxAdmins = Math.max(0, Number(resolvedLimitsSnapshot?.max_admins ?? 20));
      const snapMaxOfficers = Math.max(0, Number(resolvedLimitsSnapshot?.max_officers ?? 10));
      const snapMaxStorageMb = Math.max(0, Number(resolvedLimitsSnapshot?.max_storage_mb ?? 5120));
      const snapIsSmsAllowed = resolvedLimitsSnapshot?.is_sms_allowed !== false;
      const snapMonthlySms = Math.max(0, Number(resolvedLimitsSnapshot?.monthly_sms_limit ?? 200));
      const snapMonthlyMail = Math.max(0, Number(resolvedLimitsSnapshot?.monthly_mail_limit ?? 1000));
      const snapIsCourseAllowed = Boolean(resolvedLimitsSnapshot?.is_course_allowed);
      const snapMaxCourses = Math.max(0, Number(resolvedLimitsSnapshot?.max_courses ?? 0));
      const snapIsGatewayAllowed = resolvedLimitsSnapshot?.is_payment_gateway_allowed !== false;
      const snapStuPanel = resolvedLimitsSnapshot?.is_available_student_panel !== false;
      const snapTeaPanel = resolvedLimitsSnapshot?.is_available_teacher_panel !== false;
      const snapAdmPanel = resolvedLimitsSnapshot?.is_available_admin_panel !== false;
      const snapOffPanel = resolvedLimitsSnapshot?.is_available_officer_panel !== false;
      const snapAppPanel = resolvedLimitsSnapshot?.is_available_applicant_panel !== false;
      const snapLrnPanel = resolvedLimitsSnapshot?.is_available_learner_panel !== false;
      const snapCustomDom = Boolean(resolvedLimitsSnapshot?.is_available_custom_domain);
      const snapIsPopular = Boolean(resolvedLimitsSnapshot?.is_popular);
      const snapIsPublic = resolvedLimitsSnapshot?.is_public !== false;
      const snapIsActive = resolvedLimitsSnapshot?.is_active !== false;
      const snapTrialDays = Math.max(0, Number(resolvedLimitsSnapshot?.trial_days ?? 0));
      const snapGracePeriod = Math.max(0, Number(resolvedLimitsSnapshot?.grace_period ?? 3));

      if (effectiveTargetSubId) {
        const subByTarget = await txQuery(
          `SELECT * FROM subscriptions WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
          [effectiveTargetSubId, payment.creator_id]
        );
        if (subByTarget.rows.length > 0) {
          subscription = subByTarget.rows[0];
          const oldEnd = subscription.current_period_end ? new Date(subscription.current_period_end) : new Date();
          const isUpgradePackage = Number(subscription.package_id) !== Number(resolvedPackageId);
          const isInactiveOrExpired = !['active', 'trailing'].includes(String(subscription.status || '').toLowerCase());
          const baseDate = isUpgradePackage || isInactiveOrExpired || oldEnd < new Date() ? new Date() : oldEnd;
          const extendedEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET package_id = $1,
                 purchase_id = COALESCE($2, purchase_id),
                 payment_id = COALESCE($10, payment_id),
                 subscription_id = COALESCE(subscription_id, 'SUB-' || id::text),
                 package_name_snapshot = COALESCE($7, package_name_snapshot),
                 price_paid = $8,
                 currency = $9,
                 limits_snapshot = $11::jsonb,
                 sms_credits_per_month = $12,
                 sms_credits_used = 0,
                 email_credits_per_month = $13,
                 email_credits_used = 0,
                 credits_reset_at = $14,
                 max_students = $16,
                 max_teachers = $17,
                 max_admins = $18,
                 max_officers = $19,
                 max_storage_mb = $20,
                 is_sms_allowed = $21,
                 monthly_sms_limit = $22,
                 monthly_mail_limit = $23,
                 is_course_allowed = $24,
                 max_courses = $25,
                 is_payment_gateway_allowed = $26,
                 is_available_student_panel = $27,
                 is_available_teacher_panel = $28,
                 is_available_admin_panel = $29,
                 is_available_officer_panel = $30,
                 is_available_applicant_panel = $31,
                 is_available_learner_panel = $32,
                 is_available_custom_domain = $33,
                 features = $34::jsonb,
                 is_popular = $35,
                 is_public = $36,
                 is_active = $37,
                 trial_days = $38,
                 grace_period = $39,
                 status = 'active',
                 is_trial = CASE WHEN $6 = 'trial' THEN TRUE ELSE FALSE END,
                 billing_cycle = $3,
                 current_period_start = CASE WHEN $15 THEN CURRENT_TIMESTAMP ELSE COALESCE(current_period_start, CURRENT_TIMESTAMP) END,
                 current_period_end = $4,
                 cancel_at_period_end = FALSE,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING *`,
            [
              resolvedPackageId,
              finalPurchaseId || null,
              resolvedCycle,
              extendedEnd,
              subscription.id,
              resolvedCycle,
              packageNameSnapshot,
              pricePaid,
              finalCurrency,
              payment.id,
              limitsSnapshotJson,
              smsCreditsPerMonth,
              emailCreditsPerMonth,
              nextCreditsResetAt,
              isUpgradePackage || isInactiveOrExpired || oldEnd < new Date(),
              snapMaxStudents,
              snapMaxTeachers,
              snapMaxAdmins,
              snapMaxOfficers,
              snapMaxStorageMb,
              snapIsSmsAllowed,
              snapMonthlySms,
              snapMonthlyMail,
              snapIsCourseAllowed,
              snapMaxCourses,
              snapIsGatewayAllowed,
              snapStuPanel,
              snapTeaPanel,
              snapAdmPanel,
              snapOffPanel,
              snapAppPanel,
              snapLrnPanel,
              snapCustomDom,
              featuresJson,
              snapIsPopular,
              snapIsPublic,
              snapIsActive,
              snapTrialDays,
              snapGracePeriod,
            ]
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
           SET subscription_id = COALESCE(subscription_id, 'SUB-' || id::text),
               package_name_snapshot = COALESCE($6, package_name_snapshot),
               price_paid = $7,
               currency = $8,
               limits_snapshot = $9::jsonb,
               sms_credits_per_month = $11,
               sms_credits_used = 0,
               email_credits_per_month = $12,
               email_credits_used = 0,
               credits_reset_at = $13,
               max_students = $14,
               max_teachers = $15,
               max_admins = $16,
               max_officers = $17,
               max_storage_mb = $18,
               is_sms_allowed = $19,
               monthly_sms_limit = $20,
               monthly_mail_limit = $21,
               is_course_allowed = $22,
               max_courses = $23,
               is_payment_gateway_allowed = $24,
               is_available_student_panel = $25,
               is_available_teacher_panel = $26,
               is_available_admin_panel = $27,
               is_available_officer_panel = $28,
               is_available_applicant_panel = $29,
               is_available_learner_panel = $30,
               is_available_custom_domain = $31,
               features = $32::jsonb,
               is_popular = $33,
               is_public = $34,
               is_active = $35,
               trial_days = $36,
               grace_period = $37,
               payment_id = COALESCE($10, payment_id),
               status = 'active',
               is_trial = CASE WHEN $5 = 'trial' THEN TRUE ELSE FALSE END,
               billing_cycle = $1,
               current_period_start = COALESCE(current_period_start, $2),
               current_period_end = COALESCE(current_period_end, $3),
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $4
           RETURNING *`,
          [
            resolvedCycle,
            periodStart,
            periodEnd,
            subscription.id,
            resolvedCycle,
            packageNameSnapshot,
            pricePaid,
            finalCurrency,
            limitsSnapshotJson,
            payment.id,
            smsCreditsPerMonth,
            emailCreditsPerMonth,
            nextCreditsResetAt,
            snapMaxStudents,
            snapMaxTeachers,
            snapMaxAdmins,
            snapMaxOfficers,
            snapMaxStorageMb,
            snapIsSmsAllowed,
            snapMonthlySms,
            snapMonthlyMail,
            snapIsCourseAllowed,
            snapMaxCourses,
            snapIsGatewayAllowed,
            snapStuPanel,
            snapTeaPanel,
            snapAdmPanel,
            snapOffPanel,
            snapAppPanel,
            snapLrnPanel,
            snapCustomDom,
            featuresJson,
            snapIsPopular,
            snapIsPublic,
            snapIsActive,
            snapTrialDays,
            snapGracePeriod,
          ]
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
          const isInactiveOrExpired = !['active', 'trailing'].includes(String(subscription.status || '').toLowerCase());
          const baseDate = isUpgradePackage || isInactiveOrExpired || oldEnd < new Date() ? new Date() : oldEnd;
          const extendedEnd = new Date(baseDate.getTime() + days * 24 * 60 * 60 * 1000);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET subscription_id = COALESCE(subscription_id, 'SUB-' || id::text),
                 package_id = $1,
                 purchase_id = COALESCE($2, purchase_id),
                 payment_id = COALESCE($10, payment_id),
                 package_name_snapshot = COALESCE($7, package_name_snapshot),
                 price_paid = $8,
                 currency = $9,
                 limits_snapshot = $11::jsonb,
                 sms_credits_per_month = $12,
                 sms_credits_used = 0,
                 email_credits_per_month = $13,
                 email_credits_used = 0,
                 credits_reset_at = $14,
                 max_students = $16,
                 max_teachers = $17,
                 max_admins = $18,
                 max_officers = $19,
                 max_storage_mb = $20,
                 is_sms_allowed = $21,
                 monthly_sms_limit = $22,
                 monthly_mail_limit = $23,
                 is_course_allowed = $24,
                 max_courses = $25,
                 is_payment_gateway_allowed = $26,
                 is_available_student_panel = $27,
                 is_available_teacher_panel = $28,
                 is_available_admin_panel = $29,
                 is_available_officer_panel = $30,
                 is_available_applicant_panel = $31,
                 is_available_learner_panel = $32,
                 is_available_custom_domain = $33,
                 features = $34::jsonb,
                 is_popular = $35,
                 is_public = $36,
                 is_active = $37,
                 trial_days = $38,
                 grace_period = $39,
                 status = 'active',
                 is_trial = CASE WHEN $6 = 'trial' THEN TRUE ELSE FALSE END,
                 billing_cycle = $3,
                 current_period_start = CASE WHEN $15 THEN CURRENT_TIMESTAMP ELSE COALESCE(current_period_start, CURRENT_TIMESTAMP) END,
                 current_period_end = $4,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5
             RETURNING *`,
            [
              resolvedPackageId,
              finalPurchaseId || null,
              resolvedCycle,
              extendedEnd,
              subscription.id,
              resolvedCycle,
              packageNameSnapshot,
              pricePaid,
              finalCurrency,
              payment.id,
              limitsSnapshotJson,
              smsCreditsPerMonth,
              emailCreditsPerMonth,
              nextCreditsResetAt,
              isUpgradePackage || isInactiveOrExpired || oldEnd < new Date(),
              snapMaxStudents,
              snapMaxTeachers,
              snapMaxAdmins,
              snapMaxOfficers,
              snapMaxStorageMb,
              snapIsSmsAllowed,
              snapMonthlySms,
              snapMonthlyMail,
              snapIsCourseAllowed,
              snapMaxCourses,
              snapIsGatewayAllowed,
              snapStuPanel,
              snapTeaPanel,
              snapAdmPanel,
              snapOffPanel,
              snapAppPanel,
              snapLrnPanel,
              snapCustomDom,
              featuresJson,
              snapIsPopular,
              snapIsPublic,
              snapIsActive,
              snapTrialDays,
              snapGracePeriod,
            ]
          );
          subscription = updSub.rows[0];
        }
      }

      if (!subscription) {
        const subRef = `SUB-${payment.creator_id}-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
        const insSub = await txQuery(
          `INSERT INTO subscriptions (
            subscription_id, creator_id, package_id, website_id, purchase_id, payment_id,
            package_name_snapshot, price_paid, currency, limits_snapshot,
            sms_credits_per_month, sms_credits_used, email_credits_per_month, email_credits_used, credits_reset_at,
            max_students, max_teachers, max_admins, max_officers, max_storage_mb,
            is_sms_allowed, monthly_sms_limit, monthly_mail_limit,
            is_course_allowed, max_courses, is_payment_gateway_allowed,
            is_available_student_panel, is_available_teacher_panel, is_available_admin_panel,
            is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
            is_available_custom_domain, features, is_popular, is_public, is_active,
            trial_days, grace_period,
            status, is_trial, billing_cycle,
            current_period_start, current_period_end, cancel_at_period_end
          ) VALUES (
            $14, $1, $2, $3, $4, $9,
            $10, $11, $12, $13::jsonb,
            $15, 0, $16, 0, $17,
            $18, $19, $20, $21, $22,
            $23, $24, $25,
            $26, $27, $28,
            $29, $30, $31,
            $32, $33, $34,
            $35, $36::jsonb, $37, $38, $39,
            $40, $41,
            'active', $8, $5,
            $6, $7, FALSE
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
            payment.id,
            packageNameSnapshot,
            pricePaid,
            finalCurrency,
            limitsSnapshotJson,
            subRef,
            smsCreditsPerMonth,
            emailCreditsPerMonth,
            nextCreditsResetAt,
            snapMaxStudents,
            snapMaxTeachers,
            snapMaxAdmins,
            snapMaxOfficers,
            snapMaxStorageMb,
            snapIsSmsAllowed,
            snapMonthlySms,
            snapMonthlyMail,
            snapIsCourseAllowed,
            snapMaxCourses,
            snapIsGatewayAllowed,
            snapStuPanel,
            snapTeaPanel,
            snapAdmPanel,
            snapOffPanel,
            snapAppPanel,
            snapLrnPanel,
            snapCustomDom,
            featuresJson,
            snapIsPopular,
            snapIsPublic,
            snapIsActive,
            snapTrialDays,
            snapGracePeriod,
          ]
        );
        subscription = insSub.rows[0];
      }
    }

    if (subscription?.id) {
      const subExpiry = subscription.current_period_end || periodEnd || null;
      if (purchase?.website_id) {
        await txQuery(
          `UPDATE websites
           SET subscription_id = $1,
               subscription_expires_at = COALESCE($4, subscription_expires_at),
               status = CASE
                 WHEN status IN ('inactive', 'expired', 'suspended') THEN 'active'
                 ELSE status
               END,
               is_maintenance_mode = CASE
                 WHEN status IN ('inactive', 'expired', 'suspended') THEN FALSE
                 ELSE is_maintenance_mode
               END,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $2 AND creator_id = $3`,
          [subscription.id, purchase.website_id, payment.creator_id, subExpiry]
        );
      }

      await txQuery(
        `UPDATE websites
         SET subscription_expires_at = COALESCE($2, subscription_expires_at),
             status = CASE
               WHEN status IN ('inactive', 'expired', 'suspended') THEN 'active'
               ELSE status
             END,
             is_maintenance_mode = CASE
               WHEN status IN ('inactive', 'expired', 'suspended') THEN FALSE
               ELSE is_maintenance_mode
             END,
             updated_at = CURRENT_TIMESTAMP
         WHERE subscription_id = $1`,
        [subscription.id, subExpiry]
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

    // Credit add-on items inside purchase_items directly onto the target subscription (idempotent)
    if (finalPurchaseId && !wasAlreadyPaid) {
      const addonRowsRes = await txQuery(
        `SELECT pi.id AS purchase_item_id, pi.quantity AS item_qty, pi.subscription_id AS item_sub_id,
                ap.id AS addon_id, ap.name AS addon_name, ap.addon_type,
                ap.quantity AS addon_unit_qty, ap.validity_days
         FROM purchase_items pi
         JOIN addon_packages ap ON ap.id = pi.addon_package_id
         WHERE pi.purchase_id = $1 AND pi.item_type = 'addon'
         ORDER BY pi.id ASC`,
        [finalPurchaseId]
      );
      if (addonRowsRes.rows.length > 0) {
        let addonSubId = Number(
          addonRowsRes.rows[0]?.item_sub_id ||
            purchase?.subscription_id ||
            effectiveTargetSubId ||
            subscription?.id ||
            0
        );
        let addonSiteId = Number(
          purchase?.website_id ||
            subscription?.website_id ||
            (prevGwResp?.target_website_id ? Number(prevGwResp.target_website_id) : 0) ||
            0
        );

        if (!addonSubId && addonSiteId > 0) {
          const fallbackSub = await txQuery(
            `SELECT s.id, COALESCE(s.website_id, w.id) AS resolved_site_id
             FROM subscriptions s
             LEFT JOIN websites w ON w.subscription_id = s.id
             WHERE s.creator_id = $1 AND (s.website_id = $2 OR w.id = $2)
             ORDER BY s.id DESC
             LIMIT 1`,
            [payment.creator_id, addonSiteId]
          );
          if (fallbackSub.rows[0]) {
            addonSubId = Number(fallbackSub.rows[0].id);
          }
        }

        if (addonSubId > 0) {
          const subLock = await txQuery(
            `SELECT s.id, s.website_id,
                    (SELECT w.id FROM websites w WHERE w.subscription_id = s.id ORDER BY w.id DESC LIMIT 1) AS linked_website_id
             FROM subscriptions s
             WHERE s.id = $1 AND s.creator_id = $2
             FOR UPDATE`,
            [addonSubId, payment.creator_id]
          );
          if (subLock.rows.length > 0) {
            const resolvedSiteId = Number(
              addonSiteId || subLock.rows[0].website_id || subLock.rows[0].linked_website_id || 0
            );
            for (const aItem of addonRowsRes.rows) {
              const totalQty = Math.max(1, Number(aItem.addon_unit_qty || 0) * Number(aItem.item_qty || 1));
              const expiresAt = aItem.validity_days
                ? new Date(Date.now() + Number(aItem.validity_days) * 24 * 60 * 60 * 1000)
                : null;
              const refKey = `purchase_item:${aItem.purchase_item_id}`;

              const dupCheck = await txQuery(
                `SELECT id FROM website_credit_ledger WHERE purchase_id = $1 AND reference_id = $2 LIMIT 1`,
                [finalPurchaseId, refKey]
              );
              if (dupCheck.rows.length === 0) {
                if (resolvedSiteId > 0) {
                  await txQuery(
                    `INSERT INTO website_credit_ledger (
                       website_id, subscription_id, metric, delta, reason, purchase_id, payment_id, reference_id, expires_at, notes
                     ) VALUES ($1, $2, $3, $4, 'addon_purchase', $5, $6, $7, $8, $9)`,
                    [
                      resolvedSiteId,
                      addonSubId,
                      aItem.addon_type,
                      totalQty,
                      finalPurchaseId,
                      payment.id,
                      refKey,
                      expiresAt,
                      `Purchased ${aItem.item_qty}x ${aItem.addon_name}`,
                    ]
                  );
                }

                if (aItem.addon_type === 'sms') {
                  await txQuery(
                    `UPDATE subscriptions SET addon_sms_balance = addon_sms_balance + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                    [totalQty, addonSubId]
                  );
                } else if (aItem.addon_type === 'mail') {
                  await txQuery(
                    `UPDATE subscriptions SET addon_mail_balance = addon_mail_balance + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                    [totalQty, addonSubId]
                  );
                } else if (aItem.addon_type === 'storage_mb') {
                  await txQuery(
                    `UPDATE subscriptions SET addon_storage_mb = addon_storage_mb + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                    [totalQty, addonSubId]
                  );
                } else if (aItem.addon_type === 'students') {
                  await txQuery(
                    `UPDATE subscriptions SET addon_students = addon_students + $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                    [totalQty, addonSubId]
                  );
                }
              }
            }
          }
        }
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
