import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStudentActionPermissions, verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { buildStudentPortalUrl, buildStudentSetupUrl } from 'src/lib/student/urls';
import {
    fetchStudentVerifyCache,
    invalidateStudentsCache,
    invalidateStudentVerifyCache,
} from 'src/lib/redis/redisClient';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const status = searchParams.get('status') || 'submitted';
        const departmentId = searchParams.get('department_id');
        const classId = searchParams.get('class_id');
        const sectionId = searchParams.get('section_id');
        const sessionId = searchParams.get('session_id');
        const semesterId = searchParams.get('semester_id');
        const search = searchParams.get('search')?.trim();
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const scopeConditions = ['s.website_id = $1'];
        const scopeValues: any[] = [website.id];
        let scopeIdx = 2;
        if (departmentId) {
            scopeConditions.push(`s.department_id = $${scopeIdx++}`);
            scopeValues.push(departmentId);
        }
        if (sessionId) {
            scopeConditions.push(`s.session_id = $${scopeIdx++}`);
            scopeValues.push(sessionId);
        }
        if (semesterId) {
            scopeConditions.push(`s.semester_id = $${scopeIdx++}`);
            scopeValues.push(semesterId);
        }
        if (classId) {
            scopeConditions.push(`s.class_id = $${scopeIdx++}`);
            scopeValues.push(classId);
        }
        if (sectionId) {
            scopeConditions.push(`s.section_id = $${scopeIdx++}`);
            scopeValues.push(sectionId);
        }
        const scopeWhereClause = scopeConditions.join(' AND ');

        const conditions = [...scopeConditions];
        const values = [...scopeValues];
        let pIdx = scopeIdx;
        if (status && status !== 'all') {
            conditions.push(`COALESCE(i.verification_status, 'pending_setup') = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR COALESCE(i.email, i.data->>'email', '') ILIKE $${pIdx} OR s.registration_no ILIKE $${pIdx} OR COALESCE(i.student_unique_id, '') ILIKE $${pIdx} OR COALESCE(s.roll_no, '') ILIKE $${pIdx} OR COALESCE(i.number, i.phone, i.data->>'number', '') ILIKE $${pIdx})`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = conditions.join(' AND ');
        const academicConfig = await getWebsiteAcademicConfig(website);
        const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
        const cacheKey = JSON.stringify({ status, departmentId, classId, sectionId, sessionId, semesterId, search, page, limit });
        const cachedPayload = await fetchStudentVerifyCache(website.id, cacheKey, async () => {
            const countRes = await queryDb(`SELECT COUNT(*)::int AS total FROM website_students s LEFT JOIN website_student_info i ON s.id = i.student_id WHERE ${whereClause}`, values);
            const totalCount = countRes.rows[0]?.total || 0;
            const query = `
      SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
             s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
             s.created_at, s.updated_at,
             i.student_unique_id, COALESCE(i.is_active, FALSE) AS is_active,
             COALESCE(i.name, i.data->>'name') AS name,
             COALESCE(i.email, i.data->>'email') AS email,
             COALESCE(i.number, i.phone, i.data->>'number') AS number,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
             COALESCE(i.religion, i.data->>'religion') AS religion,
             COALESCE(i.admission_date, (i.data->>'admission_date')::date) AS admission_date,
             COALESCE(i.is_registered, FALSE) AS is_registered,
             COALESCE(i.is_verified, FALSE) AS is_verified,
             COALESCE(i.verification_status, 'pending_setup') AS verification_status,
             i.verification_notes,
             i.verified_at, i.rejection_reason,
             dept.name AS department_name,
             c.name AS class_name, c.code AS class_code,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             st.name AS verified_by_admin_name,
             -- Address
             addr.data AS address_data,
             addr.data->>'present_address' AS present_address,
             addr.data->>'permanent_address' AS permanent_address,
             addr.data->>'city' AS city,
             addr.data->>'upazila' AS upazila,
             addr.data->>'district' AS district,
             addr.data->>'postal_code' AS postal_code,
             -- Guardian
             g.data AS guardian_data,
             g.data->>'father_name' AS father_name,
             g.data->>'father_phone' AS father_phone,
             g.data->>'mother_name' AS mother_name,
             g.data->>'mother_phone' AS mother_phone,
             g.data->>'guardian_name' AS guardian_name,
             g.data->>'guardian_relation' AS guardian_relation,
             g.data->>'guardian_phone' AS guardian_phone,
             i.data AS info_data,
             -- Pictures & Signature
             p.image_url AS photo_url,
             sig.signature_url
      FROM website_students s
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_departments dept ON s.department_id = dept.id
      LEFT JOIN website_classes c ON s.class_id = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON s.session_id = ses.id
      LEFT JOIN website_semesters sem ON s.semester_id = sem.id
      LEFT JOIN website_admins st ON i.verified_by_admin_id = st.id
      LEFT JOIN website_student_addresses addr ON s.id = addr.student_id
      LEFT JOIN website_student_guardians g ON s.id = g.student_id
      LEFT JOIN LATERAL (
        SELECT image_url FROM website_student_pictures
        WHERE student_id = s.id AND is_primary = TRUE
        LIMIT 1
      ) p ON true
      LEFT JOIN website_student_signatures sig ON s.id = sig.student_id
      WHERE ${whereClause}
      ORDER BY
        CASE WHEN COALESCE(i.verification_status, 'pending_setup') = 'submitted' THEN 1 ELSE 2 END,
        s.updated_at DESC
      LIMIT $${pIdx++} OFFSET $${pIdx++}
    `;
            const res = await queryDb(query, [...values, limit, offset]);
            const statsRes = await queryDb(`SELECT
         COUNT(*) FILTER (WHERE i.verification_status = 'submitted')::int AS submitted_count,
         COUNT(*) FILTER (WHERE i.verification_status = 'verified')::int AS verified_count,
         COUNT(*) FILTER (WHERE i.verification_status = 'rejected')::int AS rejected_count,
         COUNT(*) FILTER (WHERE COALESCE(i.verification_status, 'pending_setup') = 'pending_setup')::int AS pending_setup_count,
         COUNT(*)::int AS total_count
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE ${scopeWhereClause}`, scopeValues);
            return {
                students: res.rows,
                pagination: {
                    page,
                    limit,
                    total: totalCount,
                    totalPages: Math.ceil(totalCount / limit),
                },
                stats: statsRes.rows[0] || {},
            };
        });
        return NextResponse.json({
            success: true,
            academicConfig,
            enabledDimensions,
            permissions: getStudentActionPermissions(auth),
            payload: {
                ...cachedPayload,
                academicConfig,
                enabledDimensions,
                permissions: getStudentActionPermissions(auth),
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching students for verification:', error);
        return NextResponse.json({ success: false, error: 'Failed to retrieve students for verification.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, adminSession } = auth;
        const body = await request.json();
        const { student_id, action, notes } = body;
        if (!student_id) {
            return NextResponse.json({ success: false, error: 'student_id is required.' }, { status: 400 });
        }
        if (!action || !['approve', 'reject'].includes(action)) {
            return NextResponse.json({ success: false, error: 'action must be "approve" or "reject".' }, { status: 400 });
        }
        const checkRes = await queryDb(`SELECT s.id, s.registration_no, i.student_unique_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              i.verification_token
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [student_id, website.id]);
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = checkRes.rows[0];
        const adminId = auth.isCreator ? null : (Number(auth.admin?.id || adminSession?.admin_id || adminSession?.id) || null);
        if (action === 'approve') {
            const stuUpdate = await queryDb(`INSERT INTO website_student_info (
           website_id, student_id, is_verified, is_active, email, verification_status,
           verified_by_admin_id, verified_at, verification_notes, updated_at
         ) VALUES ($4, $3, TRUE, TRUE, $5, 'verified', $1, CURRENT_TIMESTAMP, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
           is_verified = TRUE,
           is_active = TRUE,
           email = COALESCE(website_student_info.email, EXCLUDED.email),
           verification_status = 'verified',
           verified_by_admin_id = $1,
           verified_at = CURRENT_TIMESTAMP,
           verification_notes = $2,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [adminId, notes || null, student_id, website.id, student.email || null]);
            await queryDb(`UPDATE website_students SET is_completed = TRUE, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`, [student_id, website.id]);
            await Promise.all([
                invalidateStudentVerifyCache(website.id),
                invalidateStudentsCache(website.id),
            ]);
            const updatedStudent = stuUpdate.rows[0];
            if (student.email) {
                try {
                    const portalUrl = buildStudentPortalUrl(website, request);
                    const emailHtml = buildStyledEmail({
                        title: `Account Verified! Welcome to ${website.name || 'Student Portal'}`,
                        previewText: `Your profile verification has been approved. You can now access your student portal.`,
                        institutionName: website.name || 'Institutional Management Portal',
                        websiteName: website.name || 'Institutional Management Portal',
                        bodyContent: `
              <p>Dear <strong>${student.name || 'Student'}</strong>,</p>
              <p>Congratulations! Your student profile and enrollment credentials have been reviewed and <strong>approved</strong> by the school administration.</p>
              <div style="background-color: #f0fdf4; border: 1px solid #bbf7d0; border-radius: 6px; padding: 14px; margin: 16px 0; font-size: 13px; color: #166534;">
                <p style="margin: 0 0 6px 0;"><strong>Registration Number:</strong> <span style="font-family: monospace;">${student.registration_no}</span></p>
                <p style="margin: 0 0 6px 0;"><strong>Status:</strong> Verified & Active</p>
                ${notes ? `<p style="margin: 0;"><strong>Admin Note:</strong> ${notes}</p>` : ''}
              </div>
              <p style="font-size: 13px; color: #475569;">You can now log in to view your classes, attendance, marks, routine, and institutional notices.</p>
            `,
                        actionUrl: portalUrl,
                        actionText: 'Open Student Portal',
                    });
                    await sendEmail({
                        to: student.email,
                        toName: student.name || 'Student',
                        fromName: website.name || undefined,
                        subject: `Profile Approved - Student Portal Access Enabled`,
                        html: emailHtml,
                        text: `Your student profile at ${website.name || 'Campus'} (Registration No: ${student.registration_no}) has been verified and activated. Open your portal here: ${portalUrl}`,
                        websiteId: website.id,
                        recipientType: 'student',
                        recipientId: student.id,
                        purpose: 'student_verification',
                    });
                }
                catch (err: any) {
                    console.warn('Failed to send student approval email:', err.message);
                }
            }
            return NextResponse.json({
                success: true,
                message: `Student "${student.name || student.registration_no}" has been verified successfully.`,
                payload: { student: updatedStudent },
            });
        }
        if (action === 'reject') {
            const rejectReason = notes || 'Profile rejected during admin verification.';
            const stuUpdate = await queryDb(`INSERT INTO website_student_info (
           website_id, student_id, is_verified, is_active, email, verification_status,
           verified_by_admin_id, verified_at, verification_notes, rejection_reason, updated_at
         ) VALUES ($4, $3, FALSE, FALSE, $5, 'rejected', $1, CURRENT_TIMESTAMP, $2, $2, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
           is_verified = FALSE,
           is_active = FALSE,
           verification_status = 'rejected',
           verified_by_admin_id = $1,
           verified_at = CURRENT_TIMESTAMP,
           verification_notes = $2,
           rejection_reason = $2,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`, [adminId, rejectReason, student_id, website.id, student.email || null]);
            await Promise.all([
                invalidateStudentVerifyCache(website.id),
                invalidateStudentsCache(website.id),
            ]);
            const updatedStudent = stuUpdate.rows[0];
            if (student.email) {
                try {
                    const setupUrl = buildStudentSetupUrl(website, student.verification_token, request);
                    const emailHtml = buildStyledEmail({
                        title: `Profile Verification Update`,
                        previewText: `Changes required for your student account verification.`,
                        institutionName: website.name || 'Institutional Management Portal',
                        websiteName: website.name || 'Institutional Management Portal',
                        bodyContent: `
              <p>Dear <strong>${student.name || 'Student'}</strong>,</p>
              <p>Your student profile was reviewed by the school administration, and some details require correction or revision.</p>
              <div style="background-color: #fff1f2; border: 1px solid #fecdd3; border-radius: 6px; padding: 14px; margin: 16px 0; font-size: 13px; color: #9f1239;">
                <p style="margin: 0 0 4px 0;"><strong>Status:</strong> Action Required / Rejected</p>
                <p style="margin: 0;"><strong>Review Feedback:</strong> ${notes || 'Please update your submitted details and resubmit.'}</p>
              </div>
              <p style="font-size: 13px; color: #475569;">Please click the button below to update your profile details and resubmit for verification.</p>
            `,
                        actionUrl: setupUrl,
                        actionText: 'Update Student Profile',
                    });
                    await sendEmail({
                        to: student.email,
                        toName: student.name || 'Student',
                        fromName: website.name || undefined,
                        subject: `Student Profile Verification Notice - Action Required`,
                        html: emailHtml,
                        text: `Your student profile at ${website.name || 'Campus'} requires updates: ${notes || 'Please update your submitted details and resubmit.'}\nUpdate profile here: ${setupUrl}`,
                        websiteId: website.id,
                        recipientType: 'student',
                        recipientId: student.id,
                        purpose: 'student_verification',
                    });
                }
                catch (err: any) {
                    console.warn('Failed to send student rejection notice email:', err.message);
                }
            }
            return NextResponse.json({
                success: true,
                message: `Student "${student.name || student.registration_no}" profile marked as rejected.`,
                payload: { student: updatedStudent },
            });
        }
    }
    catch (error: any) {
        console.error('Error during student verification action:', error);
        return NextResponse.json({ success: false, error: 'Internal server error processing verification.' }, { status: 500 });
    }
}
