import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentAdminAccess, getStudentActionPermissions } from 'src/lib/middleware/student-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchDocumentsCache, invalidateDocumentsCache } from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const academicConfig = await getWebsiteAcademicConfig(website);
        const permissions = getStudentActionPermissions(auth);
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const studentId = searchParams.get('student_id');
        const recipientType = searchParams.get('recipient_type');
        const certificateType = searchParams.get('type') || searchParams.get('certificate_type');
        const status = searchParams.get('status');
        const search = searchParams.get('search')?.trim() || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const baseSelect = `
      SELECT cert.id, cert.website_id, cert.student_id, cert.teacher_id, cert.officer_id,
             COALESCE(cert.recipient_type, 'student') AS recipient_type,
             cert.certificate_no,
             cert.template_id, cert.certificate_type, cert.award_title,
             cert.achievement_description,
             cert.custom_data->>'recipient_name' AS recipient_name,
             cert.recipient_designation, cert.recipient_email, cert.recipient_phone,
             cert.event_date, cert.issue_date,
             cert.status, cert.issued_by_admin_id, cert.custom_data,
             cert.created_at, cert.updated_at,
             s.registration_no, s.roll_no, i.student_unique_id, COALESCE(i.is_active, FALSE) AS student_is_active,
             COALESCE(NULLIF(cert.custom_data->>'recipient_name', ''), i.name, i.data->>'name', t.name, o.name, 'Recipient') AS student_name,
             t.name AS teacher_name,
             o.name AS officer_name,
             COALESCE(cert.recipient_designation, tdesig.title, o.designation) AS resolved_designation,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             d.name AS department_name,
             c.name AS class_name,
             sec.name AS section_name,
             ses.name AS session_name,
             st.name AS issued_by_admin_name,
             tpl.name AS template_name,
             ex.exit_type AS student_exit_type,
             (ex.exit_type = 'graduated') AS is_graduated
      FROM website_student_certificates cert
      LEFT JOIN website_students s ON cert.student_id = s.id
      LEFT JOIN website_student_exits ex ON ex.student_id = s.id AND ex.website_id = cert.website_id
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_teachers t ON cert.teacher_id = t.id
      LEFT JOIN website_teacher_designation tdesig ON tdesig.id = t.designation_id
      LEFT JOIN website_officers o ON cert.officer_id = o.id
      LEFT JOIN website_departments d ON s.department_id = d.id
      LEFT JOIN website_classes c ON s.class_id = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON s.session_id = ses.id
      LEFT JOIN website_admins st ON cert.issued_by_admin_id = st.id
      LEFT JOIN website_student_certificate_templates tpl ON cert.template_id = tpl.id
    `;
        if (id) {
            const singleData = await fetchDocumentsCache(website.id, `certs:id:${id}`, async () => {
                const res = await queryDb(`${baseSelect} WHERE cert.website_id = $1 AND cert.id = $2 LIMIT 1`, [website.id, id]);
                return res.rows[0] || null;
            }, 60);
            if (!singleData) {
                return NextResponse.json({ success: false, error: 'Certificate not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, academicConfig, permissions, payload: { certificate: singleData } });
        }
        const conditions = ['cert.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (studentId) {
            conditions.push(`cert.student_id = $${pIdx++}`);
            values.push(studentId);
        }
        if (recipientType && recipientType !== 'all') {
            conditions.push(`COALESCE(cert.recipient_type, 'student') = $${pIdx++}`);
            values.push(recipientType);
        }
        if (certificateType && certificateType !== 'all') {
            conditions.push(`cert.certificate_type = $${pIdx++}`);
            values.push(certificateType);
        }
        if (status && status !== 'all') {
            conditions.push(`cert.status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
        COALESCE(s.registration_no, '') ILIKE $${pIdx} OR
        COALESCE(s.roll_no, '') ILIKE $${pIdx} OR
        COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR
        COALESCE(t.name, '') ILIKE $${pIdx} OR
        COALESCE(o.name, '') ILIKE $${pIdx} OR
        COALESCE(cert.custom_data->>'recipient_name', '') ILIKE $${pIdx} OR
        cert.certificate_no ILIKE $${pIdx} OR
        cert.award_title ILIKE $${pIdx}
      )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const cacheKey = `certs:list:${studentId || ''}:${recipientType || ''}:${certificateType || ''}:${status || ''}:${search}:${page}:${limit}`;
        const listPayload = await fetchDocumentsCache(website.id, cacheKey, async () => {
            const [countRes, listRes] = await Promise.all([
                queryDb(`SELECT COUNT(*) AS total
         FROM website_student_certificates cert
         LEFT JOIN website_students s ON cert.student_id = s.id
         LEFT JOIN website_student_info i ON s.id = i.student_id
         LEFT JOIN website_teachers t ON cert.teacher_id = t.id
         LEFT JOIN website_officers o ON cert.officer_id = o.id
         ${whereClause}`, values),
                queryDb(`${baseSelect}
         ${whereClause}
         ORDER BY cert.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`, [...values, limit, offset]),
            ]);
            const total = parseInt(countRes.rows[0]?.total || '0', 10);
            return {
                certificates: listRes.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            };
        }, 60);
        return NextResponse.json({
            success: true,
            academicConfig,
            permissions,
            payload: listPayload,
        });
    }
    catch (err: any) {
        console.error('Error fetching certificates:', err);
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
        const adminId = auth.isCreator ? null : (Number(auth.admin?.id || adminSession?.admin?.id || adminSession?.admin_id || adminSession?.id) || null);
        const {
            recipient_type = 'student',
            student_id = null,
            teacher_id = null,
            officer_id = null,
            recipient_name,
            recipient_designation = null,
            recipient_email = null,
            recipient_phone = null,
            certificate_no,
            template_id,
            certificate_type = 'Academic Excellence',
            award_title = 'Certificate of Academic Excellence',
            achievement_description = '',
            event_date = new Date().toISOString().split('T')[0],
            issue_date = new Date().toISOString().split('T')[0],
            status = 'issued',
            custom_data = {},
        } = body;
        const cleanType = ['student', 'teacher', 'officer', 'other'].includes(String(recipient_type))
            ? String(recipient_type)
            : 'student';
        if (cleanType === 'student' && !student_id && !recipient_name?.trim()) {
            return NextResponse.json({ success: false, error: 'Please select a student or specify recipient name.' }, { status: 400 });
        }
        if (cleanType === 'teacher' && !teacher_id && !recipient_name?.trim()) {
            return NextResponse.json({ success: false, error: 'Please select a teacher or specify recipient name.' }, { status: 400 });
        }
        if (cleanType === 'officer' && !officer_id && !recipient_name?.trim()) {
            return NextResponse.json({ success: false, error: 'Please select an officer or specify recipient name.' }, { status: 400 });
        }
        if (cleanType === 'other' && !recipient_name?.trim()) {
            return NextResponse.json({ success: false, error: 'Recipient name is required.' }, { status: 400 });
        }
        if (!award_title?.trim()) {
            return NextResponse.json({ success: false, error: 'Award title is required.' }, { status: 400 });
        }
        if (cleanType === 'student' && student_id) {
            const exitCheck = await queryDb(
                `SELECT exit_type FROM website_student_exits WHERE website_id = $1 AND student_id = $2 LIMIT 1`,
                [website.id, Number(student_id)]
            );
            if (exitCheck.rows.length === 0 || exitCheck.rows[0].exit_type !== 'graduated') {
                return NextResponse.json({
                    success: false,
                    error: 'Graduation/Academic Certificate can only be issued or downloaded for graduated students.',
                }, { status: 400 });
            }
        }
        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'certificate',
            template_id,
            adminId ? Number(adminId) : null
        );
        const generatedCertNo = certificate_no?.trim() || `CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const mergedCustomData = {
            ...(custom_data && typeof custom_data === 'object' ? custom_data : {}),
            ...(recipient_name?.trim() ? { recipient_name: recipient_name.trim() } : {}),
        };
        const insertRes = await queryDb(`INSERT INTO website_student_certificates (
          website_id, student_id, teacher_id, officer_id, recipient_type,
          recipient_designation, recipient_email, recipient_phone,
          certificate_no, template_id,
          certificate_type, award_title, achievement_description,
          event_date, issue_date, status, issued_by_admin_id, custom_data
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
       ON CONFLICT (website_id, certificate_no)
       DO UPDATE SET
          recipient_type = EXCLUDED.recipient_type,
          student_id = EXCLUDED.student_id,
          teacher_id = EXCLUDED.teacher_id,
          officer_id = EXCLUDED.officer_id,
          recipient_designation = EXCLUDED.recipient_designation,
          recipient_email = EXCLUDED.recipient_email,
          recipient_phone = EXCLUDED.recipient_phone,
          template_id = EXCLUDED.template_id,
          certificate_type = EXCLUDED.certificate_type,
          award_title = EXCLUDED.award_title,
          achievement_description = EXCLUDED.achievement_description,
          event_date = EXCLUDED.event_date,
          issue_date = EXCLUDED.issue_date,
          status = EXCLUDED.status,
          issued_by_admin_id = EXCLUDED.issued_by_admin_id,
          custom_data = EXCLUDED.custom_data,
          updated_at = CURRENT_TIMESTAMP
       RETURNING *`, [
            website.id,
            cleanType === 'student' && student_id ? Number(student_id) : null,
            cleanType === 'teacher' && teacher_id ? Number(teacher_id) : null,
            cleanType === 'officer' && officer_id ? Number(officer_id) : null,
            cleanType,
            recipient_designation?.trim() || null,
            recipient_email?.trim() || null,
            recipient_phone?.trim() || null,
            generatedCertNo,
            resolvedTemplateId,
            certificate_type,
            award_title,
            achievement_description,
            event_date,
            issue_date,
            status,
            adminId,
            JSON.stringify(mergedCustomData),
        ]);
        const targetRecipientId = cleanType === 'student' ? (student_id ? Number(student_id) : null) : cleanType === 'teacher' ? (teacher_id ? Number(teacher_id) : null) : cleanType === 'officer' ? (officer_id ? Number(officer_id) : null) : null;
        try {
            await queryDb(
                `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_admin_id)
                 VALUES ($1, $2, 'certificate', $3, $4, $5, $6, $7)`,
                [website.id, resolvedTemplateId, generatedCertNo, cleanType, targetRecipientId, JSON.stringify({ recipient_name, recipient_designation, award_title, certificate_type, event_date, issue_date }), adminId]
            );
        } catch {}
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Certificate issued successfully.',
            payload: { certificate: insertRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error issuing certificate:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'update');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { id, status, award_title, achievement_description, certificate_type, event_date } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Certificate id is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_student_certificates
       SET status = COALESCE($1, status),
           award_title = COALESCE($2, award_title),
           achievement_description = COALESCE($3, achievement_description),
           certificate_type = COALESCE($4, certificate_type),
           event_date = COALESCE($5, event_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $6 AND id = $7
       RETURNING *`, [status || null, award_title || null, achievement_description || null, certificate_type || null, event_date || null, website.id, id]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Certificate not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Certificate updated successfully.',
            payload: { certificate: updateRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error updating certificate:', err);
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
            return NextResponse.json({ success: false, error: 'Certificate id is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_student_certificates WHERE website_id = $1 AND id = $2 RETURNING id`, [website.id, id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Certificate not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({ success: true, message: 'Certificate record deleted successfully.' });
    }
    catch (err: any) {
        console.error('Error deleting certificate:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
