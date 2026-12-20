import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { checkRateLimit, getClientIp } from 'src/lib/security/shield';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request: any) {
    try {
        const ip = getClientIp(request);
        const rateCheck = await checkRateLimit({
            ip,
            identifier: String(ip),
            action: 'newsletter_subscribe',
            maxAttempts: 10,
            windowSeconds: 300,
            blockDurationSeconds: 600,
        });
        if (!rateCheck.isAllowed) {
            return NextResponse.json({ success: false, error: rateCheck.error || 'Too many requests.' }, { status: 429 });
        }
        const body = await request.json().catch(() => ({}));
        const email = body.email?.trim()?.toLowerCase()?.slice(0, 255);
        const source = (body.source || 'HOME_FOOTER').trim().slice(0, 100);
        const name = body.name?.trim()?.slice(0, 255) || null;
        if (!email) {
            return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
        }
        if (!EMAIL_REGEX.test(email)) {
            return NextResponse.json({ success: false, error: 'Please enter a valid email address.' }, { status: 400 });
        }
        const existing = await queryDb(
            `SELECT id, email, source, is_active, subscribed_at, unsubscribed_at,
                    CASE WHEN is_active THEN 'SUBSCRIBED' ELSE 'UNSUBSCRIBED' END AS status
             FROM subscribers
             WHERE LOWER(email) = LOWER($1)
             LIMIT 1`,
            [email]
        );
        if (existing.rows.length > 0) {
            const sub = existing.rows[0];
            if (sub.is_active) {
                return NextResponse.json({
                    success: true,
                    alreadySubscribed: true,
                    message: 'You are already subscribed to our newsletter!',
                });
            }
            await queryDb(
                `UPDATE subscribers
                 SET is_active = TRUE, source = $1, unsubscribed_at = NULL, subscribed_at = COALESCE(subscribed_at, CURRENT_TIMESTAMP)
                 WHERE id = $2`,
                [source, sub.id]
            );
            return NextResponse.json({
                success: true,
                message: 'Welcome back! Your subscription has been reactivated.',
            });
        }
        await queryDb(
            `INSERT INTO subscribers (email, name, source, is_active) VALUES ($1, $2, $3, TRUE)`,
            [email, name, source]
        );
        return NextResponse.json({
            success: true,
            message: 'Thank you for subscribing to our newsletter!',
        }, { status: 201 });
    } catch (error: any) {
        console.error('Home newsletter subscribe error:', error);
        return NextResponse.json({ success: false, error: 'Failed to process subscription.' }, { status: 500 });
    }
}

export async function GET() {
    try {
        const countRes = await queryDb('SELECT count(*) FROM subscribers WHERE is_active = TRUE').catch(() => ({ rows: [{ count: '0' }] }));
        return NextResponse.json({
            success: true,
            totalSubscribers: parseInt(countRes.rows[0]?.count || '0', 10) || 0,
        });
    } catch {
        return NextResponse.json({ success: false, error: 'Failed to load subscriber stats.' }, { status: 500 });
    }
}
