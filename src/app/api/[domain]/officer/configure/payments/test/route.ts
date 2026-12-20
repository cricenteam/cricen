import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffPaymentAccess } from 'src/lib/database/paymentGateways';
import { decryptCredentials, mergeCredentials } from 'src/lib/tenant-gateways/crypto';
import { testGatewayAccount } from 'src/lib/tenant-gateways/dispatcher';

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffPaymentAccess(request, context, 'configure-payments', 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { id, gateway_code, environment, credentials, currency } = body;
        let targetGatewayCode = gateway_code;
        let targetEnv = environment || 'sandbox';
        let targetCreds = credentials || {};
        if (id) {
            const accRes = await queryDb(`
        SELECT gateway_code, environment, credentials, account_name, currency
        FROM website_payment_gateway_accounts
        WHERE id = $1 AND website_id = $2
      `, [id, auth.website.id]);
            if (accRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Payment gateway account not found.' }, { status: 404 });
            }
            const acc = accRes.rows[0];
            targetGatewayCode = acc.gateway_code;
            targetEnv = environment || acc.environment;
            const existingPlain = decryptCredentials(acc.credentials);
            targetCreds = credentials ? mergeCredentials(existingPlain, credentials) : existingPlain;
        }
        if (!targetGatewayCode) {
            return NextResponse.json({ success: false, error: 'gateway_code is required for testing.' }, { status: 400 });
        }
        const result = await testGatewayAccount(targetGatewayCode, targetCreds, targetEnv);
        return NextResponse.json({
            success: result.success,
            gateway: targetGatewayCode,
            environment: targetEnv,
            currency: currency || auth.website.currency || 'BDT',
            message: result.message,
            data: result
        });
    }
    catch (error: any) {
        console.error('Error in POST /payments/test:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
