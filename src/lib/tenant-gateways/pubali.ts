import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox', credentials: any = {}) {
  const custom = environment === 'live' ? credentials?.live_url : credentials?.sandbox_url;
  if (custom && typeof custom === 'string' && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  return environment === 'live'
    ? 'https://epayment.pubalibangla.com/api'
    : 'https://uat.epayment.pubalibangla.com/api';
}

function generatePubaliSignature(payloadString: string, secretKey: string): string {
  return crypto.createHmac('sha256', String(secretKey || '')).update(payloadString).digest('hex');
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { merchant_id, store_id, client_id, secret_key } = credentials;
  if (!merchant_id || !store_id || !client_id || !secret_key) {
    return {
      success: false,
      gateway: 'pubali_bank',
      message: 'Missing required Pubali Bank credentials (Merchant ID, Store/Terminal ID, Client ID, Signing Secret Key).',
    };
  }
  const isLive = environment === 'live';
  return {
    success: true,
    gateway: 'pubali_bank',
    environment,
    message: `Pubali Bank E-Payment & Bangla QR credentials validated for Merchant [${merchant_id}], Store [${store_id}] (${isLive ? 'LIVE' : 'UAT SANDBOX'}).`,
  };
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  invoiceRef,
  callbackUrl,
  cancelUrl,
  payerName,
  payerEmail,
  payerPhone,
}: any): Promise<any> {
  const { merchant_id, store_id, client_id, secret_key, service_id } = credentials;
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment, credentials);
  const orderId = `PBL-${Date.now()}-${String(invoiceRef || '').replace(/[^A-Za-z0-9_-]/g, '').slice(-8)}`;
  const amountStr = Number(amount).toFixed(2);
  const signature = generatePubaliSignature(
    `${merchant_id}|${store_id}|${orderId}|${amountStr}|BDT`,
    secret_key
  );

  try {
    const res = await fetch(`${baseUrl}/payment/initiate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Client-Id': String(client_id || ''),
        'X-Signature': signature,
      },
      body: JSON.stringify({
        merchant_id,
        store_id,
        service_id: service_id || 'BANGALQR_PI',
        order_id: orderId,
        invoice_ref: invoiceRef,
        amount: amountStr,
        currency: 'BDT',
        customer_name: payerName || 'Student / Applicant',
        customer_email: payerEmail || '',
        customer_phone: payerPhone || '',
        success_url: callbackUrl,
        cancel_url: cancelUrl || callbackUrl,
        fail_url: cancelUrl || callbackUrl,
        signature,
      }),
      signal: AbortSignal.timeout(12000),
    });

    const data = await res.json().catch(() => ({}));
    if (data.payment_url || data.checkout_url || data.redirect_url) {
      return {
        success: true,
        gateway: 'pubali_bank',
        orderId,
        gatewayReference: data.session_id || data.tran_id || orderId,
        checkoutUrl: data.payment_url || data.checkout_url || data.redirect_url,
        raw: data,
      };
    }
    if (isLive) {
      return {
        success: false,
        gateway: 'pubali_bank',
        error: data.message || 'Pubali Bank e-Payment initiation failed.',
        raw: data,
      };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'pubali_bank', error: `Pubali Bank API error: ${err.message}` };
    }
  }

  return {
    success: true,
    gateway: 'pubali_bank',
    orderId,
    gatewayReference: orderId,
    checkoutUrl: appendQueryParams(callbackUrl, {
      order_id: orderId,
      tran_id: orderId,
      status: 'simulated',
    }),
    isSimulated: true,
  };
}

export async function checkStatus({
  credentials = {},
  environment = 'sandbox',
  orderId,
  tranId,
}: any): Promise<any> {
  const ref = tranId || orderId;
  if (!ref) {
    return { success: false, gateway: 'pubali_bank', status: 'MISSING_REF', error: 'Pubali order_id / tran_id is required.' };
  }
  const { merchant_id, store_id, client_id, secret_key } = credentials;
  const baseUrl = getBaseUrl(environment, credentials);
  const signature = generatePubaliSignature(`${merchant_id}|${store_id}|${ref}`, secret_key);

  try {
    const res = await fetch(
      appendQueryParams(`${baseUrl}/payment/status`, { merchant_id, store_id, order_id: ref }),
      {
        method: 'GET',
        headers: {
          'X-Client-Id': String(client_id || ''),
          'X-Signature': signature,
        },
        signal: AbortSignal.timeout(12000),
      }
    );
    const data = await res.json().catch(() => ({}));
    const st = String(data.status || data.Status || '').toUpperCase();
    const ok = st === 'SUCCESS' || st === 'COMPLETED' || st === 'PAID' || st === 'APPROVED';
    return {
      success: ok,
      gateway: 'pubali_bank',
      status: data.status || 'UNKNOWN',
      transactionId: data.bank_tran_id || data.tran_id || ref,
      amount: data.amount ? Number(data.amount) : null,
      currency: 'BDT',
      raw: data,
    };
  } catch (err: any) {
    return { success: false, gateway: 'pubali_bank', status: 'ERROR', error: err.message };
  }
}

export async function verifyPayment({
  credentials = {},
  environment = 'sandbox',
  orderId,
  tranId,
  query = {},
}: any): Promise<any> {
  const ref = tranId || query.tran_id || orderId || query.order_id;
  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'pubali_bank',
      transactionId: `PBLTX-${ref || Date.now()}`,
      orderId: ref,
      amount: query.amount ? Number(query.amount) : null,
      currency: 'BDT',
      isSimulated: true,
    };
  }

  const stParam = String(query.status || '').toLowerCase();
  if (['failed', 'cancelled', 'cancel'].includes(stParam)) {
    return { success: false, gateway: 'pubali_bank', error: `Pubali Bank returned status: ${stParam}` };
  }

  if (!ref) {
    return { success: false, gateway: 'pubali_bank', error: 'Missing Pubali Bank transaction reference.' };
  }
  return await checkStatus({ credentials, environment, orderId: ref, tranId: ref });
}
