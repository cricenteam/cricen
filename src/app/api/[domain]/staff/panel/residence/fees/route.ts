import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { getResidenceActionPermissions, verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceFeesCache, invalidateResidenceCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const hallId = searchParams.get('hall_id') || '';
    const monthName = searchParams.get('month_name') || '';
    const search = (searchParams.get('search') || '').trim();

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const cacheKey = `list:st=${status}:h=${hallId || 'all'}:m=${monthName.toLowerCase()}:q=${search.toLowerCase()}`;
    const data = await fetchResidenceFeesCache(website.id, cacheKey, async () => {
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
      if (hallId) {
        conditions.push(`p.hall_id = $${pIdx++}`);
        params.push(hallId);
      }
      if (monthName) {
        conditions.push(`p.month_name ILIKE $${pIdx++}`);
        params.push(`%${monthName}%`);
      }
      if (search) {
        conditions.push(
          `(p.invoice_no ILIKE $${pIdx} OR p.title ILIKE $${pIdx} OR COALESCE(p.transaction_id, '') ILIKE $${pIdx} OR stu.registration_no ILIKE $${pIdx} OR COALESCE(stu.roll_no, '') ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx})`
        );
        params.push(`%${search}%`);
        pIdx++;
      }

      const [paymentsRes, metricsRes] = await Promise.all([
        queryDb(
          `SELECT p.*,
                  h.name AS hall_name,
                  r.room_number,
                  s.seat_number,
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
           FROM website_hall_fee_payments p
           JOIN website_students stu ON stu.id = p.student_id
           LEFT JOIN website_student_info info ON info.student_id = stu.id
           LEFT JOIN website_departments dept ON dept.id = stu.department_id AND dept.website_id = stu.website_id
           LEFT JOIN website_classes cls ON cls.id = stu.class_id AND cls.website_id = stu.website_id
           LEFT JOIN website_sections sec ON sec.id = stu.section_id AND sec.website_id = stu.website_id
           LEFT JOIN website_sessions ses ON ses.id = stu.session_id AND ses.website_id = stu.website_id
           LEFT JOIN website_halls h ON h.id = p.hall_id
           LEFT JOIN website_hall_rooms r ON r.id = p.room_id
           LEFT JOIN website_hall_room_seats s ON s.id = p.seat_id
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
           FROM website_hall_fee_payments
           WHERE website_id = $1`,
          [website.id]
        ),
      ]);

      return {
        payments: paymentsRes.rows,
        metrics: metricsRes.rows[0] || {},
      };
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        ...data,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching residence fees:', error);
    return NextResponse.json({ success: false, error: 'Failed to load residence fee invoices.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const body = await request.json().catch(() => ({}));
    const action = body.action || 'generate';
    const perm = action === 'generate' || action === 'create_single' ? 'create' : 'edit';
    const auth = await verifyResidenceStaffAccess(request, context, perm);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const currency = website.currency || 'BDT';

    await client.query('BEGIN');

    if (action === 'generate') {
      const {
        hall_id,
        allocation_id,
        month_name = new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
        due_date,
        title,
        fine_amount = 0,
      } = body;

      const allocConds = [`a.website_id = $1`, `a.status = 'active'`];
      const allocParams: any[] = [website.id];
      if (hall_id) {
        allocParams.push(hall_id);
        allocConds.push(`a.hall_id = $${allocParams.length}`);
      }
      if (allocation_id) {
        allocParams.push(allocation_id);
        allocConds.push(`a.id = $${allocParams.length}`);
      }

      const allocsRes = await client.query(
        `SELECT a.*, h.name AS hall_name, h.monthly_fee AS hall_monthly_fee, r.rent_monthly
         FROM website_hall_seat_allocations a
         JOIN website_halls h ON h.id = a.hall_id
         JOIN website_hall_rooms r ON r.id = a.room_id
         WHERE ${allocConds.join(' AND ')}`,
        allocParams
      );

      let createdCount = 0;
      let skippedCount = 0;
      const createdInvoices: any[] = [];

      for (const alloc of allocsRes.rows) {
        const dup = await client.query(
          `SELECT id FROM website_hall_fee_payments
           WHERE website_id = $1 AND allocation_id = $2 AND LOWER(COALESCE(month_name, '')) = LOWER($3)
           LIMIT 1`,
          [website.id, alloc.id, month_name.trim()]
        );
        if (dup.rows.length > 0) {
          skippedCount++;
          continue;
        }

        const feeAmount =
          parseFloat(alloc.fee_monthly || 0) ||
          parseFloat(alloc.rent_monthly || 0) ||
          parseFloat(alloc.hall_monthly_fee || 0) ||
          0;
        const invoiceNo = `INV-HALL-${alloc.student_id}-${Date.now().toString().slice(-5)}-${Math.floor(Math.random() * 90 + 10)}`;
        const invTitle = title?.trim() || `Hall Seat Fee — ${alloc.hall_name} (${month_name})`;

        const ins = await client.query(
          `INSERT INTO website_hall_fee_payments (
             website_id, allocation_id, student_id, hall_id, room_id, seat_id,
             invoice_no, title, month_name, amount, fine_amount, paid_amount,
             currency, due_date, payment_status
           ) VALUES (
             $1, $2, $3, $4, $5, $6,
             $7, $8, $9, $10, $11, 0.00,
             $12, $13, 'unpaid'
           ) RETURNING *`,
          [
            website.id,
            alloc.id,
            alloc.student_id,
            alloc.hall_id,
            alloc.room_id,
            alloc.seat_id,
            invoiceNo,
            invTitle,
            month_name.trim(),
            feeAmount,
            Math.max(0, parseFloat(fine_amount) || 0),
            currency,
            due_date || null,
          ]
        );
        createdCount++;
        createdInvoices.push(ins.rows[0]);
      }

      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);
      return NextResponse.json({
        success: true,
        message: `Generated ${createdCount} hall fee invoice(s)${skippedCount > 0 ? `, skipped ${skippedCount} already billed` : ''}.`,
        payload: { createdCount, skippedCount, invoices: createdInvoices },
      }, { status: 201 });
    }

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
         FROM website_hall_fee_payments p
         JOIN website_students stu ON stu.id = p.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         WHERE p.id = $1 AND p.website_id = $2
         FOR UPDATE OF p`,
        [invoice_id, website.id]
      );
      if (invRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
      }
      const inv = invRes.rows[0];
      const totalRequired = parseFloat(inv.amount) + parseFloat(inv.fine_amount || 0);
      const currentPaid = parseFloat(inv.paid_amount || 0);
      const rawPay =
        paid_amount !== undefined && paid_amount !== ''
          ? parseFloat(paid_amount)
          : Math.max(0, totalRequired - currentPaid);
      if (isNaN(rawPay) || rawPay <= 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Collected amount must be greater than zero.' }, { status: 400 });
      }
      const payNow = Math.min(Math.max(0, totalRequired - currentPaid), rawPay);
      const newPaidTotal = Math.min(totalRequired, currentPaid + payNow);
      const newStatus = newPaidTotal >= totalRequired ? 'paid' : newPaidTotal > 0 ? 'partially_paid' : 'unpaid';
      const txnId = `CASH-HALL-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`;

      const upd = await client.query(
        `UPDATE website_hall_fee_payments
         SET paid_amount = $1,
             payment_status = $2,
             payment_method = $3,
             gateway_code = $3,
             transaction_id = COALESCE(transaction_id, $4),
             paid_date = CURRENT_TIMESTAMP,
             received_by = $5,
             notes = COALESCE($6, notes),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $7 AND website_id = $8
         RETURNING *`,
        [
          newPaidTotal,
          newStatus,
          payment_method || 'cash',
          txnId,
          actor?.name || 'Hall Office',
          notes?.trim() || null,
          inv.id,
          website.id,
        ]
      );

      if (payNow > 0) {
        await client.query(
          `INSERT INTO website_payment_transactions (
             website_id, gateway_code, purpose, invoice_ref, student_id,
             payer_name, payer_email, payer_phone, amount, currency,
             environment, transaction_id, status, notes
           ) VALUES ($1, $2, 'residential_fees', $3, $4, $5, $6, $7, $8, $9, 'live', $10, 'completed', $11)`,
          [
            website.id,
            payment_method || 'cash',
            inv.invoice_no,
            inv.student_id,
            inv.student_name,
            inv.student_email || null,
            inv.student_phone || null,
            payNow,
            inv.currency || currency,
            txnId,
            notes?.trim() || `Counter collection by ${actor?.name || 'Hall Office'}`,
          ]
        );
      }

      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);
      return NextResponse.json({
        success: true,
        message: `Payment of ${inv.currency || currency} ${payNow.toFixed(2)} recorded for ${inv.invoice_no}.`,
        payload: { payment: upd.rows[0] },
      });
    }

    if (action === 'waive') {
      const { invoice_id, notes } = body;
      if (!invoice_id) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
      }
      const upd = await client.query(
        `UPDATE website_hall_fee_payments
         SET payment_status = 'waived',
             notes = COALESCE($1, notes),
             received_by = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3 AND website_id = $4
         RETURNING *`,
        [notes?.trim() || 'Waived by hall authority', actor?.name || 'Hall Office', invoice_id, website.id]
      );
      if (upd.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
      }
      await client.query('COMMIT');
      await invalidateResidenceCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Invoice waived.',
        payload: { payment: upd.rows[0] },
      });
    }

    await client.query('ROLLBACK');
    return NextResponse.json({ success: false, error: `Unsupported action: ${action}` }, { status: 400 });
  } catch (error: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error in POST /residence/fees:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to process residence fee action.' }, { status: 500 });
  } finally {
    client.release();
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Invoice ID is required.' }, { status: 400 });
    }

    const check = await queryDb(
      `SELECT id, payment_status FROM website_hall_fee_payments WHERE id = $1 AND website_id = $2`,
      [id, website.id]
    );
    if (check.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Invoice not found.' }, { status: 404 });
    }
    if (check.rows[0].payment_status === 'paid') {
      return NextResponse.json({ success: false, error: 'Paid invoices cannot be deleted.' }, { status: 409 });
    }

    await queryDb(`DELETE FROM website_hall_fee_payments WHERE id = $1 AND website_id = $2`, [id, website.id]);
    await invalidateResidenceCache(website.id);
    return NextResponse.json({ success: true, message: 'Invoice removed.' });
  } catch (error: any) {
    console.error('Error deleting residence fee invoice:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete invoice.' }, { status: 500 });
  }
}
