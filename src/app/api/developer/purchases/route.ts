import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { ensureLifecycleSynced } from 'src/lib/database/websiteLifecycle';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['purchases', 'payments']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        await ensureLifecycleSynced();
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (id) {
            const singleRes = await queryDb(`SELECT pu.*, 
                c.name AS creator_name, 
                c.email AS creator_email,
                p.name AS package_name, 
                p.slug AS package_slug,
                w.name AS website_name,
                s.id AS subscription_id,
                s.status AS subscription_status,
                pay.id AS payment_id,
                pay.status AS payment_status,
                pay.transaction_id,
                pay.payment_method,
                COALESCE(pu.billing_cycle, pay.billing_cycle, 'monthly') AS billing_interval,
                COALESCE(pu.currency, pay.currency, 'BDT') AS currency,
                (COALESCE(pu.total_amount, pay.amount, 0) * 100)::bigint AS amount_in_cents,
                (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS payment_amount,
                COALESCE(pay.amount, pu.total_amount, 0) AS payment_amount_usd
         FROM purchases pu
         LEFT JOIN creators c ON pu.creator_id = c.id
         LEFT JOIN packages p ON pu.package_id = p.id
         LEFT JOIN LATERAL (
           SELECT sub.* FROM subscriptions sub WHERE sub.purchase_id = pu.id OR (pu.website_id IS NOT NULL AND sub.website_id = pu.website_id) ORDER BY sub.id DESC LIMIT 1
         ) s ON true
         LEFT JOIN websites w ON w.id = COALESCE(pu.website_id, s.website_id)
         LEFT JOIN LATERAL (
           SELECT py.* FROM payments py WHERE py.purchase_id = pu.id OR py.id = s.payment_id ORDER BY py.id DESC LIMIT 1
         ) pay ON true
         WHERE pu.id = $1
         LIMIT 1`, [Number(id)]);
            return NextResponse.json({ success: true, record: singleRes.rows[0] || null });
        }
        const res = await queryDb(`SELECT pu.*, 
              c.name AS creator_name, 
              c.email AS creator_email,
              p.name AS package_name, 
              p.slug AS package_slug,
              w.name AS website_name,
              s.id AS subscription_id,
              s.status AS subscription_status,
              pay.id AS payment_id,
              pay.status AS payment_status,
              pay.transaction_id,
              pay.payment_method,
              COALESCE(pu.billing_cycle, pay.billing_cycle, 'monthly') AS billing_interval,
              COALESCE(pu.currency, pay.currency, 'BDT') AS currency,
              (COALESCE(pu.total_amount, pay.amount, 0) * 100)::bigint AS amount_in_cents,
              (COALESCE(pay.amount, pu.total_amount, 0) * 100)::bigint AS payment_amount,
              COALESCE(pay.amount, pu.total_amount, 0) AS payment_amount_usd
       FROM purchases pu
       LEFT JOIN creators c ON pu.creator_id = c.id
       LEFT JOIN packages p ON pu.package_id = p.id
       LEFT JOIN LATERAL (
         SELECT sub.* FROM subscriptions sub WHERE sub.purchase_id = pu.id OR (pu.website_id IS NOT NULL AND sub.website_id = pu.website_id) ORDER BY sub.id DESC LIMIT 1
       ) s ON true
       LEFT JOIN websites w ON w.id = COALESCE(pu.website_id, s.website_id)
       LEFT JOIN LATERAL (
         SELECT py.* FROM payments py WHERE py.purchase_id = pu.id OR py.id = s.payment_id ORDER BY py.id DESC LIMIT 1
       ) pay ON true
       ORDER BY pu.id DESC`).catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, table: 'purchases', records: res.rows });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
const ALLOWED_PURCHASE_COLUMNS = new Set([
    'creator_id',
    'package_id',
    'website_id',
    'promo_id',
    'billing_cycle',
    'currency',
    'base_amount',
    'discount_amount',
    'total_amount',
    'status',
    'period_start',
    'period_end',
    'notes',
]);

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, ['purchases', 'payments'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_PURCHASE_COLUMNS.has(k));
        if (keys.length === 0) {
            return NextResponse.json({ success: false, error: 'No valid purchase columns provided.' }, { status: 400 });
        }
        const values = keys.map((k: string) => {
            if (k === 'status' && data[k] !== undefined) return String(data[k]).toLowerCase();
            return typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k];
        });
        const placeholders = keys.map((_: any, i: any) => '$' + (i + 1));
        const res = await queryDb(`INSERT INTO purchases (${keys.map((k: string) => `"${k}"`).join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, ['purchases', 'payments'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const id = body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'Purchase ID is required' }, { status: 400 });
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_PURCHASE_COLUMNS.has(k));
        if (keys.length === 0)
            return NextResponse.json({ success: true });
        const values = keys.map((k: string) => {
            if (k === 'status' && data[k] !== undefined) return String(data[k]).toLowerCase();
            return typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k];
        });
        const setClauses = keys.map((k: string, i: any) => `"${k}" = $${i + 1}`);
        values.push(id);
        const res = await queryDb(`UPDATE purchases SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, ['purchases', 'payments'], 'delete');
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
            return NextResponse.json({ success: false, error: 'Purchase ID is required' }, { status: 400 });
        await queryDb('DELETE FROM purchases WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
