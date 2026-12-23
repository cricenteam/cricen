import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { uploadImage, deleteImage, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { fetchInstitutionCache, invalidateInstitutionCache } from 'src/lib/redis/redisClient';
import {
    verifyInstitutionAdminAccess,
    parseInstitutionRequest,
    parseBoolFlag,
    parseOrderNo,
    parsePositiveInt,
    cleanNullableString,
} from 'src/lib/institution/institutionHelper';

function parseOptionalDate(val: any): { provided: boolean; value: string | null; valid: boolean } {
    if (val === undefined) return { provided: false, value: null, valid: true };
    const cleaned = cleanNullableString(val);
    if (!cleaned) return { provided: true, value: null, valid: true };
    const parsed = new Date(cleaned);
    if (Number.isNaN(parsed.getTime())) return { provided: true, value: null, valid: false };
    return { provided: true, value: cleaned, valid: true };
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status') || '';
        const cacheKey = `admin:histories:${status}:${search}`;

        const rows = await fetchInstitutionCache(auth.website.id, cacheKey, async () => {
            let query = `SELECT * FROM website_histories WHERE website_id = $1`;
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
                query += ` AND (title ILIKE $${params.length} OR year ILIKE $${params.length} OR description ILIKE $${params.length} OR infor ILIKE $${params.length})`;
            }
            query += ` ORDER BY order_no ASC, COALESCE(date, '1900-01-01'::date) DESC, id DESC`;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            histories: rows,
            total: rows.length,
        });
    } catch (error: any) {
        console.error('Error fetching histories:', error);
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
        const { title, date, year, description, infor, image, image_id, order_no = 0, is_active = true } = body;

        if (!title || !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'History title is required.' }, { status: 400 });
        }
        if (!description || !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'History description is required.' }, { status: 400 });
        }
        const parsedDate = parseOptionalDate(date);
        if (!parsedDate.valid) {
            return NextResponse.json({ success: false, error: 'Invalid date format provided.' }, { status: 400 });
        }

        let finalImage = cleanNullableString(image) ?? null;
        let finalImageId = cleanNullableString(image_id) ?? null;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.about);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload history image.' }, { status: 500 });
            }
            finalImage = uploadRes.secure_url;
            finalImageId = uploadRes.publicId || null;
        }

        const insertResult = await queryDb(
            `INSERT INTO website_histories (
                website_id, title, date, year, description, infor, image, image_id, order_no, is_active, created_by_admin_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
            RETURNING *`,
            [
                auth.website.id,
                String(title).trim(),
                parsedDate.value,
                cleanNullableString(year) ?? null,
                String(description).trim(),
                cleanNullableString(infor) ?? null,
                finalImage,
                finalImageId,
                parseOrderNo(order_no, 0) ?? 0,
                parseBoolFlag(is_active, true) ?? true,
                auth.adminId,
            ]
        );

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'History record created successfully.',
            history: insertResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error creating history:', error);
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
        const { id, title, date, year, description, infor, image, image_id, order_no, is_active } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid history ID is required for update.' }, { status: 400 });
        }
        if (title !== undefined && !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'History title cannot be empty.' }, { status: 400 });
        }
        if (description !== undefined && !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'History description cannot be empty.' }, { status: 400 });
        }
        const parsedDate = parseOptionalDate(date);
        if (!parsedDate.valid) {
            return NextResponse.json({ success: false, error: 'Invalid date format provided.' }, { status: 400 });
        }

        const existingResult = await queryDb(
            `SELECT id, image_id FROM website_histories WHERE id = $1 AND website_id = $2`,
            [parsedId, auth.website.id]
        );
        if (existingResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'History record not found.' }, { status: 404 });
        }
        const oldImageId = existingResult.rows[0]?.image_id;

        let nextImage = image !== undefined ? cleanNullableString(image) ?? null : undefined;
        let nextImageId = image_id !== undefined ? cleanNullableString(image_id) ?? null : undefined;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.about);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement history image.' }, { status: 500 });
            }
            nextImage = uploadRes.secure_url;
            nextImageId = uploadRes.publicId || null;
        } else if (nextImage === null && image_id === undefined) {
            nextImageId = null;
        }

        const updateResult = await queryDb(
            `UPDATE website_histories
             SET title = COALESCE($1, title),
                 date = CASE WHEN $2::boolean THEN $3::date ELSE date END,
                 year = CASE WHEN $4::boolean THEN $5 ELSE year END,
                 description = COALESCE($6, description),
                 infor = CASE WHEN $7::boolean THEN $8 ELSE infor END,
                 image = CASE WHEN $9::boolean THEN $10 ELSE image END,
                 image_id = CASE WHEN $11::boolean THEN $12 ELSE image_id END,
                 order_no = COALESCE($13, order_no),
                 is_active = COALESCE($14, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $15 AND website_id = $16
             RETURNING *`,
            [
                title !== undefined ? String(title).trim() : null,
                parsedDate.provided,
                parsedDate.value,
                year !== undefined,
                year !== undefined ? cleanNullableString(year) ?? null : null,
                description !== undefined ? String(description).trim() : null,
                infor !== undefined,
                infor !== undefined ? cleanNullableString(infor) ?? null : null,
                nextImage !== undefined,
                nextImage ?? null,
                nextImageId !== undefined,
                nextImageId ?? null,
                order_no !== undefined ? parseOrderNo(order_no, null) : null,
                is_active !== undefined ? parseBoolFlag(is_active, true) ?? null : null,
                parsedId,
                auth.website.id,
            ]
        );

        if (oldImageId && nextImageId !== undefined && oldImageId !== nextImageId) {
            deleteImage(oldImageId).catch((err: any) =>
                console.warn('Could not clean up replaced history image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'History record updated successfully.',
            history: updateResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating history:', error);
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
            return NextResponse.json({ success: false, error: 'Valid history ID is required for deletion.' }, { status: 400 });
        }

        const deleteResult = await queryDb(
            `DELETE FROM website_histories WHERE id = $1 AND website_id = $2 RETURNING id, title, image_id`,
            [parsedId, auth.website.id]
        );
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'History record not found or already deleted.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        if (deletedRecord.image_id) {
            deleteImage(deletedRecord.image_id).catch((err: any) =>
                console.warn('Could not delete history image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: `History record "${deletedRecord.title}" deleted successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting history:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
