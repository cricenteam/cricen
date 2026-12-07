import {
  SSLCOMMERZ_STORE_ID,
  SSLCOMMERZ_STORE_PASSWORD,
  SSLCOMMERZ_IS_LIVE,
  SSLCOMMERZ_MODE,
  getBaseUrl,
} from 'src/lib/database/secret';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { notifyCreator, notifyDeveloperAllowed } from 'src/lib/notifications/service';

export function getSslcommerzConfig() {
  const storeId = SSLCOMMERZ_STORE_ID || 'testbox';
  const storePasswd = SSLCOMMERZ_STORE_PASSWORD || 'qwerty';
  const isLive = Boolean(SSLCOMMERZ_IS_LIVE);
  const mode = SSLCOMMERZ_MODE || (isLive ? 'live' : 'sandbox');
  const baseUrl = isLive
    ? 'https://securepay.sslcommerz.com'
    : 'https://sandbox.sslcommerz.com';

  return {
    storeId,
    storePasswd,
    isLive,
    mode,
    baseUrl,
    initUrl: `${baseUrl}/gwprocess/v4/api.php`,
    validateUrl: `${baseUrl}/validator/api/validationserverAPI.php`,
  };
}

export async function extractSslcommerzParams(request: any): Promise<Record<string, string>> {
  const data: Record<string, string> = {};
  try {
    const url = new URL(request.url);
    url.searchParams.forEach((value, key) => {
      data[key] = value;
    });
  } catch {}

  if (request.method === 'GET' || request.method === 'HEAD') {
    return data;
  }

  const contentType = request.headers?.get('content-type') || '';
  if (contentType.includes('application/x-www-form-urlencoded') || contentType.includes('multipart/form-data')) {
    const formData = await request.formData();
    formData.forEach((value: any, key: string) => {
      data[key] = String(value);
    });
    return data;
  }

  const rawText = await request.text().catch(() => '');
  if (!rawText) return data;

  try {
    const parsed = JSON.parse(rawText);
    if (parsed && typeof parsed === 'object') {
      for (const [key, val] of Object.entries(parsed)) {
        if (val !== undefined && val !== null) {
          data[key] = String(val);
        }
      }
    }
  } catch {
    const params = new URLSearchParams(rawText);
    params.forEach((value, key) => {
      data[key] = value;
    });
  }
  return data;
}

export interface SslcommerzInitiateParams {
  purchaseId?: number | string | null;
  paymentId: number | string;
  creatorId: number | string;
  amount: number;
  currency: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  productName?: string;
  request?: any;
}

export async function initiateSslcommerzPayment(params: SslcommerzInitiateParams) {
  const config = getSslcommerzConfig();
  const origin = getBaseUrl(params.request);
  const amountNum = Number(params.amount);

  if (!Number.isFinite(amountNum) || amountNum <= 0) {
    throw new Error('Payable amount must be greater than zero to start an SSLCommerz session.');
  }

  const tranId = `SSL-${params.paymentId}-${Date.now().toString(36).toUpperCase()}`;

  await queryDb(
    `UPDATE payments SET transaction_id = $1, payment_gateway = 'sslcommerz', updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
    [tranId, Number(params.paymentId)]
  );

  const form = new URLSearchParams();
  form.append('store_id', config.storeId);
  form.append('store_passwd', config.storePasswd);
  form.append('total_amount', amountNum.toFixed(2));
  form.append('currency', (params.currency || 'BDT').toUpperCase());
  form.append('tran_id', tranId);
  form.append('success_url', `${origin}/api/payment/sslcommerz/success`);
  form.append('fail_url', `${origin}/api/payment/sslcommerz/fail`);
  form.append('cancel_url', `${origin}/api/payment/sslcommerz/cancel`);
  form.append('ipn_url', `${origin}/api/payment/sslcommerz/ipn`);

  form.append('shipping_method', 'NO');
  form.append('product_name', params.productName || 'SaaS Subscription');
  form.append('product_category', 'Subscription');
  form.append('product_profile', 'non-physical-goods');

  form.append('cus_name', params.customerName || 'Creator');
  form.append('cus_email', params.customerEmail || 'creator@disibin.com');
  form.append('cus_add1', params.customerAddress || 'Dhaka, Bangladesh');
  form.append('cus_city', params.customerCity || 'Dhaka');
  form.append('cus_country', 'Bangladesh');
  form.append('cus_phone', params.customerPhone || '01700000000');

  form.append('value_a', String(params.purchaseId || '0'));
  form.append('value_b', String(params.paymentId));
  form.append('value_c', String(params.creatorId));

  const response = await fetch(config.initUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: form.toString(),
  });

  const data = await response.json().catch(() => ({}));

  if (data.status === 'SUCCESS' && data.GatewayPageURL) {
    await queryDb(
      `UPDATE payments SET gateway_order_id = $1, gateway_response = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
      [data.sessionkey || '', JSON.stringify(data), Number(params.paymentId)]
    );

    return {
      success: true,
      gatewayUrl: data.GatewayPageURL,
      sessionKey: data.sessionkey,
      tranId,
      mode: config.mode,
      raw: data,
    };
  }

  throw new Error(data.failedreason || data.message || 'SSLCommerz initiation failed');
}

