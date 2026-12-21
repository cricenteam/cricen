import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess, getAdminModuleActionPermissions } from 'src/lib/middleware/admin';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchDocumentsCache, invalidateClubsCache, invalidateDocumentsCache } from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';

const CLUB_CARD_MODULES = [
    'documents',
    'club-member-card-templates',
    'club-member-card-download',
    'clubs',
    'club',
    'club-members',
    'management-club',
];

async function verifyClubCardAccess(request: any, context: any, action: string = 'view') {
    const auth = await verifyAdminModuleAccess(request, context, CLUB_CARD_MODULES, action);
    if (auth.error) return auth;
    return {
        ...auth,
        permissions: getAdminModuleActionPermissions(auth, CLUB_CARD_MODULES),
        admin: auth.admin || auth.adminSession?.admin || auth.adminSession?.user || null,
    };
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyClubCardAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const academicConfig = await getWebsiteAcademicConfig(website);
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const clubId = searchParams.get('club_id');
        const status = searchParams.get('status') || searchParams.get('card_status');
        const search = searchParams.get('search')?.trim() || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;

        const baseSelect = `
            SELECT cid.id, cid.website_id, cid.club_member_id, cid.club_id, cid.student_id,
                   cid.card_number, cid.template_id, cid.member_role,
                   cid.issue_date, cid.expiry_date, cid.valid_upto, cid.barcode_data,
                   cid.card_status, cid.issued_by_admin_id, cid.custom_data,
                   cid.created_at, cid.updated_at,
                   c.name AS club_name, c.category AS club_category, c.logo_url AS club_logo_url,
                   COALESCE(cid.member_role, scm.role, 'member') AS role,
                   scm.joined_date,
                   s.registration_no, s.roll_no,
                   COALESCE(i.name, i.data->>'name', 'Member #' || s.id) AS student_name,
                   COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
                   COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
                   COALESCE(i.gender, i.data->>'gender') AS gender,
                   pic.image_url AS student_photo_url,
                   d.name AS department_name,
                   cl.name AS class_name,
                   sec.name AS section_name,
                   ses.name AS session_name,
                   st.name AS issued_by_admin_name,
                   tpl.name AS template_name
            FROM website_club_member_ids cid
            JOIN website_student_club_members scm ON scm.id = cid.club_member_id
            JOIN website_clubs c ON c.id = cid.club_id
            JOIN website_students s ON s.id = cid.student_id
            LEFT JOIN website_student_info i ON i.student_id = s.id
            LEFT JOIN website_student_pictures pic ON pic.student_id = s.id AND pic.is_primary = TRUE
            LEFT JOIN website_departments d ON d.id = s.department_id
            LEFT JOIN website_classes cl ON cl.id = s.class_id
            LEFT JOIN website_sections sec ON sec.id = s.section_id
            LEFT JOIN website_sessions ses ON ses.id = s.session_id
            LEFT JOIN website_admins st ON st.id = cid.issued_by_admin_id
            LEFT JOIN website_club_member_card_templates tpl ON tpl.id = cid.template_id
        `;

        if (id) {
            const single = await fetchDocumentsCache(website.id, `club_member_ids:id:${id}`, async () => {
                const res = await queryDb(`${baseSelect} WHERE cid.website_id = $1 AND cid.id = $2 LIMIT 1`, [website.id, id]);
                return res.rows[0] || null;
            }, 60);
            if (!single) {
                return NextResponse.json({ success: false, error: 'Issued Club Member Card not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, academicConfig, permissions: auth.permissions, payload: { id_card: single } });
        }

        const conditions = ['cid.website_id = $1'];
        const values: any[] = [website.id];
        let pIdx = 2;
        if (clubId && clubId !== 'all') {
            conditions.push(`cid.club_id = $${pIdx++}`);
            values.push(parseInt(clubId, 10));
        }
        if (status && status !== 'all') {
            conditions.push(`cid.card_status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
                COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR
                s.registration_no ILIKE $${pIdx} OR
                c.name ILIKE $${pIdx} OR
                cid.card_number ILIKE $${pIdx}
            )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const cacheKey = `club_member_ids:list:${clubId || ''}:${status || ''}:${search}:${page}:${limit}`;
        const listPayload = await fetchDocumentsCache(website.id, cacheKey, async () => {
            const [countRes, listRes] = await Promise.all([
                queryDb(
                    `SELECT COUNT(*) AS total
                     FROM website_club_member_ids cid
                     JOIN website_clubs c ON c.id = cid.club_id
                     JOIN website_students s ON s.id = cid.student_id
                     LEFT JOIN website_student_info i ON i.student_id = s.id
                     ${whereClause}`,
                    values
                ),
                queryDb(
                    `${baseSelect}
                     ${whereClause}
                     ORDER BY cid.created_at DESC, cid.id DESC
                     LIMIT $${pIdx++} OFFSET $${pIdx}`,
                    [...values, limit, offset]
                ),
            ]);
            const total = parseInt(countRes.rows[0]?.total || '0', 10);
            return {
                id_cards: listRes.rows,
                pagination: {
                    total,
                    page,
                    limit,
                    totalPages: Math.ceil(total / limit) || 1,
                },
            };
        }, 60);

        return NextResponse.json({
            success: true,
            academicConfig,
            permissions: auth.permissions,
            payload: listPayload,
        });
    } catch (err: any) {
        console.error('Error fetching club member ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyClubCardAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, admin } = auth;
        const body = await request.json();
        const adminId = auth.isCreator ? null : (admin?.id || null);

        const {
            club_member_id,
            club_member_ids,
            template_id,
            template_source,
            valid_upto = 'Dec 2027',
            expiry_date,
            issue_date = new Date().toISOString().split('T')[0],
            card_status = 'active',
            custom_data = {},
        } = body;

        const targetIds = Array.isArray(club_member_ids) && club_member_ids.length > 0
            ? club_member_ids
            : (club_member_id ? [club_member_id] : []);
        if (targetIds.length === 0) {
            return NextResponse.json({ success: false, error: 'Please select at least one club member.' }, { status: 400 });
        }

        const membersRes = await queryDb(
            `SELECT scm.id, scm.club_id, scm.student_id, scm.role, c.name AS club_name, s.registration_no
             FROM website_student_club_members scm
             JOIN website_clubs c ON c.id = scm.club_id
             JOIN website_students s ON s.id = scm.student_id
             WHERE scm.website_id = $1 AND scm.id = ANY($2::bigint[])`,
            [website.id, targetIds]
        );
        if (membersRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No matching club members found.' }, { status: 404 });
        }

        const defaultExpiry = expiry_date || (() => {
            const exp = new Date();
            exp.setFullYear(exp.getFullYear() + 1);
            return exp.toISOString().split('T')[0];
        })();

        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'club_member_card',
            template_id,
            adminId ? Number(adminId) : null,
            template_source === 'system' || template_source === 'website' ? template_source : null
        );
        const issuedCards: any[] = [];
        for (const m of membersRes.rows) {
            const cardNumber = `CLB-${m.club_id}-${m.registration_no || m.student_id}`;
            const barcodeData = cardNumber;
            const ins = await queryDb(
                `INSERT INTO website_club_member_ids (
                    website_id, club_member_id, club_id, student_id, card_number,
                    template_id, member_role, issue_date, expiry_date, valid_upto,
                    barcode_data, card_status, issued_by_admin_id, custom_data
                ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
                ON CONFLICT (website_id, card_number)
                DO UPDATE SET
                    template_id = EXCLUDED.template_id,
                    member_role = EXCLUDED.member_role,
                    issue_date = EXCLUDED.issue_date,
                    expiry_date = EXCLUDED.expiry_date,
                    valid_upto = EXCLUDED.valid_upto,
                    barcode_data = EXCLUDED.barcode_data,
                    card_status = EXCLUDED.card_status,
                    issued_by_admin_id = EXCLUDED.issued_by_admin_id,
                    custom_data = EXCLUDED.custom_data,
                    updated_at = CURRENT_TIMESTAMP
                RETURNING *`,
                [
                    website.id,
                    m.id,
                    m.club_id,
                    m.student_id,
                    cardNumber,
                    resolvedTemplateId,
                    m.role || 'member',
                    issue_date,
                    defaultExpiry,
                    valid_upto,
                    barcodeData,
                    card_status,
                    adminId,
                    JSON.stringify(custom_data),
                ]
            );
            issuedCards.push(ins.rows[0]);
            try {
                await queryDb(
                    `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_admin_id)
                     VALUES ($1, $2, 'club_member_card', $3, 'club_member', $4, $5, $6)`,
                    [website.id, resolvedTemplateId, cardNumber, m.student_id, JSON.stringify({ club_name: m.club_name, role: m.role, valid_upto }), adminId]
                );
            } catch {}
        }

        await Promise.all([
            invalidateDocumentsCache(website.id),
            invalidateClubsCache(website.id),
        ]);

        return NextResponse.json({
            success: true,
            message: `Successfully issued ${issuedCards.length} Club Member Card(s).`,
            payload: { id_cards: issuedCards },
        });
    } catch (err: any) {
        console.error('Error issuing club member ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyClubCardAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { id, card_status, valid_upto, expiry_date, member_role } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Club Member Card ID is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(
            `UPDATE website_club_member_ids
             SET card_status = COALESCE($1, card_status),
                 valid_upto = COALESCE($2, valid_upto),
                 expiry_date = COALESCE($3, expiry_date),
                 member_role = COALESCE($4, member_role),
                 updated_at = CURRENT_TIMESTAMP
             WHERE website_id = $5 AND id = $6
             RETURNING *`,
            [card_status || null, valid_upto || null, expiry_date || null, member_role || null, website.id, id]
        );
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Club Member Card not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Club Member Card updated successfully.',
            payload: { id_card: updateRes.rows[0] },
        });
    } catch (err: any) {
        console.error('Error updating club member ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyClubCardAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Club Member Card ID is required.' }, { status: 400 });
        }
        const delRes = await queryDb(
            `DELETE FROM website_club_member_ids WHERE website_id = $1 AND id = $2 RETURNING id`,
            [website.id, id]
        );
        if (delRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Club Member Card not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Issued Club Member Card deleted cleanly.',
        });
    } catch (err: any) {
        console.error('Error deleting club member ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
