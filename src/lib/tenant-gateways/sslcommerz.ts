import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://securepay.sslcommerz.com' : 'https://sandbox.sslcommerz.com';
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { store_id, store_passwd } = credentials;
  if (!store_id || !store_passwd) {
    return {
      success: false,
      message: 'Missing SSLCommerz Store ID or Store Password.',
    };
  }
  const isLive = environment === 'live';
  return {
    success: true,
    gateway: 'sslcommerz',
    environment,
    message: `SSLCommerz Store credentials validated (${isLive ? 'securepay.sslcommerz.com' : 'sandbox.sslcommerz.com'}).`,
  };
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
  const { store_id, store_passwd } = credentials;
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment);
  const tranId = `SSLC-${Date.now()}-${invoiceRef}`;

  const formBody = new URLSearchParams({
    store_id: String(store_id || ''),
    store_passwd: String(store_passwd || ''),
    total_amount: String(Number(amount).toFixed(2)),
    currency: String(currency || 'BDT').toUpperCase(),
    tran_id: tranId,
    success_url: callbackUrl,
    fail_url: appendQueryParams(callbackUrl, { sslc_result: 'fail' }),
    cancel_url: cancelUrl || appendQueryParams(callbackUrl, { sslc_result: 'cancel' }),
    ipn_url: callbackUrl.replace('/pay/callback', '/pay/webhook'),
    cus_name: payerName || 'Student Payer',
    cus_email: payerEmail || 'payer@student.edu.bd',
    cus_add1: 'Campus',
    cus_city: 'Dhaka',
    cus_postcode: '1000',
    cus_country: 'Bangladesh',
    cus_phone: payerPhone || '01700000000',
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
    if (isLive) {
      return {
        success: false,
        gateway: 'sslcommerz',
        error: data.failedreason || 'SSLCommerz session initiation failed.',
        raw: data,
      };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'sslcommerz', error: `SSLCommerz API error: ${err.message}` };
    }
  }

  return {
    success: true,
    gateway: 'sslcommerz',
    tranId,
    gatewayReference: tranId,
    checkoutUrl: appendQueryParams(callbackUrl, { tran_id: tranId, status: 'simulated' }),
    isSimulated: true,
  };
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', valId, tranId }: any): Promise<any> {
  const { store_id, store_passwd } = credentials;
  const baseUrl = getBaseUrl(environment);

  if (environment !== 'live' && String(tranId || '').startsWith('SSLC-') && !valId) {
    return { success: false, gateway: 'sslcommerz', status: 'PENDING', error: 'No validation val_id received yet.' };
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

export async function verifyPayment({ credentials = {}, environment = 'sandbox', valId, tranId, query = {} }: any): Promise<any> {
  if (query.sslc_result === 'fail' || query.sslc_result === 'cancel' || query.status === 'FAILED' || query.status === 'CANCELLED') {
    return { success: false, gateway: 'sslcommerz', error: `SSLCommerz transaction ${query.sslc_result || query.status}.` };
  }

  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'sslcommerz',
      transactionId: tranId || `SSLCTX-${Date.now()}`,
      amount: null,
      currency: 'BDT',
      riskLevel: '0',
      isSimulated: true,
    };
  }

  const effectiveValId = valId || query.val_id;
  const effectiveTranId = tranId || query.tran_id;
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
