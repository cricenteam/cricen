import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { fetchEventsCache, invalidateEventsCache } from 'src/lib/redis/redisClient';
import { PaginatedQuerySchema } from 'src/lib/themes/validation';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const isHome = searchParams.get('home') === 'true';
        const rawLimit = searchParams.get('limit');
        const parsed = PaginatedQuerySchema.safeParse({
            limit: rawLimit !== null ? rawLimit : isHome ? 6 : 10,
            offset: searchParams.get('offset'),
            sort: searchParams.get('sort'),
            search: searchParams.get('search'),
        });
        if (!parsed.success) {
            return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
        }
        const { limit, offset, sort, search } = parsed.data;
        const orderDir = sort === 'asc' ? 'ASC' : 'DESC';

        let studentId = null;
        try {
            const session = await getStudentSession(request);
            if (session && session.isActive && session.isVerified && (!session.website_id || String(session.website_id) === String(website.id))) {
                studentId = session.id;
            }
        }
        catch { }
        const cacheKey = `public:list:lim=${limit}:off=${offset}:sort=${sort}:q=${search.toLowerCase()}:stu:${studentId || 'anon'}`;
        const listData = await fetchEventsCache(website.id, cacheKey, async () => {
            const whereParams: any[] = [website.id];
            let whereSql = `FROM website_events e WHERE e.website_id = $1 AND e.is_active = true`;
            if (search) {
                whereParams.push(`%${search}%`);
                whereSql += ` AND (e.title ILIKE $${whereParams.length} OR COALESCE(e.description, '') ILIKE $${whereParams.length} OR COALESCE(e.location, '') ILIKE $${whereParams.length})`;
            }
            const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, whereParams);
            const total = Number(countRes.rows[0]?.total || 0);

            const params: any[] = [...whereParams];
            let studentSelect = 'false AS is_interested, false AS is_registered';
            if (studentId) {
                params.push(studentId);
                const sIdx = params.length;
                studentSelect = `
            EXISTS (
              SELECT 1 FROM website_events_interested wei 
              WHERE wei.event_id = e.id AND wei.student_id = $${sIdx}
            ) AS is_interested,
            EXISTS (
              SELECT 1 FROM website_events_applicants ea 
              WHERE ea.event_id = e.id AND ea.student_id = $${sIdx}
            ) AS is_registered
          `;
            }
            params.push(limit, offset);
            const result = await queryDb(`SELECT id, website_id, title, slug, description, location, event_date, end_date,
                  image, image_id, is_applicable, is_active, created_at, updated_at,
                  COALESCE(e.interested_count, (SELECT COUNT(*)::int FROM website_events_interested wei WHERE wei.event_id = e.id), 0)::int AS interested_count,
                  COALESCE((SELECT COUNT(*) FROM website_events_applicants ea WHERE ea.event_id = e.id), 0)::int AS applicant_count,
                  ${studentSelect}
           ${whereSql}
           ORDER BY 
             CASE WHEN e.event_date >= CURRENT_DATE THEN 0 ELSE 1 END ASC,
             e.event_date ${orderDir},
             e.id ${orderDir}
           LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
            return { events: result.rows || [], total };
        }, 60);

        const data = Array.isArray(listData.events) ? listData.events : [];
        const total = Number(listData.total ?? data.length);
        return NextResponse.json({
            success: true,
            data,
            meta: {
                total,
                limit,
                offset,
                hasMore: offset + data.length < total,
            },
            events: data,
            payload: { events: data },
            total,
        });
    }
    catch (error: any) {
        console.error('Error fetching public events in home/events:', error);
        return NextResponse.json({ success: false, error: 'Failed to load events.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({
                success: false,
                requireAuth: true,
                error: 'Please login to your student account to mark your interest in this event.',
            }, { status: 401 });
        }
        if (session.website_id && String(session.website_id) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }
        const body = await request.json().catch(() => ({}));
        const { event_id, action = 'toggle', notes } = body;
        const parsedEventId = parseInt(event_id, 10);
        if (!parsedEventId || isNaN(parsedEventId)) {
            return NextResponse.json({ success: false, error: 'Valid Event ID is required.' }, { status: 400 });
        }
        const eventCheck = await queryDb(`SELECT id, title, is_active, is_applicable FROM website_events WHERE id = $1 AND website_id = $2 LIMIT 1`, [parsedEventId, website.id]);
        if (eventCheck.rowCount === 0 || !eventCheck.rows[0].is_active) {
            return NextResponse.json({ success: false, error: 'Event not found or inactive.' }, { status: 404 });
        }
        const event = eventCheck.rows[0];
        const studentId = session.id;
        if (action === 'leave' || action === 'cancel') {
            await queryDb(`DELETE FROM website_events_applicants WHERE event_id = $1 AND student_id = $2 AND website_id = $3`, [parsedEventId, studentId, website.id]);
            await invalidateEventsCache(website.id);
            const msg = 'Your registration for this event has been cancelled.';
            return NextResponse.json({
                success: true,
                message: msg,
                payload: { message: msg },
            });
        }
        if (action === 'join') {
            if (!event.is_applicable) {
                return NextResponse.json({
                    success: false,
                    error: 'Registration is not applicable for this event (Information only).',
                    message: 'Registration is not applicable for this event (Information only).',
                }, { status: 400 });
            }
            const existingApp = await queryDb(`SELECT id FROM website_events_applicants WHERE event_id = $1 AND student_id = $2 LIMIT 1`, [parsedEventId, studentId]);
            if (existingApp.rows.length > 0) {
                return NextResponse.json({
                    success: true,
                    message: 'You are already registered for this event.',
                    payload: { message: 'You are already registered for this event.' },
                });
            }
            const insertRes = await queryDb(`INSERT INTO website_events_applicants (website_id, event_id, student_id, status, notes)
       VALUES ($1, $2, $3, 'registered', $4)
       RETURNING *`, [website.id, parsedEventId, studentId, notes || null]);
            await invalidateEventsCache(website.id);
            await notifyAdminAllowed({
                websiteId: website.id,
                moduleSlugs: ['events', 'website-builder'],
                type: 'event_participation',
                title: `New Event Participant: ${event.title}`,
                message: `${session.name || 'Student'} registered to participate in "${event.title}".`,
                link: '/admin-panel/events',
                referenceType: 'event_applicant',
                referenceId: insertRes.rows[0]?.id || parsedEventId,
            });
            return NextResponse.json({
                success: true,
                message: 'Registration successful! You are now enrolled as an applicant for this event.',
                applicant: insertRes.rows[0],
                payload: { message: 'Registration successful!' },
            });
        }
        const interestCheck = await queryDb(`SELECT id FROM website_events_interested WHERE event_id = $1 AND student_id = $2 LIMIT 1`, [parsedEventId, studentId]);
        let isInterestedNow = false;
        if (interestCheck.rows.length > 0 && (action === 'toggle' || action === 'uninterest' || action === 'remove')) {
            await queryDb(`DELETE FROM website_events_interested WHERE event_id = $1 AND student_id = $2`, [parsedEventId, studentId]);
            isInterestedNow = false;
        }
        else {
            await queryDb(`INSERT INTO website_events_interested (website_id, event_id, student_id)
         VALUES ($1, $2, $3)
         ON CONFLICT (event_id, student_id) DO NOTHING`, [website.id, parsedEventId, studentId]);
            isInterestedNow = true;
        }
        const countRes = await queryDb(`SELECT interested_count::int AS count FROM website_events WHERE id = $1 LIMIT 1`, [parsedEventId]);
        const newCount = countRes.rows[0]?.count || 0;
        await invalidateEventsCache(website.id);
        const message = isInterestedNow
            ? 'You have marked interest in this event!'
            : 'Removed from your interested events.';
        return NextResponse.json({
            success: true,
            is_interested: isInterestedNow,
            interested_count: newCount,
            message,
            payload: { is_interested: isInterestedNow, interested_count: newCount, message },
        });
    }
    catch (error: any) {
        console.error('Error toggling event interest in home/events:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
