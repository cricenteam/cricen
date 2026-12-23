import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getOfficerSession } from 'src/lib/middleware/officer';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const session = await getOfficerSession(request);
    if (!session || !session.officer) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Officer session required.' }, { status: 401 });
    }
    const sessionWebsiteId = session.website_id || session.officer.website_id;
    if (sessionWebsiteId && String(sessionWebsiteId) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const permissions = session.permissions || {};
    const canViewEvents = Boolean(permissions.events?.can_view || permissions.event?.can_view);
    const canViewNotices = Boolean(permissions.notices?.can_view || permissions.notice?.can_view);
    const canViewExams = Boolean(permissions.exams?.can_view || permissions.exam?.can_view || permissions['fees-exam']?.can_view);
    const canViewAdmissions = Boolean(permissions.admissions?.can_view || permissions['fees-admissions']?.can_view || permissions['admission-fees']?.can_view);

    const [eventsRes, noticesRes, examsRes, admissionsRes] = await Promise.all([
      canViewEvents
        ? queryDb(
            `SELECT id, title, event_date, location FROM website_events WHERE website_id = $1 AND is_active = TRUE ORDER BY event_date DESC LIMIT 20`,
            [website.id]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
      canViewNotices
        ? queryDb(
            `SELECT id, title, published_date FROM website_notices WHERE website_id = $1 AND is_active = TRUE ORDER BY published_date DESC LIMIT 15`,
            [website.id]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
      canViewExams
        ? queryDb(
            `SELECT id, name, term, start_date FROM website_exams WHERE website_id = $1 ORDER BY start_date DESC LIMIT 15`,
            [website.id]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
      canViewAdmissions
        ? queryDb(
            `SELECT id, title, application_deadline, exam_date, result_date FROM website_admissions WHERE website_id = $1 ORDER BY id DESC LIMIT 10`,
            [website.id]
          ).catch(() => ({ rows: [] }))
        : Promise.resolve({ rows: [] }),
    ]);

    const calendarEvents: any[] = [];
    for (const ev of eventsRes.rows) {
      if (ev.event_date) {
        calendarEvents.push({
          id: `event-${ev.id}`,
          title: ev.title,
          date: ev.event_date,
          category: 'event',
          badge: 'Event',
          meta: ev.location || null,
          href: '/officer/events',
        });
      }
    }
    for (const n of noticesRes.rows) {
      if (n.published_date) {
        calendarEvents.push({
          id: `notice-${n.id}`,
          title: n.title,
          date: n.published_date,
          category: 'notice',
          badge: 'Notice',
          href: '/officer/notices',
        });
      }
    }
    for (const ex of examsRes.rows) {
      if (ex.start_date) {
        calendarEvents.push({
          id: `exam-${ex.id}`,
          title: ex.name,
          date: ex.start_date,
          category: 'exam',
          badge: ex.term || 'Exam',
          href: '/officer/exams',
        });
      }
    }
    for (const adm of admissionsRes.rows) {
      if (adm.application_deadline) {
        calendarEvents.push({
          id: `adm-dl-${adm.id}`,
          title: `${adm.title} (Deadline)`,
          date: adm.application_deadline,
          category: 'admission',
          badge: 'Admission',
          href: '/officer/admissions',
        });
      }
    }

    return NextResponse.json({
      success: true,
      officer: session.officer,
      permissions,
      calendarEvents,
    });
  } catch (error) {
    console.error('GET /api/[domain]/officer/dashboard error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load officer dashboard.' }, { status: 500 });
  }
}