export async function validateSslcommerzPayment(valId: string) {
  const config = getSslcommerzConfig();
  const url = `${config.validateUrl}?val_id=${encodeURIComponent(valId)}&store_id=${encodeURIComponent(
    config.storeId
  )}&store_passwd=${encodeURIComponent(config.storePasswd)}&v=1&format=json`;

  const response = await fetch(url, { method: 'GET' });
  const data = await response.json().catch(() => ({}));

  const isValid = data.status === 'VALID' || data.status === 'VALIDATED';

  return {
    isValid,
    status: data.status,
    tranId: data.tran_id,
    amount: Number(data.amount || 0),
    currency: (data.currency || '').toUpperCase(),
    currencyAmount: Number(data.currency_amount || 0),
    currencyType: (data.currency_type || '').toUpperCase(),
    cardType: data.card_type,
    bankTranId: data.bank_tran_id,
    cardIssuer: data.card_issuer,
    cardBrand: data.card_brand,
    raw: data,
  };
}

export async function verifyAndResolveSslcommerzPayment(validation: Awaited<ReturnType<typeof validateSslcommerzPayment>>, hintedPaymentId?: number | null, hintedTranId?: string | null) {
  let paymentRow: any = null;
  if (hintedPaymentId) {
    const res = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [hintedPaymentId]);
    paymentRow = res.rows[0] || null;
  }
  const effectiveTranId = hintedTranId || validation.tranId;
  if (!paymentRow && effectiveTranId) {
    const res = await queryDb(`SELECT * FROM payments WHERE transaction_id = $1 LIMIT 1`, [effectiveTranId]);
    paymentRow = res.rows[0] || null;
  }
  if (!paymentRow) {
    return { matched: false, reason: 'Payment record not found', payment: null };
  }

  if (validation.tranId && paymentRow.transaction_id && validation.tranId !== paymentRow.transaction_id) {
    return { matched: false, reason: 'Transaction ID mismatch', payment: paymentRow };
  }

  const expectedAmount = Number(paymentRow.amount || 0);
  const expectedCurrency = String(paymentRow.currency || 'BDT').toUpperCase();
  const validatedCurrencyMatch =
    (validation.currencyType === expectedCurrency && validation.currencyAmount > 0 && Math.abs(validation.currencyAmount - expectedAmount) <= 1.5) ||
    (validation.currency === expectedCurrency && Math.abs(validation.amount - expectedAmount) <= 1.5) ||
    (expectedCurrency !== 'BDT' && validation.currencyAmount > 0 && Math.abs(validation.currencyAmount - expectedAmount) <= 1.5);

  if (!validatedCurrencyMatch && expectedAmount > 0 && Math.abs(validation.amount - expectedAmount) > 1.5) {
    return { matched: false, reason: 'Validated amount or currency mismatch', payment: paymentRow };
  }

  return { matched: true, reason: '', payment: paymentRow };
}

