import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { secret_key } = credentials;
  if (!secret_key) {
    return { success: false, message: 'Missing Stripe Secret Key.' };
  }
  const isLive = environment === 'live';
  if (isLive && !String(secret_key).startsWith('sk_live_')) {
    return { success: false, message: 'Live mode requires Stripe Secret Key starting with sk_live_.' };
  }
  if (!isLive && !String(secret_key).startsWith('sk_test_')) {
    return { success: false, message: 'Sandbox mode requires Stripe Test Secret Key starting with sk_test_.' };
  }

  try {
    const res = await fetch('https://api.stripe.com/v1/balance', {
      headers: { Authorization: `Bearer ${secret_key}` },
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok) {
      return {
        success: true,
        gateway: 'stripe',
        environment,
        message: `Stripe API verified successfully (${isLive ? 'LIVE' : 'TEST'}).`,
      };
    }
    return {
      success: false,
      gateway: 'stripe',
      environment,
      message: `Stripe error: ${data.error?.message || `HTTP ${res.status}`}`,
    };
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'stripe', environment, message: `Stripe live error: ${err.message}` };
    }
    return {
      success: true,
      gateway: 'stripe',
      environment,
      message: `Stripe test credentials formatted (${err.message}).`,
    };
  }
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  currency = 'USD',
  invoiceRef,
  callbackUrl,
  cancelUrl,
  payerEmail,
}: any): Promise<any> {
  const { secret_key, account_id } = credentials;
  const isLive = environment === 'live';
  const curUpper = String(currency || 'USD').toUpperCase();
  const isZeroDecimal = ['JPY', 'KRW', 'VND'].includes(curUpper);
  const unitAmount = isZeroDecimal ? Math.round(Number(amount)) : Math.round(Number(amount) * 100);

  const bodyParams = new URLSearchParams({
    'payment_method_types[0]': 'card',
    mode: 'payment',
    success_url: appendQueryParams(callbackUrl, { session_id: '{CHECKOUT_SESSION_ID}' }).replace('%7BCHECKOUT_SESSION_ID%7D', '{CHECKOUT_SESSION_ID}'),
    cancel_url: cancelUrl || callbackUrl,
    client_reference_id: invoiceRef,
    'line_items[0][price_data][currency]': curUpper.toLowerCase(),
    'line_items[0][price_data][product_data][name]': 'Academic Fee Payment',
    'line_items[0][price_data][unit_amount]': String(unitAmount),
    'line_items[0][quantity]': '1',
  });
  if (payerEmail) bodyParams.append('customer_email', payerEmail);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret_key}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };
  if (account_id) headers['Stripe-Account'] = account_id;

  try {
    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers,
      body: bodyParams.toString(),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.url) {
      return {
        success: true,
        gateway: 'stripe',
        sessionId: data.id,
        gatewayReference: data.id,
        checkoutUrl: data.url,
        raw: data,
      };
    }
    if (isLive) {
      return { success: false, gateway: 'stripe', error: data.error?.message || 'Stripe Checkout session failed.', raw: data };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'stripe', error: `Stripe API error: ${err.message}` };
    }
  }

  const simId = `cs_sim_${Date.now()}`;
  return {
    success: true,
    gateway: 'stripe',
    sessionId: simId,
    gatewayReference: simId,
    checkoutUrl: appendQueryParams(callbackUrl, { session_id: simId, status: 'simulated' }),
    isSimulated: true,
  };
}

export async function checkStatus({ credentials = {}, sessionId }: any): Promise<any> {
  const { secret_key, account_id } = credentials;
  if (!sessionId) return { success: false, gateway: 'stripe', status: 'MISSING_SESSION', error: 'session_id is required.' };
  const headers: Record<string, string> = { Authorization: `Bearer ${secret_key}` };
  if (account_id) headers['Stripe-Account'] = account_id;

  const res = await fetch(`https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`, {
    headers,
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const isPaid = res.ok && data.payment_status === 'paid';
  return {
    success: isPaid,
    gateway: 'stripe',
    status: data.payment_status || data.status || 'UNKNOWN',
    transactionId: data.payment_intent || data.id || null,
    amount: data.amount_total !== undefined ? Number((Number(data.amount_total) / 100).toFixed(2)) : null,
    currency: (data.currency || 'USD').toUpperCase(),
    raw: data,
  };
}

export function verifyWebhookSignature({
  rawBody,
  signatureHeader,
  webhookSecret,
  toleranceSeconds = 300,
}: {
  rawBody: string;
  signatureHeader: string;
  webhookSecret: string;
  toleranceSeconds?: number;
}): boolean {
  if (!rawBody || !signatureHeader || !webhookSecret) return false;
  const parts = Object.fromEntries(
    signatureHeader.split(',').map((p) => {
      const [k, v] = p.split('=');
      return [k?.trim(), v?.trim()];
    })
  );
  if (!parts.t || !parts.v1) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(parts.t));
  if (Number.isNaN(age) || age > toleranceSeconds) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(`${parts.t}.${rawBody}`).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.v1));
  } catch {
    return false;
  }
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', sessionId, query = {} }: any): Promise<any> {
  const effectiveSessionId = sessionId || query.session_id;
  if (environment !== 'live' && (String(effectiveSessionId || '').startsWith('cs_sim_') || query.status === 'simulated')) {
    return {
      success: true,
      gateway: 'stripe',
      transactionId: effectiveSessionId || `STRPTX-${Date.now()}`,
      amount: null,
      currency: 'USD',
      isSimulated: true,
    };
  }
  if (!effectiveSessionId) {
    return { success: false, gateway: 'stripe', error: 'Missing Stripe Checkout session_id.' };
  }
  try {
    const statusRes = await checkStatus({ credentials, sessionId: effectiveSessionId });
    if (!statusRes.success) {
      return { success: false, gateway: 'stripe', error: `Stripe payment status is '${statusRes.status}'.`, raw: statusRes.raw };
    }
    return statusRes;
  } catch (err: any) {
    return { success: false, gateway: 'stripe', error: `Stripe verification error: ${err.message}` };
  }
}
