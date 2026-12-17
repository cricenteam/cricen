import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';
import {
  assertAllowedPaystationCurrency,
  getPaystationConfig,
  initiatePaystationPayment,
  resolveAuthoritativePackagePricing,
  upsertUnpaidPackageOrder,
} from 'src/lib/paystation/gateway';
import {
  activateZeroBalancePackageOrder,
  getCreatorTrialState,
  isTrialPackage,
} from 'src/lib/packages/trialService';

export async function POST(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid creator session required' },
        { status: 401 }
      );
    }

    const creatorId = Number(sessionCreator.id);
    const rate = await checkRateLimit({
      ip: getClientIp(request),
      identifier: String(creatorId),
      action: 'paystation_initiate',
      maxAttempts: 25,
      windowSeconds: 300,
      blockDurationSeconds: 300,
    });
    if (!rate.isAllowed) {
      return NextResponse.json(
        { success: false, error: rate.error || 'Too many payment initiation attempts. Please wait briefly.' },
        { status: 429 }
      );
    }

    const body = await request.json().catch(() => ({}));
    if (body.creatorId && Number(body.creatorId) !== creatorId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    let paymentId = body.paymentId ? Number(body.paymentId) : null;
    let payment: any = null;
    let purchase: any = null;
    let pkg: any = null;
    let creator: any = null;

    if (paymentId) {
      const existingPayRes = await queryDb(
        `SELECT pay.*,
                COALESCE(pay.package_id, pu.package_id) AS resolved_package_id,
                COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS resolved_billing_cycle,
                pu.website_id AS resolved_website_id,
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
                c.city AS creator_city,
                c.country AS creator_country
         FROM payments pay
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
         LEFT JOIN creators c ON pay.creator_id = c.id
         WHERE pay.id = $1 AND pay.creator_id = $2
         LIMIT 1`,
        [paymentId, creatorId]
      );
      if (existingPayRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Payment invoice not found' }, { status: 404 });
      }
      payment = existingPayRes.rows[0];
      if (['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase())) {
        return NextResponse.json({
          success: true,
          alreadyPaid: true,
          paymentId: payment.id,
          redirectUrl: `/creator/${creatorId}/payments/${payment.id}`,
          message: 'This invoice is already paid.',
        });
      }

      creator = {
        id: creatorId,
        name: payment.creator_name,
        email: payment.creator_email,
        phone: payment.creator_phone,
        address: payment.creator_address,
        city: payment.creator_city,
        country: payment.creator_country,
      };
      pkg = {
        id: payment.resolved_package_id,
        name: payment.package_name || 'SaaS Subscription Plan',
        is_trial: Boolean(payment.is_trial),
        trial_days: Number(payment.trial_days || 0),
        bdt_per_month: payment.bdt_per_month,
        usd_per_month: payment.usd_per_month,
        eur_per_month: payment.eur_per_month,
        gbp_per_month: payment.gbp_per_month,
        aud_per_month: payment.aud_per_month,
        cad_per_month: payment.cad_per_month,
      };

      const requestedCurrRaw = body.currency ? String(body.currency).trim() : null;
      const invoiceCurr = String(payment.currency || 'BDT').toUpperCase().trim();
      const targetCurrCheck = await assertAllowedPaystationCurrency(requestedCurrRaw || invoiceCurr);
      if (requestedCurrRaw && targetCurrCheck.currency !== invoiceCurr && payment.resolved_package_id && !pkg.is_trial) {
        let linkedPromo: any = null;
        if (payment.promo_id) {
          const prRes = await queryDb(`SELECT * FROM promos WHERE id = $1 AND is_active = TRUE LIMIT 1`, [Number(payment.promo_id)]);
          linkedPromo = prRes.rows[0] || null;
        }
        const cycleRaw = String(payment.resolved_billing_cycle || payment.billing_cycle || 'monthly').toLowerCase();
        const cycle: 'monthly' | 'yearly' | 'trial' = cycleRaw === 'yearly' ? 'yearly' : 'monthly';
        const repriced = resolveAuthoritativePackagePricing({
          pkg,
          currency: targetCurrCheck.currency,
          billingCycle: cycle,
          promo: linkedPromo,
        });
        const updPay = await queryDb(
          `UPDATE payments
           SET currency = $1,
               base_amount = $2,
               discount_amount = $3,
               amount = $4,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $5 AND creator_id = $6 AND status NOT IN ('successful', 'completed', 'paid')
           RETURNING *`,
          [repriced.currency, repriced.baseAmount, repriced.discountAmount, repriced.totalAmount, payment.id, creatorId]
        );
        if (updPay.rows[0]) {
          payment = { ...payment, ...updPay.rows[0] };
          if (payment.purchase_id) {
            await queryDb(
              `UPDATE purchases
               SET currency = $1, base_amount = $2, discount_amount = $3, total_amount = $4, updated_at = CURRENT_TIMESTAMP
               WHERE id = $5 AND creator_id = $6 AND status NOT IN ('completed', 'refunded', 'cancelled')`,
              [repriced.currency, repriced.baseAmount, repriced.discountAmount, repriced.totalAmount, payment.purchase_id, creatorId]
            ).catch(() => {});
          }
        }
      } else {
        await assertAllowedPaystationCurrency(invoiceCurr);
      }
    } else {
      const packageId = Number(body.packageId);
      const subscriptionId = body.subscriptionId ? Number(body.subscriptionId) : null;
      const websiteId = body.websiteId ? Number(body.websiteId) : null;
      const billingCycle: 'monthly' | 'yearly' | 'trial' =
        String(body.billingCycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly';

      if (!packageId) {
        return NextResponse.json({ success: false, error: 'packageId is required' }, { status: 400 });
      }

      const pkgRes = await queryDb(
        `SELECT * FROM packages WHERE id = $1 AND is_active = TRUE LIMIT 1`,
        [packageId]
      );
      if (pkgRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Subscription package not found or inactive' }, { status: 404 });
      }
      pkg = pkgRes.rows[0];
      const trialPkg = isTrialPackage(pkg);
      if (trialPkg) {
        if (subscriptionId) {
          return NextResponse.json(
            {
              success: false,
              code: 'TRIAL_UPGRADE_ONLY',
              error: 'Free trial packages cannot be renewed or selected when upgrading an existing plan.',
            },
            { status: 403 }
          );
        }
        const trialState = await getCreatorTrialState(creatorId);
        if (!trialState.isEligibleForTrial) {
          return NextResponse.json(
            {
              success: false,
              code: 'TRIAL_ALREADY_USED',
              error: 'Your one-time free trial has already been used. Please upgrade to a paid plan.',
            },
            { status: 403 }
          );
        }
      }

      const creatorRes = await queryDb(
        `SELECT id, name, email, phone, address, city, country FROM creators WHERE id = $1 LIMIT 1`,
        [creatorId]
      );
      if (creatorRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Creator account not found' }, { status: 404 });
      }
      creator = creatorRes.rows[0];

      const effectiveCycle: 'monthly' | 'yearly' | 'trial' = trialPkg ? 'trial' : billingCycle;
      const { currency } = trialPkg
        ? { currency: 'BDT' }
        : await assertAllowedPaystationCurrency(body.currency || 'BDT');
      const rawPricing = resolveAuthoritativePackagePricing({
        pkg,
        currency,
        billingCycle: effectiveCycle,
        promo: null,
      });
      const baseAmount = rawPricing.baseAmount;

      let promoRecord: any = null;
      let discountAmount = 0;
      const rawPromoCode = body.promoCode ? String(body.promoCode).trim().toUpperCase() : null;

      if (rawPromoCode) {
        const promoRes = await queryDb(
          `SELECT * FROM promos WHERE UPPER(code) = UPPER($1) AND is_active = TRUE LIMIT 1`,
          [rawPromoCode]
        );
        if (promoRes.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Invalid or disabled promo code.' }, { status: 400 });
        }
        const promo = promoRes.rows[0];
        const now = new Date();
        const isNotExpired = !promo.ending_date || new Date(promo.ending_date) >= now;
        const isStarted = !promo.start_date || new Date(promo.start_date) <= now;
        if (!isStarted || !isNotExpired) {
          return NextResponse.json({ success: false, error: 'This promo code is not currently valid or has expired.' }, { status: 400 });
        }
        const usageRes = await queryDb(
          `SELECT COUNT(*)::int AS count
           FROM promo_usages pu
           LEFT JOIN payments pay ON pay.id = pu.payment_id
           WHERE pu.promo_id = $1 AND pu.creator_id = $2
             AND (pay.id IS NULL OR LOWER(pay.status) IN ('successful', 'completed', 'paid'))`,
          [promo.id, creatorId]
        );
        const usageCount = Number(usageRes.rows[0]?.count || 0);
        const maxPerCreator = Number(promo.max_uses_per_creator || 1);
        if (usageCount >= maxPerCreator) {
          return NextResponse.json({ success: false, error: 'You have reached the usage limit for this promo code.' }, { status: 400 });
        }
        if (promo.max_total_uses !== null && promo.max_total_uses !== undefined) {
          const totalRes = await queryDb(
            `SELECT COUNT(*)::int AS count
             FROM promo_usages pu
             LEFT JOIN payments pay ON pay.id = pu.payment_id
             WHERE pu.promo_id = $1
               AND (pay.id IS NULL OR LOWER(pay.status) IN ('successful', 'completed', 'paid'))`,
            [promo.id]
          );
          if (Number(totalRes.rows[0]?.count || 0) >= Number(promo.max_total_uses)) {
            return NextResponse.json({ success: false, error: 'This promo code has reached its global redemption limit.' }, { status: 400 });
          }
        }
        promoRecord = promo;
        const pct = Number(promo.discount_percentage || 0);
        discountAmount = Number(((baseAmount * pct) / 100).toFixed(2));
      }

      const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
      if ((finalAmount === 0 || trialPkg) && !body.createOnly) {
        const activated = await activateZeroBalancePackageOrder({
          creatorId,
          packageId,
          subscriptionId,
          websiteId,
          promoId: promoRecord ? Number(promoRecord.id) : null,
          baseAmount,
          discountAmount,
          billingCycle: effectiveCycle,
          notes: trialPkg ? `1-time free trial activated (${pkg.name})` : `Zero-balance package activated (${pkg.name})`,
        });
        return NextResponse.json({
          success: true,
          settled: true,
          activated: true,
          isTrial: trialPkg,
          paymentId: activated.payment.id,
          purchaseId: activated.purchase.id,
          subscriptionId: activated.subscription?.id || null,
          amount: 0,
          currency,
          redirectUrl: `/creator/${creatorId}/subscription`,
          message: trialPkg ? 'Your free trial has been activated!' : 'Your zero-balance subscription has been activated!',
        });
      }

      const upserted = await upsertUnpaidPackageOrder({
        creatorId,
        packageId,
        subscriptionId,
        websiteId,
        billingCycle: effectiveCycle,
        currency,
        baseAmount,
        discountAmount,
        totalAmount: finalAmount,
        promoId: promoRecord ? Number(promoRecord.id) : null,
        paymentMethod: finalAmount === 0 ? 'free' : 'paystation',
        payerEmail: creator.email || null,
        payerPhone: creator.phone || null,
        notes: `Checkout order for ${pkg.name} (${effectiveCycle})`,
      });
      purchase = upserted.purchase;
      payment = upserted.payment;
      paymentId = Number(payment.id);
    }

    const config = getPaystationConfig();

    if (body.createOnly) {
      return NextResponse.json({
        success: true,
        gateway: 'paystation',
        merchantConfigured: config.isConfigured,
        paymentId,
        purchaseId: payment.purchase_id || purchase?.id || null,
        invoiceNo: payment.invoice_no,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status || 'unpaid',
        payment,
      });
    }

    const resolvedAmount = Number(payment.amount ?? 0);
    const isTrialOrder = isTrialPackage(pkg) || String(payment.resolved_billing_cycle || payment.billing_cycle || '').toLowerCase() === 'trial';
    if (!body.createOnly && (resolvedAmount <= 0 || isTrialOrder)) {
      if (isTrialOrder) {
        const trialState = await getCreatorTrialState(creatorId);
        if (!trialState.isEligibleForTrial) {
          return NextResponse.json(
            {
              success: false,
              code: 'TRIAL_ALREADY_USED',
              error: 'Your one-time free trial has already been used. Please upgrade to a paid plan.',
            },
            { status: 403 }
          );
        }
      }
      const resolvedPkgId = Number(payment.resolved_package_id || payment.package_id || pkg?.id || 0);
      const activated = await activateZeroBalancePackageOrder({
        creatorId,
        packageId: resolvedPkgId,
        websiteId: payment.resolved_website_id ? Number(payment.resolved_website_id) : null,
        promoId: payment.promo_id ? Number(payment.promo_id) : null,
        baseAmount: Number(payment.base_amount || 0),
        discountAmount: Number(payment.discount_amount || 0),
        billingCycle: isTrialOrder ? 'trial' : String(payment.resolved_billing_cycle || payment.billing_cycle || 'monthly'),
        notes: isTrialOrder ? `1-time free trial activated (${pkg?.name || 'Plan'})` : `Zero-balance invoice activated (${payment.invoice_no})`,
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
        amount: 0,
        currency: String(payment.currency || 'BDT').toUpperCase(),
        redirectUrl: `/creator/${creatorId}/subscription`,
        message: isTrialOrder ? 'Your free trial has been activated!' : 'Your zero-balance subscription has been activated!',
      });
    }

    if (!config.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_NOT_CONFIGURED',
          merchantConfigured: false,
          paymentId,
          purchaseId: payment.purchase_id || purchase?.id || null,
          supportPath: `/creator/${creatorId}/tickets`,
          error: 'PayStation payment gateway is not configured yet. Please contact the support panel to complete your payment.',
        },
        { status: 503 }
      );
    }

    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'Failed to resolve payment ID' }, { status: 500 });
    }

    const session = await initiatePaystationPayment({
      paymentId,
      purchaseId: payment.purchase_id || purchase?.id || null,
      creatorId,
      packageId: payment.resolved_package_id || payment.package_id || pkg?.id || null,
      amount: Number(payment.amount),
      currency: payment.currency,
      customerName: creator.name,
      customerEmail: creator.email,
      customerPhone: creator.phone,
      customerAddress: creator.address,
      productName: `${pkg.name} SaaS Subscription`,
      request,
    });

    return NextResponse.json({
      success: true,
      gateway: 'paystation',
      paymentId,
      purchaseId: payment.purchase_id || purchase?.id || null,
      gatewayUrl: session.gatewayUrl,
      invoiceNumber: session.invoiceNumber,
      tranId: session.tranId,
      mode: session.mode,
      amount: session.amount,
      currency: session.currency,
    });
  } catch (err: any) {
    const status = err?.code === 'MERCHANT_NOT_CONFIGURED' ? 503 : err?.status || 500;
    return NextResponse.json(
      {
        success: false,
        code: err?.code || undefined,
        merchantConfigured: err?.code === 'MERCHANT_NOT_CONFIGURED' ? false : undefined,
        error: err?.message || 'Failed to initiate PayStation checkout session',
      },
      { status }
    );
  }
}
