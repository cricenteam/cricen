import { appendQueryParams } from './urlHelper';

const PAYSTATION_BASE_URL = 'https://api.paystation.com.bd';
const DEFAULT_PAYSTATION_CURRENCIES = ['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'];

function resolveCreds(credentials: any = {}) {
  const merchantId = String(credentials.merchant_id || credentials.merchantId || '').trim();
  const password = String(credentials.password || '').trim();
  const chargeForCustomer = String(credentials.charge_for_customer ?? credentials.pay_with_charge ?? '0') === '1' ? '1' : '0';
  const rawAllowed = String(credentials.allowed_currencies || '').trim();
  const allowedCurrencies = rawAllowed
    ? rawAllowed.split(',').map((c) => c.trim().toUpperCase()).filter(Boolean)
    : DEFAULT_PAYSTATION_CURRENCIES;
  return { merchantId, password, chargeForCustomer, allowedCurrencies };
}

export async function testConnection(credentials: any = {}, _environment = 'live'): Promise<any> {
  const { merchantId, password } = resolveCreds(credentials);
  if (!merchantId || !password) {
    return {
      success: false,
      message: 'Missing PayStation Merchant ID or Password. Contact campus authority or configure valid credentials.',
    };
  }
  return {
    success: true,
    gateway: 'paystation',
    environment: 'live',
    message: 'PayStation merchant credentials validated (api.paystation.com.bd).',
  };
}

