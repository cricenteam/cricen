import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStudentActionPermissions, verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
    fetchStudentIdsCache,
    invalidateStudentIdsCache,
} from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const studentId = searchParams.get('student_id');
        const departmentId = searchParams.get('department_id');
        const semesterId = searchParams.get('semester_id');
        const classId = searchParams.get('class_id');
        const sectionId = searchParams.get('section_id');
        const sessionId = searchParams.get('session_id');
        const status = searchParams.get('status') || searchParams.get('card_status');
        const search = searchParams.get('search')?.trim();
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const baseSelect = `
      SELECT sid.id, sid.website_id, sid.student_id, sid.card_number,
             sid.template_id, sid.department_id, sid.session_id, sid.class_id, sid.section_id, sid.semester_id,
             sid.issue_date, sid.expiry_date, sid.valid_upto, sid.barcode_data,
             sid.card_status, sid.issued_by_admin_id, sid.custom_data,
             sid.created_at, sid.updated_at,
             s.registration_no, s.roll_no, i.student_unique_id, COALESCE(i.is_active, FALSE) AS student_is_active,
             COALESCE(i.name, i.data->>'name', 'Student Name') AS student_name,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
             COALESCE(i.email, i.data->>'email') AS student_email,
             COALESCE(g.data->>'guardian_phone', g.data->>'father_phone', i.number, i.phone) AS emergency_contact,
             g.data->>'father_name' AS father_name, g.data->>'mother_name' AS mother_name,
             dept.name AS department_name,
             c.name AS class_name, c.code AS class_code,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             pic.image_url AS student_photo_url,
             st.name AS issued_by_admin_name,
             tpl.name AS template_name
      FROM website_student_ids sid
      JOIN website_students s ON sid.student_id = s.id
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_student_guardians g ON s.id = g.student_id
      LEFT JOIN website_departments dept ON COALESCE(sid.department_id, s.department_id) = dept.id
      LEFT JOIN website_classes c ON COALESCE(sid.class_id, s.class_id) = c.id
      LEFT JOIN website_sections sec ON COALESCE(sid.section_id, s.section_id) = sec.id
      LEFT JOIN website_sessions ses ON COALESCE(sid.session_id, s.session_id) = ses.id
      LEFT JOIN website_semesters sem ON COALESCE(sid.semester_id, s.semester_id) = sem.id
      LEFT JOIN website_student_pictures pic ON pic.student_id = s.id AND pic.is_primary = TRUE
      LEFT JOIN website_admins st ON sid.issued_by_admin_id = st.id
      LEFT JOIN website_student_id_templates tpl ON sid.template_id = tpl.id
    `;
        const academicConfig = await getWebsiteAcademicConfig(website);
        const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
        const permissions = getStudentActionPermissions(auth);
        if (id) {
            const res = await queryDb(`${baseSelect} WHERE sid.website_id = $1 AND sid.id = $2 LIMIT 1`, [website.id, id]);
            if (res.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Issued ID Card not found.' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                academicConfig,
                enabledDimensions,
                permissions,
                payload: { id_card: res.rows[0], academicConfig, enabledDimensions, permissions },
            });
        }
        const conditions = ['sid.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (studentId) {
            conditions.push(`sid.student_id = $${pIdx++}`);
            values.push(studentId);
        }
        if (departmentId) {
            conditions.push(`(sid.department_id = $${pIdx} OR (sid.department_id IS NULL AND s.department_id = $${pIdx}))`);
            values.push(departmentId);
            pIdx++;
        }
        if (semesterId) {
            conditions.push(`(sid.semester_id = $${pIdx} OR (sid.semester_id IS NULL AND s.semester_id = $${pIdx}))`);
            values.push(semesterId);
            pIdx++;
        }
        if (classId) {
            conditions.push(`(sid.class_id = $${pIdx} OR (sid.class_id IS NULL AND s.class_id = $${pIdx}))`);
            values.push(classId);
            pIdx++;
        }
        if (sectionId) {
            conditions.push(`(sid.section_id = $${pIdx} OR (sid.section_id IS NULL AND s.section_id = $${pIdx}))`);
            values.push(sectionId);
            pIdx++;
        }
        if (sessionId) {
            conditions.push(`(sid.session_id = $${pIdx} OR (sid.session_id IS NULL AND s.session_id = $${pIdx}))`);
            values.push(sessionId);
            pIdx++;
        }
        if (status && status !== 'all') {
            conditions.push(`sid.card_status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
        s.registration_no ILIKE $${pIdx} OR
        s.roll_no ILIKE $${pIdx} OR
        COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR
        sid.card_number ILIKE $${pIdx}
      )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const cacheKey = JSON.stringify({ studentId, departmentId, semesterId, classId, sectionId, sessionId, status, search, page, limit });
        const idsData = await fetchStudentIdsCache(website.id, cacheKey, async () => {
            const [countRes, listRes] = await Promise.all([
                queryDb(`SELECT COUNT(*) AS total
         FROM website_student_ids sid
         JOIN website_students s ON sid.student_id = s.id
         LEFT JOIN website_student_info i ON s.id = i.student_id
         ${whereClause}`, values),
                queryDb(`${baseSelect}
         ${whereClause}
         ORDER BY sid.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`, [...values, limit, offset]),
            ]);
            const total = parseInt(countRes.rows[0]?.total || '0', 10);
            return {
                id_cards: listRes.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            };
        });
        return NextResponse.json({
            success: true,
            academicConfig,
            enabledDimensions,
            permissions,
            payload: {
                ...idsData,
                academicConfig,
                enabledDimensions,
                permissions,
            },
        });
    }
    catch (err: any) {
        console.error('Error fetching issued student ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, adminSession } = auth;
        const body = await request.json();
        const adminId = auth.isCreator ? null : (Number(auth.admin?.id || adminSession?.admin_id || adminSession?.id) || null);
        const { student_id, student_ids, template_id, template_source, valid_upto = 'Dec 2027', expiry_date, issue_date = new Date().toISOString().split('T')[0], card_status = 'active', custom_data = {}, } = body;
        const targetStudentIds = Array.isArray(student_ids) && student_ids.length > 0
            ? student_ids
            : (student_id ? [student_id] : []);
        if (targetStudentIds.length === 0) {
            return NextResponse.json({ success: false, error: 'Please select at least one student.' }, { status: 400 });
        }
        const studentsRes = await queryDb(`SELECT s.id, s.registration_no, s.roll_no, i.student_unique_id,
              s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE s.website_id = $1 AND s.id = ANY($2::bigint[])`, [website.id, targetStudentIds]);
        if (studentsRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'No matching students found.' }, { status: 404 });
        }
        const defaultExpiry = expiry_date || (() => {
            const exp = new Date();
            exp.setFullYear(exp.getFullYear() + 1);
            return exp.toISOString().split('T')[0];
        })();
        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'student_id_card',
            template_id,
            adminId,
            template_source === 'system' || template_source === 'website' ? template_source : null
        );
        const issuedCards: any[] = [];
        for (const stu of studentsRes.rows) {
            const cardNumber = `ID-${stu.registration_no || stu.student_unique_id || stu.id}`;
            const barcodeData = stu.student_unique_id || stu.registration_no || cardNumber;
            const insertRes = await queryDb(`INSERT INTO website_student_ids (
            website_id, student_id, card_number, template_id,
            department_id, session_id, class_id, section_id, semester_id,
            issue_date, expiry_date, valid_upto, barcode_data,
            card_status, issued_by_admin_id, custom_data
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         ON CONFLICT (website_id, card_number)
         DO UPDATE SET
            template_id = EXCLUDED.template_id,
            department_id = EXCLUDED.department_id,
            session_id = EXCLUDED.session_id,
            class_id = EXCLUDED.class_id,
            section_id = EXCLUDED.section_id,
            semester_id = EXCLUDED.semester_id,
            issue_date = EXCLUDED.issue_date,
            expiry_date = EXCLUDED.expiry_date,
            valid_upto = EXCLUDED.valid_upto,
            barcode_data = EXCLUDED.barcode_data,
            card_status = EXCLUDED.card_status,
            issued_by_admin_id = EXCLUDED.issued_by_admin_id,
            custom_data = EXCLUDED.custom_data,
            updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [
                website.id,
                stu.id,
                cardNumber,
                resolvedTemplateId,
                stu.department_id || null,
                stu.session_id || null,
                stu.class_id || null,
                stu.section_id || null,
                stu.semester_id || null,
                issue_date,
                defaultExpiry,
                valid_upto,
                barcodeData,
                card_status,
                adminId,
                JSON.stringify(custom_data),
            ]);
            issuedCards.push(insertRes.rows[0]);
            try {
                await queryDb(
                    `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_admin_id)
                     VALUES ($1, $2, 'student_id_card', $3, 'student', $4, $5, $6)`,
                    [website.id, resolvedTemplateId, cardNumber, stu.id, JSON.stringify({ format: 'pdf', valid_upto, issue_date }), adminId]
                );
            } catch {}
        }
        await invalidateStudentIdsCache(website.id);
        return NextResponse.json({
            success: true,
            message: `Successfully issued ${issuedCards.length} Student ID Card(s).`,
            payload: { id_cards: issuedCards },
        });
    }
    catch (err: any) {
        console.error('Error issuing student ID cards:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { id, card_status, valid_upto, expiry_date, card_number } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'ID card id is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_student_ids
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
        await invalidateStudentIdsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'ID Card updated successfully.',
            payload: { id_card: updateRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error updating student ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'ID card id is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_student_ids WHERE website_id = $1 AND id = $2 RETURNING id`, [website.id, id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Card record not found.' }, { status: 404 });
        }
        await invalidateStudentIdsCache(website.id);
        return NextResponse.json({ success: true, message: 'ID Card record deleted successfully.' });
    }
    catch (err: any) {
        console.error('Error deleting student ID card:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
