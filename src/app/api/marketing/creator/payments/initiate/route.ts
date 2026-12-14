import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  getSslcommerzConfig,
  initiateSslcommerzPayment,
  upsertUnpaidPackageOrder,
} from 'src/lib/sslcommerz/gateway';
import { getCreatorSession } from 'src/lib/middleware/creator';

export async function POST(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json({ error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }

    const body = await request.json();
    const creatorId = Number(sessionCreator.id);
    const {
      packageId,
      subscriptionId = null,
      websiteId = null,
      billingCycle = 'monthly',
      promoCode,
      createOnly = false,
    } = body;

    if (body.creatorId && Number(body.creatorId) !== creatorId) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    if (!packageId) {
      return NextResponse.json({ error: 'packageId is required' }, { status: 400 });
    }

    const sslConfig = getSslcommerzConfig();
    if (!createOnly && !sslConfig.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_NOT_CONFIGURED',
          merchantConfigured: false,
          supportPath: `/creator/${creatorId}/tickets`,
          error: 'Online payment merchant gateway is not configured yet. Please contact support panel to complete your payment.',
        },
        { status: 503 }
      );
    }

    const pkgRes = await queryDb(`SELECT * FROM packages WHERE id = $1 AND is_active = TRUE`, [packageId]);
    if (pkgRes.rows.length === 0) {
      return NextResponse.json({ error: 'Selected package not found or inactive.' }, { status: 404 });
    }
    const pkg = pkgRes.rows[0];

    const creatorRes = await queryDb(
      `SELECT id, name, email, phone, address, city, country FROM creators WHERE id = $1`,
      [creatorId]
    );
    if (creatorRes.rows.length === 0) {
      return NextResponse.json({ error: 'Creator account not found.' }, { status: 404 });
    }
    const creator = creatorRes.rows[0];

    const normalizedCycle: 'monthly' | 'yearly' = String(billingCycle).toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
    const isYearly = normalizedCycle === 'yearly';
    const finalCurrency = 'BDT';
    const monthlyRate = Number(pkg.bdt_per_month ?? 0);
    const baseAmount = Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2));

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
      paymentMethod: 'sslcommerz',
      payerEmail: creator.email || null,
      payerPhone: creator.phone || null,
      notes: `Checkout order for ${pkg.name} (${normalizedCycle})`,
    });

    if (createOnly) {
      return NextResponse.json({
        success: true,
        merchantConfigured: sslConfig.isConfigured,
        paymentId: payment.id,
        purchaseId: purchase.id,
        invoiceNo: payment.invoice_no,
        amount: totalAmount,
        currency: finalCurrency,
        status: payment.status || 'unpaid',
      });
    }

    const sslSession = await initiateSslcommerzPayment({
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
      customerCity: creator.city,
      customerCountry: creator.country,
      productName: `${pkg.name} (${normalizedCycle}) Plan`,
      request,
    });

    return NextResponse.json({
      success: true,
      gateway: 'sslcommerz',
      gatewayUrl: sslSession.gatewayUrl,
      paymentId: payment.id,
      purchaseId: purchase.id,
      tranId: sslSession.tranId,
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
