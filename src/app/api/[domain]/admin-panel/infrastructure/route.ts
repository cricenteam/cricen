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
        const cacheKey = `admin:infrastructure:${status}:${facilityType}:${search}`;

        const rows = await fetchInstitutionCache(auth.website.id, cacheKey, async () => {
            let query = `SELECT * FROM website_insfrastructure WHERE website_id = $1`;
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
                query += ` AND (title ILIKE $${params.length} OR subtitle ILIKE $${params.length} OR description ILIKE $${params.length} OR facility_type ILIKE $${params.length})`;
            }
            query += ` ORDER BY order_no ASC, id ASC`;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            infrastructure: rows,
            total: rows.length,
        });
    } catch (error: any) {
        console.error('Error fetching infrastructure:', error);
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
        const { title, subtitle, description, facility_type, image, image_id, order_no = 0, is_active = true } = body;

        if (!title || !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Infrastructure title is required.' }, { status: 400 });
        }
        if (!facility_type || !String(facility_type).trim()) {
            return NextResponse.json({ success: false, error: 'Facility type is required.' }, { status: 400 });
        }
        if (!description || !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Infrastructure description is required.' }, { status: 400 });
        }

        let finalImage = cleanNullableString(image) ?? null;
        let finalImageId = cleanNullableString(image_id) ?? null;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.infrastructure);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload infrastructure image.' }, { status: 500 });
            }
            finalImage = uploadRes.secure_url;
            finalImageId = uploadRes.publicId || null;
        }

        const insertResult = await queryDb(
            `INSERT INTO website_insfrastructure (
                website_id, title, subtitle, description, facility_type, image, image_id, order_no, is_active, created_by_admin_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING *`,
            [
                auth.website.id,
                String(title).trim(),
                cleanNullableString(subtitle) ?? null,
                String(description).trim(),
                String(facility_type).trim(),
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
            message: 'Infrastructure facility created successfully.',
            facility: insertResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error creating infrastructure:', error);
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
        const { id, title, subtitle, description, facility_type, image, image_id, order_no, is_active } = body;
        const parsedId = parsePositiveInt(id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid facility ID is required for update.' }, { status: 400 });
        }
        if (title !== undefined && !String(title).trim()) {
            return NextResponse.json({ success: false, error: 'Infrastructure title cannot be empty.' }, { status: 400 });
        }
        if (facility_type !== undefined && !String(facility_type).trim()) {
            return NextResponse.json({ success: false, error: 'Facility type cannot be empty.' }, { status: 400 });
        }
        if (description !== undefined && !String(description).trim()) {
            return NextResponse.json({ success: false, error: 'Infrastructure description cannot be empty.' }, { status: 400 });
        }

        const existingResult = await queryDb(
            `SELECT id, image_id FROM website_insfrastructure WHERE id = $1 AND website_id = $2`,
            [parsedId, auth.website.id]
        );
        if (existingResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Infrastructure facility not found.' }, { status: 404 });
        }
        const oldImageId = existingResult.rows[0]?.image_id;

        let nextImage = image !== undefined ? cleanNullableString(image) ?? null : undefined;
        let nextImageId = image_id !== undefined ? cleanNullableString(image_id) ?? null : undefined;
        if (imageFile) {
            const uploadRes = await uploadImage(imageFile, CLOUDINARY_FOLDERS.website(auth.website.id).images.infrastructure);
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement infrastructure image.' }, { status: 500 });
            }
            nextImage = uploadRes.secure_url;
            nextImageId = uploadRes.publicId || null;
        } else if (nextImage === null && image_id === undefined) {
            nextImageId = null;
        }

        const updateResult = await queryDb(
            `UPDATE website_insfrastructure
             SET title = COALESCE($1, title),
                 subtitle = CASE WHEN $2::boolean THEN $3 ELSE subtitle END,
                 description = COALESCE($4, description),
                 facility_type = COALESCE($5, facility_type),
                 image = CASE WHEN $6::boolean THEN $7 ELSE image END,
                 image_id = CASE WHEN $8::boolean THEN $9 ELSE image_id END,
                 order_no = COALESCE($10, order_no),
                 is_active = COALESCE($11, is_active),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $12 AND website_id = $13
             RETURNING *`,
            [
                title !== undefined ? String(title).trim() : null,
                subtitle !== undefined,
                subtitle !== undefined ? cleanNullableString(subtitle) ?? null : null,
                description !== undefined ? String(description).trim() : null,
                facility_type !== undefined ? String(facility_type).trim() : null,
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
                console.warn('Could not clean up replaced infrastructure image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Infrastructure facility updated successfully.',
            facility: updateResult.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating infrastructure:', error);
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
            `DELETE FROM website_insfrastructure WHERE id = $1 AND website_id = $2 RETURNING id, title, image_id`,
            [parsedId, auth.website.id]
        );
        if (deleteResult.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Facility not found or already deleted.' }, { status: 404 });
        }
        const deletedRecord = deleteResult.rows[0];
        if (deletedRecord.image_id) {
            deleteImage(deletedRecord.image_id).catch((err: any) =>
                console.warn('Could not delete infrastructure image on Cloudinary:', err.message)
            );
        }

        await invalidateInstitutionCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: `Facility "${deletedRecord.title}" deleted successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting infrastructure:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
