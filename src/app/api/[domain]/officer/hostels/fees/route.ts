import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import { confirmPendingAllocationInTx, generateHostelRecurringBills } from 'src/lib/hostels/hostelEngine';
import { creditWebsiteFundTx } from 'src/lib/database/funds';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website, actor } = auth;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const hostelId = searchParams.get('hostel_id') || '';
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    if (searchParams.get('sync_auto') === '1') {
      await generateHostelRecurringBills({ websiteId: Number(website.id), actorName: actor?.name || 'System Auto' }).catch(() => {});
    }

    const conditions = ['p.website_id = $1'];
    const params: any[] = [website.id];
    let pIdx = 2;
    if (status && status !== 'all') {
      if (status === 'unpaid') conditions.push(`p.payment_status IN ('unpaid', 'partially_paid', 'failed')`);
      else {
        conditions.push(`p.payment_status = $${pIdx++}`);
        params.push(status);
      }
    }
    if (hostelId) {
      conditions.push(`p.hostel_id = $${pIdx++}`);
      params.push(hostelId);
    }

    const [paymentsRes, metricsRes, admFeesRes, recurringRes, triggerRes] = await Promise.all([
      queryDb(
        `SELECT p.*, h.name AS hostel_name, r.room_number, s.seat_number, stu.registration_no, stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                GREATEST(p.amount + p.fine_amount - p.paid_amount, 0)::numeric(10,2) AS net_due
         FROM website_hostel_fee_payments p
         JOIN website_students stu ON stu.id = p.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_hostels h ON h.id = p.hostel_id
         LEFT JOIN website_hostel_rooms r ON r.id = p.room_id
         LEFT JOIN website_hostel_seats s ON s.id = p.seat_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY p.created_at DESC, p.id DESC`,
        params
      ),
      queryDb(
        `SELECT COUNT(*)::int AS total_invoices,
                COUNT(CASE WHEN payment_status = 'paid' THEN 1 END)::int AS paid_count,
                COUNT(CASE WHEN payment_status IN ('unpaid', 'partially_paid', 'failed') THEN 1 END)::int AS unpaid_count,
                COALESCE(SUM(amount + fine_amount), 0)::numeric(12,2) AS total_billed,
                COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS total_collected,
                COALESCE(SUM(CASE WHEN payment_status IN ('unpaid', 'partially_paid', 'failed') THEN GREATEST(amount + fine_amount - paid_amount, 0) ELSE 0 END), 0)::numeric(12,2) AS total_due
         FROM website_hostel_fee_payments WHERE website_id = $1`,
        [website.id]
      ),
      queryDb(`SELECT af.*, h.name AS hostel_name FROM website_hostel_admission_fees af JOIN website_hostels h ON h.id = af.hostel_id WHERE af.website_id = $1`, [website.id]),
      queryDb(`SELECT hf.*, h.name AS hostel_name FROM website_hostel_fees hf JOIN website_hostels h ON h.id = hf.hostel_id WHERE hf.website_id = $1`, [website.id]),
      queryDb(`SELECT * FROM website_fee_trigger_configs WHERE website_id = $1 AND fee_domain = 'hostel_fees' LIMIT 1`, [website.id]),
    ]);

    return NextResponse.json({
      success: true,
      currency,
      permissions,
      payload: {
        payments: paymentsRes.rows,
        metrics: metricsRes.rows[0] || {},
        admissionFees: admFeesRes.rows,
        recurringFees: recurringRes.rows,
        triggerConfig: triggerRes.rows[0] || { trigger_mode: 'manual' },
        currency,
        permissions,
      },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load hostel fees.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'trigger_generate').trim();
    const auth = await verifyHostelAdminAccess(request, context, action === 'collect' ? 'edit' : 'create');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website, actor } = auth;

    if (action === 'trigger_generate' || action === 'generate') {
      const gen = await generateHostelRecurringBills({
        websiteId: Number(website.id),
        hostelId: body.hostel_id ? Number(body.hostel_id) : null,
        hostelFeeId: body.hostel_fee_id ? Number(body.hostel_fee_id) : null,
        actorName: actor?.name || 'Officer',
        forceManual: true,
      });
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: `Generated ${gen.createdCount} invoice(s).`, payload: gen }, { status: 201 });
    }

    if (action === 'collect') {
      const { invoice_id, paid_amount, payment_method = 'cash', notes } = body;
      if (!invoice_id) return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
      await client.query('BEGIN');
      const r = await client.query(`SELECT * FROM website_hostel_fee_payments WHERE id = $1 AND website_id = $2 FOR UPDATE`, [invoice_id, website.id]);
      if (r.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
      }
      const inv = r.rows[0];
      const totalBilled = Number(inv.amount || 0) + Number(inv.fine_amount || 0);
      const collectNow = paid_amount !== undefined && paid_amount !== '' ? Math.max(0, parseFloat(paid_amount) || 0) : Math.max(0, totalBilled - Number(inv.paid_amount || 0));
      const newPaid = Math.min(totalBilled, Number(inv.paid_amount || 0) + collectNow);
      const nextStatus = newPaid >= totalBilled - 0.01 ? 'paid' : 'partially_paid';

      const upd = await client.query(
        `UPDATE website_hostel_fee_payments
         SET paid_amount = $1, payment_status = $2, payment_method = $3, collection_channel = 'counter',
             paid_date = CASE WHEN $2 = 'paid' THEN CURRENT_TIMESTAMP ELSE paid_date END,
             received_by = $4, notes = COALESCE(NULLIF($5, ''), notes), updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 AND website_id = $7 RETURNING *`,
        [newPaid, nextStatus, payment_method, actor?.name || 'Officer', notes?.trim() || '', invoice_id, website.id]
      );
      if (collectNow > 0) {
        await creditWebsiteFundTx(client, {
          websiteId: Number(website.id),
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'hostel_fees',
          amount: collectNow,
          currency: inv.currency || 'BDT',
          idempotencyKey: `hostel_fee:${inv.id}:${newPaid.toFixed(2)}`,
          title: `Hostel Fee — ${inv.title || inv.invoice_no}`,
          vendorOrPayer: inv.student_id ? `Student #${inv.student_id}` : 'Student',
          referenceNo: inv.invoice_no,
          notes: notes?.trim() || `Collected via ${payment_method}`,
          createdByName: actor?.name || 'Officer',
        });
      }
      if (nextStatus === 'paid' && inv.allocation_id && inv.fee_category === 'admission_fee') {
        await confirmPendingAllocationInTx(client, { websiteId: Number(website.id), allocationId: Number(inv.allocation_id) });
      }
      await client.query('COMMIT');
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Payment collected.', payload: { payment: upd.rows[0] } });
    }

    return NextResponse.json({ success: false, error: 'Unsupported action.' }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error?.message || 'Action failed.' }, { status: 500 });
  } finally {
    client.release();
  }
}
