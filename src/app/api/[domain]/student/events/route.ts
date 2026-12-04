import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { notifyStaffAllowed } from 'src/lib/notifications/service';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        if (session.website_id && String(session.website_id) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }
        const studentId = session.id;
        const eventsRes = await queryDb(`SELECT 
         e.*,
         COALESCE(e.interested_count, (SELECT COUNT(*)::int FROM website_events_interested wei WHERE wei.event_id = e.id), 0)::int AS interested_count,
         (SELECT COUNT(*)::int FROM website_events_applicants ea WHERE ea.event_id = e.id) AS total_applicants,
         EXISTS (
           SELECT 1 FROM website_events_applicants ea 
           WHERE ea.event_id = e.id AND ea.student_id = $1
         ) AS is_registered,
         EXISTS (
           SELECT 1 FROM website_events_interested wei 
           WHERE wei.event_id = e.id AND wei.student_id = $1
         ) AS is_interested
       FROM website_events e
       WHERE e.website_id = $2 AND e.is_active = TRUE
       ORDER BY 
         CASE WHEN e.event_date >= CURRENT_DATE THEN 0 ELSE 1 END ASC,
         CASE WHEN e.event_date >= CURRENT_DATE THEN e.event_date END ASC,
         e.event_date DESC,
         e.id DESC`, [studentId, website.id]);
        const events = eventsRes.rows;
        const joinedEventIds = events
            .filter((e: any) => e.is_registered)
            .map((e: any) => String(e.id));
        const interestedEventIds = events
            .filter((e: any) => e.is_interested)
            .map((e: any) => String(e.id));
        const payload = {
            events,
            joinedEventIds,
            interestedEventIds,
            totalEvents: events.length,
            registeredCount: joinedEventIds.length,
            interestedCount: interestedEventIds.length,
        };
        return NextResponse.json({
            success: true,
            events,
            joinedEventIds,
            interestedEventIds,
            payload,
            paylod: payload,
        });
    }
    catch (error: any) {
        console.error('Error fetching student events:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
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
            return NextResponse.json({ success: false, error: 'Unauthorized: Only registered enrolled students can apply for events.' }, { status: 401 });
        }
        if (session.website_id && String(session.website_id) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }
        const body = await request.json().catch(() => ({}));
        const { event_id, action = 'join', notes } = body;
        const parsedEventId = parseInt(event_id, 10);
        if (!parsedEventId || isNaN(parsedEventId)) {
            return NextResponse.json({ success: false, error: 'Valid Event ID is required.' }, { status: 400 });
        }
        const eventRes = await queryDb(`SELECT * FROM website_events WHERE id = $1 AND website_id = $2 LIMIT 1`, [parsedEventId, website.id]);
        if (eventRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Event not found or inactive.' }, { status: 404 });
        }
        const event = eventRes.rows[0];
        if (!event.is_active) {
            return NextResponse.json({ success: false, error: 'This event is currently inactive.' }, { status: 400 });
        }
        const studentId = session.id;
        if (action === 'interest' || action === 'toggle_interest' || action === 'uninterest') {
            const existingInterest = await queryDb(`SELECT id FROM website_events_interested WHERE event_id = $1 AND student_id = $2 LIMIT 1`, [parsedEventId, studentId]);
            let isInterested = false;
            if (existingInterest.rows.length > 0 && (action === 'toggle_interest' || action === 'uninterest')) {
                await queryDb(`DELETE FROM website_events_interested WHERE event_id = $1 AND student_id = $2`, [parsedEventId, studentId]);
                isInterested = false;
            }
            else {
                await queryDb(`INSERT INTO website_events_interested (website_id, event_id, student_id)
           VALUES ($1, $2, $3)
           ON CONFLICT (event_id, student_id) DO NOTHING`, [website.id, parsedEventId, studentId]);
                isInterested = true;
            }
            const countRes = await queryDb(`SELECT COUNT(*)::int AS count FROM website_events_interested WHERE event_id = $1`, [parsedEventId]);
            const newCount = countRes.rows[0]?.count || 0;
            await queryDb(`UPDATE website_events SET interested_count = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`, [newCount, parsedEventId]);
            const msg = isInterested
                ? 'You have marked interest in this event!'
                : 'Event interest removed.';
            return NextResponse.json({
                success: true,
                message: msg,
                is_interested: isInterested,
                interested_count: newCount,
                payload: { message: msg, is_interested: isInterested, interested_count: newCount },
                paylod: { message: msg, is_interested: isInterested, interested_count: newCount },
            });
        }
        if (action === 'leave' || action === 'cancel') {
            await queryDb(`DELETE FROM website_events_applicants 
         WHERE event_id = $1 AND student_id = $2 AND website_id = $3`, [parsedEventId, studentId, website.id]);
            return NextResponse.json({
                success: true,
                message: 'Your registration for this event has been cancelled.',
                paylod: { message: 'Your registration for this event has been cancelled.' },
                payload: { message: 'Your registration for this event has been cancelled.' },
            });
        }
        if (!event.is_applicable) {
            return NextResponse.json({
                success: false,
                error: 'Registration is not applicable for this event (Information only).',
                message: 'Registration is not applicable for this event (Information only).',
            }, { status: 400 });
        }
        const existingApp = await queryDb(`SELECT id FROM website_events_applicants 
       WHERE event_id = $1 AND student_id = $2 LIMIT 1`, [parsedEventId, studentId]);
        if (existingApp.rows.length > 0) {
            return NextResponse.json({
                success: true,
                message: 'You are already registered for this event.',
                paylod: { message: 'You are already registered for this event.' },
                payload: { message: 'You are already registered for this event.' },
            });
        }
        const insertRes = await queryDb(`INSERT INTO website_events_applicants (
         website_id,
         event_id,
         student_id,
         status,
         notes
       ) VALUES ($1, $2, $3, 'registered', $4)
       RETURNING *`, [website.id, parsedEventId, studentId, notes || null]);
        await notifyStaffAllowed({
            websiteId: website.id,
            moduleSlugs: ['events', 'website-builder'],
            type: 'event_participation',
            title: `New Event Participant: ${event.title}`,
            message: `${session.name || 'Student'} registered to participate in "${event.title}".`,
            link: '/staff-panel/events',
            referenceType: 'event_applicant',
            referenceId: insertRes.rows[0]?.id || parsedEventId,
        });
        return NextResponse.json({
            success: true,
            message: 'Registration successful! You are now enrolled as an applicant for this event.',
            applicant: insertRes.rows[0],
            paylod: { message: 'Registration successful!' },
            payload: { message: 'Registration successful!' },
        });
    }
    catch (error: any) {
        console.error('Error processing student event application:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
