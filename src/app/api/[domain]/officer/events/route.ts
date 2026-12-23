import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getCreatorSession } from 'src/lib/middleware/creator';
import { getAdminSession, hasAdminModulePermission } from 'src/lib/middleware/admin';
import { getOfficerSession, hasOfficerModulePermission } from 'src/lib/middleware/officer';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { fetchEventsCache, invalidateEventsCache } from 'src/lib/redis/redisClient';

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

async function resolveUniqueEventSlug(websiteId: number | string, baseSlug: string, excludeId?: number) {
    let candidate = baseSlug;
    for (let i = 0; i < 6; i++) {
        const res = excludeId
            ? await queryDb(`SELECT id FROM website_events WHERE website_id = $1 AND slug = $2 AND id != $3 LIMIT 1`, [websiteId, candidate, excludeId])
            : await queryDb(`SELECT id FROM website_events WHERE website_id = $1 AND slug = $2 LIMIT 1`, [websiteId, candidate]);
        if ((res.rowCount ?? 0) === 0) return candidate;
        candidate = `${baseSlug}-${Math.floor(1000 + Math.random() * 9000)}`;
    }
    return `${baseSlug}-${Date.now()}`;
}
async function parseEventRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    if (contentType.includes('multipart/form-data')) {
        const formData = await request.formData();
        const data: any = {};
        for (const [key, value] of formData.entries()) {
            if (key === 'image' || key === 'file' || key === 'imageFile') {
                data.imageFile = value;
            }
            else {
                data[key] = value;
            }
        }
        return data;
    }
    return await request.json().catch(() => ({}));
}
async function verifyAdminOrOfficerAccess(request: any, context: any, action: any = 'view') {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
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
            code: 'MODULE_NOT_SUBSCRIBED',
            website,
        };
    }
    try {
        const adminSession = await getAdminSession(request);
        if (adminSession) {
            const adminWebsiteId = adminSession?.website_id ||
                adminSession?.websiteId ||
                adminSession?.admin?.websiteId ||
                adminSession?.admin?.website_id;
            if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
                return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
            }
            const hasPerm = hasAdminModulePermission(adminSession, 'events', action) ||
                hasAdminModulePermission(adminSession, 'website-builder', action);
            if (!hasPerm) {
                return {
                    error: `Forbidden: Insufficient privileges to ${action} events.`,
                    status: 403,
                    code: 'PERMISSION_DENIED',
                    website,
                    adminSession,
                };
            }
            return {
                website,
                userType: 'admin',
                user: adminSession.admin || adminSession.user,
                userId: adminSession.admin_id || adminSession.adminId || adminSession.admin?.id,
                userName: adminSession.admin?.name || adminSession.user?.name || 'Admin Member',
            };
        }
    }
    catch (e: any) {
        console.warn('Error checking admin session:', e?.message);
    }
    try {
        const officerSession = await getOfficerSession(request);
        if (officerSession) {
            const officerWebsiteId = officerSession?.website_id ||
                officerSession?.websiteId ||
                officerSession?.officer?.websiteId ||
                officerSession?.officer?.website_id;
            if (officerWebsiteId && String(officerWebsiteId) !== String(website.id)) {
                return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
            }
            if (!hasOfficerModulePermission(officerSession, 'events', action)) {
                return {
                    error: `Forbidden: Officer does not have permission to ${action} events.`,
                    status: 403,
                    code: 'PERMISSION_DENIED',
                    website,
                };
            }
            return {
                website,
                userType: 'officer',
                user: officerSession.officer || officerSession.user,
                userId: officerSession.officer_id || officerSession.id,
                userName: officerSession.officer?.name || officerSession.user?.name || 'Officer',
            };
        }
    }
    catch (e: any) {
        console.warn('Error checking officer session:', e?.message);
    }
    return { error: 'Unauthorized: Admin or Officer login required.', status: 401, code: 'UNAUTHORIZED' };
}
function slugify(text: any) {
    const base = String(text || '')
        .toLowerCase()
        .trim()
        .replace(/[^\w\s-]/g, '')
        .replace(/[\s_-]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return base || `event-${Date.now()}`;
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdminOrOfficerAccess(request, context);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const rawEventId = searchParams.get('event_id') || searchParams.get('id');
        const parsedEventId = rawEventId ? parsePositiveInt(rawEventId) : null;
        if (rawEventId && !parsedEventId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Event ID is required.' }, { status: 400 });
        }
        const applicantsMode = searchParams.get('applicants') === 'true' || searchParams.get('view') === 'applicants';
        if (applicantsMode && parsedEventId) {
            const data = await fetchEventsCache(auth.website.id, `admin:event:${parsedEventId}:applicants`, async () => {
                const eventRes = await queryDb(`SELECT * FROM website_events WHERE id = $1 AND website_id = $2 LIMIT 1`, [parsedEventId, auth.website.id]);
                if (eventRes.rowCount === 0) return { notFound: true };
                const applicantsRes = await queryDb(`SELECT 
               ea.id AS applicant_id, ea.event_id, ea.student_id, ea.status, ea.applied_at, ea.notes,
               COALESCE(i.name, i.data->>'name') AS student_name, s.registration_no, s.roll_no,
               pic.image_url AS student_image,
               COALESCE(i.email, i.data->>'email') AS student_email,
               COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
               c.name AS class_name, sec.name AS section_name, ses.name AS session_name
             FROM website_events_applicants ea
             JOIN website_students s ON s.id = ea.student_id
             LEFT JOIN website_student_info i ON i.student_id = s.id
             LEFT JOIN LATERAL (
               SELECT image_url FROM website_student_pictures
               WHERE student_id = s.id AND is_primary = TRUE LIMIT 1
             ) pic ON TRUE
             LEFT JOIN website_classes c ON c.id = s.class_id
             LEFT JOIN website_sections sec ON sec.id = s.section_id
             LEFT JOIN website_sessions ses ON ses.id = s.session_id
             WHERE ea.website_id = $1 AND ea.event_id = $2
             ORDER BY ea.applied_at DESC, ea.id DESC`, [auth.website.id, parsedEventId]);
                return { event: eventRes.rows[0], applicants: applicantsRes.rows, total: applicantsRes.rowCount };
            }, 60);
            if ((data as any)?.notFound) {
                return NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, ...data });
        }
        const search = searchParams.get('search')?.trim() || '';
        const isApplicableFilter = searchParams.get('is_applicable') || '';
        const statusFilter = searchParams.get('status') || '';
        const listData = await fetchEventsCache(auth.website.id, `admin:list:${isApplicableFilter}:${statusFilter}:${search}`, async () => {
            let query = `
          SELECT 
            e.*,
            GREATEST(COALESCE(e.interested_count, 0), (SELECT COUNT(*)::int FROM website_events_interested wei WHERE wei.event_id = e.id))::int AS interested_count,
            (SELECT COUNT(*)::int FROM website_events_applicants ea WHERE ea.event_id = e.id) AS total_applicants
          FROM website_events e
          WHERE e.website_id = $1
        `;
            const params: any[] = [auth.website.id];
            if (isApplicableFilter === 'true') {
                params.push(true);
                query += ` AND e.is_applicable = $${params.length}`;
            } else if (isApplicableFilter === 'false') {
                params.push(false);
                query += ` AND e.is_applicable = $${params.length}`;
            }
            if (statusFilter === 'active') {
                params.push(true);
                query += ` AND e.is_active = $${params.length}`;
            } else if (statusFilter === 'inactive') {
                params.push(false);
                query += ` AND e.is_active = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (e.title ILIKE $${params.length} OR e.location ILIKE $${params.length} OR e.description ILIKE $${params.length})`;
            }
            query += ` ORDER BY e.event_date DESC, e.id DESC`;
            const result = await queryDb(query, params);
            return { events: result.rows, total: result.rowCount };
        }, 60);
        return NextResponse.json({ success: true, ...listData });
    }
    catch (error: any) {
        console.error('Error in events GET API:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdminOrOfficerAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await parseEventRequest(request);
        const { title, slug, description, location, event_date, end_date, is_applicable, is_active, } = body;
        if (!title || !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Event title is required.' }, { status: 400 });
        }
        if (!event_date) {
            return NextResponse.json({ success: false, error: 'Event date is required.' }, { status: 400 });
        }
        const finalSlug = await resolveUniqueEventSlug(auth.website.id, slug ? slugify(slug) : slugify(title));
        const isApplicableVal = is_applicable !== undefined ? (is_applicable === 'true' || is_applicable === true) : true;
        const isActiveVal = is_active !== undefined ? (is_active === 'true' || is_active === true) : true;
        const insertResult = await queryDb(`INSERT INTO website_events (
        website_id,
        title,
        slug,
        description,
        location,
        event_date,
        end_date,
        image,
        image_id,
        is_applicable,
        is_active,
        created_by_type,
        created_by_id,
        created_by_name
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
      ) RETURNING *`, [
            auth.website.id,
            String(title).trim(),
            finalSlug,
            description || '',
            location || '',
            event_date,
            end_date || null,
            null,
            null,
            isApplicableVal,
            isActiveVal,
            auth.userType,
            auth.userId,
            auth.userName,
        ]);
        let createdEvent = insertResult.rows[0];
        const hasImageFile = body.imageFile && typeof body.imageFile === 'object' && body.imageFile.name;
        if (hasImageFile) {
            try {
                const uploadRes = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.events);
                const imgUrl = uploadRes.url || uploadRes.secure_url;
                const imgId = uploadRes.publicId;
                const updateRes = await queryDb(`UPDATE website_events SET image = $1, image_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND website_id = $4 RETURNING *`, [imgUrl, imgId, createdEvent.id, auth.website.id]);
                if ((updateRes.rowCount ?? 0) > 0) {
                    createdEvent = updateRes.rows[0];
                }
            }
            catch (uploadErr: any) {
                console.error('Failed to upload event photo:', uploadErr);
                await invalidateEventsCache(auth.website.id);
                return NextResponse.json({ success: false, error: uploadErr?.message || 'Event image upload failed.' }, { status: 500 });
            }
        }
        else if (body.image && typeof body.image === 'string' && body.image.trim()) {
            const updateRes = await queryDb(`UPDATE website_events SET image = $1, image_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3 RETURNING *`, [body.image.trim(), createdEvent.id, auth.website.id]);
            if ((updateRes.rowCount ?? 0) > 0) {
                createdEvent = updateRes.rows[0];
            }
        }
        await invalidateEventsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Event created successfully.',
            event: createdEvent,
        });
    }
    catch (error: any) {
        console.error('Error in events POST API:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyAdminOrOfficerAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await parseEventRequest(request);
        const { id, title, slug, description, location, event_date, end_date, is_applicable, is_active, remove_image, } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Event ID is required for update.' }, { status: 400 });
        }
        const existingRes = await queryDb(`SELECT * FROM website_events WHERE id = $1 AND website_id = $2`, [parsedId, auth.website.id]);
        if (existingRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Event not found.' }, { status: 404 });
        }
        const current = existingRes.rows[0];
        let finalSlug = slug ? slugify(slug) : current.slug;
        if (title && String(title).trim() !== current.title && !slug) {
            finalSlug = slugify(title);
        }
        if (finalSlug !== current.slug) {
            finalSlug = await resolveUniqueEventSlug(auth.website.id, finalSlug, parsedId);
        }
        const isApplicableVal = is_applicable !== undefined ? (is_applicable === 'true' || is_applicable === true) : null;
        const isActiveVal = is_active !== undefined ? (is_active === 'true' || is_active === true) : null;
        const updateRes = await queryDb(`UPDATE website_events
       SET title = COALESCE($1, title),
           slug = $2,
           description = COALESCE($3, description),
           location = COALESCE($4, location),
           event_date = COALESCE($5, event_date),
           end_date = $6,
           is_applicable = COALESCE($7, is_applicable),
           is_active = COALESCE($8, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $9 AND website_id = $10
       RETURNING *`, [
            title ? String(title).trim() : null,
            finalSlug,
            description !== undefined ? description : null,
            location !== undefined ? location : null,
            event_date || null,
            end_date !== undefined ? (end_date || null) : current.end_date,
            isApplicableVal,
            isActiveVal,
            parsedId,
            auth.website.id,
        ]);
        let updatedEvent = updateRes.rows[0];
        const shouldRemoveImage = remove_image === 'true' || remove_image === true;
        const hasNewImageFile = body.imageFile && typeof body.imageFile === 'object' && body.imageFile.name;
        if (shouldRemoveImage) {
            if (current.image_id) {
                await deleteImage(current.image_id).catch(() => { });
            }
            const cleared = await queryDb(`UPDATE website_events SET image = NULL, image_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2 RETURNING *`, [parsedId, auth.website.id]);
            if ((cleared.rowCount ?? 0) > 0)
                updatedEvent = cleared.rows[0];
        }
        else if (hasNewImageFile) {
            try {
                const uploadRes = await uploadImage(body.imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.events);
                const newUrl = uploadRes.url || uploadRes.secure_url;
                const newPublicId = uploadRes.publicId;
                const updated = await queryDb(`UPDATE website_events SET image = $1, image_id = $2, updated_at = CURRENT_TIMESTAMP WHERE id = $3 AND website_id = $4 RETURNING *`, [newUrl, newPublicId, parsedId, auth.website.id]);
                if ((updated.rowCount ?? 0) > 0)
                    updatedEvent = updated.rows[0];
                if (current.image_id && current.image_id !== newPublicId) {
                    await deleteImage(current.image_id).catch(() => { });
                }
            }
            catch (uploadErr: any) {
                console.error('Failed to upload new event photo:', uploadErr);
                await invalidateEventsCache(auth.website.id);
                return NextResponse.json({ success: false, error: uploadErr?.message || 'Event image upload failed.' }, { status: 500 });
            }
        }
        else if (body.image && typeof body.image === 'string' && body.image.trim()) {
            const updated = await queryDb(`UPDATE website_events SET image = $1, image_id = NULL, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3 RETURNING *`, [body.image.trim(), parsedId, auth.website.id]);
            if ((updated.rowCount ?? 0) > 0)
                updatedEvent = updated.rows[0];
        }
        await invalidateEventsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Event updated successfully.',
            event: updatedEvent,
        });
    }
    catch (error: any) {
        console.error('Error in events PUT API:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdminOrOfficerAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const queryId = searchParams.get('id') || searchParams.get('event_id');
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(queryId || body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Event ID is required for deletion.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_events WHERE id = $1 AND website_id = $2 RETURNING id, title, image_id`, [parsedId, auth.website.id]);
        if (deleteRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Event not found or already deleted.' }, { status: 404 });
        }
        if (deleteRes.rows[0]?.image_id) {
            await deleteImage(deleteRes.rows[0].image_id).catch(() => { });
        }
        await invalidateEventsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Event "${deleteRes.rows[0].title}" deleted successfully.`,
        });
    }
    catch (error: any) {
        console.error('Error in events DELETE API:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
