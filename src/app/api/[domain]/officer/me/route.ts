import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { getOfficerSession, comparePassword, hashPassword, revokeAllOfficerSessions } from 'src/lib/middleware/officer';
import {
    invalidateOfficersCache,
    invalidateDocumentsCache,
    invalidatePanelSessionsByTag,
} from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }

        const session = await getOfficerSession(request);
        if (!session || !session.officer) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized: Active officer session not found.' },
                { status: 401 }
            );
        }

        const sessionWebsiteId = session.website_id || session.officer.website_id;
        if (sessionWebsiteId && String(sessionWebsiteId) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
        }

        return NextResponse.json({
            success: true,
            officer: session.officer,
            permissions: session.permissions,
            allowedModules: session.allowedModules,
            payload: {
                officer: session.officer,
                permissions: session.permissions,
                allowedModules: session.allowedModules,
            },
        });
    } catch (error: any) {
        console.error('Error in officer /me route:', error);
        return NextResponse.json({ success: false, error: 'Internal Server Error retrieving profile.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }

        const session = await getOfficerSession(request);
        if (!session || !session.officer) {
            return NextResponse.json(
                { success: false, error: 'Unauthorized: Active officer session required.' },
                { status: 401 }
            );
        }

        const officer = session.officer;
        const sessionWebsiteId = session.website_id || officer.website_id;
        if (sessionWebsiteId && String(sessionWebsiteId) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
        }

        const websiteId = website.id;
        const body = await request.json().catch(() => ({}));
        const {
            phone,
            address,
            permanent_address,
            bio,
            is_two_factor_enabled,
            oldPassword,
            newPassword,
        } = body;

        if (oldPassword || newPassword) {
            if (!oldPassword || !newPassword || String(newPassword).length < 6) {
                return NextResponse.json(
                    { success: false, error: 'Current password and a new password (min 6 chars) are required.' },
                    { status: 400 }
                );
            }

            const pwRes = await queryDb(
                `SELECT password FROM website_officers WHERE id = $1 AND website_id = $2 LIMIT 1`,
                [officer.id, websiteId]
            );
            if (pwRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Officer record not found.' }, { status: 404 });
            }
            const validPw = await comparePassword(String(oldPassword), pwRes.rows[0].password);
            if (!validPw) {
                return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 400 });
            }
            const nextHash = await hashPassword(String(newPassword));
            await queryDb(
                `UPDATE website_officers SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
                [nextHash, officer.id, websiteId]
            );
            await Promise.all([
                revokeAllOfficerSessions(officer.id, websiteId),
                invalidateOfficersCache(websiteId),
            ]);
            return NextResponse.json({ success: true, message: 'Password updated successfully.' });
        }

        let trimmedPhone: string | null = null;
        if (phone !== undefined) {
            trimmedPhone = String(phone).trim();
            if (!trimmedPhone) {
                return NextResponse.json({ success: false, error: 'Phone number cannot be empty.' }, { status: 400 });
            }
            const phoneAvail = await checkInstitutionPhoneAvailability(websiteId, trimmedPhone, {
                excludeRole: 'officer',
                excludeId: officer.id,
            });
            if (!phoneAvail.available) {
                return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
            }
        }

        const updRes = await queryDb(
            `UPDATE website_officers
             SET phone = COALESCE($1, phone),
                 address = CASE WHEN $2::boolean THEN $3 ELSE address END,
                 permanent_address = CASE WHEN $4::boolean THEN $5 ELSE permanent_address END,
                 bio = CASE WHEN $6::boolean THEN $7 ELSE bio END,
                 is_two_factor_enabled = COALESCE($8, is_two_factor_enabled),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $9 AND website_id = $10
             RETURNING id, name, email, phone, department, designation, address, permanent_address, bio, is_two_factor_enabled`,
            [
                trimmedPhone,
                address !== undefined,
                address !== undefined ? String(address).trim() || null : null,
                permanent_address !== undefined,
                permanent_address !== undefined ? String(permanent_address).trim() || null : null,
                bio !== undefined,
                bio !== undefined ? String(bio).trim() || null : null,
                is_two_factor_enabled !== undefined ? Boolean(is_two_factor_enabled) : null,
                officer.id,
                websiteId,
            ]
        );

        if (updRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Officer record not found.' }, { status: 404 });
        }

        await Promise.all([
            invalidatePanelSessionsByTag('officer', `id:${officer.id}`),
            invalidateOfficersCache(websiteId),
            invalidateDocumentsCache(websiteId),
        ]);

        return NextResponse.json({
            success: true,
            message: 'Officer profile updated successfully.',
            officer: updRes.rows[0],
        });
    } catch (error: any) {
        console.error('Error in officer PUT /me route:', error);
        return NextResponse.json(
            { success: false, error: error?.message || 'Failed to update officer profile.' },
            { status: 500 }
        );
    }
}

export { PUT as PATCH };
