import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';
import {
  assertAllowedPaystationCurrency,
  getAllowedPaystationCurrencies,
  getPaystationConfig,
  getPublicMerchantGatewayStatus,
  initiatePaystationPayment,
  resolveAuthoritativeCheckoutPricing,
  resolveAuthoritativePackagePricing,
} from 'src/lib/paystation/gateway';
import { getCreatorTrialState, isTrialPackage, activateZeroBalancePackageOrder } from 'src/lib/packages/trialService';

export async function GET(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const creatorIdParam = searchParams.get('creatorId');
    const paymentIdParam = searchParams.get('id');
    const creatorId = creatorIdParam ? Number(creatorIdParam) : Number(sessionCreator.id);

    if (Number(sessionCreator.id) !== creatorId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    if (paymentIdParam) {
      const singleRes = await queryDb(
        `SELECT pay.id, pay.purchase_id, pay.creator_id, pay.package_id,
            (SELECT sub.id FROM subscriptions sub WHERE sub.payment_id = pay.id OR (pay.purchase_id IS NOT NULL AND sub.purchase_id = pay.purchase_id) LIMIT 1) AS subscription_id,
            pay.promo_id,
            pay.invoice_no, pay.transaction_id, pay.billing_cycle, pay.amount, pay.base_amount, pay.discount_amount,
            pay.currency, pay.payment_method, pay.payment_gateway, pay.payer_email, pay.payer_phone,
            pay.status, pay.payment_date, pay.created_at, pay.updated_at,
            (pay.amount * 100)::bigint AS amount_in_cents,
            COALESCE(pay.package_id, pu.package_id) AS package_id,
            COALESCE(pu.purchase_type, CASE WHEN COALESCE(pay.package_id, pu.package_id) IS NOT NULL THEN 'package' ELSE 'addon' END) AS purchase_type,
            pu.website_id,
            COALESCE(p.name, CASE WHEN pu.purchase_type = 'addon' THEN 'Add-On Credits Pack' END) AS package_name,
            COALESCE(
              (
                SELECT json_agg(
                  json_build_object(
                    'id', pi.id,
                    'item_type', pi.item_type,
                    'package_id', pi.package_id,
                    'addon_package_id', pi.addon_package_id,
                    'quantity', pi.quantity,
                    'unit_price', pi.unit_price,
                    'subtotal', pi.subtotal,
                    'name', COALESCE(pk.name, ap.name),
                    'addon_type', ap.addon_type,
                    'addon_quantity', ap.quantity,
                    'bdt_price', ap.bdt_price,
                    'usd_price', ap.usd_price,
                    'eur_price', ap.eur_price,
                    'gbp_price', ap.gbp_price,
                    'aud_price', ap.aud_price,
                    'cad_price', ap.cad_price
                  ) ORDER BY pi.id ASC
                )
                FROM purchase_items pi
                LEFT JOIN packages pk ON pk.id = pi.package_id
                LEFT JOIN addon_packages ap ON ap.id = pi.addon_package_id
                WHERE pi.purchase_id = pay.purchase_id
              ),
              '[]'::json
            ) AS items,
            p.slug AS package_slug, 
            p.tagline AS package_tagline,
            p.description AS package_description,
            COALESCE(p.is_trial, FALSE) AS is_trial,
            COALESCE(p.trial_days, 0) AS trial_days,
            p.bdt_per_month,
            p.usd_per_month,
            p.eur_per_month,
            p.gbp_per_month,
            p.aud_per_month,
            p.cad_per_month,
            1 AS max_websites,
            COALESCE(p.max_teachers, 0) AS max_teachers,
            COALESCE(p.max_students, 0) AS max_students,
            COALESCE(p.max_admins, 0) AS max_admins,
            COALESCE(p.max_officers, 10) AS max_officers,
            COALESCE(p.max_storage_mb, 5120) AS max_storage_mb,
            COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval,
            pu.period_start,
            pu.period_end,
            c.name AS creator_name,
            c.email AS creator_email,
            c.phone AS creator_phone,
            c.address AS creator_address,
            c.city AS creator_city
         FROM payments pay
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
         LEFT JOIN creators c ON pay.creator_id = c.id
         WHERE pay.id = $1 AND pay.creator_id = $2
         LIMIT 1`,
        [Number(paymentIdParam), creatorId]
      );

      if (singleRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Payment record not found' }, { status: 404 });
      }

      const [psConfig, allowedCurrencies] = [getPaystationConfig(), await getAllowedPaystationCurrencies()];
      return NextResponse.json({
        success: true,
        payment: singleRes.rows[0],
        mode: psConfig.mode,
        merchantConfigured: psConfig.isConfigured,
        allowedCurrencies,
        supportPath: `/creator/${creatorId}/tickets`,
      });
    }

    const listRes = await queryDb(
      `SELECT pay.id, pay.purchase_id, pay.creator_id, pay.package_id,
          (SELECT sub.id FROM subscriptions sub WHERE sub.payment_id = pay.id OR (pay.purchase_id IS NOT NULL AND sub.purchase_id = pay.purchase_id) LIMIT 1) AS subscription_id,
          pay.promo_id,
          pay.invoice_no, pay.transaction_id, pay.billing_cycle, pay.amount, pay.base_amount, pay.discount_amount,
          pay.currency, pay.payment_method, pay.payment_gateway, pay.payer_email, pay.payer_phone,
          pay.status, pay.payment_date, pay.created_at, pay.updated_at,
          COALESCE(pay.package_id, pu.package_id) AS package_id,
          COALESCE(pu.purchase_type, CASE WHEN COALESCE(pay.package_id, pu.package_id) IS NOT NULL THEN 'package' ELSE 'addon' END) AS purchase_type,
          pu.website_id,
          COALESCE(p.name, CASE WHEN pu.purchase_type = 'addon' THEN 'Add-On Credits Pack' END) AS package_name,
          COALESCE(
            (
              SELECT json_agg(
                json_build_object(
                  'id', pi.id,
                  'item_type', pi.item_type,
                  'package_id', pi.package_id,
                  'addon_package_id', pi.addon_package_id,
                  'quantity', pi.quantity,
                  'unit_price', pi.unit_price,
                  'subtotal', pi.subtotal,
                  'name', COALESCE(pk.name, ap.name),
                  'addon_type', ap.addon_type
                ) ORDER BY pi.id ASC
              )
              FROM purchase_items pi
              LEFT JOIN packages pk ON pk.id = pi.package_id
              LEFT JOIN addon_packages ap ON ap.id = pi.addon_package_id
              WHERE pi.purchase_id = pay.purchase_id
            ),
            '[]'::json
          ) AS items,
          p.slug AS package_slug,
          COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval
       FROM payments pay
       LEFT JOIN purchases pu ON pay.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
       WHERE pay.creator_id = $1
       ORDER BY pay.created_at DESC`,
      [creatorId]
    );

    const allowedCurrencies = await getAllowedPaystationCurrencies();
    const gatewayStatus = getPublicMerchantGatewayStatus(allowedCurrencies);
    return NextResponse.json({
      success: true,
      payments: listRes.rows,
      merchantConfigured: gatewayStatus.merchantConfigured,
      mode: gatewayStatus.mode,
      allowedCurrencies,
      supportPath: `/creator/${creatorId}/tickets`,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: error?.status || 500 });
  }
}

