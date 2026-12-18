import { NextResponse } from 'next/server';
import { getOfficerSession, revokeOfficerSession, clearOfficerSessionCookie } from 'src/lib/middleware/officer';
import { resolveTenantCookieName } from 'src/lib/middleware/tenantCookie';

export async function POST(request: any) {
    try {
        const session = await getOfficerSession(request);
        const cookieName = await resolveTenantCookieName('officer', request);
        const cookieToken = request.cookies?.get(cookieName)?.value || request.cookies?.get('officer_token')?.value;
        const authHeader = request.headers?.get('authorization') || '';
        const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
        const tokenToRevoke = session?.session?.token || cookieToken || bearerToken;

        if (tokenToRevoke) {
            await revokeOfficerSession(tokenToRevoke);
        }

        const response = NextResponse.json({
            success: true,
            message: 'Logged out successfully.',
        });
        await clearOfficerSessionCookie(response, request);
        return response;
    } catch (error: any) {
        console.error('Error logging out officer:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error during logout.' }, { status: 500 });
    }
}
