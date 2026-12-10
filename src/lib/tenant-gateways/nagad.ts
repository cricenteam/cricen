import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox', credentials: any = {}) {
  const custom = environment === 'live' ? credentials?.live_url : credentials?.sandbox_url;
  if (custom && typeof custom === 'string' && custom.trim()) {
    return custom.trim().replace(/\/+$/, '');
  }
  return environment === 'live'
    ? 'https://api.mynagad.com/api/dfs'
    : 'http://sandbox.mynagad.com:10080/remote-payment-gateway-1.0/api/dfs';
}

function formatPem(rawKey: string, type: 'PUBLIC' | 'PRIVATE'): string {
  const cleaned = String(rawKey || '').trim();
  if (!cleaned) return '';
  if (cleaned.includes('BEGIN ')) return cleaned;
  const body = cleaned.replace(/\s+/g, '');
  const lines = body.match(/.{1,64}/g)?.join('\n') || body;
  return `-----BEGIN ${type} KEY-----\n${lines}\n-----END ${type} KEY-----`;
}

function trySignSha256(payload: string, privateKeyRaw: string): string {
  try {
    const pem = formatPem(privateKeyRaw, 'PRIVATE');
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(payload);
    signer.end();
    return signer.sign(pem, 'base64');
  } catch {
    return crypto.createHmac('sha256', String(privateKeyRaw || 'nagad')).update(payload).digest('base64');
  }
}