export async function handlePaymentsAction(body: any, sessionCreator: any, request: any) {
  if (!sessionCreator?.id) {
    return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
  }
  const action = body.action || 'pay_invoice';
  const creatorId = Number(sessionCreator.id);

  if (body.creatorId && Number(body.creatorId) !== creatorId) {
    return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
  }

  if (action === 'pay_invoice' || action === 'pay' || action === 'initiate_payment') {
    const rate = await checkRateLimit({
      ip: getClientIp(request),
      identifier: String(creatorId),
      action: 'creator_pay_invoice',
      maxAttempts: 25,
      windowSeconds: 300,
      blockDurationSeconds: 300,
    });
    if (!rate.isAllowed) {
      return NextResponse.json({ success: false, error: rate.error || 'Too many payment attempts. Please wait briefly.' }, { status: 429 });
    }

    const paymentId = Number(body.paymentId);
    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'Payment ID is required' }, { status: 400 });
    }

    const payRes = await queryDb(
      `SELECT pay.*, 
          COALESCE(pay.package_id, pu.package_id) AS package_id,
          COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_cycle,
          pu.website_id,
          p.name AS package_name,
          COALESCE(p.is_trial, FALSE) AS is_trial,
          COALESCE(p.trial_days, 0) AS trial_days,
          p.bdt_per_month,
          p.usd_per_month,
          p.eur_per_month,
          p.gbp_per_month,
          p.aud_per_month,
          p.cad_per_month,
          c.name AS creator_name,
          c.email AS creator_email,
          c.phone AS creator_phone,
          c.address AS creator_address,
          c.city AS creator_city
       FROM payments pay
       LEFT JOIN purchases pu ON pay.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
       LEFT JOIN creators c ON pay.creator_id = c.id
       WHERE pay.id = $1 AND pay.creator_id = $2
       LIMIT 1`,
      [paymentId, creatorId]
    );

    const payment = payRes.rows[0];
    if (!payment) {
      return NextResponse.json({ success: false, error: 'Payment invoice not found or unauthorized' }, { status: 404 });
    }

    if (['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase())) {
      return NextResponse.json({
        success: true,
        message: 'This invoice is already paid and completed.',
        payment,
        redirectUrl: `/creator/${creatorId}/payments`,
      });
    }

    const cycleRaw = String(payment.billing_cycle || '').toLowerCase();
    const billingCycleNormalized: 'monthly' | 'yearly' | 'trial' =
      cycleRaw === 'yearly' ? 'yearly' : cycleRaw === 'trial' ? 'trial' : 'monthly';
    const isTrialOrder = isTrialPackage(payment) || billingCycleNormalized === 'trial';
    const invoiceCurrency = String(payment.currency || 'BDT').toUpperCase().trim();
    const requestedCurrRaw = body.currency ? String(body.currency).trim() : null;
    const { currency: targetCurrency } = isTrialOrder
      ? { currency: invoiceCurrency || 'BDT' }
      : await assertAllowedPaystationCurrency(requestedCurrRaw || invoiceCurrency);

    let finalAmount = Number(payment.amount ?? 0);
    let finalCurrency = targetCurrency;

    if (!isTrialOrder && requestedCurrRaw && targetCurrency !== invoiceCurrency) {
      let linkedPromo: any = null;
      if (payment.promo_id) {
        const promoRes = await queryDb(`SELECT * FROM promos WHERE id = $1 AND is_active = TRUE LIMIT 1`, [Number(payment.promo_id)]);
        linkedPromo = promoRes.rows[0] || null;
      }

      let addonSelections: { addon: any; quantity: number }[] = [];
      if (payment.purchase_id) {
        const itemsRes = await queryDb(
          `SELECT pi.id AS item_id, pi.item_type, pi.package_id, pi.addon_package_id, pi.quantity, ap.*
           FROM purchase_items pi
           LEFT JOIN addon_packages ap ON ap.id = pi.addon_package_id
           WHERE pi.purchase_id = $1`,
          [payment.purchase_id]
        ).catch(() => ({ rows: [] }));
        for (const r of itemsRes.rows || []) {
          if (r.item_type === 'addon' && r.addon_package_id && r.name) {
            addonSelections.push({ addon: r, quantity: Number(r.quantity || 1) });
          }
        }
      }

      if (!payment.package_id && addonSelections.length === 0) {
        return NextResponse.json(
          { success: false, error: `Cannot switch currency for non-catalog invoice #${payment.id}.` },
          { status: 400 }
        );
      }

      const repriced = resolveAuthoritativeCheckoutPricing({
        pkg: payment.package_id ? payment : null,
        addons: addonSelections,
        currency: targetCurrency,
        billingCycle: billingCycleNormalized,
        promo: linkedPromo,
      });
      finalAmount = repriced.totalAmount;
      finalCurrency = repriced.currency;

      await queryDb(
        `UPDATE payments
         SET amount = $1, base_amount = $2, discount_amount = $3, currency = $4, updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND creator_id = $6 AND status NOT IN ('successful', 'completed', 'paid')`,
        [repriced.totalAmount, repriced.baseAmount, repriced.discountAmount, repriced.currency, payment.id, creatorId]
      );
      if (payment.purchase_id) {
        await queryDb(
          `UPDATE purchases
           SET total_amount = $1, base_amount = $2, discount_amount = $3, currency = $4, updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND creator_id = $6 AND status != 'completed'`,
          [repriced.totalAmount, repriced.baseAmount, repriced.discountAmount, repriced.currency, payment.purchase_id, creatorId]
        ).catch(() => {});
        if (payment.package_id) {
          await queryDb(
            `UPDATE purchase_items SET unit_price = $1, subtotal = $1 WHERE purchase_id = $2 AND item_type = 'package'`,
            [repriced.packageBase, payment.purchase_id]
          ).catch(() => {});
        }
        for (const aItem of repriced.addonItems) {
          await queryDb(
            `UPDATE purchase_items SET unit_price = $1, subtotal = $2 WHERE purchase_id = $3 AND item_type = 'addon' AND addon_package_id = $4`,
            [aItem.unitPrice, aItem.subtotal, payment.purchase_id, aItem.addonPackageId]
          ).catch(() => {});
        }
      }
    }

    if (finalAmount <= 0 || isTrialOrder) {
      if (isTrialOrder) {
        const trialState = await getCreatorTrialState(creatorId);
        if (!trialState.isEligibleForTrial) {
          return NextResponse.json({
            success: false,
            code: 'TRIAL_ALREADY_USED',
            error: 'Your one-time free trial has already been used. Please upgrade to a paid package.',
          }, { status: 403 });
        }
      }
      const activated = await activateZeroBalancePackageOrder({
        creatorId,
        packageId: Number(payment.package_id),
        websiteId: payment.website_id ? Number(payment.website_id) : null,
        promoId: payment.promo_id ? Number(payment.promo_id) : null,
        baseAmount: Number(payment.base_amount || 0),
        discountAmount: Number(payment.discount_amount || 0),
        billingCycle: isTrialOrder ? 'trial' : String(payment.billing_cycle || 'monthly'),
        notes: isTrialOrder ? `Activated 1-time free trial for ${payment.package_name || 'Plan'}` : `Zero-balance invoice activation (${payment.invoice_no})`,
      });
      await queryDb(
        `UPDATE payments SET status = 'successful', payment_gateway = COALESCE(payment_gateway, 'free'), payment_date = COALESCE(payment_date, CURRENT_TIMESTAMP), updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2`,
        [payment.id, creatorId]
      ).catch(() => {});
      if (payment.purchase_id && Number(payment.purchase_id) !== Number(activated.purchase?.id)) {
        await queryDb(`UPDATE purchases SET status = 'completed', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2`, [payment.purchase_id, creatorId]).catch(() => {});
      }
      return NextResponse.json({
        success: true,
        settled: true,
        activated: true,
        isTrial: isTrialOrder,
        paymentId: activated.payment.id,
        purchaseId: activated.purchase.id,
        subscriptionId: activated.subscription?.id || null,
        redirectUrl: `/creator/${creatorId}/subscription`,
        message: isTrialOrder ? 'Your free trial has been activated!' : 'Your zero-balance subscription has been activated!',
      });
    }

    const psConfig = getPaystationConfig();
    if (!psConfig.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_NOT_CONFIGURED',
          merchantConfigured: false,
          supportPath: `/creator/${creatorId}/tickets`,
          error: 'PayStation payment gateway is not configured yet. Please contact the support panel to complete your payment.',
        },
        { status: 503 }
      );
    }

    const psSession = await initiatePaystationPayment({
      paymentId: payment.id,
      purchaseId: payment.purchase_id,
      creatorId,
      packageId: payment.package_id || null,
      amount: finalAmount,
      currency: finalCurrency,
      customerName: payment.creator_name || 'Creator',
      customerEmail: payment.creator_email || 'creator@cricen.com',
      customerPhone: payment.creator_phone || '01700000000',
      customerAddress: payment.creator_address || 'Dhaka',
      productName: `${payment.package_name || 'SaaS'} Subscription`,
      request,
    });

    return NextResponse.json({
      success: true,
      gateway: 'paystation',
      checkoutUrl: psSession.gatewayUrl,
      gatewayUrl: psSession.gatewayUrl,
      invoiceNumber: psSession.invoiceNumber,
      tranId: psSession.tranId,
      amount: finalAmount,
      currency: finalCurrency,
    });
  }

  if (action === 'confirm_payment' || action === 'complete_payment') {
    return NextResponse.json({
      success: false,
      error: 'Direct payment confirmation is not permitted. Complete checkout through PayStation or contact a developer for manual settlement.',
    }, { status: 403 });
  }

  return NextResponse.json({ success: false, error: `Unknown payments action: ${action}` }, { status: 400 });
}

