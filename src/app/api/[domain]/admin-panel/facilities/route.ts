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

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyInstitutionAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status') || '';
        const facilityType = searchParams.get('facility_type')?.trim() || '';
        const cacheKey = `admin:facilities:${status}:${facilityType}:${search}`;

        const rows = await fetchInstitutionCache(auth.website.id, cacheKey, async () => {
            let query = `SELECT * FROM website_facilities WHERE website_id = $1`;
            const params: any[] = [auth.website.id];
            if (status === 'active') {
                params.push(true);
                query += ` AND is_active = $${params.length}`;
            } else if (status === 'inactive') {
                params.push(false);
                query += ` AND is_active = $${params.length}`;
            }
            if (facilityType && facilityType !== 'all') {
                params.push(facilityType);
                query += ` AND facility_type = $${params.length}`;
            }
            if (search) {
                params.push(`%${search}%`);
                query += ` AND (title ILIKE $${params.length} OR facility_type ILIKE $${params.length} OR description ILIKE $${params.length})`;
            }
            query += ` ORDER BY order_no ASC, id ASC`;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            facilities: rows,
            total: rows.length,
        });
    } catch (error: any) {
        console.error('Error fetching facilities:', error);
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
        const { title, facility_type, description, image, image_id, icon, order_no = 0, is_active = true } = body;

        if (!title || !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Facility title is required.' }, { status: 400 });
        }
        if (!facility_type || !String(facility_type).trim()) {
            return NextResponse.json({ success: false, error: 'Facility category is required.' }, { status: 400 });
        }
        if (!description || !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Facility description is required.' }, { status: 400 });
        }

        let finalImage = cleanNullableString(image) ?? null;
        let finalImageId = cleanNullableString(image_id) ?? null;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.facilities);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload facility image.' }, { status: 500 });
            }
            finalImage = uploadRes.secure_url;
            finalImageId = uploadRes.publicId || null;
        }

        const insertResult = await queryDb(
            `INSERT INTO website_facilities (
                website_id, title, facility_type, description, image, image_id, icon, order_no, is_active, created_by_admin_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *`,
            [
                auth.website.id,
                String(title).trim(),
                String(facility_type).trim(),
                String(description).trim(),
                finalImage,
                finalImageId,
                cleanNullableString(icon) ?? null,
                parseOrderNo(order_no, 0) ?? 0,
                parseBoolFlag(is_active, true) ?? true,
                auth.adminId,
            ]
        );

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Facility created successfully.',
            facility: insertResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error creating facility:', error);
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
        const { id, title, facility_type, description, image, image_id, icon, order_no, is_active } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid facility ID is required for update.' }, { status: 400 });
        }
        if (title !== undefined && !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Facility title cannot be empty.' }, { status: 400 });
        }
        if (facility_type !== undefined && !String(facility_type).trim()) {
            return NextResponse.json({ success: false, error: 'Facility category cannot be empty.' }, { status: 400 });
        }
        if (description !== undefined && !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Facility description cannot be empty.' }, { status: 400 });
        }

        const existingResult = await queryDb(
            `SELECT id, image_id FROM website_facilities WHERE id = $1 AND website_id = $2`,
            [parsedId, auth.website.id]
        );
        if (existingResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Facility not found.' }, { status: 404 });
        }
        const oldImageId = existingResult.rows[0]?.image_id;

        let nextImage = image !== undefined ? cleanNullableString(image) ?? null : undefined;
        let nextImageId = image_id !== undefined ? cleanNullableString(image_id) ?? null : undefined;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.facilities);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement facility image.' }, { status: 500 });
            }
            nextImage = uploadRes.secure_url;
            nextImageId = uploadRes.publicId || null;
        } else if (nextImage === null && image_id === undefined) {
            nextImageId = null;
        }

        const updateResult = await queryDb(
            `UPDATE website_facilities
             SET title = COALESCE($1, title),
                 facility_type = COALESCE($2, facility_type),
                 description = COALESCE($3, description),
                 image = CASE WHEN $4::boolean THEN $5 ELSE image END,
                 image_id = CASE WHEN $6::boolean THEN $7 ELSE image_id END,
                 icon = CASE WHEN $8::boolean THEN $9 ELSE icon END,
                 order_no = COALESCE($10, order_no),
                 is_active = COALESCE($11, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $12 AND website_id = $13
             RETURNING *`,
            [
                title !== undefined ? String(title).trim() : null,
                facility_type !== undefined ? String(facility_type).trim() : null,
                description !== undefined ? String(description).trim() : null,
                nextImage !== undefined,
                nextImage ?? null,
                nextImageId !== undefined,
                nextImageId ?? null,
                icon !== undefined,
                icon !== undefined ? cleanNullableString(icon) ?? null : null,
                order_no !== undefined ? parseOrderNo(order_no, null) : null,
                is_active !== undefined ? parseBoolFlag(is_active, true) ?? null : null,
                parsedId,
                auth.website.id,
            ]
        );

        if (oldImageId && nextImageId !== undefined && oldImageId !== nextImageId) {
            deleteImage(oldImageId).catch((err: any) =>
                console.warn('Could not clean up replaced facility image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Facility updated successfully.',
            facility: updateResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating facility:', error);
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
            return NextResponse.json({ success: false, error: 'Valid facility ID is required for deletion.' }, { status: 400 });
        }

        const deleteResult = await queryDb(
            `DELETE FROM website_facilities WHERE id = $1 AND website_id = $2 RETURNING id, title, image_id`,
            [parsedId, auth.website.id]
        );
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Facility not found or already deleted.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        if (deletedRecord.image_id) {
            deleteImage(deletedRecord.image_id).catch((err: any) =>
                console.warn('Could not delete facility image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: `Facility "${deletedRecord.title}" deleted successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting facility:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
