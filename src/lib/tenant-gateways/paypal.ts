import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://api-m.paypal.com' : 'https://api-m.sandbox.paypal.com';
}

async function getAccessToken(credentials: any, environment = 'sandbox') {
  const { client_id, client_secret } = credentials || {};
  if (!client_id || !client_secret) {
    throw new Error('Missing PayPal Client ID or Client Secret.');
  }
  const baseUrl = getBaseUrl(environment);
  const authHeader = Buffer.from(`${client_id}:${client_secret}`).toString('base64');
  const res = await fetch(`${baseUrl}/v1/oauth2/token`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${authHeader}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, baseUrl };
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { client_id, client_secret } = credentials;
  if (!client_id || !client_secret) {
    return { success: false, message: 'Missing PayPal Client ID or Client Secret.' };
  }
  const isLive = environment === 'live';
  try {
    const { res, data } = await getAccessToken(credentials, environment);
    if (res.ok && data.access_token) {
      return {
        success: true,
        gateway: 'paypal',
        environment,
        message: `PayPal REST API authenticated (${isLive ? 'LIVE' : 'SANDBOX'}).`,
      };
    }
    return {
      success: false,
      gateway: 'paypal',
      environment,
      message: `PayPal auth failed: ${data.error_description || `HTTP ${res.status}`}`,
    };
  } catch (err: any) {
    return { success: false, gateway: 'paypal', environment, message: `PayPal connection error: ${err.message}` };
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
}: any): Promise<any> {
  const isLive = environment === 'live';
  try {
    const { data: tokenData, baseUrl } = await getAccessToken(credentials, environment);
    const accessToken = tokenData?.access_token;
    if (accessToken) {
      const orderRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          intent: 'CAPTURE',
          purchase_units: [
            {
              reference_id: invoiceRef,
              amount: {
                currency_code: String(currency || 'USD').toUpperCase(),
                value: Number(amount).toFixed(2),
              },
              description: 'Institutional Fee Payment',
            },
          ],
          application_context: {
            return_url: callbackUrl,
            cancel_url: cancelUrl || callbackUrl,
            user_action: 'PAY_NOW',
          },
        }),
        signal: AbortSignal.timeout(12000),
      });
      const orderData = await orderRes.json().catch(() => ({}));
      const approveLink = (orderData.links || []).find((l: any) => l.rel === 'approve');
      if (approveLink) {
        return {
          success: true,
          gateway: 'paypal',
          orderId: orderData.id,
          gatewayReference: orderData.id,
          checkoutUrl: approveLink.href,
          raw: orderData,
        };
      }
      return { success: false, gateway: 'paypal', error: orderData.message || 'PayPal order creation failed.', raw: orderData };
    }
    return { success: false, gateway: 'paypal', error: tokenData?.error_description || 'PayPal OAuth token failed.' };
  } catch (err: any) {
    return { success: false, gateway: 'paypal', error: `PayPal API error: ${err.message}` };
  }
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', orderId }: any): Promise<any> {
  if (!orderId) return { success: false, gateway: 'paypal', status: 'MISSING_ORDER', error: 'orderId is required.' };
  const { data: tokenData, baseUrl } = await getAccessToken(credentials, environment);
  if (!tokenData?.access_token) {
    return { success: false, gateway: 'paypal', status: 'AUTH_FAILED', error: 'PayPal auth failed.' };
  }
  const res = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(orderId)}`, {
    headers: { Authorization: `Bearer ${tokenData.access_token}` },
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const captureUnit = data.purchase_units?.[0]?.payments?.captures?.[0];
  const isCompleted = data.status === 'COMPLETED' || captureUnit?.status === 'COMPLETED';
  return {
    success: isCompleted,
    gateway: 'paypal',
    status: data.status || 'UNKNOWN',
    transactionId: captureUnit?.id || data.id || null,
    amount: captureUnit?.amount?.value ? Number(captureUnit.amount.value) : null,
    currency: captureUnit?.amount?.currency_code || 'USD',
    raw: data,
  };
}

export async function capturePayment({ credentials = {}, environment = 'sandbox', orderId, query = {} }: any): Promise<any> {
  const effectiveOrderId = orderId || query.token;
  if (!effectiveOrderId) {
    return { success: false, gateway: 'paypal', error: 'Missing PayPal order token.' };
  }

  try {
    const { data: tokenData, baseUrl } = await getAccessToken(credentials, environment);
    const accessToken = tokenData?.access_token;
    if (!accessToken) {
      return { success: false, gateway: 'paypal', error: 'PayPal OAuth authentication failed.' };
    }

    const captureRes = await fetch(`${baseUrl}/v2/checkout/orders/${encodeURIComponent(effectiveOrderId)}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      signal: AbortSignal.timeout(15000),
    });
    const captureData = await captureRes.json().catch(() => ({}));
    if (captureData.status === 'COMPLETED') {
      const captureUnit = captureData.purchase_units?.[0]?.payments?.captures?.[0];
      return {
        success: true,
        gateway: 'paypal',
        transactionId: captureUnit?.id || captureData.id,
        amount: captureUnit?.amount?.value ? Number(captureUnit.amount.value) : null,
        currency: captureUnit?.amount?.currency_code || 'USD',
        raw: captureData,
      };
    }

    // If order was already captured, inspect order state
    const checked = await checkStatus({ credentials, environment, orderId: effectiveOrderId });
    if (checked.success) return checked;

    return {
      success: false,
      gateway: 'paypal',
      error: captureData.message || 'PayPal order capture was not completed.',
      raw: captureData,
    };
  } catch (err: any) {
    return { success: false, gateway: 'paypal', error: `PayPal capture error: ${err.message}` };
  }
}

export async function verifyWebhookSignature({
  credentials = {},
  environment = 'sandbox',
  headers,
  rawBody,
}: {
  credentials: any;
  environment?: string;
  headers: any;
  rawBody: string;
}): Promise<boolean> {
  const webhookId = String(credentials?.webhook_id || '').trim();
  if (!webhookId || !rawBody || !headers) return false;

  const getHeader = (name: string) =>
    typeof headers.get === 'function' ? headers.get(name) : headers[name] || headers[name.toLowerCase()];

  const transmissionId = getHeader('paypal-transmission-id');
  const transmissionTime = getHeader('paypal-transmission-time');
  const certUrl = getHeader('paypal-cert-url');
  const authAlgo = getHeader('paypal-auth-algo');
  const transmissionSig = getHeader('paypal-transmission-sig');
  if (!transmissionId || !transmissionTime || !certUrl || !authAlgo || !transmissionSig) {
    return false;
  }

  let webhookEvent: any;
  try {
    webhookEvent = JSON.parse(rawBody);
  } catch {
    return false;
  }

  try {
    const { data: tokenData, baseUrl } = await getAccessToken(credentials, environment);
    if (!tokenData?.access_token) return false;
    const res = await fetch(`${baseUrl}/v1/notifications/verify-webhook-signature`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        auth_algo: authAlgo,
        cert_url: certUrl,
        transmission_id: transmissionId,
        transmission_sig: transmissionSig,
        transmission_time: transmissionTime,
        webhook_id: webhookId,
        webhook_event: webhookEvent,
      }),
      signal: AbortSignal.timeout(12000),
    });
    const out = await res.json().catch(() => ({}));
    return res.ok && String(out?.verification_status || '').toUpperCase() === 'SUCCESS';
  } catch {
    return false;
  }
}

export const verifyPayment = capturePayment;
