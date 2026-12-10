import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { fetchInstitutionCache, invalidateInstitutionCache } from 'src/lib/redis/redisClient';
import {
    verifyInstitutionStaffAccess,
    parseBoolFlag,
    parseOrderNo,
    parsePositiveInt,
    cleanNullableString,
} from 'src/lib/institution/institutionHelper';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyInstitutionStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status') || '';
        const cacheKey = `staff:missions:${status}:${search}`;

        const rows = await fetchInstitutionCache(auth.website.id, cacheKey, async () => {
            let query = `SELECT * FROM website_missions WHERE website_id = $1`;
            const params: any[] = [auth.website.id];
            if (status === 'active') {
                params.push(true);
                query += ` AND is_active = $${params.length}`;
            } else if (status === 'inactive') {
                params.push(false);
                query += ` AND is_active = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (title ILIKE $${params.length} OR description ILIKE $${params.length})`;
            }
            query += ` ORDER BY order_no ASC, id ASC`;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            missions: rows,
            total: rows.length,
        });
    } catch (error: any) {
        console.error('Error fetching missions:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyInstitutionStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { title, description, order_no = 0, icon, is_active = true } = body;

        if (!title || !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Mission title is required.' }, { status: 400 });
        }
        if (!description || !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Mission description content is required.' }, { status: 400 });
        }

        const insertResult = await queryDb(
            `INSERT INTO website_missions (
                website_id, title, description, order_no, icon, is_active, created_by_staff_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7)
            RETURNING *`,
            [
                auth.website.id,
                String(title).trim(),
                String(description).trim(),
                parseOrderNo(order_no, 0) ?? 0,
                cleanNullableString(icon) ?? null,
                parseBoolFlag(is_active, true) ?? true,
                auth.staffId,
            ]
        );

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Mission created successfully.',
            mission: insertResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error creating mission:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyInstitutionStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { id, title, description, order_no, icon, is_active } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid mission ID is required for update.' }, { status: 400 });
        }
        if (title !== undefined && !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Mission title cannot be empty.' }, { status: 400 });
        }
        if (description !== undefined && !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Mission description cannot be empty.' }, { status: 400 });
        }

        const updateResult = await queryDb(
            `UPDATE website_missions
             SET title = COALESCE($1, title),
                 description = COALESCE($2, description),
                 order_no = COALESCE($3, order_no),
                 icon = CASE WHEN $4::boolean THEN $5 ELSE icon END,
                 is_active = COALESCE($6, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 AND website_id = $8
             RETURNING *`,
            [
                title !== undefined ? String(title).trim() : null,
                description !== undefined ? String(description).trim() : null,
                order_no !== undefined ? parseOrderNo(order_no, null) : null,
                icon !== undefined,
                icon !== undefined ? cleanNullableString(icon) ?? null : null,
                is_active !== undefined ? parseBoolFlag(is_active, true) ?? null : null,
                parsedId,
                auth.website.id,
            ]
        );

        if (updateResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Mission not found.' }, { status: 404 });
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Mission updated successfully.',
            mission: updateResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating mission:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyInstitutionStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const queryId = searchParams.get('id');
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(queryId || body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid mission ID is required for deletion.' }, { status: 400 });
        }

        const deleteResult = await queryDb(
            `DELETE FROM website_missions WHERE id = $1 AND website_id = $2 RETURNING id, title`,
            [parsedId, auth.website.id]
        );
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Mission not found or already deleted.' }, { status: 404 });
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: `Mission "${deleteResult.rows[0].title}" deleted successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting mission:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
