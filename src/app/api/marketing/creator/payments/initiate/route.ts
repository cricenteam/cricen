import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  assertAllowedPaystationCurrency,
  getPaystationConfig,
  initiatePaystationPayment,
  resolveAuthoritativePackagePricing,
  upsertUnpaidPackageOrder,
} from 'src/lib/paystation/gateway';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';
import {
  activateZeroBalancePackageOrder,
  getCreatorTrialState,
  isTrialPackage,
} from 'src/lib/packages/trialService';

export async function POST(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json({ error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }

    const creatorId = Number(sessionCreator.id);
    const rate = await checkRateLimit({
      ip: getClientIp(request),
      identifier: String(creatorId),
      action: 'creator_payment_initiate',
      maxAttempts: 25,
      windowSeconds: 300,
      blockDurationSeconds: 300,
    });
    if (!rate.isAllowed) {
      return NextResponse.json(
        { error: rate.error || 'Too many payment initiation attempts. Please wait briefly.' },
        { status: 429 }
      );
    }

    const body = await request.json();
    const {
      packageId,
      subscriptionId = null,
      websiteId = null,
      billingCycle = 'monthly',
      currency: requestedCurrency,
      promoCode,
      createOnly = false,
    } = body;

    if (body.creatorId && Number(body.creatorId) !== creatorId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!packageId) {
      return NextResponse.json({ error: 'packageId is required' }, { status: 400 });
    }

    const psConfig = getPaystationConfig();

    const pkgRes = await queryDb(`SELECT * FROM packages WHERE id = $1 AND is_active = TRUE`, [packageId]);
    if (pkgRes.rows.length === 0) {
      return NextResponse.json({ error: 'Selected package not found or inactive.' }, { status: 404 });
    }
    const pkg = pkgRes.rows[0];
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
      `SELECT id, name, email, phone, address, city, country FROM creators WHERE id = $1`,
      [creatorId]
    );
    if (creatorRes.rows.length === 0) {
      return NextResponse.json({ error: 'Creator account not found.' }, { status: 404 });
    }
    const creator = creatorRes.rows[0];

    const normalizedCycle: 'monthly' | 'yearly' | 'trial' = trialPkg
      ? 'trial'
      : String(billingCycle).toLowerCase() === 'yearly'
        ? 'yearly'
        : 'monthly';
    const { currency: finalCurrency } = trialPkg
      ? { currency: 'BDT' }
      : await assertAllowedPaystationCurrency(requestedCurrency || 'BDT');
    const rawPricing = resolveAuthoritativePackagePricing({
      pkg,
      currency: finalCurrency,
      billingCycle: normalizedCycle,
      promo: null,
    });
    const baseAmount = rawPricing.baseAmount;

    let promoRecord: any = null;
    let discountAmount = 0;
    const cleanPromo = promoCode ? String(promoCode).trim().toUpperCase() : null;

    if (cleanPromo) {
      const promoRes = await queryDb(
        `SELECT * FROM promos WHERE UPPER(code) = UPPER($1) AND is_active = TRUE LIMIT 1`,
        [cleanPromo]
      );
      if (promoRes.rows.length === 0) {
        return NextResponse.json({ error: 'Invalid or disabled promo code.' }, { status: 400 });
      }
      const promo = promoRes.rows[0];
      const now = new Date();
      const isNotExpired = !promo.ending_date || new Date(promo.ending_date) >= now;
      const isStarted = !promo.start_date || new Date(promo.start_date) <= now;
      if (!isStarted || !isNotExpired) {
        return NextResponse.json({ error: 'This promo code is not currently valid or has expired.' }, { status: 400 });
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
        return NextResponse.json({ error: 'You have reached the usage limit for this promo code.' }, { status: 400 });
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
          return NextResponse.json({ error: 'This promo code has reached its global usage limit.' }, { status: 400 });
        }
      }
      promoRecord = promo;
      const pct = Number(promo.discount_percentage || 0);
      discountAmount = Number(((baseAmount * pct) / 100).toFixed(2));
    }

    const totalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
    if ((totalAmount === 0 || trialPkg) && !createOnly) {
      const activated = await activateZeroBalancePackageOrder({
        creatorId,
        packageId: Number(packageId),
        subscriptionId: subscriptionId ? Number(subscriptionId) : null,
        websiteId: websiteId ? Number(websiteId) : null,
        promoId: promoRecord ? Number(promoRecord.id) : null,
        baseAmount,
        discountAmount,
        billingCycle: normalizedCycle,
        notes: trialPkg
          ? `1-time free trial activated for ${pkg.name}`
          : `Zero-balance order activated for ${pkg.name}`,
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
        currency: finalCurrency,
        redirectUrl: `/creator/${creatorId}/subscription`,
        message: trialPkg ? 'Free trial activated successfully.' : 'Zero-balance package activated successfully.',
      });
    }

    if (!createOnly && !psConfig.isConfigured) {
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

    const { purchase, payment } = await upsertUnpaidPackageOrder({
      creatorId,
      packageId: Number(packageId),
      subscriptionId: subscriptionId ? Number(subscriptionId) : null,
      websiteId: websiteId ? Number(websiteId) : null,
      billingCycle: normalizedCycle,
      currency: finalCurrency,
      baseAmount,
      discountAmount,
      totalAmount,
      promoId: promoRecord ? Number(promoRecord.id) : null,
      paymentMethod: totalAmount === 0 ? 'free' : 'paystation',
      payerEmail: creator.email || null,
      payerPhone: creator.phone || null,
      notes: `Checkout order for ${pkg.name} (${normalizedCycle})`,
    });

    if (createOnly) {
      return NextResponse.json({
        success: true,
        gateway: totalAmount === 0 ? 'free' : 'paystation',
        zeroBalance: totalAmount === 0,
        isTrial: trialPkg,
        merchantConfigured: psConfig.isConfigured,
        paymentId: payment.id,
        purchaseId: purchase.id,
        invoiceNo: payment.invoice_no,
        amount: totalAmount,
        currency: finalCurrency,
        status: payment.status || 'unpaid',
      });
    }

    const psSession = await initiatePaystationPayment({
      paymentId: payment.id,
      purchaseId: purchase.id,
      creatorId,
      packageId: Number(packageId),
      amount: totalAmount,
      currency: finalCurrency,
      customerName: creator.name,
      customerEmail: creator.email,
      customerPhone: creator.phone,
      customerAddress: creator.address,
      productName: `${pkg.name} (${normalizedCycle}) Plan`,
      request,
    });

    return NextResponse.json({
      success: true,
      gateway: 'paystation',
      gatewayUrl: psSession.gatewayUrl,
      paymentId: payment.id,
      purchaseId: purchase.id,
      invoiceNumber: psSession.invoiceNumber,
      tranId: psSession.tranId,
      amount: totalAmount,
      currency: finalCurrency,
    });
  } catch (err: any) {
    const status = err?.code === 'MERCHANT_NOT_CONFIGURED' ? 503 : err?.status || 500;
    return NextResponse.json(
      {
        code: err?.code || undefined,
        merchantConfigured: err?.code === 'MERCHANT_NOT_CONFIGURED' ? false : undefined,
        error: err?.message || 'Failed to initiate payment checkout',
      },
      { status }
    );
  }
}
