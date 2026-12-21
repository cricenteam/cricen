import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  assertAllowedPaystationCurrency,
  getPaystationConfig,
  initiatePaystationPayment,
  resolveAuthoritativeCheckoutPricing,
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
      packageId: rawPackageId = null,
      addonItems: rawAddonItems = [],
      subscriptionId = null,
      websiteId: rawWebsiteId = null,
      billingCycle = 'monthly',
      currency: requestedCurrency,
      promoCode,
      createOnly = false,
    } = body;

    if (body.creatorId && Number(body.creatorId) !== creatorId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    const packageId = rawPackageId ? Number(rawPackageId) : null;
    const targetSubId = subscriptionId ? Number(subscriptionId) : null;
    let websiteId = rawWebsiteId ? Number(rawWebsiteId) : null;
    const normalizedAddonReq: { addonPackageId: number; quantity: number }[] = Array.isArray(rawAddonItems)
      ? rawAddonItems
          .map((it: any) => ({
            addonPackageId: Number(it?.addonPackageId ?? it?.id ?? 0),
            quantity: Math.max(1, parseInt(String(it?.quantity ?? 1), 10) || 1),
          }))
          .filter((it: any) => Number.isFinite(it.addonPackageId) && it.addonPackageId > 0)
      : [];

    if (!packageId && normalizedAddonReq.length === 0) {
      return NextResponse.json({ error: 'packageId or addonItems is required' }, { status: 400 });
    }

    const psConfig = getPaystationConfig();

    if (targetSubId) {
      const subCheck = await queryDb(
        `SELECT s.id, COALESCE(s.website_id, (SELECT w.id FROM websites w WHERE w.subscription_id = s.id ORDER BY w.id DESC LIMIT 1)) AS resolved_website_id
         FROM subscriptions s WHERE s.id = $1 AND s.creator_id = $2 LIMIT 1`,
        [targetSubId, creatorId]
      );
      if (subCheck.rows.length === 0) {
        return NextResponse.json({ error: 'Selected subscription was not found on your creator account.' }, { status: 404 });
      }
      if (!websiteId && subCheck.rows[0].resolved_website_id) {
        websiteId = Number(subCheck.rows[0].resolved_website_id);
      }
    } else if (!packageId && normalizedAddonReq.length > 0) {
      return NextResponse.json({ error: 'subscriptionId is required when purchasing standalone add-ons.' }, { status: 400 });
    }

    if (websiteId) {
      const siteCheck = await queryDb(
        `SELECT id FROM websites WHERE id = $1 AND creator_id = $2 LIMIT 1`,
        [websiteId, creatorId]
      );
      if (siteCheck.rows.length === 0) {
        return NextResponse.json({ error: 'Selected website was not found on your creator account.' }, { status: 404 });
      }
    }

    let pkg: any = null;
    let trialPkg = false;
    if (packageId) {
      const pkgRes = await queryDb(`SELECT * FROM packages WHERE id = $1 AND is_active = TRUE`, [packageId]);
      if (pkgRes.rows.length === 0) {
        return NextResponse.json({ error: 'Selected package not found or inactive.' }, { status: 404 });
      }
      pkg = pkgRes.rows[0];
      trialPkg = isTrialPackage(pkg);

      if (trialPkg) {
        if (normalizedAddonReq.length > 0) {
          return NextResponse.json(
            {
              success: false,
              error: 'Free trial packages cannot be bundled with paid add-ons.',
            },
            { status: 400 }
          );
        }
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
    }

    const addonSelections: { addon: any; quantity: number }[] = [];
    if (normalizedAddonReq.length > 0) {
      const ids = Array.from(new Set(normalizedAddonReq.map((x) => x.addonPackageId)));
      const addonRes = await queryDb(
        `SELECT * FROM addon_packages WHERE id = ANY($1::bigint[]) AND is_active = TRUE`,
        [ids]
      );
      const addonMap = new Map<number, any>();
      for (const r of addonRes.rows || []) addonMap.set(Number(r.id), r);
      for (const reqItem of normalizedAddonReq) {
        const found = addonMap.get(reqItem.addonPackageId);
        if (!found) {
          return NextResponse.json(
            { error: `Add-on pack #${reqItem.addonPackageId} is unavailable or inactive.` },
            { status: 404 }
          );
        }
        addonSelections.push({ addon: found, quantity: reqItem.quantity });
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
    const rawPricing = resolveAuthoritativeCheckoutPricing({
      pkg,
      addons: addonSelections,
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
    if ((totalAmount === 0 || trialPkg) && packageId && addonSelections.length === 0 && !createOnly) {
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

    const checkoutItems: any[] = [];
    if (packageId && pkg) {
      checkoutItems.push({
        itemType: 'package',
        packageId,
        addonPackageId: null,
        quantity: 1,
        unitPrice: rawPricing.packageBase,
        subtotal: rawPricing.packageBase,
      });
    }
    for (const aItem of rawPricing.addonItems) {
      checkoutItems.push({
        itemType: 'addon',
        packageId: null,
        addonPackageId: aItem.addonPackageId,
        quantity: aItem.quantity,
        unitPrice: aItem.unitPrice,
        subtotal: aItem.subtotal,
      });
    }
    const addonSummary = addonSelections.map((a) => `${a.quantity}x ${a.addon.name}`).join(', ');
    const orderTitle =
      rawPricing.purchaseType === 'bundle'
        ? `Bundle: ${pkg?.name} + ${addonSummary}`
        : rawPricing.purchaseType === 'addon'
          ? `Add-Ons: ${addonSummary}`
          : `Checkout order for ${pkg?.name} (${normalizedCycle})`;

    const { purchase, payment } = await upsertUnpaidPackageOrder({
      creatorId,
      packageId: packageId || null,
      subscriptionId: subscriptionId ? Number(subscriptionId) : null,
      websiteId: websiteId ? Number(websiteId) : null,
      purchaseType: rawPricing.purchaseType,
      items: checkoutItems,
      billingCycle: normalizedCycle,
      currency: finalCurrency,
      baseAmount,
      discountAmount,
      totalAmount,
      promoId: promoRecord ? Number(promoRecord.id) : null,
      paymentMethod: totalAmount === 0 ? 'free' : 'paystation',
      payerEmail: creator.email || null,
      payerPhone: creator.phone || null,
      notes: orderTitle,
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
      packageId: packageId || null,
      amount: totalAmount,
      currency: finalCurrency,
      customerName: creator.name,
      customerEmail: creator.email,
      customerPhone: creator.phone,
      customerAddress: creator.address,
      productName: orderTitle,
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
