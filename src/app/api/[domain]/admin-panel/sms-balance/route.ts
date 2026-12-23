import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { getCurrentYearMonth } from 'src/lib/database/usageLimiter';
import { getMonthlySmsAnalytics } from 'src/lib/redis/redisClient';
import { sendWebsiteSms } from 'src/lib/database/smsSender';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';
import { enqueueWebsiteNotificationJob, dequeueWebsiteNotificationJob } from 'src/lib/communications/themeRenderer';
export const dynamic = 'force-dynamic';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminModuleAccess(request, context, ['settings', 'communications', 'general'], 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const { searchParams } = new URL(request.url);
        const monthParam = searchParams.get('month')?.trim();
        const currentMonth = getCurrentYearMonth();
        const yearMonth = monthParam && /^\d{4}-\d{2}$/.test(monthParam) ? monthParam : currentMonth;
        const page = Math.max(1, parseInt(searchParams.get('page') || '', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '', 10) || 20));
        const offset = (page - 1) * limit;
        const recipientType = searchParams.get('recipient_type')?.toLowerCase().trim();
        const type = searchParams.get('type')?.toLowerCase().trim();
        const status = searchParams.get('status')?.trim();
        const search = searchParams.get('search')?.trim();
        const analytics = await getMonthlySmsAnalytics(websiteId, yearMonth);
        const historyRes = await queryDb(`SELECT year_month, sms_count, mail_count
       FROM website_monthly_usages
       WHERE website_id = $1
       ORDER BY year_month DESC
       LIMIT 6`, [websiteId]);
        let whereSql = `WHERE website_id = $1 AND year_month = $2`;
        const params = [websiteId, yearMonth];
        if (recipientType && recipientType !== 'all') {
            params.push(recipientType);
            whereSql += ` AND LOWER(recipient_type) = $${params.length}`;
        }
        if (type && type !== 'all') {
            params.push(type);
            whereSql += ` AND LOWER(type) = $${params.length}`;
        }
        if (status && status !== 'all') {
            params.push(status);
            whereSql += ` AND LOWER(status) = LOWER($${params.length})`;
        }
        if (search) {
            params.push(`%${search}%`);
            whereSql += ` AND (
        recipient_identifier ILIKE $${params.length}
        OR recipient_name ILIKE $${params.length}
        OR message ILIKE $${params.length}
      )`;
        }
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total FROM website_sent_sms ${whereSql}`, params);
        const total = countRes.rows[0]?.total || 0;
        const logParams = [...params, limit, offset];
        const logsRes = await queryDb(`SELECT id, website_id, recipient_type, recipient_id, recipient_identifier,
              recipient_name, type, message, status, failure_reason,
              provider, parts_count, year_month, created_at, updated_at
       FROM website_sent_sms
       ${whereSql}
       ORDER BY created_at DESC
       LIMIT $${logParams.length - 1} OFFSET $${logParams.length}`, logParams);
        return NextResponse.json({
            success: true,
            analytics,
            history: historyRes.rows,
            logs: logsRes.rows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminModuleAccess(request, context, ['settings', 'communications', 'general'], 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const body = await request.json().catch(() => ({}));
        const mode = String(body.mode || 'single').toLowerCase();
        const message = String(body.message || '').trim();
        const purpose = String(body.purpose || 'general_notice').trim();
        const fallbackToEmail = Boolean(body.fallbackToEmail);

        if (!message) {
            return NextResponse.json({ success: false, error: 'SMS message body is required.' }, { status: 400 });
        }

        const analytics = await getMonthlySmsAnalytics(websiteId);
        if (!analytics.isSmsAllowed && !fallbackToEmail) {
            return NextResponse.json({
                success: false,
                smsNotAllowed: true,
                error: 'SMS dispatching is not included in your subscribed institutional package. Upgrade your plan or enable Email Fallback.',
            }, { status: 403 });
        }
        if (analytics.isSmsAllowed && !analytics.canSendSms && !fallbackToEmail) {
            return NextResponse.json({
                success: false,
                quotaExceeded: true,
                error: `Monthly SMS quota reached (${analytics.usedSms}/${analytics.monthlyQuota}). Enable Email Fallback or upgrade your plan.`,
            }, { status: 429 });
        }

        const recipients: Array<{
            phone: string;
            email?: string;
            name: string;
            recipientType: string;
            recipientId?: number | null;
        }> = [];

        if (mode === 'single') {
            const phone = String(body.phone || '').trim();
            if (!phone && !(fallbackToEmail && body.email)) {
                return NextResponse.json({ success: false, error: 'Recipient mobile number is required.' }, { status: 400 });
            }
            recipients.push({
                phone,
                email: body.email ? String(body.email).trim() : undefined,
                name: String(body.recipientName || 'Recipient').trim(),
                recipientType: String(body.recipientType || 'other').trim().toLowerCase(),
                recipientId: body.recipientId ? Number(body.recipientId) : null,
            });
        } else if (mode === 'students') {
            const filters: string[] = ['website_id = $1'];
            const vals: any[] = [websiteId];
            if (body.departmentId) {
                vals.push(Number(body.departmentId));
                filters.push(`department_id = $${vals.length}`);
            }
            if (body.classId) {
                vals.push(Number(body.classId));
                filters.push(`class_id = $${vals.length}`);
            }
            if (body.sessionId) {
                vals.push(Number(body.sessionId));
                filters.push(`session_id = $${vals.length}`);
            }
            if (body.semesterId) {
                vals.push(Number(body.semesterId));
                filters.push(`semester_id = $${vals.length}`);
            }
            const res = await queryDb(
                `SELECT id, COALESCE(NULLIF(TRIM(phone), ''), NULLIF(TRIM(guardian_phone), '')) AS phone, email, name
                 FROM website_students
                 WHERE ${filters.join(' AND ')}
                 ORDER BY id ASC
                 LIMIT 250`,
                vals
            );
            for (const r of res.rows) {
                if (r.phone || (fallbackToEmail && r.email)) {
                    recipients.push({
                        phone: r.phone || '',
                        email: r.email || undefined,
                        name: r.name || 'Student',
                        recipientType: 'student',
                        recipientId: Number(r.id),
                    });
                }
            }
        } else if (mode === 'teachers') {
            const res = await queryDb(
                `SELECT id, phone, email, name FROM website_teachers WHERE website_id = $1 ORDER BY id ASC LIMIT 250`,
                [websiteId]
            );
            for (const r of res.rows) {
                if (r.phone || (fallbackToEmail && r.email)) {
                    recipients.push({
                        phone: r.phone || '',
                        email: r.email || undefined,
                        name: r.name || 'Teacher',
                        recipientType: 'teacher',
                        recipientId: Number(r.id),
                    });
                }
            }
        }

        if (recipients.length === 0) {
            return NextResponse.json({ success: false, error: 'No eligible recipients with phone numbers matched your selection.' }, { status: 400 });
        }

        let usedRedisQueue = false;
        if (recipients.length > 1) {
            for (const r of recipients) {
                const qRes = await enqueueWebsiteNotificationJob(websiteId, 'sms', {
                    ...r,
                    purpose,
                    message,
                    fallbackToEmail,
                });
                if (qRes.queuedInRedis) usedRedisQueue = true;
            }
        }

        let smsSentCount = 0;
        let emailFallbackCount = 0;
        let failedCount = 0;
        let lastError = '';

        const totalToProcess = recipients.length;
        for (let idx = 0; idx < totalToProcess; idx++) {
            const dequeued = usedRedisQueue ? await dequeueWebsiteNotificationJob(websiteId, 'sms') : null;
            const r = dequeued || recipients[idx];
            try {
                if (fallbackToEmail) {
                    const out = await notifyRecipientWithSmsFallback({
                        websiteId,
                        websiteName: auth.website.name || 'Institution',
                        phone: r.phone || null,
                        email: r.email || null,
                        recipientName: r.name,
                        recipientType: (r.recipientType || 'other') as any,
                        recipientId: r.recipientId ?? null,
                        purpose,
                        smsMessage: message,
                        emailSubject: `${auth.website.name || 'Campus'} Notification`,
                        emailParagraphs: [message],
                    });
                    if (out.channel === 'sms') smsSentCount++;
                    else if (out.channel === 'email') emailFallbackCount++;
                    else {
                        failedCount++;
                        lastError = out.reason || 'Delivery skipped';
                    }
                } else {
                    await sendWebsiteSms(websiteId, {
                        to: r.phone,
                        message,
                        purpose,
                        recipientType: (r.recipientType || 'other') as any,
                        recipientId: r.recipientId ?? null,
                        recipientName: r.name,
                    });
                    smsSentCount++;
                }
            } catch (err: any) {
                failedCount++;
                lastError = err.message || 'SMS dispatch failed';
                if (err.quotaExceeded || err.notAllowed || err.notConfigured) break;
            }
        }

        const updatedAnalytics = await getMonthlySmsAnalytics(websiteId);
        return NextResponse.json({
            success: smsSentCount > 0 || emailFallbackCount > 0,
            smsSentCount,
            emailFallbackCount,
            failedCount,
            analytics: updatedAnalytics,
            message:
                smsSentCount > 0 || emailFallbackCount > 0
                    ? `Dispatched ${smsSentCount} SMS${emailFallbackCount > 0 ? ` and ${emailFallbackCount} email fallbacks` : ''}${failedCount > 0 ? ` (${failedCount} failed)` : ''}.`
                    : lastError || 'SMS dispatch failed.',
            error: smsSentCount === 0 && emailFallbackCount === 0 ? lastError || 'SMS dispatch failed.' : undefined,
        }, { status: smsSentCount === 0 && emailFallbackCount === 0 ? 400 : 200 });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
