import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import { SITE_NAME, getBaseUrl } from 'src/lib/database/secret';

export const dynamic = 'force-dynamic';

export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }

        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status')?.trim() || '';
        const baseUrl = getBaseUrl(request);

        const conditions: string[] = [];
        const params: any[] = [];
        if (search) {
            params.push(`%${search}%`);
            conditions.push(`(d.name ILIKE $${params.length} OR d.email ILIKE $${params.length} OR COALESCE(di.card_number, '') ILIKE $${params.length})`);
        }
        if (status && status !== 'all') {
            params.push(status);
            conditions.push(`COALESCE(di.card_status, 'unissued') = $${params.length}`);
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

        const [devsRes, issuedRes, tplRes] = await Promise.all([
            queryDb(`
                SELECT d.id, d.name, d.email, d.phone, d.bio, d.github_profile, d.linkedin_profile,
                       d.is_active, d.email_verified, d.created_at,
                       r.name AS role_name, r.slug AS role_slug,
                       di.id AS card_record_id, di.card_number, di.designation,
                       di.department, di.blood_group, di.emergency_contact, di.photo_url,
                       di.issue_date, di.expiry_date, di.valid_upto, di.barcode_data, di.qr_data,
                       COALESCE(di.card_status, 'unissued') AS card_status,
                       di.updated_at AS card_updated_at
                FROM developers d
                LEFT JOIN developer_roles r ON d.role_id = r.id
                LEFT JOIN LATERAL (
                    SELECT * FROM developer_ids
                    WHERE developer_id = d.id
                    ORDER BY id DESC
                    LIMIT 1
                ) di ON TRUE
                ${whereClause}
                ORDER BY d.id ASC
            `, params),
            queryDb(`
                SELECT di.*, d.name AS developer_name, d.email AS developer_email, d.phone AS developer_phone,
                       d.bio AS developer_bio, d.github_profile, d.linkedin_profile, d.created_at AS developer_created_at,
                       r.name AS role_name
                FROM developer_ids di
                JOIN developers d ON d.id = di.developer_id
                LEFT JOIN developer_roles r ON d.role_id = r.id
                ORDER BY di.id DESC
            `).catch(() => ({ rows: [] })),
            queryDb(`
                SELECT id, name, slug, description, dimension_width, dimension_height, dimension_unit,
                       puck_data, puck_back_data, html_content, html_back_content, css_content,
                       available_merge_tags, is_active, is_system_default
                FROM system_developer_id_templates
                WHERE is_active = TRUE
                ORDER BY is_system_default DESC, id ASC
            `).catch(() => ({ rows: [] })),
        ]);

        return NextResponse.json({
            success: true,
            developers: devsRes.rows || [],
            issued_cards: issuedRes.rows || [],
            templates: tplRes.rows || [],
            active_template: tplRes.rows?.[0] || null,
            company: {
                name: SITE_NAME,
                logo_url: '/icon.png',
                website_url: baseUrl,
                signatory_title: 'Chief Executive Officer',
            },
        });
    } catch (error: any) {
        console.error('Error loading developer IDs:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }

        const body = await request.json().catch(() => ({}));
        const baseUrl = getBaseUrl(request);
        const items: any[] = Array.isArray(body.developers)
            ? body.developers
            : body.developer_id
                ? [body]
                : [];

        if (items.length === 0) {
            return NextResponse.json({ success: false, error: 'At least one developer is required to issue an ID card.' }, { status: 400 });
        }

        const issuedById = auth.developer?.id ? Number(auth.developer.id) : null;
        const createdRecords: any[] = [];

        for (const item of items) {
            const devId = Number(item.developer_id || item.id);
            if (!devId) continue;

            const devRes = await queryDb(
                `SELECT d.id, d.name, d.phone, r.name AS role_name
                 FROM developers d
                 LEFT JOIN developer_roles r ON d.role_id = r.id
                 WHERE d.id = $1 LIMIT 1`,
                [devId]
            );
            if (!devRes.rows.length) continue;
            const dev = devRes.rows[0];

            const year = new Date().getFullYear();
            const cardNumber = (item.card_number || `DEV-${year}-${String(dev.id).padStart(4, '0')}`).trim();
            const designation = (item.designation || dev.role_name || 'Software Engineer').trim();
            const department = (item.department || 'Platform Engineering').trim();
            const bloodGroup = (item.blood_group || 'O+').trim();
            const emergencyContact = (item.emergency_contact || dev.phone || '').trim();
            const photoUrl = (item.photo_url || '').trim();
            const validUpto = (item.valid_upto || body.valid_upto || '31 Dec 2028').trim();
            const issueDate = item.issue_date || new Date().toISOString().split('T')[0];
            const expiry = new Date();
            expiry.setFullYear(expiry.getFullYear() + 2);
            const expiryDate = item.expiry_date || expiry.toISOString().split('T')[0];
            const barcodeData = item.barcode_data || `*${cardNumber.replace(/[^A-Z0-9]/gi, '')}*`;
            const qrData = item.qr_data || `${baseUrl}/developer?id=${encodeURIComponent(cardNumber)}`;
            const cardStatus = (item.card_status || 'active').trim();

            const upsert = await queryDb(
                `INSERT INTO developer_ids (
                    developer_id, card_number, designation, department,
                    blood_group, emergency_contact, photo_url, issue_date, expiry_date,
                    valid_upto, barcode_data, qr_data, card_status, issued_by_developer_id
                 ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                 ON CONFLICT (developer_id) DO UPDATE SET
                    card_number = EXCLUDED.card_number,
                    designation = EXCLUDED.designation,
                    department = EXCLUDED.department,
                    blood_group = EXCLUDED.blood_group,
                    emergency_contact = EXCLUDED.emergency_contact,
                    photo_url = EXCLUDED.photo_url,
                    issue_date = EXCLUDED.issue_date,
                    expiry_date = EXCLUDED.expiry_date,
                    valid_upto = EXCLUDED.valid_upto,
                    barcode_data = EXCLUDED.barcode_data,
                    qr_data = EXCLUDED.qr_data,
                    card_status = EXCLUDED.card_status,
                    issued_by_developer_id = COALESCE(EXCLUDED.issued_by_developer_id, developer_ids.issued_by_developer_id),
                    updated_at = CURRENT_TIMESTAMP
                 RETURNING *`,
                [
                    devId, cardNumber, designation, department,
                    bloodGroup, emergencyContact, photoUrl, issueDate, expiryDate,
                    validUpto, barcodeData, qrData, cardStatus, issuedById,
                ]
            );
            if (upsert.rows.length > 0) {
                createdRecords.push(upsert.rows[0]);
            }
        }

        return NextResponse.json({
            success: true,
            message: `Issued/updated ${createdRecords.length} Developer ID card(s).`,
            records: createdRecords,
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error issuing developer IDs:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }

        const body = await request.json().catch(() => ({}));
        const id = Number(body.id);
        if (!id) {
            return NextResponse.json({ success: false, error: 'Card record id is required' }, { status: 400 });
        }

        const res = await queryDb(
            `UPDATE developer_ids
             SET card_status = COALESCE($1, card_status),
                 designation = COALESCE($2, designation),
                 department = COALESCE($3, department),
                 blood_group = COALESCE($4, blood_group),
                 emergency_contact = COALESCE($5, emergency_contact),
                 photo_url = COALESCE($6, photo_url),
                 valid_upto = COALESCE($7, valid_upto),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $8
             RETURNING *`,
            [
                body.card_status ?? null,
                body.designation ?? null,
                body.department ?? null,
                body.blood_group ?? null,
                body.emergency_contact ?? null,
                body.photo_url ?? null,
                body.valid_upto ?? null,
                id,
            ]
        );

        if (!res.rows.length) {
            return NextResponse.json({ success: false, error: 'Issued Developer ID record not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, record: res.rows[0] });
    } catch (error: any) {
        console.error('Error updating developer ID:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, ['templates', 'developer-id'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Forbidden' }, { status: auth.status || 403 });
        }

        const { searchParams } = new URL(request.url);
        const id = Number(searchParams.get('id'));
        if (!id) {
            return NextResponse.json({ success: false, error: 'Card record id is required' }, { status: 400 });
        }

        const res = await queryDb(`DELETE FROM developer_ids WHERE id = $1 RETURNING id`, [id]);
        if (!res.rows.length) {
            return NextResponse.json({ success: false, error: 'Issued Developer ID record not found' }, { status: 404 });
        }

        return NextResponse.json({ success: true, deleted: res.rows[0] });
    } catch (error: any) {
        console.error('Error deleting developer ID:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
