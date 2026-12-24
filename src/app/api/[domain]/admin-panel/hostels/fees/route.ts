import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, resolveHostelAdminActorId, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import { confirmPendingAllocationInTx, generateHostelRecurringBills } from 'src/lib/hostels/hostelEngine';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const hostelId = searchParams.get('hostel_id') || '';
    const monthName = searchParams.get('month_name') || '';
    const feeCategory = searchParams.get('fee_category') || 'all';
    const search = (searchParams.get('search') || '').trim();

    if (searchParams.get('sync_auto') === '1') {
      await generateHostelRecurringBills({
        websiteId: Number(website.id),
        actorName: actor?.name || 'System Auto-Apply',
      }).catch(() => {});
    }

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const conditions = ['p.website_id = $1'];
    const params: any[] = [website.id];
    let pIdx = 2;

    if (status && status !== 'all') {
      if (status === 'unpaid') {
        conditions.push(`p.payment_status IN ('unpaid', 'partially_paid', 'failed')`);
      } else {
        conditions.push(`p.payment_status = $${pIdx++}`);
        params.push(status);
      }
    }
    if (hostelId) {
      conditions.push(`p.hostel_id = $${pIdx++}`);
      params.push(hostelId);
    }
    if (feeCategory && feeCategory !== 'all') {
      conditions.push(`p.fee_category = $${pIdx++}`);
      params.push(feeCategory);
    }
    if (monthName) {
      conditions.push(`(p.month_name ILIKE $${pIdx} OR COALESCE(p.billing_period, '') ILIKE $${pIdx})`);
      params.push(`%${monthName}%`);
      pIdx++;
    }
    if (search) {
      conditions.push(
        `(p.invoice_no ILIKE $${pIdx} OR p.title ILIKE $${pIdx} OR COALESCE(p.transaction_id, '') ILIKE $${pIdx} OR stu.registration_no ILIKE $${pIdx} OR COALESCE(stu.roll_no, '') ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx})`
      );
      params.push(`%${search}%`);
      pIdx++;
    }

    const [paymentsRes, metricsRes, admissionFeesRes, recurringFeesRes, triggerRes, hostelsRes] = await Promise.all([
      queryDb(
        `SELECT p.*,
                h.name AS hostel_name,
                r.room_number,
                s.seat_number,
                a.status AS allocation_status,
                stu.registration_no,
                stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name,
                GREATEST(p.amount + p.fine_amount - p.paid_amount, 0)::numeric(10,2) AS net_due
         FROM website_hostel_fee_payments p
         JOIN website_students stu ON stu.id = p.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id AND dept.website_id = stu.website_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id AND cls.website_id = stu.website_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id AND sec.website_id = stu.website_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id AND ses.website_id = stu.website_id
         LEFT JOIN website_hostels h ON h.id = p.hostel_id
         LEFT JOIN website_hostel_rooms r ON r.id = p.room_id
         LEFT JOIN website_hostel_seats s ON s.id = p.seat_id
         LEFT JOIN website_hostel_allocations a ON a.id = p.allocation_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY p.created_at DESC, p.id DESC`,
        params
      ),
      queryDb(
        `SELECT
           COUNT(*)::int AS total_invoices,
           COUNT(CASE WHEN payment_status = 'paid' THEN 1 END)::int AS paid_count,
           COUNT(CASE WHEN payment_status IN ('unpaid', 'partially_paid', 'failed') THEN 1 END)::int AS unpaid_count,
           COUNT(CASE WHEN payment_status = 'waived' THEN 1 END)::int AS waived_count,
           COALESCE(SUM(amount + fine_amount), 0)::numeric(12,2) AS total_billed,
           COALESCE(SUM(paid_amount), 0)::numeric(12,2) AS total_collected,
           COALESCE(SUM(CASE WHEN payment_status IN ('unpaid', 'partially_paid', 'failed') THEN GREATEST(amount + fine_amount - paid_amount, 0) ELSE 0 END), 0)::numeric(12,2) AS total_due
         FROM website_hostel_fee_payments
         WHERE website_id = $1`,
        [website.id]
      ),
      queryDb(
        `SELECT af.*, h.name AS hostel_name
         FROM website_hostel_admission_fees af
         JOIN website_hostels h ON h.id = af.hostel_id
         WHERE af.website_id = $1
         ORDER BY h.name ASC, af.room_type ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT hf.*, h.name AS hostel_name
         FROM website_hostel_fees hf
         JOIN website_hostels h ON h.id = hf.hostel_id
         WHERE hf.website_id = $1
         ORDER BY h.name ASC, hf.billing_cycle ASC, hf.id DESC`,
        [website.id]
      ),
      queryDb(
        `SELECT * FROM website_fee_trigger_configs WHERE website_id = $1 AND fee_domain = 'hostel_fees' LIMIT 1`,
        [website.id]
      ),
      queryDb(
        `SELECT id, name, code, gender, monthly_fee FROM website_hostels WHERE website_id = $1 AND is_active = TRUE ORDER BY name ASC`,
        [website.id]
      ),
    ]);

    const triggerConfig = triggerRes.rows[0] || {
      website_id: Number(website.id),
      fee_domain: 'hostel_fees',
      trigger_mode: 'manual',
      auto_notify_email: true,
      auto_notify_sms: true,
      default_due_day: 10,
    };

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        payments: paymentsRes.rows,
        metrics: metricsRes.rows[0] || {},
        admissionFees: admissionFeesRes.rows,
        recurringFees: recurringFeesRes.rows,
        triggerConfig,
        hostels: hostelsRes.rows,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching hostel fees:', error);
    return NextResponse.json({ success: false, error: 'Failed to load hostel fee records.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'trigger_generate').trim();
    const perm = ['collect', 'waive', 'toggle_trigger_mode', 'update_admission_fee', 'update_fee_rule'].includes(action)
      ? 'edit'
      : 'create';

    const auth = await verifyHostelAdminAccess(request, context, perm);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const adminId = resolveHostelAdminActorId(auth);
    const currency = website.currency || 'BDT';

    if (action === 'toggle_trigger_mode') {
      const nextMode = body.trigger_mode === 'auto' ? 'auto' : 'manual';
      const up = await client.query(
        `INSERT INTO website_fee_trigger_configs (
           website_id, fee_domain, trigger_mode, auto_notify_email, auto_notify_sms, default_due_day, updated_by_admin_id
         ) VALUES ($1, 'hostel_fees', $2, $3, $4, $5, $6)
         ON CONFLICT (website_id, fee_domain) DO UPDATE SET
           trigger_mode = EXCLUDED.trigger_mode,
           auto_notify_email = EXCLUDED.auto_notify_email,
           auto_notify_sms = EXCLUDED.auto_notify_sms,
           default_due_day = EXCLUDED.default_due_day,
           updated_by_admin_id = EXCLUDED.updated_by_admin_id,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          nextMode,
          body.auto_notify_email !== undefined ? Boolean(body.auto_notify_email) : true,
          body.auto_notify_sms !== undefined ? Boolean(body.auto_notify_sms) : true,
          Math.min(Math.max(parseInt(String(body.default_due_day || 10), 10) || 10, 1), 31),
          adminId,
        ]
      );
      return NextResponse.json({
        success: true,
        message: `Hostel fee assignment trigger switched to ${nextMode.toUpperCase()}.`,
        triggerConfig: up.rows[0],
      });
    }

    if (action === 'save_admission_fee') {
      const { hostel_id, room_type = 'all', title = 'Hostel Seat Admission Fee', amount, description = '', is_active = true } = body;
      if (!hostel_id || amount === undefined) {
        return NextResponse.json({ success: false, error: 'Hostel and amount are required.' }, { status: 400 });
      }
      const res = await client.query(
        `INSERT INTO website_hostel_admission_fees (
           website_id, hostel_id, room_type, title, amount, currency, description, is_active
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (website_id, hostel_id, room_type) DO UPDATE SET
           title = EXCLUDED.title,
           amount = EXCLUDED.amount,
           description = EXCLUDED.description,
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [website.id, Number(hostel_id), String(room_type || 'all'), String(title).trim(), Math.max(0, Number(amount) || 0), currency, description || null, Boolean(is_active)]
      );
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Hostel admission fee rule saved.', admissionFee: res.rows[0] }, { status: 201 });
    }

    if (action === 'save_fee_rule') {
      const {
        id,
        hostel_id,
        room_type = 'all',
        title = 'Hostel Recurring Fee',
        billing_cycle = 'monthly',
        amount,
        due_day = 10,
        apply_mode = 'manual',
        apply_from = null,
        last_day = null,
        description = '',
        is_active = true,
      } = body;
      if (!hostel_id || amount === undefined) {
        return NextResponse.json({ success: false, error: 'Hostel and fee amount are required.' }, { status: 400 });
      }
      const cleanCycle = ['monthly', 'quarterly', 'yearly'].includes(String(billing_cycle).toLowerCase())
        ? String(billing_cycle).toLowerCase()
        : 'monthly';
      const cleanMode = apply_mode === 'auto' ? 'auto' : 'manual';

      let saved: any;
      if (id) {
        const u = await client.query(
          `UPDATE website_hostel_fees
           SET hostel_id = $1, room_type = $2, title = $3, billing_cycle = $4, amount = $5,
               due_day = $6, apply_mode = $7, apply_from = $8, last_day = $9, description = $10,
               is_active = $11, updated_at = CURRENT_TIMESTAMP
           WHERE id = $12 AND website_id = $13 RETURNING *`,
          [
            Number(hostel_id),
            String(room_type || 'all'),
            String(title).trim(),
            cleanCycle,
            Math.max(0, Number(amount) || 0),
            Math.min(Math.max(parseInt(String(due_day || 10), 10) || 10, 1), 31),
            cleanMode,
            apply_from || null,
            last_day || null,
            description || null,
            Boolean(is_active),
            Number(id),
            website.id,
          ]
        );
        saved = u.rows[0];
      } else {
        const ins = await client.query(
          `INSERT INTO website_hostel_fees (
             website_id, hostel_id, room_type, title, billing_cycle, amount, currency,
             due_day, apply_mode, apply_from, last_day, description, is_active
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13) RETURNING *`,
          [
            website.id,
            Number(hostel_id),
            String(room_type || 'all'),
            String(title).trim(),
            cleanCycle,
            Math.max(0, Number(amount) || 0),
            currency,
            Math.min(Math.max(parseInt(String(due_day || 10), 10) || 10, 1), 31),
            cleanMode,
            apply_from || null,
            last_day || null,
            description || null,
            Boolean(is_active),
          ]
        );
        saved = ins.rows[0];
      }

      if (saved && saved.is_active && cleanMode === 'auto') {
        await generateHostelRecurringBills({
          websiteId: Number(website.id),
          hostelFeeId: Number(saved.id),
          actorName: actor?.name || 'System Auto-Apply',
        }).catch(() => {});
      }

      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Hostel recurring fee rule saved.', feeRule: saved }, { status: 201 });
    }

    if (action === 'trigger_generate' || action === 'generate') {
      const genResult = await generateHostelRecurringBills({
        websiteId: Number(website.id),
        hostelFeeId: body.hostel_fee_id ? Number(body.hostel_fee_id) : null,
        hostelId: body.hostel_id ? Number(body.hostel_id) : null,
        actorName: actor?.name || 'Admin Manual Trigger',
        forceManual: true,
      });

      await client.query(
        `UPDATE website_fee_trigger_configs
         SET last_triggered_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND fee_domain = 'hostel_fees'`,
        [website.id]
      ).catch(() => {});

      await invalidateHostelsCache(website.id);
      return NextResponse.json({
        success: true,
        message: `Processed ${genResult.rulesProcessed} recurring fee rule(s): created ${genResult.createdCount} invoice(s), skipped ${genResult.skippedCount} existing or non-allocated.`,
        payload: genResult,
      }, { status: 201 });
    }

    await client.query('BEGIN');

    if (action === 'collect') {
      const { invoice_id, paid_amount, payment_method = 'cash', notes } = body;
      if (!invoice_id) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
      }
      const invRes = await client.query(
        `SELECT p.*, stu.registration_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_phone
         FROM website_hostel_fee_payments p
         JOIN website_students stu ON stu.id = p.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         WHERE p.id = $1 AND p.website_id = $2
         FOR UPDATE OF p`,
        [invoice_id, website.id]
      );
      if (invRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Hostel fee invoice not found.' }, { status: 404 });
      }
      const inv = invRes.rows[0];
      const totalBilled = parseFloat(inv.amount || 0) + parseFloat(inv.fine_amount || 0);
      const collectNow =
        paid_amount !== undefined && paid_amount !== '' && paid_amount !== null
          ? Math.max(0, parseFloat(paid_amount) || 0)
          : Math.max(0, totalBilled - parseFloat(inv.paid_amount || 0));
      const newPaidTotal = Math.min(totalBilled, parseFloat(inv.paid_amount || 0) + collectNow);
      const nextStatus = newPaidTotal >= totalBilled - 0.01 ? 'paid' : 'partially_paid';

      const upd = await client.query(
        `UPDATE website_hostel_fee_payments
         SET paid_amount = $1,
             payment_status = $2,
             payment_method = $3,
             collection_channel = 'counter',
             paid_date = CASE WHEN $2 = 'paid' THEN CURRENT_TIMESTAMP ELSE paid_date END,
             received_by = $4,
             notes = COALESCE(NULLIF($5, ''), notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 AND website_id = $7
         RETURNING *`,
        [newPaidTotal, nextStatus, payment_method, actor?.name || 'Admin', notes?.trim() || '', invoice_id, website.id]
      );

      if (collectNow > 0) {
        await creditWebsiteFundTx(client, {
          websiteId: Number(website.id),
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'hostel_fees',
          amount: collectNow,
          currency: inv.currency || currency,
          idempotencyKey: `hostel_fee:${inv.id}:${newPaidTotal.toFixed(2)}`,
          title: `Hostel Fee — ${inv.title || inv.invoice_no}`,
          vendorOrPayer: inv.student_name || `Student #${inv.student_id}`,
          referenceNo: inv.invoice_no,
          notes: notes?.trim() || `Collected via ${payment_method}`,
          createdByAdminId: actor?.type === 'admin' ? actor?.id : null,
          createdByName: actor?.name || 'Admin',
        });
      }

      let allocationConfirmed = false;
      if (nextStatus === 'paid' && inv.allocation_id && inv.fee_category === 'admission_fee') {
        await confirmPendingAllocationInTx(client, {
          websiteId: Number(website.id),
          allocationId: Number(inv.allocation_id),
        });
        allocationConfirmed = true;
      }

      await client.query('COMMIT');
      await invalidateHostelsCache(website.id);

      await dispatchCommunicationByPurpose({
        websiteId: Number(website.id),
        purpose: 'hostel_fee',
        recipientType: 'student',
        recipientId: inv.student_id,
        recipientName: inv.student_name,
        email: inv.student_email,
        phone: inv.student_phone,
        subject: `Hostel Payment Receipt (${inv.invoice_no})`,
        message: `Received ${inv.currency} ${collectNow.toFixed(2)} for ${inv.title} (Invoice ${inv.invoice_no}). Status: ${nextStatus.toUpperCase()}.${allocationConfirmed ? ' Your hostel seat is now ALLOCATED.' : ''}`,
        manualTrigger: true,
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        message: allocationConfirmed
          ? `Collected ${currency} ${collectNow.toFixed(2)} — seat transitioned from pending to allocated.`
          : `Collected ${currency} ${collectNow.toFixed(2)} (${nextStatus}).`,
        payload: { payment: upd.rows[0], allocationConfirmed },
      });
    }

    if (action === 'waive') {
      const { invoice_id, notes } = body;
      const invRes = await client.query(
        `UPDATE website_hostel_fee_payments
         SET payment_status = 'waived',
             notes = COALESCE(NULLIF($1, ''), 'Waived by administration'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND website_id = $3
         RETURNING *`,
        [notes?.trim() || '', invoice_id, website.id]
      );
      if (invRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
      }
      const inv = invRes.rows[0];
      if (inv.allocation_id && inv.fee_category === 'admission_fee') {
        await confirmPendingAllocationInTx(client, {
          websiteId: Number(website.id),
          allocationId: Number(inv.allocation_id),
        });
      }
      await client.query('COMMIT');
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Invoice waived.', payload: { payment: inv } });
    }

    await client.query('ROLLBACK');
    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error in hostel fees POST:', error);
    return NextResponse.json({ success: false, error: error?.message || 'Failed to process hostel fee action.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind') || 'fee_rule';
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid ID is required.' }, { status: 400 });
    }

    if (kind === 'admission_fee') {
      await queryDb(`DELETE FROM website_hostel_admission_fees WHERE id = $1 AND website_id = $2`, [id, website.id]);
    } else {
      await queryDb(`DELETE FROM website_hostel_fees WHERE id = $1 AND website_id = $2`, [id, website.id]);
    }
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Delete failed' }, { status: 500 });
  }
}
