import { NextResponse } from 'next/server';
import { getAdminSession, revokeAdminSession, clearAdminSessionCookie, } from 'src/lib/middleware/admin';
export async function POST(request: any) {
    try {
        const sessionData = await getAdminSession(request);
        if (sessionData?.session?.token) {
            await revokeAdminSession(sessionData.session.token);
        }
        const response = NextResponse.json({
            success: true,
            message: 'Logged out of admin portal successfully.',
        });
        await clearAdminSessionCookie(response, request);
        return response;
    }
    catch (error: any) {
        console.error('Error during admin logout:', error);
        const response = NextResponse.json({
            success: true,
            message: 'Logged out.',
        });
        await clearAdminSessionCookie(response, request);
        return response;
    }
}
