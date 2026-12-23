import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { uploadProfilePhoto300x300, cleanupReplacedCloudinaryAsset, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { fetchInstitutionCache, invalidateInstitutionCache } from 'src/lib/redis/redisClient';
import {
    verifyInstitutionAdminAccess,
    parseInstitutionRequest,
    parseBoolFlag,
    parseOrderNo,
    parsePositiveInt,
    cleanNullableString,
} from 'src/lib/institution/institutionHelper';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status') || '';
        const cacheKey = `admin:board_members:${status}:${search}`;

        const rows = await fetchInstitutionCache(auth.website.id, cacheKey, async () => {
            let query = `SELECT * FROM website_board_members WHERE website_id = $1`;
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
                query += ` AND (name ILIKE $${params.length} OR designation ILIKE $${params.length} OR title ILIKE $${params.length} OR bio ILIKE $${params.length})`;
            }
            query += ` ORDER BY order_no ASC, id ASC`;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            board_members: rows,
            total: rows.length,
        });
    } catch (error: any) {
        console.error('Error fetching board members:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { body, imageFile } = await parseInstitutionRequest(request);
        const { name, title, designation, image, image_id, bio, order_no = 0, is_active = true } = body;

        if (!name || !String(name).trim()) {
            return NextResponse.json({ success: false, error: 'Member name is required.' }, { status: 400 });
        }
        if (!designation || !String(designation).trim()) {
            return NextResponse.json({ success: false, error: 'Member designation or role is required.' }, { status: 400 });
        }

        let finalImage = cleanNullableString(image) ?? null;
        let finalImageId = cleanNullableString(image_id) ?? null;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.board).catch((err: any) => {
                if (err?.statusCode === 400) throw err;
                return null;
            });
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload board member photo.' }, { status: 500 });
            }
            finalImage = uploadRes.secure_url;
            finalImageId = uploadRes.publicId || null;
        } else if (typeof finalImage === 'string' && finalImage.startsWith('data:image')) {
            const uploadRes = await uploadProfilePhoto300x300(finalImage, CLOUDINARY_FOLDERS.website(auth.website.id).images.board);
            finalImage = uploadRes.secure_url;
            finalImageId = uploadRes.publicId || null;
        }

        const insertResult = await queryDb(
            `INSERT INTO website_board_members (
                website_id, name, title, designation, image, image_id, bio, order_no, is_active, created_by_admin_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *`,
            [
                auth.website.id,
                String(name).trim(),
                cleanNullableString(title) ?? null,
                String(designation).trim(),
                finalImage,
                finalImageId,
                cleanNullableString(bio) ?? null,
                parseOrderNo(order_no, 0) ?? 0,
                parseBoolFlag(is_active, true) ?? true,
                auth.adminId,
            ]
        );

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Board member created successfully.',
            member: insertResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error creating board member:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { body, imageFile } = await parseInstitutionRequest(request);
        const { id, name, title, designation, image, image_id, bio, order_no, is_active } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid board member ID is required for update.' }, { status: 400 });
        }
        if (name !== undefined && !String(name).trim()) {
            return NextResponse.json({ success: false, error: 'Member name cannot be empty.' }, { status: 400 });
        }
        if (designation !== undefined && !String(designation).trim()) {
            return NextResponse.json({ success: false, error: 'Member designation cannot be empty.' }, { status: 400 });
        }

        const existingResult = await queryDb(
            `SELECT id, image_id FROM website_board_members WHERE id = $1 AND website_id = $2`,
            [parsedId, auth.website.id]
        );
        if (existingResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Board member not found.' }, { status: 404 });
        }
        const oldImageId = existingResult.rows[0]?.image_id;

        let nextImage = image !== undefined ? cleanNullableString(image) ?? null : undefined;
        let nextImageId = image_id !== undefined ? cleanNullableString(image_id) ?? null : undefined;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.board);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement board member photo.' }, { status: 500 });
            }
            nextImage = uploadRes.secure_url;
            nextImageId = uploadRes.publicId || null;
        } else if (typeof nextImage === 'string' && nextImage.startsWith('data:image')) {
            const uploadRes = await uploadProfilePhoto300x300(nextImage, CLOUDINARY_FOLDERS.website(auth.website.id).images.board);
            nextImage = uploadRes.secure_url;
            nextImageId = uploadRes.publicId || null;
        } else if (nextImage === null && image_id === undefined) {
            nextImageId = null;
        }

        const updateResult = await queryDb(
            `UPDATE website_board_members
             SET name = COALESCE($1, name),
                 title = CASE WHEN $2::boolean THEN $3 ELSE title END,
                 designation = COALESCE($4, designation),
                 image = CASE WHEN $5::boolean THEN $6 ELSE image END,
                 image_id = CASE WHEN $7::boolean THEN $8 ELSE image_id END,
                 bio = CASE WHEN $9::boolean THEN $10 ELSE bio END,
                 order_no = COALESCE($11, order_no),
                 is_active = COALESCE($12, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $13 AND website_id = $14
             RETURNING *`,
            [
                name !== undefined ? String(name).trim() : null,
                title !== undefined,
                title !== undefined ? cleanNullableString(title) ?? null : null,
                designation !== undefined ? String(designation).trim() : null,
                nextImage !== undefined,
                nextImage ?? null,
                nextImageId !== undefined,
                nextImageId ?? null,
                bio !== undefined,
                bio !== undefined ? cleanNullableString(bio) ?? null : null,
                order_no !== undefined ? parseOrderNo(order_no, null) : null,
                is_active !== undefined ? parseBoolFlag(is_active, true) ?? null : null,
                parsedId,
                auth.website.id,
            ]
        );

        if (oldImageId && nextImageId !== undefined && oldImageId !== nextImageId) {
            await cleanupReplacedCloudinaryAsset(oldImageId, nextImageId);
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Board member updated successfully.',
            member: updateResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating board member:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const queryId = searchParams.get('id');
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(queryId || body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid board member ID is required for deletion.' }, { status: 400 });
        }

        const deleteResult = await queryDb(
            `DELETE FROM website_board_members WHERE id = $1 AND website_id = $2 RETURNING id, name, image_id`,
            [parsedId, auth.website.id]
        );
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Board member not found or already deleted.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        await cleanupReplacedCloudinaryAsset(deletedRecord.image_id);

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: `Board member "${deletedRecord.name}" deleted successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting board member:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
