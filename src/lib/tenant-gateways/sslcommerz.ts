import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { store_id, store_passwd } = credentials || {};
  if (!store_id || !store_passwd) {
    return {
      success: false,
      gateway: 'sslcommerz',
      message: 'Missing SSLCommerz Store ID or Store Password.',
    };
  }
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment);
  try {
    const probeUrl = `${baseUrl}/validator/api/merchantTransIDvalidationAPI.php?tran_id=${encodeURIComponent('__CONN_PROBE__')}&store_id=${encodeURIComponent(store_id)}&store_passwd=${encodeURIComponent(store_passwd)}&format=json`;
    const res = await fetch(probeUrl, { signal: AbortSignal.timeout(10000) });
    const data = await res.json().catch(() => ({}));
    const apiConnect = String(data?.APIConnect || '').toUpperCase();
    const failedReason = String(data?.failedreason || data?.error || '').toLowerCase();
    if (!res.ok || apiConnect === 'INVALID_REQUEST' || apiConnect === 'FAILED' || failedReason.includes('invalid store') || failedReason.includes('credential')) {
      return {
        success: false,
        gateway: 'sslcommerz',
        environment,
        message: data?.failedreason || data?.error || `SSLCommerz rejected store credentials (HTTP ${res.status}).`,
      };
    }
    return {
      success: true,
      gateway: 'sslcommerz',
      environment,
      message: `SSLCommerz Store credentials verified (${isLive ? 'securepay.sslcommerz.com' : 'sandbox.sslcommerz.com'}).`,
    };
  } catch (err: any) {
    return {
      success: false,
      gateway: 'sslcommerz',
      environment,
      message: `SSLCommerz reachability check failed: ${err?.message || 'Network error'}`,
    };
  }
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  currency = 'BDT',
  invoiceRef,
  callbackUrl,
  cancelUrl,
  payerName,
  payerEmail,
  payerPhone,
}: any): Promise<any> {
  const { store_id, store_passwd } = credentials || {};
  if (!store_id || !store_passwd) {
    return {
      success: false,
      gateway: 'sslcommerz',
      error: 'SSLCommerz credentials are not configured. Contact campus authority.',
    };
  }
  const baseUrl = getBaseUrl(environment);
  const tranId = `SSLC-${Date.now()}-${String(invoiceRef || 'INV').replace(/[^A-Za-z0-9_-]/g, '').slice(-16)}`;

  const formBody = new URLSearchParams({
    store_id: String(store_id),
    store_passwd: String(store_passwd),
    total_amount: String(Number(amount).toFixed(2)),
    currency: String(currency || 'BDT').toUpperCase(),
    tran_id: tranId,
    success_url: callbackUrl,
    fail_url: appendQueryParams(callbackUrl, { sslc_result: 'fail' }),
    cancel_url: cancelUrl || appendQueryParams(callbackUrl, { sslc_result: 'cancel' }),
    ipn_url: String(callbackUrl).split('?')[0].replace('/pay/callback', '/pay/webhook'),
    cus_name: String(payerName || 'Student Payer').slice(0, 50),
    cus_email: String(payerEmail || 'payer@student.edu.bd').slice(0, 50),
    cus_add1: 'Campus',
    cus_city: 'Dhaka',
    cus_postcode: '1000',
    cus_country: 'Bangladesh',
    cus_phone: String(payerPhone || '01700000000').slice(0, 20),
    shipping_method: 'NO',
    product_name: 'Institutional Fee',
    product_category: 'Education',
    product_profile: 'non-physical-goods',
  });

  try {
    const res = await fetch(`${baseUrl}/gwprocess/v4/api.php`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: formBody.toString(),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    if (data.status === 'SUCCESS' && data.GatewayPageURL) {
      return {
        success: true,
        gateway: 'sslcommerz',
        sessionKey: data.sessionkey,
        gatewayReference: tranId,
        checkoutUrl: data.GatewayPageURL,
        tranId,
        raw: data,
      };
    }
    return {
      success: false,
      gateway: 'sslcommerz',
      error: data.failedreason || 'SSLCommerz session initiation failed.',
      raw: data,
    };
  } catch (err: any) {
    return { success: false, gateway: 'sslcommerz', error: `SSLCommerz API error: ${err.message}` };
  }
}

export function verifyWebhookSignature(body: Record<string, any> = {}, credentials: any = {}): boolean {
  const verifySign = String(body?.verify_sign || '').trim().toLowerCase();
  const verifyKey = String(body?.verify_key || '').trim();
  const storePasswd = String(credentials?.store_passwd || '');
  if (!verifySign || !verifyKey || !storePasswd) return false;

  const keys = verifyKey.split(',').map((k) => k.trim()).filter(Boolean);
  const hashObj: Record<string, string> = {};
  for (const k of keys) {
    if (body[k] !== undefined && body[k] !== null) {
      hashObj[k] = String(body[k]);
    }
  }
  hashObj.store_passwd = crypto.createHash('md5').update(storePasswd).digest('hex');

  const sortedStr = Object.keys(hashObj)
    .sort()
    .map((k) => `${k}=${hashObj[k]}`)
    .join('&') + '&';

  const computed = crypto.createHash('md5').update(sortedStr).digest('hex').toLowerCase();
  return computed === verifySign;
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', valId, tranId }: any): Promise<any> {
  const { store_id, store_passwd } = credentials || {};
  const baseUrl = getBaseUrl(environment);
  if (!store_id || !store_passwd) {
    return { success: false, gateway: 'sslcommerz', status: 'UNCONFIGURED', error: 'Missing SSLCommerz credentials.' };
  }

  if (valId) {
    const url = `${baseUrl}/validator/api/validationserverAPI.php?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(store_id)}&store_passwd=${encodeURIComponent(store_passwd)}&v=1&format=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const data = await res.json().catch(() => ({}));
    const valid = data.status === 'VALID' || data.status === 'VALIDATED';
    return {
      success: valid,
      gateway: 'sslcommerz',
      status: data.status || 'UNKNOWN',
      transactionId: data.bank_tran_id || data.tran_id || null,
      tranId: data.tran_id || tranId || null,
      amount: data.amount ? Number(data.amount) : null,
      currency: data.currency || 'BDT',
      riskLevel: String(data.risk_level ?? '0'),
      riskTitle: data.risk_title || 'Safe',
      raw: data,
    };
  }

  if (tranId) {
    const url = `${baseUrl}/validator/api/merchantTransIDvalidationAPI.php?tran_id=${encodeURIComponent(tranId)}&store_id=${encodeURIComponent(store_id)}&store_passwd=${encodeURIComponent(store_passwd)}&format=json`;
    const res = await fetch(url, { signal: AbortSignal.timeout(12000) });
    const data = await res.json().catch(() => ({}));
    const rec = Array.isArray(data.element) ? data.element[0] : data;
    const valid = rec && (rec.status === 'VALID' || rec.status === 'VALIDATED');
    return {
      success: Boolean(valid),
      gateway: 'sslcommerz',
      status: rec?.status || data.APIConnect || 'UNKNOWN',
      transactionId: rec?.bank_tran_id || rec?.tran_id || null,
      tranId: rec?.tran_id || tranId,
      amount: rec?.amount ? Number(rec.amount) : null,
      currency: rec?.currency || 'BDT',
      riskLevel: String(rec?.risk_level ?? '0'),
      raw: data,
    };
  }

  return { success: false, gateway: 'sslcommerz', status: 'MISSING_REF', error: 'Missing val_id or tran_id.' };
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', valId, tranId, query = {}, body = {} }: any): Promise<any> {
  const merged = { ...query, ...body };
  if (merged.sslc_result === 'fail' || merged.sslc_result === 'cancel' || merged.status === 'FAILED' || merged.status === 'CANCELLED') {
    return { success: false, gateway: 'sslcommerz', error: `SSLCommerz transaction ${merged.sslc_result || merged.status}.` };
  }

  if (merged.verify_sign && merged.verify_key) {
    if (!verifyWebhookSignature(merged, credentials)) {
      return { success: false, gateway: 'sslcommerz', error: 'Invalid SSLCommerz IPN/callback signature (verify_sign).' };
    }
  }

  const effectiveValId = valId || merged.val_id;
  const effectiveTranId = tranId || merged.tran_id;
  if (!effectiveValId && !effectiveTranId) {
    return { success: false, gateway: 'sslcommerz', error: 'Missing SSLCommerz val_id or tran_id for server validation.' };
  }

  try {
    const result = await checkStatus({ credentials, environment, valId: effectiveValId, tranId: effectiveTranId });
    if (!result.success) {
      return {
        success: false,
        gateway: 'sslcommerz',
        error: `SSLCommerz validation returned status: ${result.status}`,
        raw: result.raw,
      };
    }
    return result;
  } catch (err: any) {
    return { success: false, gateway: 'sslcommerz', error: `SSLCommerz validation failed: ${err.message}` };
  }
}
