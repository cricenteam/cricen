import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';
import { confirmPendingAllocationInTx, generateHostelRecurringBills } from 'src/lib/hostels/hostelEngine';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'trigger_generate').trim();
    const targetHostelId = body.hostel_id ? Number(body.hostel_id) : null;

    const auth = await verifyTeacherProvostAccess(request, context, targetHostelId);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, provostHostelIds } = auth;
    const currency = website.currency || 'BDT';

    if (action === 'toggle_trigger_mode') {
      const nextMode = body.trigger_mode === 'auto' ? 'auto' : 'manual';
      const up = await client.query(
        `INSERT INTO website_fee_trigger_configs (
           website_id, fee_domain, trigger_mode, auto_notify_email, auto_notify_sms, default_due_day
         ) VALUES ($1, 'hostel_fees', $2, $3, $4, $5)
         ON CONFLICT (website_id, fee_domain) DO UPDATE SET
           trigger_mode = EXCLUDED.trigger_mode,
           auto_notify_email = EXCLUDED.auto_notify_email,
           auto_notify_sms = EXCLUDED.auto_notify_sms,
           default_due_day = EXCLUDED.default_due_day,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          nextMode,
          body.auto_notify_email !== undefined ? Boolean(body.auto_notify_email) : true,
          body.auto_notify_sms !== undefined ? Boolean(body.auto_notify_sms) : true,
          Math.min(Math.max(parseInt(String(body.default_due_day || 10), 10) || 10, 1), 31),
        ]
      );
      return NextResponse.json({
        success: true,
        message: `Hostel fee trigger switched to ${nextMode.toUpperCase()}.`,
        triggerConfig: up.rows[0],
      });
    }

    if (action === 'save_admission_fee') {
      const { hostel_id, room_type = 'all', title = 'Hostel Seat Admission Fee', amount, description = '', is_active = true } = body;
      if (!hostel_id || !provostHostelIds.includes(Number(hostel_id))) {
        return NextResponse.json({ success: false, error: 'Forbidden: Hostel must be assigned to you.' }, { status: 403 });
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
      return NextResponse.json({ success: true, message: 'Hostel admission fee saved.', admissionFee: res.rows[0] }, { status: 201 });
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
      if (!hostel_id || !provostHostelIds.includes(Number(hostel_id))) {
        return NextResponse.json({ success: false, error: 'Forbidden: Hostel must be assigned to you.' }, { status: 403 });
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
           WHERE id = $12 AND website_id = $13 AND hostel_id = ANY($14::bigint[]) RETURNING *`,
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
            provostHostelIds,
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
          actorName: `Provost ${teacher.name}`,
        }).catch(() => {});
      }
      await invalidateHostelsCache(website.id);
      return NextResponse.json({ success: true, message: 'Hostel recurring fee saved.', feeRule: saved }, { status: 201 });
    }

    if (action === 'trigger_generate') {
      const targetIds = targetHostelId ? [targetHostelId] : provostHostelIds;
      let totalCreated = 0;
      let totalSkipped = 0;
      let totalRules = 0;
      for (const hid of targetIds) {
        const r = await generateHostelRecurringBills({
          websiteId: Number(website.id),
          hostelId: hid,
          hostelFeeId: body.hostel_fee_id ? Number(body.hostel_fee_id) : null,
          actorName: `Provost ${teacher.name}`,
          forceManual: true,
        });
        totalCreated += r.createdCount;
        totalSkipped += r.skippedCount;
        totalRules += r.rulesProcessed;
      }
      await invalidateHostelsCache(website.id);
      return NextResponse.json({
        success: true,
        message: `Generated ${totalCreated} invoice(s) across ${totalRules} fee rule(s), skipped ${totalSkipped}.`,
      }, { status: 201 });
    }

    if (action === 'collect') {
      const { invoice_id, paid_amount, payment_method = 'cash', notes } = body;
      if (!invoice_id) {
        return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
      }
      await client.query('BEGIN');
      const invRes = await client.query(
        `SELECT p.*, COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_phone
         FROM website_hostel_fee_payments p
         LEFT JOIN website_student_info info ON info.student_id = p.student_id
         WHERE p.id = $1 AND p.website_id = $2 AND p.hostel_id = ANY($3::bigint[])
         FOR UPDATE OF p`,
        [invoice_id, website.id, provostHostelIds]
      );
      if (invRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Forbidden or invoice not found.' }, { status: 403 });
      }
      const inv = invRes.rows[0];
      const totalBilled = Number(inv.amount || 0) + Number(inv.fine_amount || 0);
      const collectNow =
        paid_amount !== undefined && paid_amount !== '' && paid_amount !== null
          ? Math.max(0, parseFloat(paid_amount) || 0)
          : Math.max(0, totalBilled - Number(inv.paid_amount || 0));
      const newPaid = Math.min(totalBilled, Number(inv.paid_amount || 0) + collectNow);
      const nextStatus = newPaid >= totalBilled - 0.01 ? 'paid' : 'partially_paid';

      const upd = await client.query(
        `UPDATE website_hostel_fee_payments
         SET paid_amount = $1, payment_status = $2, payment_method = $3, collection_channel = 'counter',
             paid_date = CASE WHEN $2 = 'paid' THEN CURRENT_TIMESTAMP ELSE paid_date END,
             received_by = $4, notes = COALESCE(NULLIF($5, ''), notes), updated_at = CURRENT_TIMESTAMP
         WHERE id = $6 AND website_id = $7 RETURNING *`,
        [newPaid, nextStatus, payment_method, `Provost ${teacher.name}`, notes?.trim() || '', invoice_id, website.id]
      );

      if (collectNow > 0) {
        await creditWebsiteFundTx(client, {
          websiteId: Number(website.id),
          fundId: body.fund_id ? Number(body.fund_id) : null,
          purpose: 'hostel_fees',
          amount: collectNow,
          currency: inv.currency || currency,
          idempotencyKey: `hostel_fee:${inv.id}:${newPaid.toFixed(2)}`,
          title: `Hostel Fee (Provost) — ${inv.title || inv.invoice_no}`,
          vendorOrPayer: inv.student_name || `Student #${inv.student_id}`,
          referenceNo: inv.invoice_no,
          notes: notes?.trim() || `Collected via ${payment_method}`,
          createdByName: `Provost ${teacher.name}`,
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
        message: `Received ${inv.currency} ${collectNow.toFixed(2)} for ${inv.title} (Invoice ${inv.invoice_no}).${allocationConfirmed ? ' Your seat allocation is now ALLOCATED.' : ''}`,
        manualTrigger: true,
      }).catch(() => {});

      return NextResponse.json({
        success: true,
        message: allocationConfirmed
          ? 'Admission fee settled; seat transitioned from pending to allocated.'
          : 'Hostel fee payment recorded.',
        payment: upd.rows[0],
        allocationConfirmed,
      });
    }

    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    return NextResponse.json({ success: false, error: error?.message || 'Failed to process hostel fee action.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, provostHostelIds } = auth;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind') || 'fee_rule';
    const id = Number(searchParams.get('id'));
    if (!Number.isFinite(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid ID is required.' }, { status: 400 });
    }

    if (kind === 'admission_fee') {
      await queryDb(
        `DELETE FROM website_hostel_admission_fees WHERE id = $1 AND website_id = $2 AND hostel_id = ANY($3::bigint[])`,
        [id, website.id, provostHostelIds]
      );
    } else {
      await queryDb(
        `DELETE FROM website_hostel_fees WHERE id = $1 AND website_id = $2 AND hostel_id = ANY($3::bigint[])`,
        [id, website.id, provostHostelIds]
      );
    }
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Delete failed' }, { status: 500 });
  }
}
