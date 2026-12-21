import { NextResponse } from 'next/server';
import { queryDb, pool } from 'src/lib/database/db';
import { verifyStudentAdminAccess, getStudentActionPermissions } from 'src/lib/middleware/student-auth';
import { revokeAllStudentSessions } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
    fetchDocumentsCache,
    invalidateDocumentsCache,
    invalidateStudentExitsCache,
    invalidateStudentsCache,
    invalidateStudentIdsCache,
} from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';
import { computeExitLoginWindow } from 'src/lib/database/studentExitsService';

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
        const classId = searchParams.get('class_id');
        const status = searchParams.get('status');
        const search = searchParams.get('search')?.trim() || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const baseSelect = `
      SELECT tc.id, tc.website_id, tc.student_id, tc.tc_number,
             tc.template_id, tc.admission_date, tc.leaving_date,
             tc.last_department_id, tc.last_class_id, tc.last_session_id, tc.last_semester_id,
             tc.last_class_passed, tc.promoted_class,
             tc.reason_for_leaving, tc.destination_school, tc.dues_status,
             tc.conduct, tc.remarks, tc.status, tc.issued_by_admin_id,
             tc.issue_date, tc.custom_data, tc.created_at, tc.updated_at,
             s.registration_no, s.roll_no, i.student_unique_id, COALESCE(i.is_active, FALSE) AS student_is_active,
             COALESCE(i.name, i.data->>'name', 'Student Name') AS student_name,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
             g.data->>'father_name' AS father_name, g.data->>'mother_name' AS mother_name, g.data->>'guardian_name' AS guardian_name,
             d.name AS department_name,
             c.name AS class_name,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             st.name AS issued_by_admin_name,
             tpl.name AS template_name,
             ex.exit_type AS student_exit_type,
             (ex.exit_type = 'transferred') AS is_transferred
      FROM website_student_tcs tc
      JOIN website_students s ON tc.student_id = s.id
      LEFT JOIN website_student_exits ex ON ex.student_id = s.id AND ex.website_id = tc.website_id
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_student_guardians g ON s.id = g.student_id
      LEFT JOIN website_departments d ON COALESCE(tc.last_department_id, s.department_id) = d.id
      LEFT JOIN website_classes c ON COALESCE(tc.last_class_id, s.class_id) = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON COALESCE(tc.last_session_id, s.session_id) = ses.id
      LEFT JOIN website_semesters sem ON COALESCE(tc.last_semester_id, s.semester_id) = sem.id
      LEFT JOIN website_admins st ON tc.issued_by_admin_id = st.id
      LEFT JOIN website_student_tc_templates tpl ON tc.template_id = tpl.id
    `;
        if (id) {
            const singleTc = await fetchDocumentsCache(website.id, `tc:id:${id}`, async () => {
                const res = await queryDb(`${baseSelect} WHERE tc.website_id = $1 AND tc.id = $2 LIMIT 1`, [website.id, id]);
                return res.rows[0] || null;
            }, 60);
            if (!singleTc) {
                return NextResponse.json({ success: false, error: 'Transfer Certificate not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, academicConfig, permissions, payload: { tc: singleTc } });
        }
        const conditions = ['tc.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (studentId) {
            conditions.push(`tc.student_id = $${pIdx++}`);
            values.push(studentId);
        }
        if (classId) {
            conditions.push(`(tc.last_class_id = $${pIdx} OR (tc.last_class_id IS NULL AND s.class_id = $${pIdx}))`);
            values.push(classId);
            pIdx++;
        }
        if (status && status !== 'all') {
            conditions.push(`tc.status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
        s.registration_no ILIKE $${pIdx} OR
        s.roll_no ILIKE $${pIdx} OR
        COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR
        tc.tc_number ILIKE $${pIdx} OR
        tc.destination_school ILIKE $${pIdx}
      )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const cacheKey = `tc:list:${studentId || ''}:${classId || ''}:${status || ''}:${search}:${page}:${limit}`;
        const listPayload = await fetchDocumentsCache(website.id, cacheKey, async () => {
            const [countRes, listRes] = await Promise.all([
                queryDb(`SELECT COUNT(*) AS total
         FROM website_student_tcs tc
         JOIN website_students s ON tc.student_id = s.id
         LEFT JOIN website_student_info i ON s.id = i.student_id
         ${whereClause}`, values),
                queryDb(`${baseSelect}
         ${whereClause}
         ORDER BY tc.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`, [...values, limit, offset]),
            ]);
            const total = parseInt(countRes.rows[0]?.total || '0', 10);
            return {
                tcs: listRes.rows,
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
        console.error('Error fetching transfer certificates:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    const client = await pool.connect();
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, adminSession } = auth;
        const body = await request.json();
        const adminId = auth.isCreator ? null : (Number(auth.admin?.id || adminSession?.admin?.id || adminSession?.admin_id || adminSession?.id) || null);
        const { student_id, tc_number, template_id, admission_date, leaving_date = new Date().toISOString().split('T')[0], last_class_id, last_class_passed, promoted_class = 'Promoted to Next Grade', reason_for_leaving, destination_school = '', dues_status = 'Cleared', conduct = 'Good', remarks = '', status = 'issued', custom_data = {}, login_duration_preset = '1_year', login_allowed_until = null, is_login_allowed = true } = body;
        if (!student_id) {
            return NextResponse.json({ success: false, error: 'Student is required.' }, { status: 400 });
        }
        if (!reason_for_leaving?.trim()) {
            return NextResponse.json({ success: false, error: 'Reason for leaving is required.' }, { status: 400 });
        }
        const stuRes = await client.query(`SELECT s.id, s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id, s.registration_no,
              COALESCE(i.admission_date, (i.data->>'admission_date')::date) AS stu_admission_date, c.name AS class_name,
              ex.exit_type AS existing_exit_type
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       LEFT JOIN website_classes c ON s.class_id = c.id
       LEFT JOIN website_student_exits ex ON ex.student_id = s.id AND ex.website_id = s.website_id
       WHERE s.website_id = $1 AND s.id = $2
       LIMIT 1`, [website.id, student_id]);
        if (stuRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = stuRes.rows[0];
        if (student.existing_exit_type && student.existing_exit_type !== 'transferred') {
            return NextResponse.json({
                success: false,
                error: `Transfer Certificate (TC) can only be issued for transferred students. Current exit status is '${student.existing_exit_type}'.`,
            }, { status: 400 });
        }
        const loginWin = computeExitLoginWindow(
            is_login_allowed === false ? 'disabled' : login_duration_preset,
            leaving_date,
            login_allowed_until
        );
        const effectiveLoginAllowed = Boolean(is_login_allowed) && loginWin.isLoginAllowed;
        const canKeepPortalActive = effectiveLoginAllowed && !(loginWin.loginAllowedUntil && loginWin.loginAllowedUntil.getTime() <= Date.now());
        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'tc',
            template_id,
            adminId ? Number(adminId) : null
        );
        const generatedTcNo = tc_number?.trim() || `TC-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        await client.query('BEGIN');
        const tcRes = await client.query(`INSERT INTO website_student_tcs (
          website_id, student_id, tc_number, template_id,
          admission_date, leaving_date,
          last_department_id, last_class_id, last_session_id, last_semester_id,
          last_class_passed, promoted_class, reason_for_leaving,
          destination_school, dues_status, conduct, remarks,
          status, issued_by_admin_id, issue_date, custom_data
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, CURRENT_DATE, $20)
       ON CONFLICT (website_id, tc_number)
       DO UPDATE SET
          admission_date = EXCLUDED.admission_date,
          leaving_date = EXCLUDED.leaving_date,
          last_department_id = EXCLUDED.last_department_id,
          last_class_id = EXCLUDED.last_class_id,
          last_session_id = EXCLUDED.last_session_id,
          last_semester_id = EXCLUDED.last_semester_id,
          last_class_passed = EXCLUDED.last_class_passed,
          promoted_class = EXCLUDED.promoted_class,
          reason_for_leaving = EXCLUDED.reason_for_leaving,
          destination_school = EXCLUDED.destination_school,
          dues_status = EXCLUDED.dues_status,
          conduct = EXCLUDED.conduct,
          remarks = EXCLUDED.remarks,
          status = EXCLUDED.status,
          issued_by_admin_id = EXCLUDED.issued_by_admin_id,
          custom_data = EXCLUDED.custom_data,
          updated_at = CURRENT_TIMESTAMP
       RETURNING *`, [
            website.id,
            student_id,
            generatedTcNo,
            resolvedTemplateId,
            admission_date || student.stu_admission_date || null,
            leaving_date,
            student.department_id || null,
            last_class_id || student.class_id || null,
            student.session_id || null,
            student.semester_id || null,
            last_class_passed || student.class_name || 'N/A',
            promoted_class,
            reason_for_leaving,
            destination_school,
            dues_status,
            conduct,
            remarks,
            status,
            adminId,
            JSON.stringify(custom_data),
        ]);
        const tc = tcRes.rows[0];
        await client.query(`INSERT INTO website_student_exits (
          website_id, student_id, exit_type, exit_date,
          reason, destination_institution,
          last_department_id, last_class_id, last_section_id, last_session_id, last_semester_id,
          tc_id, is_login_allowed, login_allowed_until, login_limit_label,
          financial_clearance, library_clearance, hall_clearance,
          clearance_notes, recorded_by_admin_id
       )
       VALUES ($1, $2, 'transferred', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, TRUE, TRUE, TRUE, $15, $16)
       ON CONFLICT (website_id, student_id)
       DO UPDATE SET
          exit_type = 'transferred',
          exit_date = EXCLUDED.exit_date,
          reason = EXCLUDED.reason,
          destination_institution = EXCLUDED.destination_institution,
          last_department_id = COALESCE(EXCLUDED.last_department_id, website_student_exits.last_department_id),
          last_class_id = COALESCE(EXCLUDED.last_class_id, website_student_exits.last_class_id),
          last_section_id = COALESCE(EXCLUDED.last_section_id, website_student_exits.last_section_id),
          last_session_id = COALESCE(EXCLUDED.last_session_id, website_student_exits.last_session_id),
          last_semester_id = COALESCE(EXCLUDED.last_semester_id, website_student_exits.last_semester_id),
          tc_id = EXCLUDED.tc_id,
          is_login_allowed = EXCLUDED.is_login_allowed,
          login_allowed_until = EXCLUDED.login_allowed_until,
          login_limit_label = EXCLUDED.login_limit_label,
          clearance_notes = EXCLUDED.clearance_notes,
          recorded_by_admin_id = COALESCE(EXCLUDED.recorded_by_admin_id, website_student_exits.recorded_by_admin_id),
          updated_at = CURRENT_TIMESTAMP`, [
            website.id,
            student_id,
            leaving_date,
            reason_for_leaving,
            destination_school,
            student.department_id || null,
            last_class_id || student.class_id || null,
            student.section_id || null,
            student.session_id || null,
            student.semester_id || null,
            tc.id,
            effectiveLoginAllowed,
            loginWin.loginAllowedUntil ? loginWin.loginAllowedUntil.toISOString() : null,
            effectiveLoginAllowed ? loginWin.loginLimitLabel : 'Login Disabled',
            `TC Issued #${generatedTcNo}. ${remarks}`,
            adminId,
        ]);
        await client.query(`INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id) DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = CURRENT_TIMESTAMP`, [website.id, student_id, canKeepPortalActive]);
        await client.query(`UPDATE website_students SET updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`, [student_id, website.id]);
        try {
            await client.query(
                `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_admin_id)
                 VALUES ($1, $2, 'student_tc', $3, 'student', $4, $5, $6)`,
                [website.id, resolvedTemplateId, generatedTcNo, student_id, JSON.stringify({ leaving_date, reason_for_leaving, destination_school, last_class_passed: last_class_passed || student.class_name }), adminId]
            );
        } catch {}
        await client.query('COMMIT');
        if (!canKeepPortalActive) {
            await revokeAllStudentSessions(website.id, student_id).catch(() => {});
        }
        await Promise.all([
            invalidateDocumentsCache(website.id),
            invalidateStudentExitsCache(website.id),
            invalidateStudentsCache(website.id),
            invalidateStudentIdsCache(website.id),
        ]);
        return NextResponse.json({
            success: true,
            message: 'Transfer Certificate issued successfully and exit recorded.',
            payload: { tc },
        });
    }
    catch (err: any) {
        await client.query('ROLLBACK');
        console.error('Error issuing Transfer Certificate:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
    finally {
        client.release();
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
        const { id, status, conduct, dues_status, reason_for_leaving, destination_school, remarks } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'TC id is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_student_tcs
       SET status = COALESCE($1, status),
           conduct = COALESCE($2, conduct),
           dues_status = COALESCE($3, dues_status),
           reason_for_leaving = COALESCE($4, reason_for_leaving),
           destination_school = COALESCE($5, destination_school),
           remarks = COALESCE($6, remarks),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $7 AND id = $8
       RETURNING *`, [status || null, conduct || null, dues_status || null, reason_for_leaving || null, destination_school || null, remarks || null, website.id, id]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Transfer certificate not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Transfer Certificate updated successfully.',
            payload: { tc: updateRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error updating TC:', err);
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
            return NextResponse.json({ success: false, error: 'TC id is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_student_tcs WHERE website_id = $1 AND id = $2 RETURNING id, student_id`, [website.id, id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Transfer certificate not found.' }, { status: 404 });
        }
        await Promise.all([
            invalidateDocumentsCache(website.id),
            invalidateStudentExitsCache(website.id),
            invalidateStudentsCache(website.id),
            invalidateStudentIdsCache(website.id),
        ]);
        return NextResponse.json({ success: true, message: 'Transfer certificate record deleted successfully.' });
    }
    catch (err: any) {
        console.error('Error deleting TC:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