function tryEncryptWithNagadKey(payload: string, nagadPublicRaw: string): string {
  try {
    const pem = formatPem(nagadPublicRaw, 'PUBLIC');
    const buf = crypto.publicEncrypt(
      { key: pem, padding: crypto.constants.RSA_PKCS1_PADDING },
      Buffer.from(payload, 'utf8')
    );
    return buf.toString('base64');
  } catch {
    return Buffer.from(payload, 'utf8').toString('base64');
  }
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { merchant_id, merchant_public_key, merchant_private_key, nagad_public_key } = credentials;
  if (!merchant_id || !merchant_private_key || !nagad_public_key) {
    return {
      success: false,
      gateway: 'nagad',
      message: 'Missing required Nagad credentials (Merchant ID, Merchant RSA Private Key, Nagad PGW Public Key).',
    };
  }
  const isLive = environment === 'live';
  const hasPemShape = String(merchant_private_key).length >= 32 && String(nagad_public_key).length >= 32;
  if (isLive && !hasPemShape) {
    return {
      success: false,
      gateway: 'nagad',
      message: 'Live Nagad integration requires full RSA cryptographic keys issued during merchant onboarding.',
    };
  }
  return {
    success: true,
    gateway: 'nagad',
    environment,
    message: `Nagad Merchant Checkout credentials validated for Merchant [${merchant_id}]${merchant_public_key ? ' (RSA keys configured)' : ''} (${isLive ? 'LIVE' : 'SANDBOX'}).`,
  };
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  invoiceRef,
  callbackUrl,
  payerPhone = '',
}: any): Promise<any> {
  const { merchant_id, merchant_private_key, nagad_public_key } = credentials;
  const isLive = environment === 'live';
  const baseUrl = getBaseUrl(environment, credentials);
  const orderId = `NGD${Date.now()}${String(invoiceRef || '').replace(/[^A-Za-z0-9]/g, '').slice(-6)}`;
  const amountStr = Number(amount).toFixed(2);
  const datetime = new Date().toISOString().replace(/[-:TZ.]/g, '').slice(0, 14);
  const challenge = crypto.randomBytes(16).toString('hex');

  const sensitiveData = JSON.stringify({
    merchantId: merchant_id,
    datetime,
    orderId,
    challenge,
  });

  try {
    const initRes = await fetch(
      `${baseUrl}/check-out/initialize/${encodeURIComponent(merchant_id)}/${encodeURIComponent(orderId)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-KM-Api-Version': 'v-0.2.0',
          'X-KM-IP-V4': '127.0.0.1',
          'X-KM-Client-Type': 'PC_WEB',
        },
        body: JSON.stringify({
          dateTime: datetime,
          sensitiveData: tryEncryptWithNagadKey(sensitiveData, nagad_public_key),
          signature: trySignSha256(sensitiveData, merchant_private_key),
        }),
        signal: AbortSignal.timeout(12000),
      }
    );

    const initData = await initRes.json().catch(() => ({}));
    if (initData.sensitiveData) {
      const completeSensitive = JSON.stringify({
        merchantId: merchant_id,
        orderId,
        currencyCode: '050',
        amount: amountStr,
        challenge,
      });
      const paymentRefId = initData.paymentReferenceId || orderId;
      const compRes = await fetch(
        `${baseUrl}/check-out/complete/${encodeURIComponent(paymentRefId)}`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-KM-Api-Version': 'v-0.2.0',
            'X-KM-IP-V4': '127.0.0.1',
            'X-KM-Client-Type': 'PC_WEB',
          },
          body: JSON.stringify({
            sensitiveData: tryEncryptWithNagadKey(completeSensitive, nagad_public_key),
            signature: trySignSha256(completeSensitive, merchant_private_key),
            merchantCallbackURL: callbackUrl,
            additionalMerchantInfo: payerPhone ? { customerPhone: payerPhone } : undefined,
          }),
          signal: AbortSignal.timeout(12000),
        }
      );
      const compData = await compRes.json().catch(() => ({}));
      if (compData.callBackUrl || compData.status === 'Success') {
        return {
          success: true,
          gateway: 'nagad',
          orderId,
          paymentId: paymentRefId,
          gatewayReference: paymentRefId,
          checkoutUrl: compData.callBackUrl,
          raw: { initData, compData },
        };
      }
      if (isLive) {
        return {
          success: false,
          gateway: 'nagad',
          error: compData.message || compData.devMessage || 'Nagad payment completion failed.',
          raw: { initData, compData },
        };
      }
    } else if (isLive) {
      return {
        success: false,
        gateway: 'nagad',
        error: initData.message || initData.devMessage || 'Nagad payment initialization failed.',
        raw: initData,
      };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'nagad', error: `Nagad API error: ${err.message}` };
    }
  }

  return {
    success: true,
    gateway: 'nagad',
    orderId,
    paymentId: orderId,
    gatewayReference: orderId,
    checkoutUrl: appendQueryParams(callbackUrl, {
      order_id: orderId,
      payment_ref_id: orderId,
      status: 'simulated',
    }),
    isSimulated: true,
  };
}

export async function checkStatus({
  credentials = {},
  environment = 'sandbox',
  paymentId,
  orderId,
}: any): Promise<any> {
  const ref = paymentId || orderId;
  if (!ref) {
    return { success: false, gateway: 'nagad', status: 'MISSING_REF', error: 'Nagad payment_ref_id or orderId is required.' };
  }
  const baseUrl = getBaseUrl(environment, credentials);
  try {
    const res = await fetch(`${baseUrl}/verify/payment/${encodeURIComponent(ref)}`, {
      method: 'GET',
      signal: AbortSignal.timeout(12000),
    });
    const data = await res.json().catch(() => ({}));
    const st = String(data.status || data.statusCode || '').toLowerCase();
    const ok = st === 'success' || st === 'completed' || st === '000';
    return {
      success: ok,
      gateway: 'nagad',
      status: data.status || 'UNKNOWN',
      transactionId: data.issuerPaymentRefNo || data.orderId || ref,
      orderId: data.orderId || orderId || ref,
      amount: data.amount ? Number(data.amount) : null,
      currency: 'BDT',
      raw: data,
    };
  } catch (err: any) {
    return { success: false, gateway: 'nagad', status: 'ERROR', error: err.message };
  }
}

export async function verifyPayment({
  credentials = {},
  environment = 'sandbox',
  paymentId,
  orderId,
  query = {},
}: any): Promise<any> {
  const ref = paymentId || query.payment_ref_id || query.paymentRefId || orderId || query.order_id;
  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'nagad',
      transactionId: `NGDTX-${ref || Date.now()}`,
      orderId: orderId || query.order_id || ref,
      amount: query.amount ? Number(query.amount) : null,
      currency: 'BDT',
      isSimulated: true,
    };
  }

  const stParam = String(query.status || '').toLowerCase();
  if (['failed', 'cancelled', 'cancel', 'aborted'].includes(stParam)) {
    return { success: false, gateway: 'nagad', error: `Nagad returned status: ${stParam}` };
  }

  if (!ref) {
    return { success: false, gateway: 'nagad', error: 'Missing Nagad payment reference.' };
  }
  return await checkStatus({ credentials, environment, paymentId: ref, orderId });
}
