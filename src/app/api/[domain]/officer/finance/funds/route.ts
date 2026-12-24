import { NextResponse } from 'next/server';
import { verifyAdminPaymentAccess, getWebsiteFinanceBalances } from 'src/lib/database/paymentGateways';
import { listWebsiteFunds, VALID_FUND_TYPES } from 'src/lib/database/funds';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'finance-funds', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const [funds, balances] = await Promise.all([
      listWebsiteFunds(websiteId, true),
      getWebsiteFinanceBalances(websiteId, null, auth.website.currency || 'BDT'),
    ]);

    return NextResponse.json({
      success: true,
      websiteCurrency: auth.website.currency || 'BDT',
      funds,
      gateway_accounts: balances.accounts || [],
      balancesByCurrency: balances.balancesByCurrency || {},
      fund_types: VALID_FUND_TYPES,
    });
  } catch (error: any) {
    console.error('GET /officer/finance/funds error:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to load funds.' }, { status: 500 });
  }
}
