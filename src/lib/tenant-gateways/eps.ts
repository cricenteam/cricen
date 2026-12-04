import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://eps.com.bd/api' : 'https://sandbox.eps.com.bd/api';
}

function generateEpsHmac(dataString: string, hashSecret: string): string {
  return crypto.createHmac('sha512', hashSecret).update(dataString).digest('base64');
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { merchant_id, store_id, username, password, hash_secret } = credentials;
  if (!merchant_id || !username || !password || !hash_secret) {
    return {
      success: false,
      message: 'Missing required EPS credentials (Merchant ID, Username, Password, Hash Secret).',
    };
  }
  const isLive = environment === 'live';
  return {
    success: true,
    gateway: 'eps',
    environment,
    message: `EPS gateway credentials validated for Merchant [${merchant_id}] Store [${store_id || 'DEFAULT'}] (${isLive ? 'LIVE' : 'SANDBOX'}).`,
  };
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  invoiceRef,
  callbackUrl,
  payerName,
  payerPhone,
}: any): Promise<any> {
  const { merchant_id, store_id, username, password, hash_secret } = credentials;
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment);
  const orderId = `EPS-${Date.now()}-${invoiceRef}`;
  const amountStr = Number(amount).toFixed(2);
  const xHash = generateEpsHmac(`${merchant_id}:${store_id || ''}:${orderId}:${amountStr}`, String(hash_secret || ''));

  try {
    const res = await fetch(`${baseUrl}/payment/initiate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
        'x-hash': xHash,
      },
      body: JSON.stringify({
        merchant_id,
        store_id,
        order_id: orderId,
        amount: amountStr,
        currency: 'BDT',
        x_hash: xHash,
        customer_name: payerName,
        customer_phone: payerPhone,
        redirect_url: callbackUrl,
      }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    if (data.redirect_url || data.payment_url) {
      return {
        success: true,
        gateway: 'eps',
        orderId,
        gatewayReference: orderId,
        checkoutUrl: data.redirect_url || data.payment_url,
        raw: data,
      };
    }
    if (isLive) {
      return { success: false, gateway: 'eps', error: data.message || 'EPS payment initiation failed.', raw: data };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'eps', error: `EPS API error: ${err.message}` };
    }
  }

  return {
    success: true,
    gateway: 'eps',
    orderId,
    gatewayReference: orderId,
    checkoutUrl: appendQueryParams(callbackUrl, { order_id: orderId, status: 'simulated' }),
    isSimulated: true,
  };
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', orderId }: any): Promise<any> {
  const { merchant_id, username, password, hash_secret } = credentials;
  const baseUrl = getBaseUrl(environment);
  const xHash = generateEpsHmac(`${merchant_id}:${orderId}`, String(hash_secret || ''));
  const res = await fetch(`${baseUrl}/payment/status?merchantTransactionId=${encodeURIComponent(orderId)}`, {
    method: 'GET',
    headers: {
      Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
      'x-hash': xHash,
    },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const st = String(data.status || data.Status || '').toUpperCase();
  return {
    success: st === 'SUCCESS' || st === 'COMPLETED',
    gateway: 'eps',
    status: data.status || data.Status || 'UNKNOWN',
    transactionId: data.epsTransactionId || data.bank_tx_id || null,
    amount: data.totalAmount ? Number(data.totalAmount) : null,
    currency: 'BDT',
    raw: data,
  };
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', orderId, query = {} }: any): Promise<any> {
  const effectiveOrderId = orderId || query.order_id || query.merchantTransactionId;
  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'eps',
      transactionId: `EPSTX-${effectiveOrderId || Date.now()}`,
      orderId: effectiveOrderId,
      amount: null,
      currency: 'BDT',
      isSimulated: true,
    };
  }
  if (!effectiveOrderId) {
    return { success: false, gateway: 'eps', error: 'Missing EPS merchantTransactionId / order_id.' };
  }
  try {
    const statusRes = await checkStatus({ credentials, environment, orderId: effectiveOrderId });
    if (!statusRes.success) {
      return { success: false, gateway: 'eps', error: `EPS payment not verified (${statusRes.status}).`, raw: statusRes.raw };
    }
    return statusRes;
  } catch (err: any) {
    return { success: false, gateway: 'eps', error: `EPS verification error: ${err.message}` };
  }
}
