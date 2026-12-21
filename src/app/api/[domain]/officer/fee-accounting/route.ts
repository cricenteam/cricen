import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess } from 'src/lib/database/paymentGateways';

async function verifyAdminAccess(request: any, context: any, action = 'view') {
    const auth = await verifyAdminPaymentAccess(request, context, 'fee-accounting', action);
    if (!auth.allowed) {
        return { error: auth.error, status: auth.status || 401 };
    }
    return { website: auth.website, adminSession: auth.adminSession || auth.user, actor: auth.actor };
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const websiteId = auth.website.id;
        const headsRes = await queryDb(`SELECT * FROM website_fee_heads WHERE website_id = $1 ORDER BY category ASC, name ASC`, [websiteId]);
        const structuresRes = await queryDb(`SELECT fs.*, fh.name as head_name, c.name as class_name
       FROM website_fee_structures fs
       JOIN website_fee_heads fh ON fh.id = fs.head_id
       LEFT JOIN website_classes c ON c.id = fs.class_id
       WHERE fs.website_id = $1
       ORDER BY fs.created_at DESC`, [websiteId]);
        const invoicesRes = await queryDb(`SELECT inv.*, COALESCE(i.name, i.data->>'name') as student_name, s.roll_no AS roll
       FROM website_student_invoices inv
       JOIN website_students s ON s.id = inv.student_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE inv.website_id = $1
       ORDER BY inv.created_at DESC
       LIMIT 50`, [websiteId]);
        const refundsRes = await queryDb(`SELECT r.*, COALESCE(i.name, i.data->>'name') as student_name
       FROM website_refund_requests r
       JOIN website_students s ON s.id = r.student_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE r.website_id = $1
       ORDER BY r.created_at DESC
       LIMIT 30`, [websiteId]);
        const walletRes = await queryDb(`SELECT COUNT(*) as total_wallets, COALESCE(SUM(balance), 0) as total_wallet_balance
       FROM website_student_wallets
       WHERE website_id = $1`, [websiteId]);
        return NextResponse.json({
            success: true,
            fee_heads: headsRes.rows || [],
            fee_structures: structuresRes.rows || [],
            invoices: invoicesRes.rows || [],
            refund_requests: refundsRes.rows || [],
            wallet_summary: walletRes.rows[0] || { total_wallets: 0, total_wallet_balance: 0 },
        });
    }
    catch (error: any) {
        console.error('Error in fee-accounting GET:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'create');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json();
        const { action } = body;
        const websiteId = auth.website.id;
        if (action === 'create_head') {
            const { name, code, category, is_taxable } = body;
            if (!name) {
                return NextResponse.json({ success: false, error: 'Fee head name is required' }, { status: 400 });
            }
            const res = await queryDb(`INSERT INTO website_fee_heads (website_id, name, code, category, is_taxable)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING *`, [websiteId, name.trim(), code || null, category || 'academic', Boolean(is_taxable)]);
            return NextResponse.json({ success: true, message: 'Fee head account created', head: res.rows[0] });
        }
        if (action === 'create_structure') {
            const { head_id, class_id, session_id, amount, frequency, due_day, fine_rule } = body;
            if (!head_id || !amount) {
                return NextResponse.json({ success: false, error: 'Head ID and amount are required' }, { status: 400 });
            }
            const headOk = await queryDb(`SELECT id FROM website_fee_heads WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(head_id), websiteId]);
            if (headOk.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Fee head not found for this institution.' }, { status: 404 });
            }
            if (class_id) {
                const clsOk = await queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(class_id), websiteId]);
                if (clsOk.rows.length === 0) {
                    return NextResponse.json({ success: false, error: 'Class not found for this institution.' }, { status: 404 });
                }
            }
            if (session_id) {
                const sesOk = await queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(session_id), websiteId]);
                if (sesOk.rows.length === 0) {
                    return NextResponse.json({ success: false, error: 'Session not found for this institution.' }, { status: 404 });
                }
            }
            const res = await queryDb(`INSERT INTO website_fee_structures (website_id, head_id, class_id, session_id, amount, frequency, due_day, fine_rule)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`, [websiteId, head_id, class_id || null, session_id || null, parseFloat(amount), frequency || 'monthly', parseInt(due_day || 10, 10), JSON.stringify(fine_rule || {})]);
            return NextResponse.json({ success: true, message: 'Fee structure configured', structure: res.rows[0] });
        }
        if (action === 'create_waiver') {
            const { student_id, head_id, waiver_type, waiver_value, reason } = body;
            if (!student_id || !waiver_value) {
                return NextResponse.json({ success: false, error: 'Student ID and waiver value required' }, { status: 400 });
            }
            const stuOk = await queryDb(`SELECT id FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(student_id), websiteId]);
            if (stuOk.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Student not found for this institution.' }, { status: 404 });
            }
            if (head_id) {
                const headOk = await queryDb(`SELECT id FROM website_fee_heads WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(head_id), websiteId]);
                if (headOk.rows.length === 0) {
                    return NextResponse.json({ success: false, error: 'Fee head not found for this institution.' }, { status: 404 });
                }
            }
            const res = await queryDb(`INSERT INTO website_fee_waivers (website_id, student_id, head_id, waiver_type, waiver_value, reason)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING *`, [websiteId, student_id, head_id || null, waiver_type || 'percentage', parseFloat(waiver_value), reason || 'Concession']);
            return NextResponse.json({ success: true, message: 'Fee waiver granted', waiver: res.rows[0] });
        }
        return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in fee-accounting POST:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminAccess(request, context, 'delete');
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const headId = searchParams.get('head_id');
        const structureId = searchParams.get('structure_id');
        const websiteId = auth.website.id;
        if (headId) {
            await queryDb(`DELETE FROM website_fee_heads WHERE id = $1 AND website_id = $2`, [headId, websiteId]);
            return NextResponse.json({ success: true, message: 'Fee head deleted' });
        }
        if (structureId) {
            await queryDb(`DELETE FROM website_fee_structures WHERE id = $1 AND website_id = $2`, [structureId, websiteId]);
            return NextResponse.json({ success: true, message: 'Fee structure deleted' });
        }
        return NextResponse.json({ success: false, error: 'Target ID not provided' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in fee-accounting DELETE:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
