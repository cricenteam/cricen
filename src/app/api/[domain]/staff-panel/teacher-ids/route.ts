import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getTeacherActionPermissions, verifyTeacherStaffAccess } from 'src/lib/middleware/teacher-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchTeacherSettingsCache } from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';

const TEACHER_ID_MODULES = ['documents', 'teacher-id-card-download', 'teacher-id-card-templates', 'teacher-id-card'];

async function getIdCardPrefix(websiteId: number | string) {
    const cached = await fetchTeacherSettingsCache(websiteId, async () => {
        const res = await queryDb(`SELECT id_card_prefix FROM website_teacher_settings WHERE website_id = $1 LIMIT 1`, [websiteId]);
        return { settings: res.rows[0] || { id_card_prefix: 'FAC-' }, stats: null };
    }).catch(() => null);
    return String(cached?.settings?.id_card_prefix || 'FAC-').trim() || 'FAC-';
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'view', TEACHER_ID_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const [academicConfig, idPrefix] = await Promise.all([
            getWebsiteAcademicConfig(website),
            getIdCardPrefix(website.id),
        ]);
        const permissions = getTeacherActionPermissions(auth, TEACHER_ID_MODULES);
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const teacherId = searchParams.get('teacher_id');
        const departmentId = searchParams.get('department_id');
        const designationId = searchParams.get('designation_id');
        const status = searchParams.get('status') || searchParams.get('card_status');
        const search = searchParams.get('search')?.trim();
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const baseSelect = `
      SELECT tid.id, tid.website_id, tid.teacher_id, tid.card_number,
             tid.template_id, tid.department_id, tid.designation_id,
             tid.issue_date, tid.expiry_date, tid.valid_upto, tid.barcode_data,
             tid.card_status, tid.issued_by_staff_id, tid.custom_data,
             tid.created_at, tid.updated_at,
             t.name AS teacher_name,
             CONCAT($1::text, t.id) AS employee_id,
             COALESCE(t.phone, t.number) AS phone,
             t.email, t.blood_group,
             t.photo_url AS teacher_photo_url,
             dept.name AS department_name,
             desig.title AS designation_name,
             st.name AS issued_by_staff_name,
             tpl.name AS template_name
      FROM website_teacher_ids tid
      JOIN website_teachers t ON tid.teacher_id = t.id
      LEFT JOIN website_departments dept ON tid.department_id = dept.id
      LEFT JOIN website_teacher_designation desig ON desig.id = COALESCE(tid.designation_id, t.designation_id)
      LEFT JOIN website_staffs st ON tid.issued_by_staff_id = st.id
      LEFT JOIN website_teacher_id_templates tpl ON tid.template_id = tpl.id
    `;
        if (id) {
            const res = await queryDb(`${baseSelect} WHERE tid.website_id = $2 AND tid.id = $3 LIMIT 1`, [idPrefix, website.id, id]);
            if (res.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Issued Faculty ID Card not found.' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                academicConfig,
                settings: { id_card_prefix: idPrefix },
                permissions,
                payload: { id_card: res.rows[0] },
            });
        }
        const conditions = ['tid.website_id = $2'];
        const values: any[] = [idPrefix, website.id];
        let pIdx = 3;
        if (teacherId) {
            conditions.push(`tid.teacher_id = $${pIdx++}`);
            values.push(teacherId);
        }
        if (departmentId) {
            conditions.push(`(tid.department_id = $${pIdx} OR EXISTS (SELECT 1 FROM website_teacher_academics wta WHERE wta.website_id = tid.website_id AND wta.teacher_id = tid.teacher_id AND wta.department_id = $${pIdx}))`);
            values.push(departmentId);
            pIdx++;
        }
        if (designationId) {
            conditions.push(`COALESCE(tid.designation_id, t.designation_id) = $${pIdx++}`);
            values.push(designationId);
        }
        if (status && status !== 'all') {
            conditions.push(`tid.card_status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
        t.name ILIKE $${pIdx} OR
        t.email ILIKE $${pIdx} OR
        tid.card_number ILIKE $${pIdx}
      )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const countConditions = conditions.map((c, idx) => idx === 0 ? 'tid.website_id = $1' : c.replace(/\$(\d+)/g, (_, n) => `$${Number(n) - 1}`));
        const countValues = values.slice(1);
        const [countRes, listRes] = await Promise.all([
            queryDb(`SELECT COUNT(*) AS total
         FROM website_teacher_ids tid
         JOIN website_teachers t ON tid.teacher_id = t.id
         WHERE ${countConditions.join(' AND ')}`, countValues),
            queryDb(`${baseSelect}
         ${whereClause}
         ORDER BY tid.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`, [...values, limit, offset]),
        ]);
        const total = parseInt(countRes.rows[0]?.total || '0', 10);
        return NextResponse.json({
            success: true,
            academicConfig,
            settings: { id_card_prefix: idPrefix },
            permissions,
            payload: {
                id_cards: listRes.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit) || 1,
                },
            },
        });
    }
    catch (err: any) {
        console.error('Error fetching issued teacher ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, staffSession } = auth;
        const body = await request.json();
        const staffId = auth.isCreator ? null : (Number(auth.staff?.id || staffSession?.staff?.id || staffSession?.staff_id || staffSession?.id) || null);
        const { teacher_id, teacher_ids, template_id, template_source, valid_upto = 'Dec 2028', expiry_date, issue_date = new Date().toISOString().split('T')[0], card_status = 'active', custom_data = {}, } = body;
        const targetTeacherIds = Array.isArray(teacher_ids) && teacher_ids.length > 0
            ? teacher_ids
            : (teacher_id ? [teacher_id] : []);
        if (targetTeacherIds.length === 0) {
            return NextResponse.json({ success: false, error: 'Please select at least one teacher.' }, { status: 400 });
        }
        const teachersRes = await queryDb(`SELECT t.id, t.name, t.designation_id,
              (
                SELECT wta.department_id
                FROM website_teacher_academics wta
                WHERE wta.website_id = t.website_id AND wta.teacher_id = t.id AND wta.department_id IS NOT NULL
                ORDER BY wta.is_primary DESC, wta.id ASC
                LIMIT 1
              ) AS department_id
       FROM website_teachers t
       WHERE t.website_id = $1 AND t.id = ANY($2::bigint[])`, [website.id, targetTeacherIds]);
        if (teachersRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No matching teachers found.' }, { status: 404 });
        }
        const defaultExpiry = expiry_date || (() => {
            const exp = new Date();
            exp.setFullYear(exp.getFullYear() + 2);
            return exp.toISOString().split('T')[0];
        })();
        const [academicConfig, idPrefix] = await Promise.all([
            getWebsiteAcademicConfig(website),
            getIdCardPrefix(website.id),
        ]);
        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'teacher_id_card',
            template_id,
            staffId ? Number(staffId) : null,
            template_source === 'system' || template_source === 'website' ? template_source : null
        );
        const issuedCards: any[] = [];
        for (const t of teachersRes.rows) {
            const cardNumber = `${idPrefix}${t.id}`;
            const barcodeData = cardNumber;
            const insertRes = await queryDb(`INSERT INTO website_teacher_ids (
            website_id, teacher_id, card_number, template_id,
            department_id, designation_id,
            issue_date, expiry_date, valid_upto, barcode_data,
            card_status, issued_by_staff_id, custom_data
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         ON CONFLICT (website_id, card_number)
         DO UPDATE SET
            template_id = EXCLUDED.template_id,
            department_id = EXCLUDED.department_id,
            designation_id = EXCLUDED.designation_id,
            issue_date = EXCLUDED.issue_date,
            expiry_date = EXCLUDED.expiry_date,
            valid_upto = EXCLUDED.valid_upto,
            barcode_data = EXCLUDED.barcode_data,
            card_status = EXCLUDED.card_status,
            issued_by_staff_id = EXCLUDED.issued_by_staff_id,
            custom_data = EXCLUDED.custom_data,
            updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [
                website.id,
                t.id,
                cardNumber,
                resolvedTemplateId,
                academicConfig.use_department ? (t.department_id || null) : null,
                t.designation_id || null,
                issue_date,
                defaultExpiry,
                valid_upto,
                barcodeData,
                card_status,
                staffId,
                JSON.stringify(custom_data),
            ]);
            issuedCards.push(insertRes.rows[0]);
            try {
                await queryDb(
                    `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_staff_id)
                     VALUES ($1, $2, 'teacher_id_card', $3, 'teacher', $4, $5, $6)`,
                    [website.id, resolvedTemplateId, cardNumber, t.id, JSON.stringify({ format: 'pdf', valid_upto, issue_date }), staffId]
                );
            } catch {}
        }
        return NextResponse.json({
            success: true,
            message: `Successfully issued ${issuedCards.length} Faculty ID Card(s).`,
            payload: { id_cards: issuedCards },
        });
    }
    catch (err: any) {
        console.error('Error issuing faculty ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'edit', TEACHER_ID_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { id, card_status, valid_upto, expiry_date, card_number } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'ID card id is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_teacher_ids
       SET card_status = COALESCE($1, card_status),
           valid_upto = COALESCE($2, valid_upto),
           expiry_date = COALESCE($3, expiry_date),
           card_number = COALESCE($4, card_number),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $5 AND id = $6
       RETURNING *`, [card_status || null, valid_upto || null, expiry_date || null, card_number || null, website.id, id]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Card record not found.' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            message: 'Faculty ID Card updated successfully.',
            payload: { id_card: updateRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error updating faculty ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'ID card id is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_teacher_ids WHERE website_id = $1 AND id = $2 RETURNING id`, [website.id, id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Faculty card record not found.' }, { status: 404 });
        }
        return NextResponse.json({ success: true, message: 'Faculty ID Card record deleted successfully.' });
    }
    catch (err: any) {
        console.error('Error deleting faculty ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
