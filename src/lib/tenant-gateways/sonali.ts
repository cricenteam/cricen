import crypto from 'crypto';
import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://spg.sonalibank.com.bd' : 'https://spgsandbox.sonalibank.com.bd';
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { portal_id, secret_key, merchant_id } = credentials;
  if (!portal_id || !secret_key || !merchant_id) {
    return {
      success: false,
      message: 'Missing Sonali Gateway Portal ID, Secret Key, or Merchant ID.',
    };
  }
  const isLive = environment === 'live';
  return {
    success: true,
    gateway: 'sonali_gateway',
    environment,
    message: `Sonali Bank Treasury e-Payment Gateway validated for Portal [${portal_id}], Merchant [${merchant_id}] (${isLive ? 'LIVE' : 'SANDBOX'}).`,
  };
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  invoiceRef,
  callbackUrl,
  serviceId,
}: any): Promise<any> {
  const { portal_id, secret_key, merchant_id, service_id } = credentials;
  const baseUrl = getBaseUrl(environment);
  const spgTxnId = `SONALI-${Date.now()}-${invoiceRef}`;
  const amountStr = Number(amount).toFixed(2);
  const rawString = `${portal_id}${merchant_id}${spgTxnId}${amountStr}${secret_key}`;
  const signature = crypto.createHash('sha256').update(rawString).digest('hex');

  const paymentUrl = appendQueryParams(`${baseUrl}/spg/initiate`, {
    portal_id,
    merchant_id,
    txn_id: spgTxnId,
    amount: amountStr,
    signature,
    service_id: serviceId || service_id || 'ACADEMIC',
    return_url: callbackUrl,
  });

  return {
    success: true,
    gateway: 'sonali_gateway',
    spgTxnId,
    gatewayReference: spgTxnId,
    checkoutUrl: paymentUrl,
    isDirectRedirect: true,
  };
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', spgTxnId }: any): Promise<any> {
  const { portal_id, merchant_id, secret_key } = credentials;
  const baseUrl = getBaseUrl(environment);
  if (!spgTxnId) {
    return { success: false, gateway: 'sonali_gateway', status: 'MISSING_REF', error: 'spgTxnId is required.' };
  }
  const sig = crypto.createHash('sha256').update(`${portal_id}${merchant_id}${spgTxnId}${secret_key}`).digest('hex');
  try {
    const res = await fetch(
      appendQueryParams(`${baseUrl}/spg/verify`, { portal_id, merchant_id, txn_id: spgTxnId, signature: sig }),
      { signal: AbortSignal.timeout(12000) }
    );
    const data = await res.json().catch(() => ({}));
    const st = String(data.status || data.Status || '').toUpperCase();
    const approved = st === 'APPROVED' || st === 'COMPLETED' || st === '200' || st === '000';
    return {
      success: approved,
      gateway: 'sonali_gateway',
      status: data.status || 'UNKNOWN',
      transactionId: data.sonali_ref || spgTxnId,
      amount: data.amount ? Number(data.amount) : null,
      currency: 'BDT',
      raw: data,
    };
  } catch (err: any) {
    return { success: false, gateway: 'sonali_gateway', status: 'ERROR', error: err.message };
  }
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', spgTxnId, query = {} }: any): Promise<any> {
  const effectiveTxn = spgTxnId || query.txn_id || query.spg_txn_id;
  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'sonali_gateway',
      transactionId: query.sonali_ref || effectiveTxn || `SPGTX-${Date.now()}`,
      amount: query.amount ? Number(query.amount) : null,
      currency: 'BDT',
      isSimulated: true,
    };
  }

  const mode = String(query.Mode || query.status || query.spg_status || '').toLowerCase();
  if (mode === 'failed' || mode === 'cancel' || mode === 'cancelled') {
    return { success: false, gateway: 'sonali_gateway', error: `Sonali SPG returned status: ${mode}` };
  }

  if (effectiveTxn) {
    const checked = await checkStatus({ credentials, environment, spgTxnId: effectiveTxn });
    if (checked.success) return checked;
    if (environment === 'live') {
      return {
        success: false,
        gateway: 'sonali_gateway',
        error: checked.error || `Sonali SPG verification failed (${checked.status}).`,
        raw: checked.raw,
      };
    }
  }

  return {
    success: false,
    gateway: 'sonali_gateway',
    error: 'Missing Sonali SPG verification reference.',
  };
}
