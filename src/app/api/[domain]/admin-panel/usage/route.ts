import { NextResponse } from 'next/server';
import { verifyAdminPaymentAccess } from 'src/lib/database/paymentGateways';
import { getWebsiteMonthlyUsageAndLimits } from 'src/lib/database/usageLimiter';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminPaymentAccess(request, context, 'settings', 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const usage = await getWebsiteMonthlyUsageAndLimits(websiteId);
        return NextResponse.json({
            success: true,
            usage: {
                package_name: usage.packageName,
                year_month: usage.yearMonth,
                email: {
                    monthly_quota: usage.monthlyMail,
                    used: usage.mailCount,
                    remaining: usage.mailRemaining,
                    percentage: usage.monthlyMail > 0 ? Math.round((usage.mailCount / usage.monthlyMail) * 100) : 0,
                    can_send: usage.canSendMail
                },
                sms: {
                    monthly_quota: usage.monthlySms,
                    used: usage.smsCount,
                    remaining: usage.smsRemaining,
                    percentage: usage.monthlySms > 0 ? Math.round((usage.smsCount / usage.monthlySms) * 100) : 0,
                    can_send: usage.canSendSms
                }
            }
        });
    }
    catch (error: any) {
        console.error('Error in GET /admin/panel/usage:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
