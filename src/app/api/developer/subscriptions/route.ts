import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { generateToken } from 'src/lib/utils/random';
import { ensureLifecycleSynced } from 'src/lib/database/websiteLifecycle';
import { notifyCreator, notifyDeveloperAllowed } from 'src/lib/notifications/service';
import { getPackageModulesBundle } from 'src/lib/modules/packageModulesService';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { invalidateSubscriptionModulesCache, invalidateWebsiteModulesCache } from 'src/lib/redis/redisClient';
import { processSuccessfulPayment } from 'src/lib/paystation/gateway';
import { buildPackageLimitsSnapshot } from 'src/lib/packages/packageSnapshot';
import { withTransaction } from 'src/lib/database/db';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const res = await queryDb(`
      SELECT s.id,
             s.id AS subscription_id,
             s.creator_id,
             s.website_id,
             s.package_id,
             s.purchase_id,
             s.payment_id,
             s.status AS subscription_status,
             s.billing_cycle,
             s.current_period_start,
             s.current_period_end,
             s.cancel_at_period_end,
             s.created_at,
             pu.purchase_code,
             COALESCE(pu.status, CASE WHEN s.status = 'active' THEN 'completed' ELSE 'pending' END) AS purchase_status,
             COALESCE(pu.total_amount, pay.amount, 0) AS total_amount,
             c.name AS creator_name,
             c.email AS creator_email,
             w.name AS creator_institution,
             w.name AS website_name,
             w.slug AS website_slug,
             p.name AS package_name,
             p.slug AS package_slug,
             p.is_public AS package_is_public,
             pay.status AS payment_status,
             pay.payment_method,
             pay.transaction_id,
             COALESCE(pay.currency, pu.currency, 'BDT') AS payment_currency,
             COALESCE(pay.amount, pu.total_amount, 0) AS payment_amount
      FROM subscriptions s
      LEFT JOIN purchases pu ON s.purchase_id = pu.id
      LEFT JOIN creators c ON s.creator_id = c.id
      LEFT JOIN packages p ON s.package_id = p.id
      LEFT JOIN websites w ON w.id = COALESCE(s.website_id, pu.website_id)
      LEFT JOIN LATERAL (
        SELECT py.* FROM payments py
        WHERE py.id = s.payment_id OR (pu.id IS NOT NULL AND py.purchase_id = pu.id)
        ORDER BY py.id DESC LIMIT 1
      ) pay ON true
      ORDER BY s.id DESC
    `).catch((err: any) => {
            console.error('Developer subscriptions SQL error:', err);
            return { rows: [] };
        });
        return NextResponse.json({
            success: true,
            table: 'subscriptions',
            records: await Promise.all(
                (res.rows || []).map(async (row: any) => {
                    const pkgBundle = row.package_id ? await getPackageModulesBundle(row.package_id).catch(() => null) : null;
                    return {
                        ...row,
                        control_modules_count: pkgBundle?.control_modules?.length || 0,
                    };
                })
            ),
            subscriptions: res.rows,
        });
    }
    catch (error: any) {
        console.error('Developer subscriptions GET error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const creatorEmail = (data.creator_email || data.email || '').trim().toLowerCase();
        const creatorIdInput = data.creator_id ? Number(data.creator_id) : null;
        let creator = null;
        if (creatorEmail) {
            const cRes = await queryDb(`SELECT id, name, email, is_active FROM creators WHERE LOWER(email) = $1 LIMIT 1`, [creatorEmail]);
            creator = cRes.rows[0];
        }
        else if (creatorIdInput) {
            const cRes = await queryDb(`SELECT id, name, email, is_active FROM creators WHERE id = $1 LIMIT 1`, [creatorIdInput]);
            creator = cRes.rows[0];
        }
        if (!creator) {
            return NextResponse.json({ success: false, error: 'Creator not found. Please provide a valid, registered creator email or ID.' }, { status: 404 });
        }
        if (creator.is_active === false) {
            return NextResponse.json({ success: false, error: `Creator account "${creator.email}" is disabled/inactive.` }, { status: 400 });
        }
        const creatorId = Number(creator.id);
        const packageId = Number(data.package_id);
        if (!packageId || isNaN(packageId)) {
            return NextResponse.json({ success: false, error: 'Package ID is required.' }, { status: 400 });
        }
        const pkgRes = await queryDb('SELECT * FROM packages WHERE id = $1 LIMIT 1', [packageId]);
        const pkg = pkgRes.rows[0];
        if (!pkg) {
            return NextResponse.json({ success: false, error: 'Selected package does not exist.' }, { status: 404 });
        }
        const durationType = (data.duration_type || 'monthly').toLowerCase();
        const durationMultiplier = Math.max(1, parseInt(data.duration_multiplier, 10) || 1);
        const periodStart = data.period_start ? new Date(data.period_start) : new Date();
        let periodEnd = data.period_end ? new Date(data.period_end) : new Date(periodStart);
        let billingCycle = 'monthly';
        let monthsSpan = 1;
        if (durationType === 'yearly') {
            monthsSpan = 12;
            billingCycle = 'yearly';
            periodEnd.setFullYear(periodEnd.getFullYear() + 1);
        }
        else if (durationType === 'multiple_years') {
            const years = durationMultiplier;
            monthsSpan = years * 12;
            billingCycle = 'yearly';
            periodEnd.setFullYear(periodEnd.getFullYear() + years);
        }
        else if (durationType === 'multiple_months') {
            monthsSpan = durationMultiplier;
            billingCycle = monthsSpan === 12 ? 'yearly' : 'custom';
            periodEnd.setMonth(periodEnd.getMonth() + monthsSpan);
        }
        else if (durationType === 'custom' && data.period_end) {
            periodEnd = new Date(data.period_end);
            billingCycle = 'custom';
        }
        else {
            monthsSpan = 1;
            billingCycle = 'monthly';
            periodEnd.setMonth(periodEnd.getMonth() + 1);
        }
        const currency = (data.currency || 'BDT').toUpperCase();
        let calculatedAmount = 0;
        if (data.amount !== undefined && data.amount !== '' && !isNaN(Number(data.amount))) {
            calculatedAmount = Math.max(0, Number(data.amount));
        }
        else {
            const isYearlyPlan = durationType === 'yearly' || durationType === 'multiple_years';
            const yearCount = durationType === 'multiple_years' ? durationMultiplier : 1;
            const currKey = `${currency.toLowerCase()}_per_month`;
            const monthlyRate = Number(pkg[currKey] ?? pkg.bdt_per_month ?? pkg.usd_per_month ?? 0);
            if (isYearlyPlan) {
                calculatedAmount = monthlyRate * 12 * yearCount;
            }
            else {
                calculatedAmount = monthlyRate * monthsSpan;
            }
        }
        const purchaseCode = `PUR-${generateToken(10).toUpperCase()}`;
        const transactionId = `TXN-${generateToken(12).toUpperCase()}`;
        const isPaid = String(data.payment_status || '').toUpperCase() === 'PAID' ||
            Boolean(data.is_paid) === true;
        const paymentMethod = isPaid
            ? (data.payment_method || 'manual_grant')
            : 'paystation';
        const paymentGateway = isPaid
            ? 'manual_payment'
            : 'paystation';
        const notes = (data.notes || (isPaid ? 'Developer grant - Paid' : 'Developer custom subscription - Awaiting payment')).trim();
        const websiteIdInput = data.website_id ? Number(data.website_id) : null;
        const actorDevId = auth.developer?.id || auth.user?.id || auth.staff?.id || null;

        const puRes = await queryDb(`INSERT INTO purchases (
        creator_id, website_id, package_id, purchase_type, purchase_code, billing_cycle,
        currency, base_amount, discount_amount, tax_amount, total_amount,
        status, period_start, period_end, notes
      ) VALUES (
        $1, $2, $3, 'package', $4, $5,
        $6, $7, 0.00, 0.00, $7,
        'pending', $8, $9, $10
      )
      RETURNING *`, [
            creatorId, websiteIdInput, packageId, purchaseCode, billingCycle,
            currency, calculatedAmount, periodStart, periodEnd, notes
        ]);
        const purchase = puRes.rows[0];
        await queryDb(
            `INSERT INTO purchase_items (purchase_id, item_type, package_id, quantity, unit_price, subtotal)
             VALUES ($1, 'package', $2, 1, $3, $3)`,
            [purchase.id, packageId, calculatedAmount]
        ).catch(() => {});
        const limitsSnapshot = buildPackageLimitsSnapshot(pkg);
        const smsPerMonth = limitsSnapshot.is_sms_allowed ? limitsSnapshot.monthly_sms_limit : 0;
        const emailPerMonth = limitsSnapshot.monthly_mail_limit;
        const nextCreditsResetAt = new Date(periodStart);
        nextCreditsResetAt.setMonth(nextCreditsResetAt.getMonth() + 1);
        let subscription = null;
        try {
            const subRes = await queryDb(`INSERT INTO subscriptions (
          creator_id, package_id, website_id, purchase_id, status, billing_cycle,
          package_name_snapshot, price_paid, currency, limits_snapshot,
          sms_credits_per_month, email_credits_per_month, credits_reset_at,
          max_students, max_teachers, max_admins, max_officers, max_storage_mb,
          is_sms_allowed, monthly_sms_limit, monthly_mail_limit,
          is_course_allowed, max_courses, is_payment_gateway_allowed,
          is_available_student_panel, is_available_teacher_panel, is_available_admin_panel,
          is_available_officer_panel, is_available_applicant_panel, is_available_learner_panel,
          is_available_custom_domain, features, is_popular, is_public, is_active,
          is_trial, trial_days, grace_period,
          current_period_start, current_period_end, cancel_at_period_end
        ) VALUES (
          $1, $2, $3, $4, 'past_due', $5,
          $6, $7, $8, $9::jsonb,
          $12, $13, $14,
          $15, $16, $17, $18, $19,
          $20, $21, $22,
          $23, $24, $25,
          $26, $27, $28,
          $29, $30, $31,
          $32, $33::jsonb, $34, $35, $36,
          $37, $38, $39,
          $10, $11, FALSE
        )
        RETURNING *`, [
                creatorId, packageId, websiteIdInput, purchase.id, billingCycle,
                pkg.name || null, calculatedAmount, currency, JSON.stringify(limitsSnapshot),
                periodStart, periodEnd,
                smsPerMonth, emailPerMonth, nextCreditsResetAt,
                limitsSnapshot.max_students, limitsSnapshot.max_teachers, limitsSnapshot.max_admins, limitsSnapshot.max_officers, limitsSnapshot.max_storage_mb,
                limitsSnapshot.is_sms_allowed, limitsSnapshot.monthly_sms_limit, limitsSnapshot.monthly_mail_limit,
                limitsSnapshot.is_course_allowed, limitsSnapshot.max_courses, limitsSnapshot.is_payment_gateway_allowed,
                limitsSnapshot.is_available_student_panel, limitsSnapshot.is_available_teacher_panel, limitsSnapshot.is_available_admin_panel,
                limitsSnapshot.is_available_officer_panel, limitsSnapshot.is_available_applicant_panel, limitsSnapshot.is_available_learner_panel,
                limitsSnapshot.is_available_custom_domain, JSON.stringify(limitsSnapshot.features), limitsSnapshot.is_popular, limitsSnapshot.is_public, limitsSnapshot.is_active,
                billingCycle === 'trial' || limitsSnapshot.is_trial, limitsSnapshot.trial_days, limitsSnapshot.grace_period,
            ]);
            subscription = subRes.rows[0];
        }
        catch (subErr: any) {
            console.warn('Notice inserting subscription record:', subErr.message);
        }
        const invoiceNo = `INV-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const payRes = await queryDb(`INSERT INTO payments (
        purchase_id, creator_id, package_id, billing_cycle,
        invoice_no, transaction_id, amount, base_amount, discount_amount, currency,
        payment_method, payment_gateway, status, payer_email, gateway_response
      ) VALUES (
        $1, $2, $3, $4,
        $5, $6, $7, $7, 0.00, $8,
        $9, $10, 'unpaid', $11, $12::jsonb
      )
      RETURNING *`, [
            purchase.id, creatorId, packageId, billingCycle,
            invoiceNo, transactionId, calculatedAmount, currency,
            paymentMethod, paymentGateway, creator.email || null,
            subscription?.id ? JSON.stringify({ target_subscription_id: Number(subscription.id) }) : null
        ]);
        let payment = payRes.rows[0];
        if (subscription?.id && payment?.id) {
            await queryDb(
                `UPDATE subscriptions SET payment_id = COALESCE(payment_id, $1) WHERE id = $2`,
                [payment.id, subscription.id]
            ).catch(() => {});
        }
        if (isPaid) {
            await processSuccessfulPayment({
                paymentId: Number(payment.id),
                purchaseId: Number(purchase.id),
                tranId: transactionId,
                processedByDeveloperId: actorDevId ? Number(actorDevId) : undefined,
                paymentMethod,
                manualNotes: notes,
            });
            if (durationType === 'multiple_years' || durationType === 'multiple_months' || durationType === 'custom' || data.period_start || data.period_end) {
                if (subscription?.id) {
                    await queryDb(
                        `UPDATE subscriptions SET current_period_start = $1, current_period_end = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                        [periodStart, periodEnd, subscription.id]
                    ).catch(() => {});
                }
                await queryDb(
                    `UPDATE purchases SET period_start = $1, period_end = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3`,
                    [periodStart, periodEnd, purchase.id]
                ).catch(() => {});
                if (websiteIdInput) {
                    await queryDb(
                        `UPDATE websites SET subscription_expires_at = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
                        [periodEnd, websiteIdInput]
                    ).catch(() => {});
                }
            }
            const refreshedPay = await queryDb(`SELECT * FROM payments WHERE id = $1 LIMIT 1`, [payment.id]);
            if (refreshedPay.rows[0]) payment = refreshedPay.rows[0];
            if (subscription?.id) {
                const refreshedSub = await queryDb(`SELECT * FROM subscriptions WHERE id = $1 LIMIT 1`, [subscription.id]);
                if (refreshedSub.rows[0]) subscription = refreshedSub.rows[0];
            }
        }
        const subscriptionStatus = isPaid ? 'active' : 'past_due';
        if (subscription?.id) {
            if (websiteIdInput) {
                await queryDb(`UPDATE websites
           SET subscription_id = $1, subscription_expires_at = $2, updated_at = CURRENT_TIMESTAMP
           WHERE id = $3`, [subscription.id, periodEnd, websiteIdInput]).catch(() => { });
                await Promise.all([
                    invalidateSubscriptionModulesCache(subscription.id),
                    invalidateWebsiteModulesCache(websiteIdInput),
                    invalidateWebsiteCache(websiteIdInput),
                ]).catch(() => { });
            }
            else if (isPaid) {
                await queryDb(`UPDATE websites
           SET subscription_expires_at = $1, subscription_id = COALESCE(subscription_id, $2), updated_at = CURRENT_TIMESTAMP
           WHERE creator_id = $3`, [periodEnd, subscription.id, creatorId]).catch(() => { });
                const creatorSites = await queryDb(`SELECT id FROM websites WHERE creator_id = $1`, [creatorId]).catch(() => ({ rows: [] }));
                await Promise.all(
                    (creatorSites.rows || []).flatMap((w: any) => [
                        invalidateWebsiteModulesCache(w.id),
                        invalidateWebsiteCache(w.id),
                    ])
                ).catch(() => { });
            }
        }
        if (!isPaid) {
            await notifyCreator({
                creatorId,
                websiteId: websiteIdInput,
                type: 'subscription_invoice',
                title: `Subscription Invoice Issued (${pkg.name})`,
                message: `A ${billingCycle} subscription invoice for ${pkg.name} (${currency} ${calculatedAmount}) is ready for payment.`,
                link: '/creator/{creatorId}/payments',
                referenceType: 'payment',
                referenceId: payment?.id,
            });
            await notifyDeveloperAllowed({
                moduleSlug: 'subscriptions',
                excludeDeveloperId: actorDevId,
                type: 'subscription_started',
                title: `New Subscription (${pkg.name})`,
                message: `${billingCycle} subscription created for ${creator.name} (${subscriptionStatus}).`,
                link: '/developer/subscriptions',
                referenceType: 'subscription',
                referenceId: subscription?.id || purchase?.id,
            });
        }
        return NextResponse.json({
            success: true,
            message: isPaid
                ? `Paid subscription for "${pkg.name}" granted and activated for creator "${creator.name}".`
                : `Unpaid subscription invoice for "${pkg.name}" issued. It is now awaiting payment in creator panel.`,
            purchase,
            payment,
            subscription: subscription || purchase,
            record: purchase,
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Developer subscriptions POST error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const id = body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        const rawData = body.data || body;
        const data = { ...rawData };
        if (data.current_period_end && !data.period_end) {
            data.period_end = data.current_period_end;
            delete data.current_period_end;
        }
        if (data.current_period_start && !data.period_start) {
            data.period_start = data.current_period_start;
            delete data.current_period_start;
        }
        if (data.status) {
            const s = String(data.status).toLowerCase();
            data.status = (s === 'active' || s === 'completed') ? 'completed' : (s === 'cancelled' ? 'cancelled' : 'pending');
        }
        const allowedKeys = [
            'package_id', 'billing_cycle', 'base_amount', 'discount_amount',
            'tax_amount', 'total_amount', 'status', 'period_start', 'period_end',
            'invoice_pdf_url', 'notes'
        ];
        const keys = Object.keys(data).filter((k: any) => allowedKeys.includes(k));
        if (keys.length === 0)
            return NextResponse.json({ success: true });
        const values = keys.map((k: any) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const setClauses = keys.map((k: any, i: any) => `"${k}" = $${i + 1}`);
        values.push(id);
        const res = await queryDb(`UPDATE purchases SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`, values);
        const updatedPurchase = res.rows[0];
        if (updatedPurchase) {
            const newSubStatus = updatedPurchase.status === 'completed' ? 'active' : (updatedPurchase.status === 'cancelled' ? 'cancelled' : 'past_due');
            await queryDb(`UPDATE subscriptions
         SET status = $1, current_period_start = $2, current_period_end = $3, updated_at = CURRENT_TIMESTAMP
         WHERE purchase_id = $4`, [newSubStatus, updatedPurchase.period_start, updatedPurchase.period_end, updatedPurchase.id]).catch(() => { });
        }
        return NextResponse.json({ success: true, record: updatedPurchase, subscription: updatedPurchase });
    }
    catch (error: any) {
        console.error('Developer subscriptions PUT error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, ['subscriptions', 'creators'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.id;
        }
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        await withTransaction(async (txQuery) => {
            await txQuery('DELETE FROM promo_usages WHERE purchase_id = $1 OR payment_id IN (SELECT id FROM payments WHERE purchase_id = $1)', [id]).catch(() => { });
            await txQuery('DELETE FROM payment_transactions WHERE payment_id IN (SELECT id FROM payments WHERE purchase_id = $1)', [id]).catch(() => { });
            await txQuery('DELETE FROM payments WHERE purchase_id = $1', [id]).catch(() => { });
            await txQuery('DELETE FROM subscriptions WHERE purchase_id = $1', [id]).catch(() => { });
            await txQuery('DELETE FROM purchases WHERE id = $1', [id]);
        });
        return NextResponse.json({ success: true, message: 'Subscription and associated invoice removed.' });
    }
    catch (error: any) {
        console.error('Developer subscriptions DELETE error:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
