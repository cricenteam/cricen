import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { getStaffSession, hasStaffModulePermission } from 'src/lib/middleware/staff';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { fetchEventsCache, invalidateEventsCache } from 'src/lib/redis/redisClient';

const ALLOWED_APPLICANT_STATUSES = new Set(['registered', 'approved', 'rejected']);

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

async function verifyStaffOrOfficerAccess(request: any, context: any, action: string = 'view') {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    try {
        const creatorSession = await getCreatorSession(request);
        if (creatorSession && (String(creatorSession.id) === String(website.creator_id) || creatorSession.isDeveloper)) {
            return {
                website,
                userType: 'creator',
                user: creatorSession.creator || creatorSession,
                userId: creatorSession.id || null,
                userName: creatorSession.name || 'Creator',
            };
        }
    } catch {}
    const hasAllowance = (await hasTenantModuleAllowance(website, 'events')) || (await hasTenantModuleAllowance(website, 'website-builder'));
    if (!hasAllowance) {
        return {
            error: "The 'events' module is not included in this institution's subscription plan.",
            status: 403,
        };
    }
    try {
        const staffSession = await getStaffSession(request);
        if (staffSession) {
            const staffWebsiteId =
                staffSession?.website_id ||
                staffSession?.websiteId ||
                staffSession?.staff?.websiteId ||
                staffSession?.staff?.website_id;
            if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
                return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
            }
            const hasPerm =
                hasStaffModulePermission(staffSession, 'events', action) ||
                hasStaffModulePermission(staffSession, 'website-builder', action);
            if (!hasPerm) {
                return { error: `Forbidden: Insufficient privileges to ${action} event applicants.`, status: 403 };
            }
            return {
                website,
                userType: 'staff',
                user: staffSession.staff || staffSession.user,
                userId: staffSession.staff_id || staffSession.staffId || staffSession.staff?.id,
                userName: staffSession.staff?.name || staffSession.user?.name || 'Staff Member',
            };
        }
    } catch (e: any) {
        console.warn('Error checking staff session:', e?.message);
    }
    try {
        const officerSession = await getOfficerSession(request);
        if (officerSession) {
            const officerWebsiteId =
                officerSession?.website_id ||
                officerSession?.websiteId ||
                officerSession?.officer?.websiteId ||
                officerSession?.officer?.website_id;
            if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
                return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
            }
            if (!hasOfficerModulePermission(officerSession, 'events', action)) {
                return { error: `Forbidden: Officer does not have permission to ${action} event applicants.`, status: 403 };
            }
            return {
                website,
                userType: 'officer',
                user: officerSession.officer || officerSession.user,
                userId: officerSession.officer_id || officerSession.id,
                userName: officerSession.officer?.name || officerSession.user?.name || 'Officer',
            };
        }
    } catch (e: any) {
        console.warn('Error checking officer session:', e?.message);
    }
    return { error: 'Unauthorized: Staff or Officer login required.', status: 401 };
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffOrOfficerAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const rawEventId = searchParams.get('event_id');
        const parsedEventId = rawEventId ? parsePositiveInt(rawEventId) : null;
        if (rawEventId && !parsedEventId) {
            return NextResponse.json({ success: false, error: 'Valid numeric event_id is required.' }, { status: 400 });
        }
        const status = searchParams.get('status') || '';
        const search = searchParams.get('search')?.trim() || '';

        const data = await fetchEventsCache(auth.website.id, `applicants:${parsedEventId || 'all'}:${status}:${search}`, async () => {
            let query = `
          SELECT 
            ea.id AS applicant_id,
            ea.event_id,
            ea.student_id,
            ea.status,
            ea.applied_at,
            ea.notes,
            e.title AS event_title,
            e.event_date,
            COALESCE(i.name, i.data->>'name') AS student_name,
            s.registration_no,
            s.roll_no,
            pic.image_url AS student_image,
            COALESCE(i.email, i.data->>'email') AS student_email,
            COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
            c.name AS class_name,
            sec.name AS section_name,
            ses.name AS session_name
          FROM website_events_applicants ea
          JOIN website_events e ON e.id = ea.event_id
          JOIN website_students s ON s.id = ea.student_id
          LEFT JOIN website_student_info i ON i.student_id = s.id
          LEFT JOIN LATERAL (
            SELECT image_url FROM website_student_pictures
            WHERE student_id = s.id AND is_primary = TRUE
            LIMIT 1
          ) pic ON TRUE
          LEFT JOIN website_classes c ON c.id = s.class_id
          LEFT JOIN website_sections sec ON sec.id = s.section_id
          LEFT JOIN website_sessions ses ON ses.id = s.session_id
          WHERE ea.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (parsedEventId) {
                params.push(parsedEventId);
                query += ` AND ea.event_id = $${params.length}`;
            }
            if (status && status !== 'all') {
                params.push(status);
                query += ` AND ea.status = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (COALESCE(i.name, i.data->>'name', '') ILIKE $${params.length} OR s.registration_no ILIKE $${params.length} OR s.roll_no ILIKE $${params.length})`;
            }
            query += ` ORDER BY ea.applied_at DESC, ea.id DESC`;
            const result = await queryDb(query, params);
            return { applicants: result.rows, total: result.rowCount };
        }, 60);

        return NextResponse.json({ success: true, ...data });
    } catch (error: any) {
        console.error('Error fetching event applicants:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffOrOfficerAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { applicant_id, id, status, notes } = body;
        const targetId = parsePositiveInt(applicant_id || id);
        if (!targetId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Applicant ID is required.' }, { status: 400 });
        }
        if (status !== undefined && status !== null && !ALLOWED_APPLICANT_STATUSES.has(String(status))) {
            return NextResponse.json({ success: false, error: 'Invalid applicant status. Must be registered, approved, or rejected.' }, { status: 400 });
        }
        const updateRes = await queryDb(
            `UPDATE website_events_applicants
             SET status = COALESCE($1, status),
                 notes = COALESCE($2, notes),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $3 AND website_id = $4
             RETURNING *`,
            [status || null, notes !== undefined ? notes : null, targetId, auth.website.id]
        );
        if (updateRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
        }
        await invalidateEventsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Applicant record updated successfully.',
            applicant: updateRes.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating applicant:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffOrOfficerAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const queryId = searchParams.get('id') || searchParams.get('applicant_id');
        const body = await request.json().catch(() => ({}));
        const targetId = parsePositiveInt(queryId || body.id || body.applicant_id);
        if (!targetId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Applicant ID is required for deletion.' }, { status: 400 });
        }
        const deleteRes = await queryDb(
            `DELETE FROM website_events_applicants WHERE id = $1 AND website_id = $2 RETURNING id`,
            [targetId, auth.website.id]
        );
        if (deleteRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Applicant not found or already removed.' }, { status: 404 });
        }
        await invalidateEventsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Applicant registration cancelled successfully.',
        });
    } catch (error: any) {
        console.error('Error deleting applicant:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
