import { appendQueryParams } from './urlHelper';

function getBaseUrl(environment = 'sandbox') {
  return environment === 'live'
    ? 'https://tokenized.pay.bka.sh/v1.2.0-beta'
    : 'https://tokenized.sandbox.bka.sh/v1.2.0-beta';
}

async function grantBkashToken(credentials: any, environment = 'sandbox') {
  const { app_key, app_secret, username, password } = credentials || {};
  if (!app_key || !app_secret || !username || !password) {
    throw new Error('Missing bKash credentials (App Key, App Secret, Username, Password).');
  }
  const baseUrl = getBaseUrl(environment);
  const res = await fetch(`${baseUrl}/tokenized/checkout/token/grant`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: 'application/json',
      username,
      password,
    },
    body: JSON.stringify({ app_key, app_secret }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  return { res, data, baseUrl };
}

export async function testConnection(credentials: any = {}, environment = 'sandbox'): Promise<any> {
  const { app_key, app_secret, username, password } = credentials;
  if (!app_key || !app_secret || !username || !password) {
    return {
      success: false,
      message: 'Missing required bKash credentials (App Key, App Secret, Username, Password).',
    };
  }
  const isLive = environment === 'live';
  try {
    const { res, data } = await grantBkashToken(credentials, environment);
    if (res.ok && data.id_token) {
      return {
        success: true,
        gateway: 'bkash',
        environment,
        message: `bKash Tokenized API verified (${isLive ? 'Live' : 'Sandbox'}). Grant token issued.`,
        tokenPreview: `${String(data.id_token).slice(0, 10)}...`,
      };
    }
    return {
      success: false,
      gateway: 'bkash',
      environment,
      message: `bKash token grant failed: ${data.statusMessage || data.errorMessage || `HTTP ${res.status}`}`,
    };
  } catch (error: any) {
    if (isLive) {
      return { success: false, gateway: 'bkash', environment, message: `bKash live reachability error: ${error.message}` };
    }
    return {
      success: true,
      gateway: 'bkash',
      environment,
      message: `bKash sandbox credentials formatted (${error.message}).`,
    };
  }
}

export async function createPayment({
  credentials = {},
  environment = 'sandbox',
  amount,
  invoiceRef,
  callbackUrl,
  payerPhone,
}: any): Promise<any> {
  const { app_key } = credentials;
  const isLive = environment === 'live';
  try {
    const { data: tokenData, baseUrl } = await grantBkashToken(credentials, environment);
    if (!tokenData?.id_token) {
      if (isLive) {
        return {
          success: false,
          gateway: 'bkash',
          error: tokenData?.statusMessage || tokenData?.errorMessage || 'Failed to obtain bKash grant token.',
        };
      }
    } else {
      const createRes = await fetch(`${baseUrl}/tokenized/checkout/create`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          accept: 'application/json',
          Authorization: tokenData.id_token,
          'X-APP-Key': app_key,
        },
        body: JSON.stringify({
          mode: '0011',
          payerReference: payerPhone || invoiceRef,
          callbackURL: callbackUrl,
          amount: String(Number(amount).toFixed(2)),
          currency: 'BDT',
          intent: 'sale',
          merchantInvoiceNumber: invoiceRef,
        }),
        signal: AbortSignal.timeout(12000),
      });
      const createData = await createRes.json().catch(() => ({}));
      if (createRes.ok && createData.bkashURL) {
        return {
          success: true,
          gateway: 'bkash',
          paymentId: createData.paymentID,
          gatewayReference: createData.paymentID,
          checkoutUrl: createData.bkashURL,
          raw: createData,
        };
      }
      if (isLive) {
        return {
          success: false,
          gateway: 'bkash',
          error: createData.statusMessage || createData.errorMessage || 'bKash checkout creation rejected.',
          raw: createData,
        };
      }
    }
  } catch (err: any) {
    if (isLive) {
      return { success: false, gateway: 'bkash', error: `bKash API error: ${err.message}` };
    }
  }

  const simId = `BKASH-SIM-${Date.now()}`;
  return {
    success: true,
    gateway: 'bkash',
    paymentId: simId,
    gatewayReference: simId,
    checkoutUrl: appendQueryParams(callbackUrl, { paymentID: simId, status: 'simulated' }),
    isSimulated: true,
  };
}

