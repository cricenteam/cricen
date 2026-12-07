import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { generateToken } from 'src/lib/utils/random';
export async function GET(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        if (!sessionCreator?.id) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
        }
        const { searchParams } = new URL(request.url);
        const creatorIdParam = searchParams.get('creatorId');
        const purchaseIdParam = searchParams.get('id');
        const creatorId = Number(sessionCreator.id);
        if (creatorIdParam && Number(creatorIdParam) !== creatorId) {
            return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
        }
        if (purchaseIdParam) {
            const singleRes = await queryDb(`SELECT pu.*, 
                p.name AS package_name, 
                p.slug AS package_slug, 
                p.description AS package_description,
                1 AS max_websites,
                pay.id AS payment_id,
                pay.status AS payment_status, 
                pay.transaction_id,
                pay.payment_method,
                pay.amount AS payment_amount,
                pay.currency AS payment_currency,
                (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents
         FROM purchases pu
         LEFT JOIN packages p ON pu.package_id = p.id
         LEFT JOIN payments pay ON pay.purchase_id = pu.id
         WHERE pu.id = $1 AND pu.creator_id = $2
         LIMIT 1`, [Number(purchaseIdParam), creatorId]);
            if (singleRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Purchase not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, purchase: singleRes.rows[0] });
        }
        const res = await queryDb(`SELECT pu.*, 
              p.name AS package_name, 
              p.slug AS package_slug, 
              1 AS max_websites,
              pay.id AS payment_id,
              pay.status AS payment_status, 
              pay.transaction_id,
              pay.payment_method,
              pay.payment_date,
              pay.created_at AS payment_created_at,
              pay.currency AS payment_currency,
              pay.amount AS payment_amount,
              (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS amount_in_cents
       FROM purchases pu
       LEFT JOIN packages p ON pu.package_id = p.id
       LEFT JOIN payments pay ON pay.purchase_id = pu.id
       WHERE pu.creator_id = $1
       ORDER BY pu.id DESC`, [creatorId]).catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, purchases: res.rows });
    }
    catch (error: any) {
        console.error('Purchases GET API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function handlePurchasesAction(body: any, sessionCreator: any) {
    if (!sessionCreator?.id) {
        return NextResponse.json({ success: false, error: 'Unauthorized: Valid creator session required' }, { status: 401 });
    }
    const { action } = body;
    const creatorId = Number(sessionCreator.id);
    if (body.creatorId && Number(body.creatorId) !== creatorId) {
        return NextResponse.json({ success: false, error: 'Forbidden' }, { status: 403 });
    }
    if (action === 'create_order' || !action) {
        const packageId = Number(body.packageId);
        const paymentMethod = String(body.paymentMethod || 'eps').toLowerCase();
        const billingCycle = (body.billingInterval || body.billingCycle || 'monthly').toLowerCase();
        const subdomain = (body.subdomain || '').trim().toLowerCase();
        const websiteName = (body.websiteName || '').trim();
        const notes = body.notes || '';
        if (!packageId) {
            return NextResponse.json({ success: false, error: 'Package ID is required' }, { status: 400 });
        }
        const pkgRes = await queryDb('SELECT * FROM packages WHERE id = $1 AND is_active = TRUE LIMIT 1', [packageId]);
        const pkg = pkgRes.rows[0];
        if (!pkg) {
            return NextResponse.json({ success: false, error: 'Selected package does not exist or is inactive' }, { status: 404 });
        }
        const isYearly = billingCycle === 'yearly';
        const requestedCurrency = String(body.currency || 'BDT').toUpperCase();
        const currency = ['BDT', 'USD', 'EUR', 'GBP', 'AUD', 'CAD'].includes(requestedCurrency) ? requestedCurrency : 'BDT';
        const currKey = `${currency.toLowerCase()}_per_month`;
        const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? 0);
        const baseAmount = isYearly ? monthlyRate * 12 : monthlyRate;
        const purchaseCode = generateToken(12);
        const purchaseNotes = JSON.stringify({
            notes: notes || 'Package checkout order',
            subdomain: subdomain || '',
            websiteName: websiteName || '',
            billingCycle: isYearly ? 'yearly' : 'monthly',
        });
        const cycleValue = isYearly ? 'yearly' : 'monthly';
        const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const creatorRes = await queryDb(`SELECT email, phone FROM creators WHERE id = $1 LIMIT 1`, [creatorId]);
        const creatorRow = creatorRes.rows[0] || {};
        const puRes = await queryDb(`INSERT INTO purchases (creator_id, package_id, purchase_code, billing_cycle, currency, base_amount, total_amount, status, notes)
       VALUES ($1, $2, $3, $4, $5, $6, $6, 'pending', $7)
       RETURNING *`, [creatorId, packageId, purchaseCode, cycleValue, currency, baseAmount, purchaseNotes]);
        const purchase = puRes.rows[0];
        const transactionId = generateToken(12);
        const payRes = await queryDb(`INSERT INTO payments (purchase_id, creator_id, package_id, billing_cycle, invoice_no, transaction_id, amount, base_amount, discount_amount, currency, payment_method, payment_gateway, status, payer_email, payer_phone, payment_date)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $7, 0.00, $8, $9, 'sslcommerz', 'pending', $10, $11, CURRENT_TIMESTAMP)
       RETURNING *`, [purchase.id, creatorId, packageId, cycleValue, invoiceNo, transactionId, baseAmount, currency, paymentMethod || 'sslcommerz', creatorRow.email || null, creatorRow.phone || null]);
        const payment = payRes.rows[0];
        return NextResponse.json({
            success: true,
            message: 'Order created successfully. Ready for payment.',
            purchase: {
                ...purchase,
                payment_id: payment.id,
            },
            payment: {
                ...payment,
                purchase_id: purchase.id,
            },
            package: pkg,
        });
    }
    if (action === 'update_status') {
        const { purchaseId, status } = body;
        if (!purchaseId || !status) {
            return NextResponse.json({ success: false, error: 'Purchase ID and status required' }, { status: 400 });
        }
        if (String(status).toLowerCase() !== 'cancelled') {
            return NextResponse.json({ success: false, error: 'Creators can only cancel pending orders.' }, { status: 403 });
        }
        const res = await queryDb("UPDATE purchases SET status = 'cancelled', updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND creator_id = $2 AND status = 'pending' RETURNING *", [Number(purchaseId), creatorId]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Pending purchase not found or cannot be cancelled' }, { status: 404 });
        }
        return NextResponse.json({ success: true, purchase: res.rows[0] });
    }
    return NextResponse.json({ success: false, error: `Unknown purchases action: ${action}` }, { status: 400 });
}
export async function POST(request: any) {
    try {
        const sessionCreator = await getCreatorSession(request);
        const body = await request.json();
        return await handlePurchasesAction(body, sessionCreator);
    }
    catch (error: any) {
        console.error('Purchases POST API error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
