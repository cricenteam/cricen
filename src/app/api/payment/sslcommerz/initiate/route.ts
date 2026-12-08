import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import {
  initiateSslcommerzPayment,
  upsertUnpaidPackageOrder,
} from 'src/lib/sslcommerz/gateway';

export async function POST(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator) {
      return NextResponse.json({ success: false, error: 'Creator authentication required' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const creatorId = Number(sessionCreator.id);

    if (body.creatorId && Number(body.creatorId) !== creatorId) {
      return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }

    let paymentId = body.paymentId ? Number(body.paymentId) : null;
    let payment: any = null;
    let purchase: any = null;
    let creator: any = null;
    let pkg: any = null;

    if (paymentId) {
      const payRes = await queryDb(
        `SELECT pay.*,
                COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS resolved_billing_cycle,
                COALESCE(pay.package_id, pu.package_id) AS resolved_package_id,
                p.name AS package_name,
                p.bdt_per_month,
                pr.discount_percentage AS promo_discount_percentage,
                c.name AS creator_name, c.email AS creator_email, c.phone AS creator_phone,
                c.address AS creator_address, c.city AS creator_city, c.country AS creator_country
         FROM payments pay
         LEFT JOIN purchases pu ON pay.purchase_id = pu.id
         LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
         LEFT JOIN promos pr ON COALESCE(pay.promo_id, pu.promo_id) = pr.id
         JOIN creators c ON pay.creator_id = c.id
         WHERE pay.id = $1 AND pay.creator_id = $2
         LIMIT 1`,
        [paymentId, creatorId]
      );
      if (payRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Payment invoice not found' }, { status: 404 });
      }
      payment = payRes.rows[0];
      if (['successful', 'completed', 'paid'].includes(String(payment.status || '').toLowerCase())) {
        return NextResponse.json({ success: false, error: 'This invoice has already been paid.' }, { status: 400 });
      }
      if (String(payment.currency || '').toUpperCase() !== 'BDT' && Number(payment.bdt_per_month || 0) > 0) {
        const isYearlyExisting = String(payment.resolved_billing_cycle || '').toLowerCase() === 'yearly';
        const bdtBase = Number((isYearlyExisting ? Number(payment.bdt_per_month) * 12 : Number(payment.bdt_per_month)).toFixed(2));
        const pct = Number(payment.promo_discount_percentage || 0);
        const bdtDiscount = pct > 0 ? Number(((bdtBase * pct) / 100).toFixed(2)) : 0;
        const bdtFinal = Math.max(0, Number((bdtBase - bdtDiscount).toFixed(2)));
        await queryDb(
          `UPDATE payments SET currency = 'BDT', base_amount = $1, discount_amount = $2, amount = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
          [bdtBase, bdtDiscount, bdtFinal, payment.id]
        );
        if (payment.purchase_id) {
          await queryDb(
            `UPDATE purchases SET currency = 'BDT', base_amount = $1, discount_amount = $2, total_amount = $3, updated_at = CURRENT_TIMESTAMP WHERE id = $4`,
            [bdtBase, bdtDiscount, bdtFinal, payment.purchase_id]
          ).catch(() => {});
        }
        payment.currency = 'BDT';
        payment.base_amount = bdtBase;
        payment.discount_amount = bdtDiscount;
        payment.amount = bdtFinal;
      }
      creator = {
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
      };
    } else {
      const packageId = Number(body.packageId);
      const billingCycle: 'monthly' | 'yearly' =
        String(body.billingCycle || 'monthly').toLowerCase() === 'yearly' ? 'yearly' : 'monthly';
      const requestedCurrency = String(body.currency || 'BDT').toUpperCase();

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

      const creatorRes = await queryDb(
        `SELECT id, name, email, phone, address, city, country FROM creators WHERE id = $1 LIMIT 1`,
        [creatorId]
      );
      if (creatorRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Creator account not found' }, { status: 404 });
      }
      creator = creatorRes.rows[0];

      const isYearly = billingCycle === 'yearly';
      const currency = 'BDT';
      const monthlyRate = Number(pkg.bdt_per_month ?? 0);
      const baseAmount = Number((isYearly ? monthlyRate * 12 : monthlyRate).toFixed(2));

      let promoRecord: any = null;
      let discountAmount = 0;
      const rawPromoCode = body.promoCode ? String(body.promoCode).trim().toUpperCase() : null;

      if (rawPromoCode) {
        const promoRes = await queryDb(
          `SELECT * FROM promos WHERE UPPER(code) = UPPER($1) AND is_active = TRUE LIMIT 1`,
          [rawPromoCode]
        );
        if (promoRes.rows.length > 0) {
          const promo = promoRes.rows[0];
          const now = new Date();
          const isNotExpired = !promo.ending_date || new Date(promo.ending_date) >= now;
          const isStarted = !promo.start_date || new Date(promo.start_date) <= now;

          if (isNotExpired && isStarted) {
            const usageRes = await queryDb(
              `SELECT COUNT(*)::int AS count FROM promo_usages WHERE promo_id = $1 AND creator_id = $2`,
              [promo.id, creatorId]
            );
            const usageCount = Number(usageRes.rows[0]?.count || 0);
            const maxPerCreator = Number(promo.max_uses_per_creator || 1);

            if (usageCount < maxPerCreator) {
              let totalLimitOk = true;
              if (promo.max_total_uses !== null) {
                const totalRes = await queryDb(
                  `SELECT COUNT(*)::int AS count FROM promo_usages WHERE promo_id = $1`,
                  [promo.id]
                );
                if (Number(totalRes.rows[0]?.count || 0) >= Number(promo.max_total_uses)) {
                  totalLimitOk = false;
                }
              }

              if (totalLimitOk) {
                promoRecord = promo;
                const pct = Number(promo.discount_percentage || 0);
                discountAmount = Number(((baseAmount * pct) / 100).toFixed(2));
              }
            }
          }
        }
      }

      const finalAmount = Math.max(0, Number((baseAmount - discountAmount).toFixed(2)));
      const upserted = await upsertUnpaidPackageOrder({
        creatorId,
        packageId,
        billingCycle,
        currency,
        baseAmount,
        discountAmount,
        totalAmount: finalAmount,
        promoId: promoRecord ? Number(promoRecord.id) : null,
        paymentMethod: 'sslcommerz',
        payerEmail: creator.email || null,
        payerPhone: creator.phone || null,
        notes: `Checkout order for ${pkg.name} (${billingCycle})`,
      });
      purchase = upserted.purchase;
      payment = upserted.payment;
      paymentId = Number(payment.id);
    }

    if (body.createOnly) {
      return NextResponse.json({
        success: true,
        paymentId,
        purchaseId: payment.purchase_id || purchase?.id || null,
        invoiceNo: payment.invoice_no,
        amount: payment.amount,
        currency: payment.currency,
        status: payment.status || 'unpaid',
        payment,
      });
    }

    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'Failed to resolve payment ID' }, { status: 500 });
    }

    const sslSession = await initiateSslcommerzPayment({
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
      customerCity: creator.city,
      customerCountry: creator.country,
      productName: `${pkg.name} SaaS Subscription`,
      request,
    });

    return NextResponse.json({
      success: true,
      paymentId,
      purchaseId: payment.purchase_id || purchase?.id || null,
      gatewayUrl: sslSession.gatewayUrl,
      sessionKey: sslSession.sessionKey,
      tranId: sslSession.tranId,
      mode: sslSession.mode,
      amount: payment.amount,
      currency: payment.currency,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