export async function processSuccessfulPayment({
  paymentId,
  purchaseId,
  tranId,
  valId,
  gatewayResponse,
  processedByDeveloperId,
  paymentMethod = 'sslcommerz',
  manualNotes,
}: {
  paymentId: number;
  purchaseId?: number;
  tranId?: string;
  valId?: string;
  gatewayResponse?: any;
  processedByDeveloperId?: number | null;
  paymentMethod?: string;
  manualNotes?: string;
}) {
  const txResult = await withTransaction(async (txQuery) => {
    const payRes = await txQuery(
      `SELECT pay.*,
              COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS resolved_billing_cycle,
              COALESCE(pay.package_id, pu.package_id) AS resolved_package_id,
              pu.id AS pur_id, pu.status AS pur_status,
              p.name AS package_name
       FROM payments pay
       LEFT JOIN purchases pu ON pay.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
       WHERE pay.id = $1
       FOR UPDATE OF pay`,
      [paymentId]
    );

    if (payRes.rows.length === 0) {
      throw new Error('Payment record not found');
    }

    const payment = payRes.rows[0];
    if (['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase())) {
      return { alreadyProcessed: true, payment };
    }

    const pId = purchaseId || payment.purchase_id || payment.pur_id || null;
    const targetPackageId = payment.resolved_package_id || payment.package_id;
    const billingCycle = payment.resolved_billing_cycle || payment.billing_cycle || 'monthly';
    const isYearly = String(billingCycle).toLowerCase() === 'yearly';
    const durationDays = isYearly ? 365 : 30;
    const payAmount = Number(payment.amount);
    const payCurrency = (payment.currency || 'BDT').toUpperCase();
    const effectiveTranId = tranId || payment.transaction_id || `TXN-${Date.now()}`;
    const resolvedGateway = paymentMethod === 'directpay' ? 'directpay' : (payment.payment_gateway || 'sslcommerz');

    await txQuery(
      `UPDATE payments
       SET status = 'successful',
           transaction_id = COALESCE($1, transaction_id),
           gateway_order_id = COALESCE($2, gateway_order_id),
           gateway_response = COALESCE($3, gateway_response),
           payment_method = $4,
           payment_gateway = $5,
           processed_by_developer_id = $6,
           manual_payment_notes = COALESCE($7, manual_payment_notes),
           payment_date = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8`,
      [
        effectiveTranId,
        valId || null,
        gatewayResponse ? JSON.stringify(gatewayResponse) : null,
        paymentMethod,
        resolvedGateway,
        processedByDeveloperId || null,
        manualNotes || null,
        paymentId,
      ]
    );

    await txQuery(
      `INSERT INTO payment_transactions (
        payment_id, creator_id, transaction_id, amount, currency,
        payment_gateway, payment_method, gateway_transaction_id,
        gateway_order_id, bank_tran_id, card_type, card_brand, card_issuer,
        gateway_response, processed_by_developer_id, manual_payment_notes, status, paid_at
      ) VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8,
        $9, $10, $11, $12, $13,
        $14, $15, $16, 'successful', CURRENT_TIMESTAMP
      )`,
      [
        paymentId,
        payment.creator_id,
        effectiveTranId,
        payAmount,
        payCurrency,
        resolvedGateway,
        paymentMethod,
        effectiveTranId,
        valId || null,
        gatewayResponse?.bank_tran_id || null,
        gatewayResponse?.card_type || null,
        gatewayResponse?.card_brand || null,
        gatewayResponse?.card_issuer || null,
        gatewayResponse ? JSON.stringify(gatewayResponse) : null,
        processedByDeveloperId || null,
        manualNotes || null,
      ]
    );

    let effectivePurchaseId = pId ? Number(pId) : null;
    if (effectivePurchaseId) {
      await txQuery(
        `UPDATE purchases
         SET status = 'completed',
             period_start = CURRENT_TIMESTAMP,
             period_end = CURRENT_TIMESTAMP + ($1 || ' days')::interval,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`,
        [durationDays, effectivePurchaseId]
      );
    } else if (targetPackageId) {
      const puCode = `PUR-${paymentId}-${Date.now().toString().slice(-5)}`;
      const puIns = await txQuery(
        `INSERT INTO purchases (
           creator_id, package_id, promo_id, purchase_code, billing_cycle,
           base_amount, discount_amount, tax_amount, total_amount, currency,
           status, period_start, period_end, notes
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, 0.00, $8, $9,
           'completed', CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + ($10 || ' days')::interval, $11
         ) RETURNING id`,
        [
          payment.creator_id,
          targetPackageId,
          payment.promo_id || null,
          puCode,
          billingCycle,
          Number(payment.base_amount ?? payAmount),
          Number(payment.discount_amount ?? 0),
          payAmount,
          payCurrency,
          durationDays,
          manualNotes || `Package payment (${paymentMethod})`,
        ]
      );
      effectivePurchaseId = Number(puIns.rows[0]?.id || 0) || null;
      if (effectivePurchaseId) {
        await txQuery(`UPDATE payments SET purchase_id = $1 WHERE id = $2`, [effectivePurchaseId, paymentId]);
      }
    }

    let isRenewal = false;
    let affectedSubId: number | null = null;
    if (targetPackageId) {
      const subCheck = await txQuery(
        `SELECT id, current_period_end FROM subscriptions WHERE creator_id = $1 AND package_id = $2 ORDER BY id DESC LIMIT 1`,
        [payment.creator_id, targetPackageId]
      );

      if (subCheck.rows.length > 0) {
        isRenewal = true;
        affectedSubId = Number(subCheck.rows[0].id);
        const updSub = await txQuery(
          `UPDATE subscriptions
           SET status = 'active',
               payment_id = $1,
               purchase_id = COALESCE($2, purchase_id),
               billing_cycle = $3,
               current_period_start = CASE
                 WHEN current_period_end IS NOT NULL AND current_period_end > CURRENT_TIMESTAMP THEN current_period_start
                 ELSE CURRENT_TIMESTAMP
               END,
               current_period_end = GREATEST(COALESCE(current_period_end, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP) + ($4 || ' days')::interval,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5
           RETURNING current_period_end`,
          [paymentId, effectivePurchaseId || null, billingCycle, durationDays, affectedSubId]
        );
        const nextPeriodEnd = updSub.rows[0]?.current_period_end || null;
        if (nextPeriodEnd) {
          await txQuery(
            `UPDATE websites SET subscription_expires_at = $1, updated_at = CURRENT_TIMESTAMP WHERE subscription_id = $2 AND creator_id = $3`,
            [nextPeriodEnd, affectedSubId, payment.creator_id]
          ).catch(() => {});
        }
      } else {
        const subIns = await txQuery(
          `INSERT INTO subscriptions (
            creator_id, package_id, payment_id, purchase_id, status, billing_cycle,
            current_period_start, current_period_end
          ) VALUES ($1, $2, $3, $4, 'active', $5, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP + ($6 || ' days')::interval)
          RETURNING id`,
          [payment.creator_id, targetPackageId, paymentId, effectivePurchaseId || null, billingCycle, durationDays]
        );
        affectedSubId = subIns.rows[0]?.id ? Number(subIns.rows[0].id) : null;
      }
    }

    await txQuery(`DELETE FROM wishlists WHERE creator_id = $1`, [payment.creator_id]).catch(() => {});

    const balRes = await txQuery(
      `SELECT available_balance FROM platform_balances WHERE currency = $1 LIMIT 1 FOR UPDATE`,
      [payCurrency]
    );
    const prevBalance = balRes.rows.length > 0 ? Number(balRes.rows[0].available_balance) : 0;
    const newBalance = prevBalance + payAmount;

    await txQuery(
      `INSERT INTO platform_balances (currency, total_revenue, available_balance, pending_balance, total_withdrawn)
       VALUES ($1, $2, $2, 0.00, 0.00)
       ON CONFLICT (currency) DO UPDATE
       SET total_revenue = platform_balances.total_revenue + EXCLUDED.total_revenue,
           available_balance = platform_balances.available_balance + EXCLUDED.available_balance,
           updated_at = CURRENT_TIMESTAMP`,
      [payCurrency, payAmount]
    );

    await txQuery(
      `INSERT INTO cashflows (
        title, category, flow_type, amount, currency, balance_after,
        reference_type, reference_id, creator_id, developer_id,
        payment_method, metadata
      ) VALUES (
        $1, 'package_sale', 'inflow', $2, $3, $4,
        'payment', $5, $6, $7,
        $8, $9
      )`,
      [
        `Package Sale: ${payment.package_name || 'Plan'} (Invoice #${payment.invoice_no || paymentId})`,
        payAmount,
        payCurrency,
        newBalance,
        paymentId,
        payment.creator_id,
        processedByDeveloperId || null,
        paymentMethod,
        JSON.stringify({
          payment_id: paymentId,
          package_id: targetPackageId,
          billing_cycle: billingCycle,
          tran_id: effectiveTranId,
          val_id: valId,
        }),
      ]
    );

    return {
      alreadyProcessed: false,
      payment,
      payAmount,
      payCurrency,
      effectiveTranId,
      targetPackageId,
      billingCycle,
      durationDays,
      isRenewal,
      affectedSubId,
      effectivePurchaseId,
    };
  });

  if (txResult.alreadyProcessed) {
    return { success: true, message: 'Payment already processed successfully', payment: txResult.payment };
  }

  const {
    payment,
    payAmount,
    payCurrency,
    effectiveTranId,
    targetPackageId,
    billingCycle,
    durationDays,
    isRenewal,
    affectedSubId,
    effectivePurchaseId,
  } = txResult;

  await notifyCreator({
    creatorId: payment.creator_id,
    type: 'payment_completed',
    title: 'Payment Completed',
    message: `Your payment of ${payCurrency} ${payAmount} for ${payment.package_name || 'your plan'} (${effectiveTranId}) succeeded.`,
    link: `/creator/{creatorId}/payments/${paymentId}`,
    referenceType: 'payment',
    referenceId: paymentId,
    metadata: { amount: payAmount, currency: payCurrency, tranId: effectiveTranId },
  });

  if (targetPackageId) {
    await notifyCreator({
      creatorId: payment.creator_id,
      type: isRenewal ? 'subscription_renewed' : 'subscription_started',
      title: isRenewal ? 'Subscription Renewed' : 'Subscription Started',
      message: `Your ${billingCycle} ${payment.package_name || ''} subscription is now active (+${durationDays} days).`,
      link: '/creator/{creatorId}/subscription',
      referenceType: 'subscription',
      referenceId: affectedSubId || effectivePurchaseId || paymentId,
    });

    await notifyDeveloperAllowed({
      moduleSlug: 'subscriptions',
      excludeDeveloperId: processedByDeveloperId || null,
      type: isRenewal ? 'subscription_renewed' : 'subscription_started',
      title: isRenewal ? 'Subscription Renewed' : 'New Subscription Started',
      message: `Creator #${payment.creator_id} ${isRenewal ? 'renewed' : 'started'} ${payment.package_name || 'plan'} (${billingCycle}).`,
      link: affectedSubId ? `/developer/subscriptions/${affectedSubId}` : '/developer/subscriptions',
      referenceType: 'subscription',
      referenceId: affectedSubId || effectivePurchaseId || paymentId,
    });
  }

  await notifyDeveloperAllowed({
    moduleSlug: 'payments',
    excludeDeveloperId: processedByDeveloperId || null,
    type: 'payment_completed',
    title: 'Payment Completed',
    message: `Creator #${payment.creator_id} completed payment of ${payCurrency} ${payAmount} (${paymentMethod}).`,
    link: '/developer/payments',
    referenceType: 'payment',
    referenceId: paymentId,
  });

  return { success: true, message: 'Payment successfully settled, transaction recorded and subscription activated' };
}
