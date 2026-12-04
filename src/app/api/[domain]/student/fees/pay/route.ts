import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyStaffAllowed } from 'src/lib/notifications/service';
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const body = await request.json().catch(() => ({}));
        const { payment_id, fee_type = 'Education Fee', payment_method = 'surjopay', account_number = '', transaction_id = '' } = body;
        if (!payment_id) {
            return NextResponse.json({ success: false, error: 'payment_id is required.' }, { status: 400 });
        }
        const cleanPaymentId = String(payment_id).replace(/^(exam|hall)-/, '');
        const isExamFee = fee_type === 'Exam Fee' || String(payment_id).startsWith('exam-');
        const isHallFee = fee_type === 'Residential Fee' || String(payment_id).startsWith('hall-');
        const txnId = transaction_id
            ? String(transaction_id).trim()
            : `TXN-${(payment_method || 'ONLINE').toUpperCase()}-${Date.now().toString().slice(-8)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        let targetAccountId = null;
        let gwCode = payment_method || 'surjopay';
        if (body.gateway_account_id) {
            const accRes = await queryDb(`SELECT id, gateway_code, currency, environment FROM website_payment_gateway_accounts WHERE id = $1 AND website_id = $2 AND is_active = TRUE`, [body.gateway_account_id, website.id]);
            if (accRes.rows.length > 0) {
                targetAccountId = accRes.rows[0].id;
                gwCode = accRes.rows[0].gateway_code;
            }
        }
        if (isHallFee) {
            const hallPayCheck = await queryDb(`SELECT * FROM website_hall_fee_payments WHERE id = $1 AND student_id = $2 AND website_id = $3`, [cleanPaymentId, session.id, website.id]);
            if (hallPayCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Residential hall fee invoice not found.' }, { status: 404 });
            }
            const rec = hallPayCheck.rows[0];
            if (rec.payment_status === 'paid') {
                return NextResponse.json({ success: false, error: 'This residential fee invoice has already been paid.' }, { status: 400 });
            }
            const totalAmount = parseFloat(rec.amount) + parseFloat(rec.fine_amount || 0);
            const updateRes = await queryDb(`UPDATE website_hall_fee_payments
         SET paid_amount = $1,
             payment_status = 'paid',
             payment_method = $2,
             gateway_code = $2,
             gateway_account_id = COALESCE($3, gateway_account_id),
             transaction_id = $4,
             paid_date = CURRENT_TIMESTAMP,
             received_by = 'Online Student Payment',
             notes = CONCAT(COALESCE(notes, ''), ' [Online paid via ', $2::text, ']'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $5 AND website_id = $6
         RETURNING *`, [totalAmount, gwCode, targetAccountId, txnId, cleanPaymentId, website.id]);
            try {
                await queryDb(`
          INSERT INTO website_payment_transactions (
            website_id, gateway_code, purpose, invoice_ref, student_id, payer_name, payer_phone,
            amount, currency, environment, transaction_id, status, gateway_account_id, created_at
          ) VALUES ($1, $2, 'residential_fees', $3, $4, $5, $6, $7, $8, 'live', $9, 'completed', $10, CURRENT_TIMESTAMP)
        `, [
                    website.id,
                    gwCode,
                    rec.invoice_no || `HALL-INV-${cleanPaymentId}`,
                    session.id,
                    session.name || 'Student',
                    session.number || account_number || null,
                    totalAmount,
                    rec.currency || website.currency || 'BDT',
                    txnId,
                    targetAccountId
                ]);
            }
            catch (txErr: any) {
                console.warn('Failed recording residential fee transaction in ledger:', txErr?.message);
            }
            await notifyStaffAllowed({
                websiteId: website.id,
                moduleSlugs: ['transactions', 'payment-residence-paid', 'payment-residence-list', 'fees', 'management-hall'],
                type: 'student_payment',
                title: `Hall Fee Paid (${rec.invoice_no || `#${cleanPaymentId}`})`,
                message: `${session.name || 'Student'} paid ${website.currency || 'BDT'} ${totalAmount} via ${gwCode}.`,
                link: '/staff-panel/payment-residence-paid',
                referenceType: 'hall_fee_payment',
                referenceId: cleanPaymentId,
            });
            return NextResponse.json({
                success: true,
                message: 'Residential hall fee paid successfully.',
                transaction_id: txnId,
                payment: updateRes.rows[0],
            });
        }
        if (isExamFee) {
            const examPayCheck = await queryDb(`SELECT * FROM website_exam_fee_payments 
         WHERE id = $1 AND student_id = $2 AND website_id = $3`, [cleanPaymentId, session.id, website.id]);
            if (examPayCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Exam fee invoice not found.' }, { status: 404 });
            }
            const rec = examPayCheck.rows[0];
            const totalAmount = parseFloat(rec.amount) + parseFloat(rec.fine_amount || 0);
            const updateRes = await queryDb(`UPDATE website_exam_fee_payments
         SET paid_amount = $1,
             payment_status = 'paid',
             payment_method = $2,
             transaction_id = $3,
             paid_date = CURRENT_TIMESTAMP,
             notes = CONCAT(COALESCE(notes, ''), ' [Online paid via ', $2::text, ']'),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $4 AND website_id = $5
         RETURNING *`, [totalAmount, gwCode, txnId, cleanPaymentId, website.id]);
            try {
                await queryDb(`
          INSERT INTO website_payment_transactions (
            website_id, gateway_code, purpose, invoice_ref, payer_name, payer_phone,
            amount, currency, environment, transaction_id, status, gateway_account_id, created_at
          ) VALUES ($1, $2, 'exam_fees', $3, $4, $5, $6, $7, 'live', $8, 'completed', $9, CURRENT_TIMESTAMP)
        `, [
                    website.id,
                    gwCode,
                    rec.invoice_no || `EXAM-INV-${cleanPaymentId}`,
                    session.name || 'Student',
                    session.number || account_number || null,
                    totalAmount,
                    website.currency || 'BDT',
                    txnId,
                    targetAccountId
                ]);
            }
            catch (txErr: any) {
                console.warn('Failed recording transaction in ledger:', txErr?.message);
            }
            await notifyStaffAllowed({
                websiteId: website.id,
                moduleSlugs: ['transactions', 'payment-exam-paid', 'payment-exam-list', 'fees'],
                type: 'student_payment',
                title: `Exam Fee Paid (${rec.invoice_no || `#${cleanPaymentId}`})`,
                message: `${session.name || 'Student'} paid ${website.currency || 'BDT'} ${totalAmount} via ${gwCode}.`,
                link: '/staff-panel/payment-exam-paid',
                referenceType: 'exam_fee_payment',
                referenceId: cleanPaymentId,
            });
            return NextResponse.json({
                success: true,
                message: 'Exam registration fee paid successfully.',
                transaction_id: txnId,
                payment: updateRes.rows[0],
            });
        }
        const eduPayCheck = await queryDb(`SELECT * FROM website_education_fee_payments 
       WHERE id = $1 AND student_id = $2 AND website_id = $3`, [cleanPaymentId, session.id, website.id]);
        if (eduPayCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Education fee invoice not found.' }, { status: 404 });
        }
        const rec = eduPayCheck.rows[0];
        if (rec.payment_status === 'paid') {
            return NextResponse.json({ success: false, error: 'This fee invoice has already been paid in full.' }, { status: 400 });
        }
        const totalAmount = parseFloat(rec.amount) + parseFloat(rec.fine_amount || 0);
        const updateRes = await queryDb(`UPDATE website_education_fee_payments
       SET paid_amount = $1,
           payment_status = 'paid',
           payment_method = $2,
           transaction_id = $3,
           paid_date = CURRENT_TIMESTAMP,
           received_by = 'Online Student Payment',
           notes = CONCAT(COALESCE(notes, ''), ' [Online payment from account: ', $4::text, ']'),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 AND website_id = $6
       RETURNING *`, [totalAmount, gwCode, txnId, account_number ? String(account_number).slice(-4) : 'N/A', cleanPaymentId, website.id]);
        try {
            await queryDb(`
        INSERT INTO website_payment_transactions (
          website_id, gateway_code, purpose, invoice_ref, payer_name, payer_phone,
          amount, currency, environment, transaction_id, status, gateway_account_id, created_at
        ) VALUES ($1, $2, 'education_fees', $3, $4, $5, $6, $7, 'live', $8, 'completed', $9, CURRENT_TIMESTAMP)
      `, [
                website.id,
                gwCode,
                rec.invoice_no || `EDU-INV-${cleanPaymentId}`,
                session.name || 'Student',
                session.number || account_number || null,
                totalAmount,
                website.currency || 'BDT',
                txnId,
                targetAccountId
            ]);
        }
        catch (txErr: any) {
            console.warn('Failed recording transaction in ledger:', txErr?.message);
        }
        await notifyStaffAllowed({
            websiteId: website.id,
            moduleSlugs: ['transactions', 'payment-education-paid', 'payment-education-list', 'fees'],
            type: 'student_payment',
            title: `Education Fee Paid (${rec.invoice_no || `#${cleanPaymentId}`})`,
            message: `${session.name || 'Student'} paid ${website.currency || 'BDT'} ${totalAmount} via ${gwCode}.`,
            link: '/staff-panel/payment-education-paid',
            referenceType: 'education_fee_payment',
            referenceId: cleanPaymentId,
        });
        return NextResponse.json({
            success: true,
            message: 'Education fee paid successfully.',
            transaction_id: txnId,
            payment: updateRes.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error processing student fee payment:', error);
        return NextResponse.json({ success: false, error: error.message || 'Payment processing failed.' }, { status: 500 });
    }
}
