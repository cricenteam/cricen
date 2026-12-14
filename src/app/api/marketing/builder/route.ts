import { NextResponse } from 'next/server';
import { getDeveloperSession } from 'src/lib/middleware/developer';

export async function GET(request: any) {
    const session = await getDeveloperSession(request);
    if (!session?.isActive) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json(
        { success: false, error: 'Portfolio builder storage is not provisioned; use /api/marketing/developer/themes instead.' },
        { status: 410 }
    );
}

export async function POST(request: any) {
    const session = await getDeveloperSession(request);
    if (!session?.isActive) {
        return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    return NextResponse.json(
        { success: false, error: 'Portfolio builder storage is not provisioned; use /api/marketing/developer/themes instead.' },
        { status: 410 }
    );
}
