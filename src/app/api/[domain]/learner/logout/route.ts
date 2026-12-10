import { NextResponse } from 'next/server';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { resolveTenantCookieName } from 'src/lib/middleware/tenantCookie';
import { clearLearnerSessionCookie, revokeLearnerSession } from 'src/lib/middleware/learners';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const cookieName = await resolveTenantCookieName('learner', request, website?.subdomain || website?.slug);
    const authHeader = request.headers?.get?.('authorization') || request.headers?.get?.('Authorization') || '';
    const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : null;
    const token = bearerToken || request.cookies?.get?.(cookieName)?.value;
    if (token) {
      await revokeLearnerSession(token);
    }

    const response = NextResponse.json({ success: true, message: 'Signed out successfully.' });
    await clearLearnerSessionCookie(response, request, website?.subdomain || website?.slug);
    return response;
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Logout failed.' }, { status: 500 });
  }
}