export async function POST(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    const body = await request.json();
    return await handlePaymentsAction(body, sessionCreator, request);
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: error?.status || 500 });
  }
}

export async function DELETE(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const creatorId = Number(sessionCreator.id);
    const { searchParams } = new URL(request.url);
    let paymentId = Number(searchParams.get('id') || searchParams.get('paymentId'));
    if (!paymentId) {
      const body = await request.json().catch(() => ({}));
      paymentId = Number(body.id || body.paymentId);
    }
    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'Payment ID is required' }, { status: 400 });
    }

    const result = await withTransaction(async (txQuery) => {
      const payRes = await txQuery(
        `SELECT id, purchase_id, status FROM payments WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
        [paymentId, creatorId]
      );
      if (payRes.rows.length === 0) {
        return { status: 404, error: 'Invoice not found' };
      }
      const payRow = payRes.rows[0];
      if (['successful', 'completed', 'paid'].includes(String(payRow.status || '').toLowerCase())) {
        return { status: 403, error: 'Paid invoices cannot be deleted.' };
      }

      if (payRow.purchase_id) {
        const puRes = await txQuery(
          `SELECT id, status FROM purchases WHERE id = $1 AND creator_id = $2 FOR UPDATE`,
          [payRow.purchase_id, creatorId]
        );
        const purchaseRow = puRes.rows[0];
        if (purchaseRow && String(purchaseRow.status || '').toLowerCase() === 'completed') {
          return { status: 403, error: 'Completed purchase invoices cannot be deleted.' };
        }
        const subCheck = await txQuery(
          `SELECT id FROM subscriptions WHERE purchase_id = $1 OR payment_id = $2 LIMIT 1`,
          [payRow.purchase_id, paymentId]
        );
        if (subCheck.rows.length > 0) {
          return { status: 403, error: 'Invoices linked to a subscription cannot be deleted.' };
        }
        await txQuery(`DELETE FROM promo_usages WHERE payment_id = $1 OR purchase_id = $2`, [paymentId, payRow.purchase_id]);
        await txQuery(`DELETE FROM payments WHERE id = $1 AND creator_id = $2`, [paymentId, creatorId]);
        if (purchaseRow) {
          await txQuery(`DELETE FROM purchases WHERE id = $1 AND creator_id = $2`, [payRow.purchase_id, creatorId]);
        }
      } else {
        await txQuery(`DELETE FROM promo_usages WHERE payment_id = $1`, [paymentId]);
        await txQuery(`DELETE FROM payments WHERE id = $1 AND creator_id = $2`, [paymentId, creatorId]);
      }
      return { status: 200 };
    });

    if (result.status !== 200) {
      return NextResponse.json({ success: false, error: result.error }, { status: result.status });
    }

    return NextResponse.json({ success: true, deletedId: paymentId, message: 'Unpaid invoice deleted successfully.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: error?.status || 500 });
  }
}
