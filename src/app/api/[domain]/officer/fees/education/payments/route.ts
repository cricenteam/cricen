import { NextResponse } from 'next/server';
import pool, { queryDb } from 'src/lib/database/db';
import { verifyEducationFeeAccess } from 'src/lib/middleware/education_fee_auth';
import { creditWebsiteFundTx } from 'src/lib/database/funds';
import { syncAutoEducationFees } from 'src/lib/fees/educationFeeEngine';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyEducationFeeAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, actor } = auth;
        await syncAutoEducationFees(website.id, { actorName: actor?.name || 'System Auto-Apply' });

        const { searchParams } = new URL(request.url);
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '20', 10)));
        const offset = (page - 1) * limit;
        const status = searchParams.get('status') || 'all';
        const departmentId = searchParams.get('department_id');
        const classId = searchParams.get('class_id');
        const sectionId = searchParams.get('section_id');
        const sessionId = searchParams.get('session_id');
        const semesterId = searchParams.get('semester_id');
        const feeType = searchParams.get('fee_type');
        const monthName = searchParams.get('month_name');
        const search = searchParams.get('search')?.trim();
        const whereClauses = ['p.website_id = $1'];
        const params: any[] = [website.id];
        let idx = 2;
        if (status && status !== 'all') {
            if (status === 'unpaid') {
                whereClauses.push(`p.payment_status IN ('unpaid', 'partially_paid')`);
            }
            else {
                whereClauses.push(`p.payment_status = $${idx++}`);
                params.push(status);
            }
        }
        if (departmentId && departmentId !== 'all') {
            whereClauses.push(`p.department_id = $${idx++}`);
            params.push(departmentId);
        }
        if (classId && classId !== 'all') {
            whereClauses.push(`p.class_id = $${idx++}`);
            params.push(classId);
        }
        if (sectionId && sectionId !== 'all') {
            whereClauses.push(`p.section_id = $${idx++}`);
            params.push(sectionId);
        }
        if (sessionId && sessionId !== 'all') {
            whereClauses.push(`p.session_id = $${idx++}`);
            params.push(sessionId);
        }
        if (semesterId && semesterId !== 'all') {
            whereClauses.push(`p.semester_id = $${idx++}`);
            params.push(semesterId);
        }
        if (feeType && feeType !== 'all') {
            whereClauses.push(`p.fee_type = $${idx++}`);
            params.push(feeType);
        }
        if (monthName && monthName !== 'all') {
            whereClauses.push(`p.month_name = $${idx++}`);
            params.push(monthName);
        }
        if (search) {
            whereClauses.push(`(
        p.invoice_no ILIKE $${idx} OR
        p.title ILIKE $${idx} OR
        COALESCE(i.name, i.data->>'name', '') ILIKE $${idx} OR
        s.registration_no ILIKE $${idx} OR
        s.roll_no ILIKE $${idx} OR
        p.transaction_id ILIKE $${idx}
      )`);
            params.push(`%${search}%`);
            idx++;
        }
        const whereString = whereClauses.join(' AND ');
        const statsQuery = `
      SELECT 
        COUNT(*)::int AS total_records,
        COALESCE(SUM(p.amount + p.fine_amount), 0)::numeric(12, 2) AS total_billed,
        COALESCE(SUM(p.paid_amount), 0)::numeric(12, 2) AS total_collected,
        COALESCE(SUM(CASE WHEN p.payment_status IN ('unpaid', 'partially_paid') THEN (p.amount + p.fine_amount - p.paid_amount) ELSE 0 END), 0)::numeric(12, 2) AS total_pending,
        COUNT(CASE WHEN p.payment_status = 'paid' THEN 1 END)::int AS paid_count,
        COUNT(CASE WHEN p.payment_status IN ('unpaid', 'partially_paid') THEN 1 END)::int AS unpaid_count,
        COUNT(CASE WHEN p.payment_status = 'waived' THEN 1 END)::int AS waived_count
      FROM website_education_fee_payments p
      JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
      LEFT JOIN website_student_info i ON i.student_id = s.id
      WHERE ${whereString}
    `;
        const statsRes = await queryDb(statsQuery, params);
        const stats = statsRes.rows[0] || {
            total_records: 0,
            total_billed: '0.00',
            total_collected: '0.00',
            total_pending: '0.00',
            paid_count: 0,
            unpaid_count: 0,
            waived_count: 0,
        };
        const dataQuery = `
      SELECT p.*,
             d.name AS department_name,
             c.name AS class_name,
             sec.name AS section_name,
             sess.name AS session_name,
             sem.name AS semester_name,
             ft.name AS fee_type_name,
             f.apply_mode AS rule_apply_mode,
             s.roll_no,
             s.registration_no,
             COALESCE(i.name, i.data->>'name') AS student_name,
             COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
             (p.amount + p.fine_amount - p.paid_amount) AS net_due
      FROM website_education_fee_payments p
      JOIN website_students s ON s.id = p.student_id AND s.website_id = p.website_id
      LEFT JOIN website_student_info i ON i.student_id = s.id
      LEFT JOIN website_departments d ON d.id = p.department_id AND d.website_id = p.website_id
      LEFT JOIN website_classes c ON c.id = p.class_id AND c.website_id = p.website_id
      LEFT JOIN website_sections sec ON sec.id = p.section_id AND sec.website_id = p.website_id
      LEFT JOIN website_sessions sess ON sess.id = p.session_id AND sess.website_id = p.website_id
      LEFT JOIN website_semesters sem ON sem.id = p.semester_id AND sem.website_id = p.website_id
      LEFT JOIN website_education_fee_types ft ON ft.id = p.fee_type_id AND ft.website_id = p.website_id
      LEFT JOIN website_education_fees f ON f.id = p.education_fee_id AND f.website_id = p.website_id
      WHERE ${whereString}
      ORDER BY p.id DESC
      LIMIT $${idx++} OFFSET $${idx++}
    `;
        const dataParams = [...params, limit, offset];
        const dataRes = await queryDb(dataQuery, dataParams);
        const totalPages = Math.ceil(stats.total_records / limit) || 1;
        return NextResponse.json({
            success: true,
            data: dataRes.rows,
            pagination: {
                page,
                limit,
                total: stats.total_records,
                totalPages,
            },
            stats,
        });
    }
    catch (error: any) {
        console.error('Error listing education fee payments:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to list payments.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyEducationFeeAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, actor } = auth;
        const body = await request.json().catch(() => ({}));
        const { payment_id, paid_amount, payment_method = 'cash', collection_channel = 'counter_cash', counter_receipt_no = '', transaction_id = '', notes = '' } = body;
        if (!payment_id) {
            return NextResponse.json({ success: false, error: 'payment_id is required.' }, { status: 400 });
        }
        const paymentRes = await queryDb(`SELECT * FROM website_education_fee_payments WHERE id = $1 AND website_id = $2`, [payment_id, website.id]);
        if (paymentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Fee payment record not found.' }, { status: 404 });
        }
        const record = paymentRes.rows[0];
        const totalRequired = parseFloat(record.amount) + parseFloat(record.fine_amount || 0);
        const payingAmount = paid_amount !== undefined && paid_amount !== ''
            ? parseFloat(paid_amount)
            : (totalRequired - parseFloat(record.paid_amount || 0));
        if (isNaN(payingAmount) || payingAmount <= 0) {
            return NextResponse.json({ success: false, error: 'Paid amount must be a positive number.' }, { status: 400 });
        }
        const newPaidAmount = parseFloat(record.paid_amount || 0) + payingAmount;
        const newStatus = newPaidAmount >= totalRequired ? 'paid' : 'partially_paid';
        const txnId = transaction_id ? String(transaction_id).trim() : `REC-${Date.now().toString().slice(-6)}`;
        const receiptNo = counter_receipt_no ? String(counter_receipt_no).trim() : `CNT-${Date.now().toString().slice(-6)}`;
        const client = await pool.connect();
        let updateRes: any;
        try {
            await client.query('BEGIN');
            updateRes = await client.query(`UPDATE website_education_fee_payments
       SET paid_amount = $1,
           payment_status = $2,
           payment_method = $3,
           transaction_id = COALESCE(NULLIF($4, ''), transaction_id),
           paid_date = CURRENT_TIMESTAMP,
           received_by = $5,
           notes = COALESCE(NULLIF($6, ''), notes),
           collection_channel = COALESCE(NULLIF($7, ''), collection_channel, 'counter_cash'),
           collected_by_type = $8,
           collected_by_id = $9,
           collected_by_name = $5,
           counter_receipt_no = COALESCE(NULLIF($10, ''), counter_receipt_no),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $11 AND website_id = $12
       RETURNING *`, [
                newPaidAmount,
                newStatus,
                payment_method,
                txnId,
                actor?.name || 'Officer Desk',
                notes ? String(notes).trim() : null,
                collection_channel || 'counter_cash',
                actor?.type || 'officer',
                actor?.id || null,
                receiptNo,
                payment_id,
                website.id,
            ]);
            if (newStatus === 'paid' && (String(record.fee_type || '').toLowerCase() === 'admission' || record.student_id)) {
                await client.query(
                    `UPDATE website_students
                     SET admission_fee_paid = TRUE, updated_at = NOW()
                     WHERE website_id = $1 AND (admission_fee_payment_id = $2 OR (id = $3 AND LOWER(COALESCE($4, '')) = 'admission'))`,
                    [website.id, record.id, record.student_id || null, record.fee_type || '']
                ).catch(() => {});
            }
            await creditWebsiteFundTx(client, {
                websiteId: website.id,
                fundId: body.fund_id ? Number(body.fund_id) : null,
                purpose: 'education_fees',
                amount: payingAmount,
                currency: record.currency || website.default_currency || 'BDT',
                idempotencyKey: `edu_fee:${record.id}:${receiptNo}`,
                title: `Education Fee — ${record.title || record.invoice_no || `#${record.id}`}`,
                vendorOrPayer: record.student_id ? `Student #${record.student_id}` : 'Student',
                referenceNo: receiptNo,
                notes: notes ? String(notes).trim() : `Collected via ${payment_method}`,
                createdByName: actor?.name || 'Officer Desk',
            });
            await client.query('COMMIT');
        } catch (txErr) {
            await client.query('ROLLBACK').catch(() => {});
            throw txErr;
        } finally {
            client.release();
        }
        return NextResponse.json({
            success: true,
            message: `Payment of ৳${payingAmount.toFixed(2)} recorded successfully (${newStatus}).`,
            data: updateRes.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error recording admin fee collection:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to record payment.' }, { status: 500 });
    }
}
export async function PATCH(request: any, context: any) {
    try {
        const auth = await verifyEducationFeeAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, actor } = auth;
        const body = await request.json().catch(() => ({}));
        const { payment_id, action = 'waive', notes = '', fine_amount } = body;
        if (!payment_id) {
            return NextResponse.json({ success: false, error: 'payment_id is required.' }, { status: 400 });
        }
        const paymentRes = await queryDb(`SELECT * FROM website_education_fee_payments WHERE id = $1 AND website_id = $2`, [payment_id, website.id]);
        if (paymentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Fee payment record not found.' }, { status: 404 });
        }
        if (action === 'waive') {
            const updateRes = await queryDb(`UPDATE website_education_fee_payments
         SET payment_status = 'waived',
             notes = CONCAT(COALESCE(notes, ''), ' [Waived by ', $1::text, ' at ', CURRENT_TIMESTAMP::text, ']'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND website_id = $3
         RETURNING *`, [actor?.name || 'Admin', payment_id, website.id]);
            const waivedRow = updateRes.rows[0];
            if (waivedRow) {
                await queryDb(
                    `UPDATE website_students
                     SET admission_fee_paid = TRUE, updated_at = NOW()
                     WHERE website_id = $1 AND (admission_fee_payment_id = $2 OR (id = $3 AND LOWER(COALESCE($4, '')) = 'admission'))`,
                    [website.id, waivedRow.id, waivedRow.student_id || null, waivedRow.fee_type || '']
                ).catch(() => {});
            }
            return NextResponse.json({
                success: true,
                message: 'Fee invoice has been waived.',
                data: updateRes.rows[0],
            });
        }
        if (action === 'waive_fine') {
            const updateRes = await queryDb(`UPDATE website_education_fee_payments
         SET fine_amount = 0.00,
             notes = CONCAT(COALESCE(notes, ''), ' [Fine waived by ', $1::text, ']'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2 AND website_id = $3
         RETURNING *`, [actor?.name || 'Admin', payment_id, website.id]);
            return NextResponse.json({
                success: true,
                message: 'Late fine has been waived.',
                data: updateRes.rows[0],
            });
        }
        return NextResponse.json({ success: false, error: 'Unknown action specified.' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error modifying fee payment:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to modify payment record.' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyEducationFeeAccess(request, context, 'delete');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Payment record ID is required.' }, { status: 400 });
        }
        const check = await queryDb(`SELECT paid_amount FROM website_education_fee_payments WHERE id = $1 AND website_id = $2`, [id, website.id]);
        if (check.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Record not found.' }, { status: 404 });
        }
        if (parseFloat(check.rows[0].paid_amount || 0) > 0) {
            return NextResponse.json({
                success: false,
                error: 'Cannot delete a fee record that already has payments recorded.',
            }, { status: 400 });
        }
        await queryDb(`DELETE FROM website_education_fee_payments WHERE id = $1 AND website_id = $2`, [id, website.id]);
        return NextResponse.json({
            success: true,
            message: 'Unpaid fee invoice deleted successfully.',
        });
    }
    catch (error: any) {
        console.error('Error deleting fee payment:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete record.' }, { status: 500 });
    }
}