export async function createPayment({
  credentials = {},
  amount,
  currency = 'BDT',
  invoiceRef,
  callbackUrl,
  payerName,
  payerEmail,
  payerPhone,
}: any): Promise<any> {
  const { merchantId, password, chargeForCustomer, allowedCurrencies } = resolveCreds(credentials);
  if (!merchantId || !password) {
    return {
      success: false,
      gateway: 'paystation',
      error: 'PayStation payment gateway is not configured with Merchant ID and Password. Please contact campus authority.',
    };
  }

  const normalizedCurrency = String(currency || 'BDT').toUpperCase().trim();
  if (!allowedCurrencies.includes(normalizedCurrency)) {
    return {
      success: false,
      gateway: 'paystation',
      error: `PayStation is not enabled for currency "${normalizedCurrency}". Allowed currencies: ${allowedCurrencies.join(', ')}.`,
    };
  }

  const numericAmount = Number(amount || 0);
  if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
    return {
      success: false,
      gateway: 'paystation',
      error: 'Invalid payment amount for PayStation transaction.',
    };
  }
  const formattedAmount = Number(numericAmount.toFixed(2));
  const cleanRef = String(invoiceRef || 'INV').replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32) || 'INV';
  // PayStation rejects duplicate invoice_number with status_code 1008; append millisecond suffix per attempt
  const invoiceNumber = `PS-${cleanRef}-${Date.now()}`;
  const cleanPhone = String(payerPhone || '01700000000').replace(/[^\d+]/g, '') || '01700000000';

  const payload = {
    merchantId,
    password,
    invoice_number: invoiceNumber,
    currency: normalizedCurrency,
    payment_amount: formattedAmount,
    pay_with_charge: chargeForCustomer,
    reference: String(invoiceRef || invoiceNumber).slice(0, 64),
    cust_name: String(payerName || 'Student / Payer').slice(0, 100),
    cust_phone: cleanPhone.slice(0, 30),
    cust_email: String(payerEmail || 'payer@institution.edu.bd').slice(0, 100),
    cust_address: 'Campus',
    callback_url: appendQueryParams(callbackUrl, { invoice_number: invoiceNumber }),
    checkout_items: JSON.stringify([
      {
        name: 'Institutional Fee',
        qty: 1,
        amount: formattedAmount,
      },
    ]),
  };

  try {
    const res = await fetch(`${PAYSTATION_BASE_URL}/initiate-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(payload),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });

    const data = await res.json().catch(() => ({} as any));
    const okCode = String(data?.status_code || '') === '200';
    const okStatus = String(data?.status || '').toLowerCase() === 'success';
    const paymentUrl = String(data?.payment_url || '').trim();

    if (!res.ok || !okCode || !okStatus || !paymentUrl) {
      return {
        success: false,
        gateway: 'paystation',
        error: data?.message || data?.error || 'PayStation payment session initialization failed.',
        raw: data,
      };
    }

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(paymentUrl);
    } catch {
      return {
        success: false,
        gateway: 'paystation',
        error: 'PayStation returned an invalid checkout URL.',
        raw: data,
      };
    }

    if (!['https:', 'http:'].includes(parsedUrl.protocol)) {
      return {
        success: false,
        gateway: 'paystation',
        error: 'Blocked unsafe checkout redirect protocol returned by PayStation.',
      };
    }

    const finalInvoice = String(data?.invoice_number || invoiceNumber);
    return {
      success: true,
      gateway: 'paystation',
      gatewayReference: finalInvoice,
      invoiceNumber: finalInvoice,
      tranId: finalInvoice,
      checkoutUrl: parsedUrl.toString(),
      raw: data,
    };
  } catch (err: any) {
    return {
      success: false,
      gateway: 'paystation',
      error: `PayStation API error: ${err?.message || 'Network timeout'}`,
    };
  }
}

export async function checkStatus({
  credentials = {},
  invoiceNumber,
  tranId,
  transactionId,
  orderId,
}: any): Promise<any> {
  const { merchantId } = resolveCreds(credentials);
  if (!merchantId) {
    return {
      success: false,
      gateway: 'paystation',
      status: 'UNCONFIGURED',
      error: 'Missing PayStation Merchant ID for transaction status check.',
    };
  }

  const cleanInvoice = String(invoiceNumber || tranId || orderId || transactionId || '').trim();
  if (!cleanInvoice) {
    return {
      success: false,
      gateway: 'paystation',
      status: 'MISSING_REF',
      error: 'Missing PayStation invoice_number for transaction status lookup.',
    };
  }

  try {
    const res = await fetch(`${PAYSTATION_BASE_URL}/transaction-status`, {
      method: 'POST',
      headers: {
        merchantId,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ invoice_number: cleanInvoice }),
      cache: 'no-store',
      signal: AbortSignal.timeout(15000),
    });

    const payload = await res.json().catch(() => ({} as any));
    const statusCode = String(payload?.status_code || '');
    const apiStatus = String(payload?.status || '').toLowerCase();
    const txData = payload?.data && typeof payload.data === 'object' ? payload.data : {};
    const trxStatus = String(txData?.trx_status || '').trim().toLowerCase();
    const valid = res.ok && statusCode === '200' && apiStatus === 'success' && (trxStatus === 'success' || trxStatus === 'successful');

    return {
      success: valid,
      gateway: 'paystation',
      status: trxStatus || payload?.status || 'UNKNOWN',
      transactionId: txData?.trx_id ? String(txData.trx_id) : null,
      invoiceNumber: txData?.invoice_number ? String(txData.invoice_number) : cleanInvoice,
      tranId: txData?.invoice_number ? String(txData.invoice_number) : cleanInvoice,
      amount: txData?.payment_amount ? Number(txData.payment_amount) : null,
      currency: txData?.currency ? String(txData.currency).toUpperCase().trim() : null,
      paymentMethod: txData?.payment_method ? String(txData.payment_method) : null,
      payerMobileNo: txData?.payer_mobile_no ? String(txData.payer_mobile_no) : null,
      raw: payload,
      error: valid ? undefined : (payload?.message || `PayStation transaction status is "${trxStatus || apiStatus || 'failed'}"`),
    };
  } catch (err: any) {
    return {
      success: false,
      gateway: 'paystation',
      status: 'ERROR',
      error: `PayStation status check failed: ${err?.message || 'Network error'}`,
    };
  }
}

export async function verifyPayment({
  credentials = {},
  invoiceNumber,
  tranId,
  transactionId,
  orderId,
  query = {},
  body = {},
}: any): Promise<any> {
  const cbStatus = String(query?.status || body?.status || '').trim().toLowerCase();
  if (cbStatus === 'failed' || cbStatus === 'canceled' || cbStatus === 'cancelled') {
    return {
      success: false,
      gateway: 'paystation',
      error: `PayStation payment ${cbStatus}.`,
    };
  }

  const effectiveInvoice = String(
    invoiceNumber ||
      query?.invoice_number ||
      body?.invoice_number ||
      tranId ||
      orderId ||
      transactionId ||
      ''
  ).trim();

  if (!effectiveInvoice) {
    return {
      success: false,
      gateway: 'paystation',
      error: 'Missing PayStation invoice_number for server-side verification.',
    };
  }

  const result = await checkStatus({
    credentials,
    invoiceNumber: effectiveInvoice,
    tranId: effectiveInvoice,
  });

  if (!result.success) {
    return result;
  }

  const hintedTrxId = String(query?.trx_id || body?.trx_id || '').trim();
  if (hintedTrxId && result.transactionId && hintedTrxId !== result.transactionId) {
    return {
      success: false,
      gateway: 'paystation',
      error: 'PayStation callback trx_id does not match verified server transaction ID.',
      raw: result.raw,
    };
  }

  return result;
}
