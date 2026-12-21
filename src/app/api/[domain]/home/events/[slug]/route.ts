import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { fetchEventsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { slug } = await context.params;
        if (!slug) {
            return NextResponse.json({ success: false, error: 'Event identifier required' }, { status: 400 });
        }
        let studentId = null;
        try {
            const session = await getStudentSession(request);
            if (session && session.isActive && session.isVerified && (!session.website_id || String(session.website_id) === String(website.id))) {
                studentId = session.id;
            }
        }
        catch { }
        const event = await fetchEventsCache(website.id, `public:slug:${slug}:stu:${studentId || 'anon'}`, async () => {
            const params: any[] = [website.id, slug];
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
            const result = await queryDb(`SELECT id, website_id, title, slug, description, location, event_date, end_date,
                  image, image_id, is_applicable, is_active, created_at, updated_at,
                  COALESCE(e.interested_count, (SELECT COUNT(*)::int FROM website_events_interested wei WHERE wei.event_id = e.id), 0)::int AS interested_count,
                  COALESCE((SELECT COUNT(*) FROM website_events_applicants ea WHERE ea.event_id = e.id), 0)::int AS applicant_count,
                  ${studentSelect}
           FROM website_events e
           WHERE e.website_id = $1 AND e.is_active = true AND (LOWER(e.slug) = LOWER($2) OR e.id::text = $2)
           LIMIT 1`, params);
            return result.rows[0] || null;
        }, 60);
        if (!event) {
            return NextResponse.json({ success: false, error: 'Event not found' }, { status: 404 });
        }
        const enrichedEvent = {
            ...event,
            is_student_session: Boolean(studentId),
        };
        return NextResponse.json({
            success: true,
            event: enrichedEvent,
            payload: { event: enrichedEvent },
        });
    }
    catch (error: any) {
        console.error('Error fetching event detail:', error);
        return NextResponse.json({ success: false, error: 'Failed to load event.' }, { status: 500 });
    }
}
