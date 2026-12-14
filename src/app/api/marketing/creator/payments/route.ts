import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { initiateSslcommerzPayment, processSuccessfulPayment, getSslcommerzConfig, getPublicMerchantGatewayStatus } from 'src/lib/sslcommerz/gateway';
import { USD_TO_BDT_RATE } from 'src/lib/database/secret';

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
            p.name AS package_name, 
            p.slug AS package_slug, 
            p.tagline AS package_tagline,
            p.description AS package_description,
            p.bdt_per_month,
            p.usd_per_month,
            p.eur_per_month,
            p.gbp_per_month,
            p.aud_per_month,
            p.cad_per_month,
            1 AS max_websites,
            COALESCE(p.max_teachers, 0) AS max_teachers,
            COALESCE(p.max_students, 0) AS max_students,
            COALESCE(p.max_staff, 0) AS max_staff,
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

      const sslConfig = getSslcommerzConfig();
      return NextResponse.json({
        success: true,
        payment: singleRes.rows[0],
        mode: sslConfig.mode,
        merchantConfigured: sslConfig.isConfigured,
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
          p.name AS package_name, 
          p.slug AS package_slug,
          COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_interval
       FROM payments pay
       LEFT JOIN purchases pu ON pay.purchase_id = pu.id
       LEFT JOIN packages p ON COALESCE(pay.package_id, pu.package_id) = p.id
       WHERE pay.creator_id = $1
       ORDER BY pay.created_at DESC`,
      [creatorId]
    );

    const gatewayStatus = getPublicMerchantGatewayStatus();
    return NextResponse.json({
      success: true,
      payments: listRes.rows,
      merchantConfigured: gatewayStatus.merchantConfigured,
      mode: gatewayStatus.mode,
      supportPath: `/creator/${creatorId}/tickets`,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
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
    const paymentId = Number(body.paymentId);
    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'Payment ID is required' }, { status: 400 });
    }

    const payRes = await queryDb(
      `SELECT pay.*, 
          COALESCE(pay.package_id, pu.package_id) AS package_id,
          COALESCE(pay.billing_cycle, pu.billing_cycle, 'monthly') AS billing_cycle,
          p.name AS package_name, 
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

    const sslConfig = getSslcommerzConfig();
    if (!sslConfig.isConfigured) {
      return NextResponse.json(
        {
          success: false,
          code: 'MERCHANT_NOT_CONFIGURED',
          merchantConfigured: false,
          supportPath: `/creator/${creatorId}/tickets`,
          error: 'Online payment merchant gateway is not configured yet. Please contact the support panel to complete your payment.',
        },
        { status: 503 }
      );
    }

    const isYearly = String(payment.billing_cycle || '').toLowerCase() === 'yearly';
    const rawCurrency = String(payment.currency || body.currency || 'BDT').toUpperCase();
    const monthlyBdt = Number(payment.bdt_per_month ?? 0);
    const calculatedBdt = isYearly ? monthlyBdt * 12 : monthlyBdt;
    let finalAmount = Number(payment.amount) > 0 ? Number(payment.amount) : calculatedBdt;
    const finalCurrency = 'BDT';

    if (rawCurrency !== 'BDT') {
      if (rawCurrency === 'USD' && Number(payment.amount) > 0) {
        finalAmount = Number((Number(payment.amount) * USD_TO_BDT_RATE).toFixed(2));
      } else if (calculatedBdt > 0) {
        finalAmount = Number(calculatedBdt.toFixed(2));
      }
      await queryDb(
        `UPDATE payments SET amount = $1, currency = 'BDT', updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND creator_id = $3 AND status NOT IN ('successful', 'completed', 'paid')`,
        [finalAmount, payment.id, creatorId]
      );
      if (payment.purchase_id) {
        await queryDb(
          `UPDATE purchases SET total_amount = $1, currency = 'BDT', updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND creator_id = $3 AND status != 'completed'`,
          [finalAmount, payment.purchase_id, creatorId]
        ).catch(() => {});
      }
    }

    const sslSession = await initiateSslcommerzPayment({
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
      customerCity: payment.creator_city || 'Dhaka',
      productName: `${payment.package_name || 'SaaS'} Subscription`,
      request,
    });

    return NextResponse.json({
      success: true,
      checkoutUrl: sslSession.gatewayUrl,
      gatewayUrl: sslSession.gatewayUrl,
      sessionKey: sslSession.sessionKey,
      tranId: sslSession.tranId,
      amount: finalAmount,
      currency: finalCurrency,
    });
  }

  if (action === 'confirm_payment' || action === 'complete_payment') {
    return NextResponse.json({
      success: false,
      error: 'Direct payment confirmation is not permitted. Complete checkout through SSLCommerz or contact a developer for manual settlement.',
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
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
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
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
