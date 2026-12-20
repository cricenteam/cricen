import { NextResponse } from 'next/server';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { processSuccessfulPayment } from 'src/lib/paystation/gateway';
import { queryDb } from 'src/lib/database/db';

export async function POST(request: any) {
  try {
    const auth = await hasModulePermission(request, 'payments', 'edit');
    if (!auth.success) {
      return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
    }

    const developerId = Number(auth.developer?.id || auth.user?.id || 0);
    if (!developerId) {
      return NextResponse.json({ success: false, error: 'Authenticated developer ID is required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    let paymentId = body.paymentId ? Number(body.paymentId) : null;
    const purchaseId = body.purchaseId ? Number(body.purchaseId) : null;
    const notes = body.notes || body.manual_payment_notes || 'Manual payment received and verified by developer';
    const rawMethod = String(body.payment_method || body.paymentMethod || 'manual_payment').trim();
    const paymentMethod = rawMethod === 'directpay' ? 'manual_payment' : rawMethod;

    if (!paymentId && purchaseId) {
      const payRes = await queryDb(`SELECT id FROM payments WHERE purchase_id = $1 ORDER BY id DESC LIMIT 1`, [purchaseId]);
      if (payRes.rows.length > 0) {
        paymentId = Number(payRes.rows[0].id);
      }
    }

    if (!paymentId) {
      return NextResponse.json({ success: false, error: 'paymentId or purchaseId is required' }, { status: 400 });
    }

    const manualTxn = `MANUAL-${Date.now()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const result = await processSuccessfulPayment({
      paymentId,
      purchaseId: purchaseId || undefined,
      tranId: manualTxn,
      valId: manualTxn,
      gatewayResponse: {
        approval_type: 'manual_payment',
        payment_gateway: 'manual_payment',
        developer_id: developerId,
        approved_at: new Date().toISOString(),
        notes,
      },
      processedByDeveloperId: developerId,
      paymentMethod,
      manualNotes: notes,
    });

    return NextResponse.json({
      success: true,
      message: 'Manual payment recorded and creator subscription updated successfully.',
      result,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