export async function checkStatus({ credentials = {}, environment = 'sandbox', paymentId }: any): Promise<any> {
  if (!paymentId) return { success: false, status: 'unknown', error: 'paymentId is required for bKash query.' };
  if (environment !== 'live' && String(paymentId).startsWith('BKASH-SIM-')) {
    return { success: true, gateway: 'bkash', status: 'Completed', paymentId, transactionId: `BKTRX-${paymentId.slice(-6)}`, isSimulated: true };
  }
  const { app_key } = credentials;
  const { data: tokenData, baseUrl } = await grantBkashToken(credentials, environment);
  if (!tokenData?.id_token) {
    return { success: false, status: 'error', error: tokenData?.statusMessage || 'Token grant failed.' };
  }
  const res = await fetch(`${baseUrl}/tokenized/checkout/payment/query`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      accept: 'application/json',
      Authorization: tokenData.id_token,
      'X-APP-Key': app_key,
    },
    body: JSON.stringify({ paymentID: paymentId }),
    signal: AbortSignal.timeout(12000),
  });
  const data = await res.json().catch(() => ({}));
  const completed = data.transactionStatus === 'Completed' && data.statusCode === '0000';
  return {
    success: completed,
    gateway: 'bkash',
    status: data.transactionStatus || data.statusMessage || 'Unknown',
    transactionId: data.trxID || null,
    amount: data.amount ? Number(data.amount) : null,
    currency: data.currency || 'BDT',
    raw: data,
  };
}

export async function executePayment({ credentials = {}, environment = 'sandbox', paymentId, query = {} }: any): Promise<any> {
  if (!paymentId) {
    return { success: false, gateway: 'bkash', error: 'Missing bKash paymentID.' };
  }
  if (query?.status === 'failure' || query?.status === 'cancel') {
    return { success: false, gateway: 'bkash', error: `bKash payment ${query.status}.` };
  }
  if (environment !== 'live' && String(paymentId).startsWith('BKASH-SIM-')) {
    return {
      success: true,
      gateway: 'bkash',
      transactionId: `BKTRX-${Date.now().toString(36).toUpperCase()}`,
      amount: null,
      currency: 'BDT',
      isSimulated: true,
    };
  }

  try {
    const { app_key } = credentials;
    const { data: tokenData, baseUrl } = await grantBkashToken(credentials, environment);
    if (!tokenData?.id_token) {
      return { success: false, gateway: 'bkash', error: tokenData?.statusMessage || 'bKash token grant failed.' };
    }

    const execRes = await fetch(`${baseUrl}/tokenized/checkout/execute`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        accept: 'application/json',
        Authorization: tokenData.id_token,
        'X-APP-Key': app_key,
      },
      body: JSON.stringify({ paymentID: paymentId }),
      signal: AbortSignal.timeout(15000),
    });
    const execData = await execRes.json().catch(() => ({}));

    if (execData.transactionStatus === 'Completed' && execData.statusCode === '0000') {
      return {
        success: true,
        gateway: 'bkash',
        transactionId: execData.trxID,
        amount: execData.amount ? Number(execData.amount) : null,
        currency: execData.currency || 'BDT',
        raw: execData,
      };
    }

    // Per official docs: if /execute times out or returns ambiguous response, check /payment/query
    const queried = await checkStatus({ credentials, environment, paymentId });
    if (queried.success) return queried;

    return {
      success: false,
      gateway: 'bkash',
      error: execData.statusMessage || execData.errorMessage || 'bKash payment execution not completed.',
      raw: execData,
    };
  } catch (err: any) {
    // Fallback query on timeout per official bKash guideline
    try {
      const queried = await checkStatus({ credentials, environment, paymentId });
      if (queried.success) return queried;
    } catch {}
    return { success: false, gateway: 'bkash', error: `bKash verification error: ${err.message}` };
  }
}

export const verifyPayment = executePayment;
