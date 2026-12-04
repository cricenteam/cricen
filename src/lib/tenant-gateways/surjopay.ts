import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live' ? 'https://engine.shurjopayment.com/api' : 'https://sandbox.shurjopayment.com/api';
}

async function getToken(credentials: any, environment = 'sandbox') {
  const { merchant_username, merchant_password } = credentials || {};
  if (!merchant_username || !merchant_password) {
    throw new Error('Missing shurjoPay Merchant Username or Password.');
  }
  const baseUrl = getBaseUrl(environment);
  const res = await fetch(`${baseUrl}/get_token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username: merchant_username, password: merchant_password }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, baseUrl };
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { merchant_username, merchant_password, merchant_prefix } = credentials;
  if (!merchant_username || !merchant_password || !merchant_prefix) {
    return { success: false, message: 'Missing shurjoPay Username, Password, or Merchant Prefix.' };
  }
  const isLive = environment === 'live';
  try {
    const { res, data } = await getToken(credentials, environment);
    if (res.ok && data.token) {
      return {
        success: true,
        gateway: 'surjopay',
        environment,
        message: `shurjoPay authenticated successfully for prefix [${merchant_prefix}] (${isLive ? 'LIVE' : 'SANDBOX'}).`,
      };
    }
    return {
      success: false,
      gateway: 'surjopay',
      environment,
      message: `shurjoPay auth failed: ${data.message || `HTTP ${res.status}`}`,
    };
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'surjopay', environment, message: `shurjoPay connection error: ${err.message}` };
    }
    return {
      success: true,
      gateway: 'surjopay',
      environment,
      message: `shurjoPay sandbox credentials formatted for prefix [${merchant_prefix}].`,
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
  const { merchant_prefix } = credentials;
  const isLive = environment === 'live';
  try {
    const { data: tokenData, baseUrl } = await getToken(credentials, environment);
    const token = tokenData?.token;
    if (token) {
      const spOrderRes = await fetch(`${baseUrl}/secret-pay`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          prefix: merchant_prefix,
          token,
          return_url: callbackUrl,
          cancel_url: cancelUrl || callbackUrl,
          store_id: tokenData.store_id || 1,
          amount: Number(amount).toFixed(2),
          order_id: `${merchant_prefix}-${Date.now()}-${invoiceRef}`,
          currency: String(currency || 'BDT').toUpperCase(),
          customer_name: payerName || 'Student',
          customer_address: 'Campus',
          customer_email: payerEmail || 'payer@student.edu.bd',
          customer_phone: payerPhone || '01700000000',
          customer_city: 'Dhaka',
          customer_post_code: '1000',
          client_ip: '127.0.0.1',
        }),
        signal: AbortSignal.timeout(12000),
      });
      const spOrderData = await spOrderRes.json().catch(() => ({}));
      if (spOrderData.checkout_url) {
        return {
          success: true,
          gateway: 'surjopay',
          orderId: spOrderData.sp_order_id,
          gatewayReference: spOrderData.sp_order_id,
          checkoutUrl: spOrderData.checkout_url,
          raw: spOrderData,
        };
      }
      if (isLive) {
        return {
          success: false,
          gateway: 'surjopay',
          error: spOrderData.message || 'shurjoPay checkout initialization failed.',
          raw: spOrderData,
        };
      }
    } else if (isLive) {
      return { success: false, gateway: 'surjopay', error: tokenData?.message || 'shurjoPay token generation failed.' };
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'surjopay', error: `shurjoPay API error: ${err.message}` };
    }
  }

  const orderId = `${merchant_prefix || 'SP'}-${Date.now()}`;
  return {
    success: true,
    gateway: 'surjopay',
    orderId,
    gatewayReference: orderId,
    checkoutUrl: appendQueryParams(callbackUrl, { sp_order_id: orderId, status: 'simulated' }),
    isSimulated: true,
  };
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', orderId }: any): Promise<any> {
  if (!orderId) return { success: false, gateway: 'surjopay', status: 'MISSING_ORDER_ID', error: 'order_id is required.' };
  const { data: tokenData, baseUrl } = await getToken(credentials, environment);
  if (!tokenData?.token) {
    return { success: false, gateway: 'surjopay', status: 'AUTH_FAILED', error: 'Unable to authenticate with shurjoPay.' };
  }
  const res = await fetch(`${baseUrl}/payment-status`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${tokenData.token}`,
    },
    body: JSON.stringify({ order_id: orderId }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const record = Array.isArray(data) ? data[0] : data;
  const ok = record && (String(record.sp_code) === '1000' || record.sp_message === 'Success' || record.sp_massage === 'Success');
  return {
    success: Boolean(ok),
    gateway: 'surjopay',
    status: record?.sp_message || record?.sp_massage || record?.sp_code || 'UNKNOWN',
    transactionId: record?.bank_trx_id || record?.sp_order_id || null,
    amount: record?.amount ? Number(record.amount) : null,
    currency: record?.currency || 'BDT',
    raw: record,
  };
}

export async function verifyPayment({ credentials = {}, environment = 'sandbox', orderId, query = {} }: any): Promise<any> {
  const effectiveOrderId = orderId || query.sp_order_id || query.order_id;
  if (!effectiveOrderId) {
    return { success: false, gateway: 'surjopay', error: 'Missing shurjoPay order_id for verification.' };
  }
  if (environment !== 'live' && query.status === 'simulated') {
    return {
      success: true,
      gateway: 'surjopay',
      transactionId: `SPTRX-${effectiveOrderId}`,
      amount: null,
      currency: 'BDT',
      isSimulated: true,
    };
  }

  try {
    const { data: tokenData, baseUrl } = await getToken(credentials, environment);
    const token = tokenData?.token;
    if (!token) {
      return { success: false, gateway: 'surjopay', error: 'shurjoPay token authentication failed.' };
    }
    const verifyRes = await fetch(`${baseUrl}/verification`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ order_id: effectiveOrderId }),
      signal: AbortSignal.timeout(12000),
    });
    const verifyData = await verifyRes.json().catch(() => ({}));
    const record = Array.isArray(verifyData) ? verifyData[0] : verifyData;
    if (record && (String(record.sp_code) === '1000' || record.sp_massage === 'Success' || record.sp_message === 'Success')) {
      return {
        success: true,
        gateway: 'surjopay',
        transactionId: record.bank_trx_id || record.sp_order_id,
        amount: record.amount ? Number(record.amount) : null,
        currency: record.currency || 'BDT',
        raw: record,
      };
    }
    return {
      success: false,
      gateway: 'surjopay',
      error: record?.sp_message || record?.sp_massage || 'shurjoPay transaction verification unsuccessful.',
      raw: record,
    };
  } catch (err: any) {
    return { success: false, gateway: 'surjopay', error: `shurjoPay verification error: ${err.message}` };
  }
}
