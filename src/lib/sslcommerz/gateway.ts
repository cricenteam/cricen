import {
  SSLCOMMERZ_STORE_ID,
  SSLCOMMERZ_STORE_PASSWORD,
  SSLCOMMERZ_IS_LIVE,
  SSLCOMMERZ_MODE,
  getBaseUrl,
} from 'src/lib/database/secret';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { notifyCreator, notifyDeveloperAllowed } from 'src/lib/notifications/service';
import { invalidateSubscriptionModulesCache, invalidateWebsiteModulesCache } from 'src/lib/redis/redisClient';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';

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
  packageId?: number | string | null;
  amount: number;
  currency: string;
  customerName?: string;
  customerEmail?: string;
  customerPhone?: string;
  customerAddress?: string;
  customerCity?: string;
  customerCountry?: string;
  productName?: string;
  request?: any;
}

export async function upsertUnpaidPackageOrder({
  creatorId,
  packageId,
  billingCycle,
  currency,
  baseAmount,
  discountAmount,
  totalAmount,
  promoId = null,
  paymentMethod = 'sslcommerz',
  payerEmail = null,
  payerPhone = null,
  notes,
}: {
  creatorId: number;
  packageId: number;
  billingCycle: 'monthly' | 'yearly';
  currency: string;
  baseAmount: number;
  discountAmount: number;
  totalAmount: number;
  promoId?: number | null;
  paymentMethod?: string;
  payerEmail?: string | null;
  payerPhone?: string | null;
  notes?: string;
}) {
  return await withTransaction(async (txQuery) => {
    const existingPurchaseRes = await txQuery(
      `SELECT id, purchase_code, status
       FROM purchases
       WHERE creator_id = $1
         AND package_id = $2
         AND status NOT IN ('completed', 'refunded')
       ORDER BY id DESC
       LIMIT 1
       FOR UPDATE`,
      [creatorId, packageId]
    );

    let purchase: any = existingPurchaseRes.rows[0] || null;
    let existingPayment: any = null;

    if (purchase) {
      const linkedPayRes = await txQuery(
        `SELECT *
         FROM payments
         WHERE purchase_id = $1
           AND creator_id = $2
           AND status NOT IN ('successful', 'completed', 'paid')
         ORDER BY id DESC
         LIMIT 1
         FOR UPDATE`,
        [purchase.id, creatorId]
      );
      existingPayment = linkedPayRes.rows[0] || null;
    } else {
      const orphanPayRes = await txQuery(
        `SELECT *
         FROM payments
         WHERE creator_id = $1
           AND package_id = $2
           AND purchase_id IS NULL
           AND status NOT IN ('successful', 'completed', 'paid')
         ORDER BY id DESC
         LIMIT 1
         FOR UPDATE`,
        [creatorId, packageId]
      );
      existingPayment = orphanPayRes.rows[0] || null;
    }

    const orderNotes = notes || `Package checkout (${billingCycle})`;

    if (purchase) {
      const updPu = await txQuery(
        `UPDATE purchases
         SET promo_id = $1,
             billing_cycle = $2,
             currency = $3,
             base_amount = $4,
             discount_amount = $5,
             total_amount = $6,
             status = 'pending',
             notes = COALESCE($7, notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $8
         RETURNING *`,
        [promoId, billingCycle, currency, baseAmount, discountAmount, totalAmount, orderNotes, purchase.id]
      );
      purchase = updPu.rows[0];
    } else {
      const purchaseCode = `PUR-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const insPu = await txQuery(
        `INSERT INTO purchases (
           creator_id, package_id, promo_id, purchase_code, billing_cycle,
           currency, base_amount, discount_amount, tax_amount, total_amount,
           status, notes
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, 0.00, $9,
           'pending', $10
         ) RETURNING *`,
        [creatorId, packageId, promoId, purchaseCode, billingCycle, currency, baseAmount, discountAmount, totalAmount, orderNotes]
      );
      purchase = insPu.rows[0];
    }

    let payment: any = null;
    if (existingPayment) {
      const updPay = await txQuery(
        `UPDATE payments
         SET purchase_id = $1,
             package_id = $2,
             promo_id = $3,
             billing_cycle = $4,
             amount = $5,
             base_amount = $6,
             discount_amount = $7,
             currency = $8,
             payment_method = $9,
             payment_gateway = 'sslcommerz',
             payer_email = COALESCE($10, payer_email),
             payer_phone = COALESCE($11, payer_phone),
             status = 'unpaid',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $12
         RETURNING *`,
        [
          purchase.id,
          packageId,
          promoId,
          billingCycle,
          totalAmount,
          baseAmount,
          discountAmount,
          currency,
          paymentMethod,
          payerEmail,
          payerPhone,
          existingPayment.id,
        ]
      );
      payment = updPay.rows[0];
      await txQuery(`DELETE FROM promo_usages WHERE payment_id = $1`, [payment.id]);
    } else {
      const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const initTxId = `TXN-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const insPay = await txQuery(
        `INSERT INTO payments (
           purchase_id, creator_id, package_id, promo_id, billing_cycle,
           invoice_no, transaction_id, amount, base_amount, discount_amount,
           currency, payment_method, payment_gateway, status,
           payer_email, payer_phone
         ) VALUES (
           $1, $2, $3, $4, $5,
           $6, $7, $8, $9, $10,
           $11, $12, 'sslcommerz', 'unpaid',
           $13, $14
         ) RETURNING *`,
        [
          purchase.id,
          creatorId,
          packageId,
          promoId,
          billingCycle,
          invoiceNo,
          initTxId,
          totalAmount,
          baseAmount,
          discountAmount,
          currency,
          paymentMethod,
          payerEmail,
          payerPhone,
        ]
      );
      payment = insPay.rows[0];
    }

    if (promoId) {
      await txQuery(
        `INSERT INTO promo_usages (promo_id, creator_id, payment_id, purchase_id, discount_amount)
         VALUES ($1, $2, $3, $4, $5)`,
        [promoId, creatorId, payment.id, purchase.id, discountAmount]
      );
    }

    return { purchase, payment, overwritten: Boolean(existingPurchaseRes.rows[0]) };
  });
}

