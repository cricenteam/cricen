import crypto from 'crypto';
import { isZeroDecimalCurrency } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://api.paddle.com' : 'https://sandbox-api.paddle.com';
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { vendor_id, api_key } = credentials;
  if (!vendor_id || !api_key) {
    return { success: false, message: 'Missing Paddle Vendor / Account ID or API Key.' };
  }
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment);
  try {
    const res = await fetch(`${baseUrl}/transactions?per_page=1`, {
      headers: { Authorization: `Bearer ${api_key}` },
      signal: AbortSignal.timeout(12000),
    });
    if (res.ok) {
      return {
        success: true,
        gateway: 'paddle',
        environment,
        message: `Paddle Billing API v2 verified for Account [${vendor_id}] (${isLive ? 'LIVE' : 'SANDBOX'}).`,
      };
    }
    return {
      success: false,
      gateway: 'paddle',
      environment,
      message: `Paddle rejected credentials (HTTP ${res.status}).`,
    };
  } catch (err: any) {
    return { success: false, gateway: 'paddle', environment, message: `Paddle connection error: ${err.message}` };
  }
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  currency = 'USD',
  invoiceRef,
  callbackUrl,
}: any): Promise<any> {
  const { api_key } = credentials;
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment);
  const curUpper = String(currency || 'USD').toUpperCase();

  const unitMinorAmount = isZeroDecimalCurrency(curUpper)
    ? Math.round(Number(amount))
    : Math.round(Number(amount) * 100);

  try {
    const res = await fetch(`${baseUrl}/transactions`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${api_key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        items: [
          {
            price: {
              description: 'Institutional Fee',
              unit_price: {
                amount: String(unitMinorAmount),
                currency_code: curUpper,
              },
              product: {
                name: 'Tuition / Institutional Fee',
                tax_category: 'standard',
              },
            },
            quantity: 1,
          },
        ],
        custom_data: { invoice_ref: invoiceRef },
      }),
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    if (res.ok && data.data?.id) {
      const checkoutUrl = data.data.checkout?.url;
      if (!checkoutUrl) {
        return {
          success: false,
          gateway: 'paddle',
          error: 'Paddle did not return a hosted checkout URL. Ensure Paddle Checkout domain is configured in your Paddle dashboard.',
          raw: data,
        };
      }
      return {
        success: true,
        gateway: 'paddle',
        transactionId: data.data.id,
        gatewayReference: data.data.id,
        checkoutUrl,
        raw: data,
      };
    }
    return { success: false, gateway: 'paddle', error: data.error?.detail || 'Paddle transaction creation failed.', raw: data };
  } catch (err: any) {
    return { success: false, gateway: 'paddle', error: `Paddle API error: ${err.message}` };
  }
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', transactionId }: any): Promise<any> {
  const { api_key } = credentials;
  const baseUrl = getBaseUrl(environment);
  if (!transactionId) return { success: false, gateway: 'paddle', status: 'MISSING_TXN', error: 'transactionId is required.' };
  const res = await fetch(`${baseUrl}/transactions/${encodeURIComponent(transactionId)}`, {
    headers: { Authorization: `Bearer ${api_key}` },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const st = data.data?.status;
  const completed = res.ok && (st === 'completed' || st === 'paid');
  const rawTotal = data.data?.details?.totals?.grand_total;
  const currencyCode = (data.data?.currency_code || 'USD').toUpperCase();
  const divisor = isZeroDecimalCurrency(currencyCode) ? 1 : 100;
  return {
    success: completed,
    gateway: 'paddle',
    status: st || 'UNKNOWN',
    transactionId: data.data?.id || transactionId,
    amount: rawTotal !== undefined ? Number((Number(rawTotal) / divisor).toFixed(2)) : null,
    currency: currencyCode,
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
    signatureHeader.split(';').map((p) => {
      const [k, v] = p.split('=');
      return [k?.trim(), v?.trim()];
    })
  );
  if (!parts.ts || !parts.h1) return false;
  const age = Math.abs(Math.floor(Date.now() / 1000) - Number(parts.ts));
  if (Number.isNaN(age) || age > toleranceSeconds) return false;
  const expected = crypto.createHmac('sha256', webhookSecret).update(`${parts.ts}:${rawBody}`).digest('hex');
  try {
    return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(parts.h1));
  } catch {
    return false;
  }
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', transactionId, orderId, query = {} }: any): Promise<any> {
  const effectiveTxnId = transactionId || orderId || query.txn_id;
  if (!effectiveTxnId) {
    return { success: false, gateway: 'paddle', error: 'Missing Paddle transaction ID.' };
  }
  try {
    const checked = await checkStatus({ credentials, environment, transactionId: effectiveTxnId });
    if (!checked.success) {
      return { success: false, gateway: 'paddle', error: `Paddle transaction status is '${checked.status}'.`, raw: checked.raw };
    }
    return checked;
  } catch (err: any) {
    return { success: false, gateway: 'paddle', error: `Paddle verification error: ${err.message}` };
  }
}
