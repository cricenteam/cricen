import { NextResponse } from 'next/server';
import { ensureLifecycleSynced } from 'src/lib/database/websiteLifecycle';
import { getDeveloperSession } from 'src/lib/middleware/developer';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  try {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    const authHeader = (request.headers.get('authorization') || '').trim();
    const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

    if (!isCronAuthorized) {
      const session = await getDeveloperSession(request);
      if (!session?.isActive) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
      }
    }

    const result = await ensureLifecycleSynced(true);
    return NextResponse.json({ success: true, ...result });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Lifecycle sync failed.' }, { status: 500 });
  }
}

export const POST = GET;