export async function initiateSslcommerzPayment(params: SslcommerzInitiateParams) {
  const config = getSslcommerzConfig();
  const origin = getBaseUrl(params.request);
  const amountNum = Number(Number(params.amount).toFixed(2));
  const currencyCode = String(params.currency || 'BDT').toUpperCase();

  if (currencyCode !== 'BDT') {
    throw new Error('Only BDT (Bangladeshi Taka) currency is accepted by the payment gateway.');
  }

  if (!Number.isFinite(amountNum) || amountNum < 10) {
    throw new Error('Minimum payable amount is ৳10.00 BDT for online payment.');
  }

  if (amountNum > 500000) {
    throw new Error('Amount exceeds the single-transaction limit of ৳500,000.00 BDT.');
  }

  const tranId = `SSL-${params.paymentId}-${Date.now().toString(36).toUpperCase()}`;

  await queryDb(
    `UPDATE payments SET transaction_id = $1, payment_gateway = 'sslcommerz', status = 'unpaid', updated_at = CURRENT_TIMESTAMP
     WHERE id = $2 AND status NOT IN ('successful', 'completed', 'paid')`,
    [tranId, Number(params.paymentId)]
  );

  const form = new URLSearchParams();
  form.append('store_id', config.storeId);
  form.append('store_passwd', config.storePasswd);
  form.append('total_amount', amountNum.toFixed(2));
  form.append('currency', 'BDT');
  form.append('tran_id', tranId);
  form.append('success_url', `${origin}/api/payment/sslcommerz/success`);
  form.append('fail_url', `${origin}/api/payment/sslcommerz/fail`);
  form.append('cancel_url', `${origin}/api/payment/sslcommerz/cancel`);
  form.append('ipn_url', `${origin}/api/payment/sslcommerz/ipn`);

  form.append('shipping_method', 'NO');
  form.append('num_of_item', '1');
  form.append('product_name', params.productName || 'SaaS Subscription');
  form.append('product_category', 'Subscription');
  form.append('product_profile', 'non-physical-goods');

  form.append('cus_name', params.customerName || 'Creator');
  form.append('cus_email', params.customerEmail || 'creator@disibin.com');
  form.append('cus_add1', params.customerAddress || 'Dhaka, Bangladesh');
  form.append('cus_city', params.customerCity || 'Dhaka');
  form.append('cus_postcode', '1000');
  form.append('cus_country', params.customerCountry || 'Bangladesh');
  form.append('cus_phone', params.customerPhone || '01700000000');

  form.append('value_a', String(params.purchaseId || '0'));
  form.append('value_b', String(params.paymentId));
  form.append('value_c', String(params.creatorId));
  if (params.packageId) {
    form.append('value_d', String(params.packageId));
  }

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
    const isManualDevPayment =
      Boolean(processedByDeveloperId) ||
      String(paymentMethod || '').toLowerCase().startsWith('manual') ||
      String(paymentMethod || '').toLowerCase() === 'directpay';
    const resolvedGateway = isManualDevPayment
      ? 'manual_payment'
      : (payment.payment_gateway || 'sslcommerz');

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
    let isUpgrade = false;
    let affectedSubId: number | null = null;
    let affectedWebsiteIds: number[] = [];
    if (targetPackageId) {
      const samePkgSub = await txQuery(
        `SELECT id, package_id, current_period_end, website_id FROM subscriptions WHERE creator_id = $1 AND package_id = $2 ORDER BY id DESC LIMIT 1`,
        [payment.creator_id, targetPackageId]
      );

      if (samePkgSub.rows.length > 0) {
        isRenewal = true;
        affectedSubId = Number(samePkgSub.rows[0].id);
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
          const siteUpd = await txQuery(
            `UPDATE websites
             SET subscription_expires_at = $1, status = 'active', is_maintenance_mode = FALSE, updated_at = CURRENT_TIMESTAMP
             WHERE subscription_id = $2 AND creator_id = $3
             RETURNING id`,
            [nextPeriodEnd, affectedSubId, payment.creator_id]
          ).catch(() => ({ rows: [] }));
          affectedWebsiteIds = (siteUpd.rows || []).map((r: any) => Number(r.id)).filter(Boolean);
        }
      } else {
        const anyCreatorSub = await txQuery(
          `SELECT id, package_id, current_period_end, website_id
           FROM subscriptions
           WHERE creator_id = $1
           ORDER BY CASE WHEN status = 'active' THEN 0 ELSE 1 END, id DESC
           LIMIT 1`,
          [payment.creator_id]
        );

        if (anyCreatorSub.rows.length > 0) {
          isUpgrade = true;
          affectedSubId = Number(anyCreatorSub.rows[0].id);
          const updSub = await txQuery(
            `UPDATE subscriptions
             SET package_id = $1,
                 status = 'active',
                 payment_id = $2,
                 purchase_id = COALESCE($3, purchase_id),
                 billing_cycle = $4,
                 current_period_start = CASE
                   WHEN current_period_end IS NOT NULL AND current_period_end > CURRENT_TIMESTAMP THEN current_period_start
                   ELSE CURRENT_TIMESTAMP
                 END,
                 current_period_end = GREATEST(COALESCE(current_period_end, CURRENT_TIMESTAMP), CURRENT_TIMESTAMP) + ($5 || ' days')::interval,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $6
             RETURNING current_period_end`,
            [targetPackageId, paymentId, effectivePurchaseId || null, billingCycle, durationDays, affectedSubId]
          );
          const nextPeriodEnd = updSub.rows[0]?.current_period_end || null;
          if (nextPeriodEnd) {
            const siteUpd = await txQuery(
              `UPDATE websites
               SET subscription_expires_at = $1, status = 'active', is_maintenance_mode = FALSE, updated_at = CURRENT_TIMESTAMP
               WHERE subscription_id = $2 AND creator_id = $3
               RETURNING id`,
              [nextPeriodEnd, affectedSubId, payment.creator_id]
            ).catch(() => ({ rows: [] }));
            affectedWebsiteIds = (siteUpd.rows || []).map((r: any) => Number(r.id)).filter(Boolean);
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
      isUpgrade,
      affectedSubId,
      affectedWebsiteIds,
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
    isUpgrade,
    affectedSubId,
    affectedWebsiteIds,
    effectivePurchaseId,
  } = txResult;

  if (affectedSubId) {
    await invalidateSubscriptionModulesCache(affectedSubId).catch(() => {});
  }
  for (const wid of affectedWebsiteIds || []) {
    await Promise.all([
      invalidateWebsiteModulesCache(wid),
      invalidateWebsiteCache(wid),
    ]).catch(() => {});
  }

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
    const subEventType = isUpgrade ? 'subscription_upgraded' : isRenewal ? 'subscription_renewed' : 'subscription_started';
    const subTitle = isUpgrade ? 'Subscription Package Changed' : isRenewal ? 'Subscription Renewed' : 'Subscription Started';
    const subDesc = isUpgrade
      ? `Your subscription has been switched to ${payment.package_name || 'the new package'} (${billingCycle}, +${durationDays} days).`
      : isRenewal
      ? `Your ${billingCycle} ${payment.package_name || ''} subscription has been extended by +${durationDays} days.`
      : `Your ${billingCycle} ${payment.package_name || ''} subscription is now active (+${durationDays} days).`;

    await notifyCreator({
      creatorId: payment.creator_id,
      type: subEventType,
      title: subTitle,
      message: subDesc,
      link: '/creator/{creatorId}/subscription',
      referenceType: 'subscription',
      referenceId: affectedSubId || effectivePurchaseId || paymentId,
    });

    await notifyDeveloperAllowed({
      moduleSlug: 'subscriptions',
      excludeDeveloperId: processedByDeveloperId || null,
      type: subEventType,
      title: subTitle,
      message: `Creator #${payment.creator_id} ${isUpgrade ? 'changed package to' : isRenewal ? 'renewed' : 'started'} ${payment.package_name || 'plan'} (${billingCycle}).`,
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
