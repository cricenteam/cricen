import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { getStudentActionPermissions, verifyStudentAdminAccess } from 'src/lib/middleware/student-auth';
import { hashPassword, revokeAllStudentSessions } from 'src/lib/middleware/students';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';
import { buildStudentSetupUrl } from 'src/lib/student/urls';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { uploadProfilePhoto300x300, cleanupReplacedCloudinaryAsset, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { checkStudentQuota } from 'src/lib/database/usageLimiter';
import { computeExitLoginWindow } from 'src/lib/database/studentExitsService';
import {
    fetchStudentFilterMetadataCache,
    fetchStudentsListCache,
    invalidateStudentExitsCache,
    invalidateStudentFilterMetadataCache,
    invalidateStudentIdsCache,
    invalidateStudentsCache,
    invalidateStudentVerifyCache,
} from 'src/lib/redis/redisClient';

async function validateScopeOwnership(websiteId: number, scopes: {
    department_id?: number | null;
    session_id?: number | null;
    semester_id?: number | null;
    class_id?: number | null;
    section_id?: number | null;
}) {
    const [dRes, sRes, semRes, cRes, secRes] = await Promise.all([
        scopes.department_id ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [scopes.department_id, websiteId]) : Promise.resolve({ rowCount: 1 }),
        scopes.session_id ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [scopes.session_id, websiteId]) : Promise.resolve({ rowCount: 1 }),
        scopes.semester_id ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [scopes.semester_id, websiteId]) : Promise.resolve({ rowCount: 1 }),
        scopes.class_id ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [scopes.class_id, websiteId]) : Promise.resolve({ rowCount: 1 }),
        scopes.section_id ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [scopes.section_id, websiteId]) : Promise.resolve({ rowCount: 1 }),
    ]);
    if (dRes.rowCount === 0) return 'Selected department not found.';
    if (sRes.rowCount === 0) return 'Selected academic year/session not found.';
    if (semRes.rowCount === 0) return 'Selected semester not found.';
    if (cRes.rowCount === 0) return 'Selected class not found.';
    if (secRes.rowCount === 0) return 'Selected section not found.';
    return null;
}

async function invalidateAllStudentCaches(websiteId: number | string) {
    await Promise.all([
        invalidateStudentsCache(websiteId),
        invalidateStudentVerifyCache(websiteId),
        invalidateStudentIdsCache(websiteId),
        invalidateStudentExitsCache(websiteId),
        invalidateStudentFilterMetadataCache(websiteId),
    ]);
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const checkRegistrations = searchParams.get('check_registrations');
        if (checkRegistrations !== null) {
            const candidates = Array.from(
                new Set(
                    checkRegistrations
                        .split(',')
                        .map((r: string) => r.trim().replace(/^REG-?/i, '').toLowerCase())
                        .filter(Boolean)
                )
            );
            if (candidates.length === 0) {
                return NextResponse.json({ success: true, payload: { existing: [] } });
            }
            const dupRes = await queryDb(
                `SELECT registration_no
                 FROM website_students
                 WHERE website_id = $1
                   AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = ANY($2::text[])`,
                [website.id, candidates]
            );
            return NextResponse.json({
                success: true,
                payload: {
                    existing: dupRes.rows.map((r: any) =>
                        String(r.registration_no || '').trim().replace(/^REG-?/i, '')
                    ),
                },
            });
        }
        const id = searchParams.get('id');
        const departmentId = searchParams.get('department_id');
        const classId = searchParams.get('class_id');
        const sectionId = searchParams.get('section_id');
        const sessionId = searchParams.get('session_id');
        const semesterId = searchParams.get('semester_id');
        const status = searchParams.get('status');
        const excludeExited = searchParams.get('exclude_exited') === '1' || searchParams.get('exclude_exited') === 'true';
        const search = searchParams.get('search')?.trim();
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const academicConfig = await getWebsiteAcademicConfig(website);
        const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
        const permissions = getStudentActionPermissions(auth);
        if (searchParams.get('metadata') === '1' || searchParams.get('filters_only') === '1') {
            const configSig = [
                academicConfig.use_department ? 'd1' : 'd0',
                academicConfig.use_session ? 'y1' : 'y0',
                academicConfig.use_semester ? 'm1' : 'm0',
                academicConfig.use_class ? 'c1' : 'c0',
                academicConfig.use_section ? 's1' : 's0',
            ].join(':');
            const metadata = await fetchStudentFilterMetadataCache(website.id, configSig, async () => {
                const [deptRes, sesRes, semRes, clsRes, secRes] = await Promise.all([
                    academicConfig.use_department
                        ? queryDb(`SELECT id, name, code, slug, order_no FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, id ASC`, [website.id])
                        : Promise.resolve({ rows: [] }),
                    academicConfig.use_session
                        ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC, id DESC`, [website.id])
                        : Promise.resolve({ rows: [] }),
                    academicConfig.use_semester
                        ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id DESC`, [website.id])
                        : Promise.resolve({ rows: [] }),
                    academicConfig.use_class
                        ? queryDb(`SELECT id, name, code, max_seats FROM website_classes WHERE website_id = $1 ORDER BY name ASC, id ASC`, [website.id])
                        : Promise.resolve({ rows: [] }),
                    academicConfig.use_section
                        ? queryDb(`SELECT id, name, capacity, room_number FROM website_sections WHERE website_id = $1 ORDER BY name ASC, id ASC`, [website.id])
                        : Promise.resolve({ rows: [] }),
                ]);
                return {
                    departments: deptRes.rows || [],
                    sessions: sesRes.rows || [],
                    semesters: semRes.rows || [],
                    classes: clsRes.rows || [],
                    sections: secRes.rows || [],
                };
            });
            return NextResponse.json({
                success: true,
                academicConfig,
                enabledDimensions,
                permissions,
                payload: {
                    ...metadata,
                    academicConfig,
                    enabledDimensions,
                    permissions,
                },
            });
        }
        if (id) {
            const detailPayload = await fetchStudentsListCache(website.id, `detail:${id}`, async () => {
                const singleRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no,
                s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id, s.is_completed,
                s.created_at, s.updated_at,
                i.student_unique_id, COALESCE(i.is_active, FALSE) AS is_active,
                COALESCE(i.email, i.data->>'email') AS email, i.email AS registered_email,
                COALESCE(i.name, i.data->>'name') AS name,
                COALESCE(i.number, i.phone, i.data->>'number') AS number,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone,
                COALESCE(i.gender, i.data->>'gender') AS gender,
                COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
                COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
                COALESCE(i.religion, i.data->>'religion') AS religion,
                COALESCE(i.admission_date, (i.data->>'admission_date')::date) AS admission_date,
                COALESCE(i.is_registered, FALSE) AS is_registered,
                COALESCE(i.is_verified, FALSE) AS is_verified,
                COALESCE(i.verification_status, 'pending_setup') AS verification_status,
                i.verification_notes, i.rejection_reason, i.verified_at,
                dept.name AS department_name,
                c.name AS class_name, c.code AS class_code,
                sec.name AS section_name,
                ses.name AS session_name,
                sem.name AS semester_name,
                st.name AS verified_by_admin_name,
                i.data AS info_data
         FROM website_students s
         LEFT JOIN website_student_info i ON s.id = i.student_id
         LEFT JOIN website_departments dept ON s.department_id = dept.id
         LEFT JOIN website_classes c ON s.class_id = c.id
         LEFT JOIN website_sections sec ON s.section_id = sec.id
         LEFT JOIN website_sessions ses ON s.session_id = ses.id
         LEFT JOIN website_semesters sem ON s.semester_id = sem.id
         LEFT JOIN website_admins st ON i.verified_by_admin_id = st.id
         WHERE s.website_id = $1 AND s.id = $2
         LIMIT 1`, [website.id, id]);
                if (singleRes.rows.length === 0) return null;
                const student = singleRes.rows[0];
                const [addrRes, guardRes, picsRes, sigRes] = await Promise.all([
                    queryDb(`SELECT * FROM website_student_addresses WHERE student_id = $1 LIMIT 1`, [student.id]),
                    queryDb(`SELECT * FROM website_student_guardians WHERE student_id = $1 LIMIT 1`, [student.id]),
                    queryDb(`SELECT * FROM website_student_pictures WHERE student_id = $1 ORDER BY is_primary DESC, id DESC`, [student.id]),
                    queryDb(`SELECT * FROM website_student_signatures WHERE student_id = $1 LIMIT 1`, [student.id]),
                ]);
                return {
                    student: {
                        ...student,
                        ...(student.info_data || {}),
                        primary_photo_url: picsRes.rows[0]?.image_url || null,
                    },
                    address: addrRes.rows[0] ? { ...addrRes.rows[0], ...(addrRes.rows[0].data || {}) } : null,
                    guardian: guardRes.rows[0] ? { ...guardRes.rows[0], ...(guardRes.rows[0].data || {}) } : null,
                    pictures: picsRes.rows,
                    signature: sigRes.rows[0] || null,
                };
            });
            if (!detailPayload) {
                return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                academicConfig,
                enabledDimensions,
                permissions,
                payload: {
                    ...detailPayload,
                    academicConfig,
                    enabledDimensions,
                    permissions,
                },
            });
        }
        const conditions = ['s.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (departmentId) {
            conditions.push(`s.department_id = $${pIdx++}`);
            values.push(departmentId);
        }
        if (classId) {
            conditions.push(`s.class_id = $${pIdx++}`);
            values.push(classId);
        }
        if (sectionId) {
            conditions.push(`s.section_id = $${pIdx++}`);
            values.push(sectionId);
        }
        if (sessionId) {
            conditions.push(`s.session_id = $${pIdx++}`);
            values.push(sessionId);
        }
        if (semesterId) {
            conditions.push(`s.semester_id = $${pIdx++}`);
            values.push(semesterId);
        }
        if (status && status !== 'all') {
            conditions.push(`COALESCE(i.verification_status, 'pending_setup') = $${pIdx++}`);
            values.push(status);
        }
        if (excludeExited) {
            conditions.push(`NOT EXISTS (SELECT 1 FROM website_student_exits se WHERE se.website_id = s.website_id AND se.student_id = s.id)`);
        }
        if (search) {
            conditions.push(`(COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR COALESCE(i.email, i.data->>'email', '') ILIKE $${pIdx} OR s.registration_no ILIKE $${pIdx} OR COALESCE(i.student_unique_id, '') ILIKE $${pIdx} OR COALESCE(s.roll_no, '') ILIKE $${pIdx} OR COALESCE(i.number, i.phone, i.data->>'number', '') ILIKE $${pIdx})`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = conditions.join(' AND ');
        const listCacheKey = JSON.stringify({ departmentId, classId, sectionId, sessionId, semesterId, status, excludeExited, search, page, limit });
        const listData = await fetchStudentsListCache(website.id, listCacheKey, async () => {
            const countRes = await queryDb(`SELECT COUNT(*)::int AS total FROM website_students s LEFT JOIN website_student_info i ON s.id = i.student_id WHERE ${whereClause}`, values);
            const totalCount = countRes.rows[0]?.total || 0;
            const rosterQuery = `
      SELECT s.id, s.website_id, s.registration_no, s.roll_no,
             s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id, s.is_completed,
             COALESCE(s.student_type, 'regular') AS student_type,
             COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
             COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
             COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
             s.admission_fee_payment_id,
             s.created_at, s.updated_at,
             i.student_unique_id, COALESCE(i.is_active, FALSE) AS is_active,
             COALESCE(i.email, i.data->>'email') AS email, i.email AS registered_email,
             COALESCE(i.name, i.data->>'name') AS name,
             COALESCE(i.number, i.phone, i.data->>'number') AS number,
             COALESCE(i.phone, i.number, i.data->>'phone') AS phone,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
             COALESCE(i.religion, i.data->>'religion') AS religion,
             COALESCE(i.admission_date, (i.data->>'admission_date')::date) AS admission_date,
             COALESCE(i.is_registered, FALSE) AS is_registered,
             COALESCE(i.is_verified, FALSE) AS is_verified,
             COALESCE(i.verification_status, 'pending_setup') AS verification_status,
             i.verification_notes,
             dept.name AS department_name,
             c.name AS class_name, c.code AS class_code,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             ex.exit_type AS exit_type,
             p.image_url AS primary_photo_url,
             g.data AS guardian_data,
             g.data->>'father_name' AS father_name,
             g.data->>'father_phone' AS father_phone,
             g.data->>'mother_name' AS mother_name,
             g.data->>'guardian_name' AS guardian_name,
             g.data->>'guardian_phone' AS guardian_phone,
             addr.data AS address_data,
             addr.data->>'present_address' AS present_address,
             addr.data->>'permanent_address' AS permanent_address,
             addr.data->>'district' AS district,
             i.data AS info_data
      FROM website_students s
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_departments dept ON s.department_id = dept.id
      LEFT JOIN website_classes c ON s.class_id = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON s.session_id = ses.id
      LEFT JOIN website_semesters sem ON s.semester_id = sem.id
      LEFT JOIN website_student_exits ex ON ex.student_id = s.id AND ex.website_id = s.website_id
      LEFT JOIN website_student_guardians g ON g.student_id = s.id
      LEFT JOIN website_student_addresses addr ON addr.student_id = s.id
      LEFT JOIN LATERAL (
        SELECT image_url FROM website_student_pictures
        WHERE student_id = s.id AND is_primary = TRUE
        LIMIT 1
      ) p ON true
      WHERE ${whereClause}
      ORDER BY s.id DESC
      LIMIT $${pIdx++} OFFSET $${pIdx++}
    `;
            const rosterRes = await queryDb(rosterQuery, [...values, limit, offset]);
            const statsRes = await queryDb(`SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE COALESCE(s.is_completed, FALSE) = TRUE)::int AS completed_count,
         COUNT(*) FILTER (WHERE COALESCE(i.verification_status, 'pending_setup') = 'pending_setup')::int AS pending_setup,
         COUNT(*) FILTER (WHERE i.verification_status = 'submitted')::int AS submitted,
         COUNT(*) FILTER (WHERE i.verification_status = 'verified')::int AS verified,
         COUNT(*) FILTER (WHERE i.verification_status = 'rejected')::int AS rejected,
         COUNT(*) FILTER (WHERE COALESCE(i.is_active, FALSE) = TRUE)::int AS active_count
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE s.website_id = $1`, [website.id]);
            return {
                students: rosterRes.rows,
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
            permissions,
            payload: {
                ...listData,
                academicConfig,
                enabledDimensions,
                permissions,
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching students list:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch student records.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStudentAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { department_id, session_id, semester_id, class_id, section_id, registration_no, roll_no, email } = body;
        const regNo = registration_no?.trim().replace(/^REG-?/i, '');
        if (!regNo) {
            return NextResponse.json({ success: false, error: 'Registration number is required.' }, { status: 400 });
        }
        const academicConfig = await getWebsiteAcademicConfig(website.id);
        const deptLabel = academicConfig.labels?.department || 'Department';
        const sessionLabel = academicConfig.labels?.session || 'Academic Year';
        const semesterLabel = academicConfig.labels?.semester || 'Semester';
        const classLabel = academicConfig.labels?.class || 'Class';
        const sectionLabel = academicConfig.labels?.section || 'Section';
        if (academicConfig.use_department && academicConfig.require_department && !department_id) {
            return NextResponse.json({ success: false, error: `${deptLabel} is required.` }, { status: 400 });
        }
        if (academicConfig.use_session && academicConfig.require_session && !session_id) {
            return NextResponse.json({ success: false, error: `${sessionLabel} is required.` }, { status: 400 });
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !semester_id) {
            return NextResponse.json({ success: false, error: `${semesterLabel} is required.` }, { status: 400 });
        }
        if (academicConfig.use_class && academicConfig.require_class && !class_id) {
            return NextResponse.json({ success: false, error: `${classLabel} is required.` }, { status: 400 });
        }
        if (academicConfig.use_section && academicConfig.require_section && !section_id) {
            return NextResponse.json({ success: false, error: `${sectionLabel} is required.` }, { status: 400 });
        }
        const cleanEmail = email?.trim() ? email.trim().toLowerCase() : null;
        if (cleanEmail) {
            const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
            if (!emailRegex.test(cleanEmail)) {
                return NextResponse.json({ success: false, error: 'Please enter a valid student email address.' }, { status: 400 });
            }
            const emailAvail = await checkInstitutionEmailAvailability(website.id, cleanEmail);
            if (!emailAvail.available) {
                return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
            }
        }
        const cleanPhone = (body.phone || body.number || '').trim();
        if (cleanPhone) {
            const phoneAvail = await checkInstitutionPhoneAvailability(website.id, cleanPhone);
            if (!phoneAvail.available) {
                return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
            }
        }
        const duplicateReg = await queryDb(
            `SELECT id FROM website_students
             WHERE website_id = $1
               AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2))
             LIMIT 1`,
            [website.id, regNo]
        );
        if (duplicateReg.rows.length > 0) {
            return NextResponse.json({ success: false, error: `Registration number "${regNo}" is already in use. Student registration number must be unique.` }, { status: 409 });
        }
        const finalDeptId = academicConfig.use_department && department_id ? parseInt(department_id, 10) : null;
        const finalSessionId = academicConfig.use_session && session_id ? parseInt(session_id, 10) : null;
        const finalSemesterId = academicConfig.use_semester && semester_id ? parseInt(semester_id, 10) : null;
        const finalClassId = academicConfig.use_class && class_id ? parseInt(class_id, 10) : null;
        const finalSectionId = academicConfig.use_section && section_id ? parseInt(section_id, 10) : null;
        try {
            await checkStudentQuota(website.id, 1);
        } catch (quotaErr: any) {
            return NextResponse.json(
                { success: false, error: quotaErr.message, quotaExceeded: true },
                { status: quotaErr.status || 403 }
            );
        }
        const scopeErr = await validateScopeOwnership(website.id, {
            department_id: finalDeptId,
            session_id: finalSessionId,
            semester_id: finalSemesterId,
            class_id: finalClassId,
            section_id: finalSectionId,
        });
        if (scopeErr) {
            return NextResponse.json({ success: false, error: scopeErr }, { status: 404 });
        }
        const studentType = String(body.student_type || 'regular').toLowerCase() === 'irregular' ? 'irregular' : 'regular';
        const assignAdmissionFee = Boolean(body.assign_admission_fee || (body.admission_fee_amount && Number(body.admission_fee_amount) > 0));
        const parsedAdmissionFeeAmount = assignAdmissionFee ? Number(body.admission_fee_amount || 0) : 0;
        if (assignAdmissionFee && (!Number.isFinite(parsedAdmissionFeeAmount) || parsedAdmissionFeeAmount <= 0)) {
            return NextResponse.json({ success: false, error: 'Admission fee amount must be greater than 0 when assigning a fee.' }, { status: 400 });
        }
        const feeTitle = String(body.admission_fee_title || 'Student Admission Fee').trim();
        const feeCurrency = String(body.admission_fee_currency || 'BDT').trim().toUpperCase();
        const insertRes = await queryDb(`INSERT INTO website_students (
          website_id, department_id, session_id, semester_id, class_id, section_id,
          registration_no, roll_no, is_completed, student_type,
          admission_fee_required, admission_fee_amount, admission_fee_paid
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, $9, $10, $11, FALSE)
       RETURNING *`, [
            website.id,
            finalDeptId,
            finalSessionId,
            finalSemesterId,
            finalClassId,
            finalSectionId,
            regNo,
            roll_no?.trim() || null,
            studentType,
            assignAdmissionFee && parsedAdmissionFeeAmount > 0,
            parsedAdmissionFeeAmount,
        ]);
        const newStudent = insertRes.rows[0];
        let admissionFeeInvoiceNo: string | null = null;
        let admissionFeePaymentId: number | null = null;
        if (assignAdmissionFee && parsedAdmissionFeeAmount > 0) {
            admissionFeeInvoiceNo = `ADM-${Date.now().toString(36).toUpperCase()}-${newStudent.id}`;
            const feeInvRes = await queryDb(
                `INSERT INTO website_education_fee_payments (
                    website_id, student_id, department_id, session_id, semester_id, class_id, section_id,
                    invoice_no, title, fee_type, amount, fine_amount, paid_amount, payment_status, currency
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'admission', $10, 0, 0, 'unpaid', $11)
                 RETURNING id`,
                [
                    website.id,
                    newStudent.id,
                    finalDeptId,
                    finalSessionId,
                    finalSemesterId,
                    finalClassId,
                    finalSectionId,
                    admissionFeeInvoiceNo,
                    feeTitle,
                    parsedAdmissionFeeAmount,
                    feeCurrency,
                ]
            );
            admissionFeePaymentId = feeInvRes.rows[0]?.id || null;
            if (admissionFeePaymentId) {
                await queryDb(
                    `UPDATE website_students SET admission_fee_payment_id = $1 WHERE id = $2 AND website_id = $3`,
                    [admissionFeePaymentId, newStudent.id, website.id]
                );
                newStudent.admission_fee_payment_id = admissionFeePaymentId;
            }
        }
        const customFields = body.custom_fields && typeof body.custom_fields === 'object' ? body.custom_fields : {};
        const hasExtendedInfo = Boolean(cleanEmail || cleanPhone || body.name?.trim() || body.gender || body.blood_group || body.date_of_birth || body.religion || Object.keys(customFields).length > 0);
        let studentUniqueId: string | null = null;
        if (hasExtendedInfo) {
            studentUniqueId = `STU-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;
            const infoData = {
                name: body.name?.trim() || null,
                email: cleanEmail,
                number: body.number?.trim() || body.phone?.trim() || null,
                gender: body.gender || null,
                blood_group: body.blood_group || null,
                date_of_birth: body.date_of_birth || null,
                religion: body.religion || null,
                ...customFields
            };
            await queryDb(`
          INSERT INTO website_student_info (
            website_id, student_id, student_unique_id, name, email, phone, number,
            gender, blood_group, date_of_birth, religion, is_active, verification_status, data, updated_at
          )
          VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, FALSE, 'pending_setup', $11, CURRENT_TIMESTAMP)
          ON CONFLICT (student_id) DO UPDATE SET
            email = COALESCE(website_student_info.email, EXCLUDED.email),
            phone = COALESCE(website_student_info.phone, EXCLUDED.phone),
            number = COALESCE(website_student_info.number, EXCLUDED.number),
            name = COALESCE(website_student_info.name, EXCLUDED.name),
            data = website_student_info.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP
        `, [
                website.id,
                newStudent.id,
                studentUniqueId,
                body.name?.trim() || null,
                cleanEmail,
                cleanPhone || null,
                body.gender || null,
                body.blood_group || null,
                body.date_of_birth || null,
                body.religion || null,
                JSON.stringify(infoData),
            ]);
        }
        if (body.guardian || body.father_name || body.mother_name) {
            const g = body.guardian || {};
            const guardData = {
                father_name: body.father_name || g.father_name || null,
                father_phone: body.father_phone || g.father_phone || null,
                mother_name: body.mother_name || g.mother_name || null,
                mother_phone: body.mother_phone || g.mother_phone || null,
                guardian_name: body.guardian_name || g.guardian_name || null,
                guardian_phone: body.guardian_phone || g.guardian_phone || null,
                ...customFields
            };
            await queryDb(`
        INSERT INTO website_student_guardians (website_id, student_id, data, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id) DO UPDATE SET
          data = website_student_guardians.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP
      `, [website.id, newStudent.id, JSON.stringify(guardData)]);
        }
        if (body.address || body.present_address) {
            const a = body.address || {};
            const addrData = {
                present_address: body.present_address || a.present_address || (typeof body.address === 'string' ? body.address : null),
                permanent_address: body.permanent_address || a.permanent_address || null,
                city: body.city || a.city || null,
                district: body.district || a.district || null,
                upazila: body.upazila || a.upazila || null,
                ...customFields
            };
            await queryDb(`
        INSERT INTO website_student_addresses (website_id, student_id, data, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id) DO UPDATE SET
          data = website_student_addresses.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP
      `, [website.id, newStudent.id, JSON.stringify(addrData)]);
        }
        let setupUrl = '';
        let notificationChannel: string = 'none';
        if (cleanEmail || cleanPhone) {
            try {
                const baseSetup = buildStudentSetupUrl(website, null, request, cleanEmail || undefined);
                setupUrl = cleanEmail
                    ? baseSetup
                    : `${baseSetup}${baseSetup.includes('?') ? '&' : '?'}registration_no=${encodeURIComponent(newStudent.registration_no)}`;
                const recipientName = body.name?.trim() || 'Student';
                const instName = website.name || 'Campus Student Portal';
                const requiresAdmFee = Boolean(assignAdmissionFee && parsedAdmissionFeeAmount > 0);
                const feeNoteHtml = requiresAdmFee
                    ? `<div style="margin: 12px 0; padding: 12px 16px; background-color: #fefce8; border-left: 4px solid #ca8a04; border-radius: 4px; font-size: 13px; color: #1e293b;"><strong>Action Required — Admission Fee:</strong> Please pay your ${feeTitle} of <strong>${feeCurrency} ${parsedAdmissionFeeAmount.toFixed(2)}</strong> (Invoice: <code>${admissionFeeInvoiceNo}</code>) before activating your portal account.</div>`
                    : '';
                const smsText = requiresAdmFee
                    ? `${instName}: Registration confirmed (Reg: ${newStudent.registration_no}). Pay Admission Fee ${feeCurrency} ${parsedAdmissionFeeAmount.toFixed(2)} (Inv: ${admissionFeeInvoiceNo}) then complete setup.`
                    : `${instName}: Registration confirmed (Reg: ${newStudent.registration_no}). Complete your student account setup online.`;
                const setupSteps = requiresAdmFee
                    ? [
                        `Settle the Admission Fee of ${feeCurrency} ${parsedAdmissionFeeAmount.toFixed(2)} (Invoice: ${admissionFeeInvoiceNo}) online or at the campus counter.`,
                        `Open the Student Account Setup page (${setupUrl}) using your Registration No (${newStudent.registration_no}).`,
                        'Create your portal password and sign in to access your Student Dashboard.',
                    ]
                    : [
                        `Open the Student Account Setup page using the button below with your Registration No (${newStudent.registration_no}).`,
                        'Set your portal password to verify and activate your student account.',
                        'Sign in to view your class routine, ID card, notices, and exam results.',
                    ];
                const emailHtml = buildStyledEmail({
                    title: `Welcome to ${instName}`,
                    subtitle: 'Official Student Identity & Portal Account Setup',
                    institutionName: instName,
                    recipientName,
                    bodyParagraphs: [
                        `Congratulations! You have been registered into the official academic database at <strong>${instName}</strong>.`,
                        `<div style="margin: 12px 0; padding: 14px 18px; background-color: #f1f5f9; border-left: 4px solid #2457E8; border-radius: 4px; font-size: 13px; color: #1e293b;">
              <div style="margin-bottom: 6px;"><strong>Registration No:</strong> <code style="font-family: monospace; font-size: 14px; font-weight: 700; color: #101B3F;">${newStudent.registration_no}</code></div>
              ${studentUniqueId ? `<div style="margin-bottom: 6px;"><strong>Student ID:</strong> <code style="font-family: monospace; font-size: 13px; color: #0f172a;">${studentUniqueId}</code></div>` : ''}
              ${newStudent.roll_no ? `<div style="margin-bottom: 6px;"><strong>Roll No:</strong> ${newStudent.roll_no}</div>` : ''}
              ${cleanEmail ? `<div><strong>Registered Email:</strong> <code style="font-family: monospace; font-size: 13px; color: #0f172a;">${cleanEmail}</code></div>` : ''}
            </div>`,
                        feeNoteHtml,
                    ].filter(Boolean),
                    steps: setupSteps,
                    expiryText: 'Setup token valid for 7 days',
                    actionUrl: setupUrl,
                    actionText: requiresAdmFee ? 'Open Student Setup & Pay Fee' : 'Complete Student Account Setup',
                    footerNote: `If you did not expect this enrollment notification or have questions, please contact the ${instName} administrative office.`
                });
                const notifyRes = await notifyRecipientWithSmsFallback({
                    websiteId: website.id,
                    websiteName: instName,
                    phone: cleanPhone || null,
                    email: cleanEmail,
                    recipientName,
                    smsMessage: smsText,
                    emailSubject: requiresAdmFee
                        ? `Admission Fee & Student Account Setup - ${instName}`
                        : `Student Account Setup & Registration - ${instName}`,
                    emailParagraphs: [
                        `Welcome to ${instName}. Your Registration No is ${newStudent.registration_no}${studentUniqueId ? `, Student ID: ${studentUniqueId}` : ''}.`,
                    ],
                    emailHtml,
                    steps: setupSteps,
                    expiryText: 'Setup token valid for 7 days',
                    actionUrl: setupUrl,
                    actionText: requiresAdmFee ? 'Open Student Setup & Pay Fee' : 'Complete Student Account Setup',
                    recipientType: 'student',
                    recipientId: newStudent.id,
                    purpose: 'student_setup',
                });
                notificationChannel = notifyRes.channel || 'none';
            }
            catch (notifyErr: any) {
                console.warn('Notification dispatch warning on registration:', notifyErr.message);
            }
        }
        await invalidateAllStudentCaches(website.id);
        return NextResponse.json({
            success: true,
            message: notificationChannel === 'sms'
                ? 'Student registered successfully. SMS notification sent.'
                : cleanEmail
                    ? 'Student registered successfully. Account setup email sent.'
                    : 'Student registered successfully. Student can now complete setup at Student Setup.',
            payload: {
                student: newStudent,
                admission_fee_invoice_no: admissionFeeInvoiceNo,
                notification_channel: notificationChannel,
                setupUrl,
            },
        });
    }
    catch (error: any) {
        console.error('Error registering student:', error);
        if (error?.code === '23505') {
            return NextResponse.json({ success: false, error: 'Registration number already exists in this institution. Student registration must be unique.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to register student.' }, { status: 500 });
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
        const academicConfig = await getWebsiteAcademicConfig(website);
        if (body.action === 'migrate' && Array.isArray(body.student_ids) && body.student_ids.length > 0) {
            const { student_ids, target_department_id, target_session_id, target_semester_id, target_class_id, target_section_id } = body;
            const parsedDeptId = academicConfig.use_department && target_department_id ? parseInt(String(target_department_id), 10) : null;
            const parsedSessionId = academicConfig.use_session && target_session_id ? parseInt(String(target_session_id), 10) : null;
            const parsedSemesterId = academicConfig.use_semester && target_semester_id ? parseInt(String(target_semester_id), 10) : null;
            const parsedClassId = academicConfig.use_class && target_class_id ? parseInt(String(target_class_id), 10) : null;
            const parsedSectionId = academicConfig.use_section && target_section_id ? parseInt(String(target_section_id), 10) : null;
            const scopeErr = await validateScopeOwnership(website.id, {
                department_id: parsedDeptId,
                session_id: parsedSessionId,
                semester_id: parsedSemesterId,
                class_id: parsedClassId,
                section_id: parsedSectionId,
            });
            if (scopeErr) {
                return NextResponse.json({ success: false, error: scopeErr }, { status: 404 });
            }
            const updateParams: any[] = [website.id, student_ids];
            const updates: string[] = [];
            let pIdx = 3;
            if (academicConfig.use_department && target_department_id) {
                updates.push(`department_id = $${pIdx++}`);
                updateParams.push(parsedDeptId);
            }
            if (academicConfig.use_session && target_session_id) {
                updates.push(`session_id = $${pIdx++}`);
                updateParams.push(parsedSessionId);
            }
            if (academicConfig.use_semester && target_semester_id) {
                updates.push(`semester_id = $${pIdx++}`);
                updateParams.push(parsedSemesterId);
            }
            if (academicConfig.use_class && target_class_id) {
                updates.push(`class_id = $${pIdx++}`);
                updateParams.push(parsedClassId);
            }
            if (academicConfig.use_section && target_section_id !== undefined) {
                updates.push(`section_id = $${pIdx++}`);
                updateParams.push(parsedSectionId);
            }
            if (updates.length === 0) {
                return NextResponse.json({ success: false, error: 'Please select at least one target placement field to migrate.' }, { status: 400 });
            }
            const existingRes = await queryDb(
                `SELECT id, department_id, session_id, semester_id, class_id, section_id, roll_no
                 FROM website_students
                 WHERE website_id = $1 AND id = ANY($2::bigint[])`,
                [website.id, student_ids]
            );
            updates.push(`updated_at = CURRENT_TIMESTAMP`);
            await queryDb(`UPDATE website_students
         SET ${updates.join(', ')}
         WHERE website_id = $1 AND id = ANY($2::bigint[])`, updateParams);
            const promoType = body.promotion_type === 'merit' || body.promotion_type === 'manual' ? body.promotion_type : 'general';
            for (const prev of existingRes.rows) {
                await queryDb(
                    `INSERT INTO website_student_promotions (
                        website_id, student_id,
                        from_department_id, to_department_id,
                        from_session_id, to_session_id,
                        from_semester_id, to_semester_id,
                        from_class_id, to_class_id,
                        from_section_id, to_section_id,
                        previous_roll, new_roll, promotion_type, promotion_status, remarks
                    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $13, $14, 'promoted', $15)`,
                    [
                        website.id,
                        prev.id,
                        prev.department_id || null,
                        parsedDeptId || prev.department_id || null,
                        prev.session_id || null,
                        parsedSessionId || prev.session_id || null,
                        prev.semester_id || null,
                        parsedSemesterId || prev.semester_id || null,
                        prev.class_id || null,
                        parsedClassId || prev.class_id || null,
                        prev.section_id || null,
                        target_section_id !== undefined ? parsedSectionId : (prev.section_id || null),
                        prev.roll_no || null,
                        promoType,
                        body.remarks || 'Batch student migration',
                    ]
                );
            }
            await invalidateAllStudentCaches(website.id);
            return NextResponse.json({
                success: true,
                message: `Successfully migrated ${existingRes.rowCount} students.`,
            });
        }
        if (body.action === 'toggle_dropout' || body.action === 'toggle_active') {
            const { student_id, is_active } = body;
            if (!student_id) {
                return NextResponse.json({ success: false, error: 'Student ID is required.' }, { status: 400 });
            }
            const stuInfo = await queryDb(
                `SELECT id, department_id, class_id, section_id, session_id, semester_id FROM website_students WHERE website_id = $1 AND id = $2 LIMIT 1`,
                [website.id, student_id]
            );
            if (stuInfo.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
            }
            if (is_active) {
                const exitedCheck = await queryDb(
                    `SELECT id FROM website_student_exits WHERE website_id = $1 AND student_id = $2 LIMIT 1`,
                    [website.id, student_id]
                );
                if (exitedCheck.rows.length > 0) {
                    try {
                        await checkStudentQuota(website.id, 1);
                    } catch (quotaErr: any) {
                        return NextResponse.json(
                            { success: false, error: quotaErr.message, quotaExceeded: true },
                            { status: quotaErr.status || 403 }
                        );
                    }
                }
            }
            if (!is_active) {
                const sRow = stuInfo.rows[0];
                const adminId = auth.isCreator ? null : (Number(auth.admin?.id || auth.adminSession?.admin_id || auth.adminSession?.id) || null);
                const preset = body.login_duration_preset || '1_year';
                const exitDate = new Date().toISOString().slice(0, 10);
                const win = computeExitLoginWindow(preset, exitDate, body.login_allowed_until || null);
                const canLogin = body.is_login_allowed !== undefined ? Boolean(body.is_login_allowed) && win.isLoginAllowed : win.isLoginAllowed;
                await queryDb(
                    `INSERT INTO website_student_exits (
                       website_id, student_id, exit_type, exit_date, reason,
                       last_department_id, last_class_id, last_section_id, last_session_id, last_semester_id,
                       is_login_allowed, login_allowed_until, login_limit_label, recorded_by_admin_id
                     )
                     VALUES ($1, $2, 'dropped_out', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
                     ON CONFLICT (website_id, student_id)
                     DO UPDATE SET
                       exit_type = 'dropped_out',
                       exit_date = EXCLUDED.exit_date,
                       reason = EXCLUDED.reason,
                       last_department_id = EXCLUDED.last_department_id,
                       last_class_id = EXCLUDED.last_class_id,
                       last_section_id = EXCLUDED.last_section_id,
                       last_session_id = EXCLUDED.last_session_id,
                       last_semester_id = EXCLUDED.last_semester_id,
                       is_login_allowed = EXCLUDED.is_login_allowed,
                       login_allowed_until = EXCLUDED.login_allowed_until,
                       login_limit_label = EXCLUDED.login_limit_label,
                       recorded_by_admin_id = COALESCE(EXCLUDED.recorded_by_admin_id, website_student_exits.recorded_by_admin_id),
                       updated_at = CURRENT_TIMESTAMP`,
                    [
                        website.id,
                        student_id,
                        exitDate,
                        body.reason || 'Marked as dropped out from Dropout Desk',
                        sRow?.department_id || null,
                        sRow?.class_id || null,
                        sRow?.section_id || null,
                        sRow?.session_id || null,
                        sRow?.semester_id || null,
                        canLogin,
                        win.loginAllowedUntil ? win.loginAllowedUntil.toISOString() : null,
                        canLogin ? win.loginLimitLabel : 'Login Disabled',
                        adminId,
                    ]
                );
                await queryDb(
                    `INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
                     VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
                     ON CONFLICT (student_id) DO UPDATE SET is_active = EXCLUDED.is_active, updated_at = CURRENT_TIMESTAMP`,
                    [website.id, student_id, canLogin]
                );
                if (!canLogin) {
                    await revokeAllStudentSessions(website.id, student_id).catch(() => {});
                }
            } else {
                await queryDb(`DELETE FROM website_student_exits WHERE website_id = $1 AND student_id = $2 AND exit_type = 'dropped_out'`, [website.id, student_id]);
                await queryDb(
                    `INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
                     VALUES ($1, $2, TRUE, CURRENT_TIMESTAMP)
                     ON CONFLICT (student_id) DO UPDATE SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP`,
                    [website.id, student_id]
                );
            }
            await invalidateAllStudentCaches(website.id);
            return NextResponse.json({
                success: true,
                message: `Student status updated to ${is_active ? 'Active' : 'Dropped Out'}.`,
            });
        }
        const studentId = body.id || body.student_id;
        if (!studentId) {
            return NextResponse.json({ success: false, error: 'Student ID is required.' }, { status: 400 });
        }
        const studentCheck = await queryDb(`SELECT id FROM website_students WHERE website_id = $1 AND id = $2 LIMIT 1`, [website.id, studentId]);
        if (studentCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const scopeUpdateErr = await validateScopeOwnership(website.id, {
            department_id: body.department_id ? parseInt(String(body.department_id), 10) : null,
            session_id: body.session_id ? parseInt(String(body.session_id), 10) : null,
            semester_id: body.semester_id ? parseInt(String(body.semester_id), 10) : null,
            class_id: body.class_id ? parseInt(String(body.class_id), 10) : null,
            section_id: body.section_id ? parseInt(String(body.section_id), 10) : null,
        });
        if (scopeUpdateErr) {
            return NextResponse.json({ success: false, error: scopeUpdateErr }, { status: 404 });
        }
        const sFields: string[] = [];
        const sValues = [website.id, studentId];
        let sIdx = 3;
        if (body.registration_no !== undefined) {
            const cleanReg = body.registration_no?.trim().replace(/^REG-?/i, '');
            if (!cleanReg) {
                return NextResponse.json({ success: false, error: 'Registration number cannot be empty.' }, { status: 400 });
            }
            const duplicateReg = await queryDb(
                `SELECT id FROM website_students
                 WHERE website_id = $1
                   AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2))
                   AND id != $3
                 LIMIT 1`,
                [website.id, cleanReg, studentId]
            );
            if (duplicateReg.rows.length > 0) {
                return NextResponse.json({ success: false, error: `Registration number "${cleanReg}" is already in use. Student registration number must be unique.` }, { status: 409 });
            }
            sFields.push(`registration_no = $${sIdx++}`);
            sValues.push(cleanReg);
        }
        if (body.roll_no !== undefined) {
            sFields.push(`roll_no = $${sIdx++}`);
            sValues.push(body.roll_no?.trim() || null);
        }
        if (body.department_id !== undefined) {
            sFields.push(`department_id = $${sIdx++}`);
            sValues.push(body.department_id || null);
        }
        if (body.class_id !== undefined) {
            sFields.push(`class_id = $${sIdx++}`);
            sValues.push(body.class_id || null);
        }
        if (body.section_id !== undefined) {
            sFields.push(`section_id = $${sIdx++}`);
            sValues.push(body.section_id || null);
        }
        if (body.session_id !== undefined) {
            sFields.push(`session_id = $${sIdx++}`);
            sValues.push(body.session_id || null);
        }
        if (body.semester_id !== undefined) {
            sFields.push(`semester_id = $${sIdx++}`);
            sValues.push(body.semester_id || null);
        }
        if (body.student_type !== undefined) {
            const nextType = String(body.student_type).toLowerCase() === 'irregular' ? 'irregular' : 'regular';
            sFields.push(`student_type = $${sIdx++}`);
            sValues.push(nextType);
        }
        if (body.is_completed !== undefined) {
            sFields.push(`is_completed = $${sIdx++}`);
            sValues.push(Boolean(body.is_completed));
        }
        if (sFields.length > 0) {
            sFields.push(`updated_at = CURRENT_TIMESTAMP`);
            await queryDb(`UPDATE website_students SET ${sFields.join(', ')} WHERE website_id = $1 AND id = $2`, sValues);
        }
        const iCols: any[] = [];
        const iInsertCols = ['website_id', 'student_id'];
        const iInsertVals: any[] = [website.id, studentId];
        let iIdx = 3;
        if (body.name !== undefined) {
            const val = body.name?.trim() || null;
            iInsertCols.push('name');
            iInsertVals.push(val);
            iCols.push(`name = EXCLUDED.name`);
        }
        let cleanUpdateEmail: any = undefined;
        if (body.email !== undefined) {
            cleanUpdateEmail = body.email?.trim() ? body.email.trim().toLowerCase() : null;
            if (cleanUpdateEmail) {
                const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
                if (!emailRegex.test(cleanUpdateEmail)) {
                    return NextResponse.json({ success: false, error: 'Please enter a valid student email address.' }, { status: 400 });
                }
                const emailAvail = await checkInstitutionEmailAvailability(website.id, cleanUpdateEmail, {
                    excludeRole: 'student',
                    excludeId: studentId
                });
                if (!emailAvail.available) {
                    return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
                }
            }
            iInsertCols.push('email');
            iInsertVals.push(cleanUpdateEmail);
            iCols.push(`email = EXCLUDED.email`);
        }
        if (body.number !== undefined || body.phone !== undefined) {
            const cleanUpdatePhone = (body.number !== undefined ? body.number : body.phone)?.trim() || null;
            if (cleanUpdatePhone) {
                const phoneAvail = await checkInstitutionPhoneAvailability(website.id, cleanUpdatePhone, {
                    excludeRole: 'student',
                    excludeId: studentId
                });
                if (!phoneAvail.available) {
                    return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
                }
            }
            iInsertCols.push('number', 'phone');
            iInsertVals.push(cleanUpdatePhone, cleanUpdatePhone);
            iCols.push(`number = EXCLUDED.number`, `phone = EXCLUDED.phone`);
        }
        if (body.gender !== undefined) {
            iInsertCols.push('gender');
            iInsertVals.push(body.gender || null);
            iCols.push(`gender = EXCLUDED.gender`);
        }
        if (body.blood_group !== undefined) {
            iInsertCols.push('blood_group');
            iInsertVals.push(body.blood_group || null);
            iCols.push(`blood_group = EXCLUDED.blood_group`);
        }
        if (body.date_of_birth !== undefined) {
            iInsertCols.push('date_of_birth');
            iInsertVals.push(body.date_of_birth || null);
            iCols.push(`date_of_birth = EXCLUDED.date_of_birth`);
        }
        if (body.religion !== undefined) {
            iInsertCols.push('religion');
            iInsertVals.push(body.religion || null);
            iCols.push(`religion = EXCLUDED.religion`);
        }
        if (body.is_active !== undefined) {
            iInsertCols.push('is_active');
            iInsertVals.push(Boolean(body.is_active));
            iCols.push(`is_active = EXCLUDED.is_active`);
        }
        if (body.password && String(body.password).trim()) {
            const hashed = await hashPassword(String(body.password).trim());
            iInsertCols.push('password', 'failed_login_attempts', 'locked_until');
            iInsertVals.push(hashed, 0, null);
            iCols.push(`password = EXCLUDED.password`, `failed_login_attempts = 0`, `locked_until = NULL`);
        }
        const infoPayload = {
            ...(body.name !== undefined ? { name: body.name?.trim() || null } : {}),
            ...(cleanUpdateEmail !== undefined ? { email: cleanUpdateEmail } : {}),
            ...(body.number !== undefined ? { number: body.number?.trim() || null } : {}),
            ...(body.gender !== undefined ? { gender: body.gender || null } : {}),
            ...(body.blood_group !== undefined ? { blood_group: body.blood_group || null } : {}),
            ...(body.date_of_birth !== undefined ? { date_of_birth: body.date_of_birth || null } : {}),
            ...(body.religion !== undefined ? { religion: body.religion || null } : {}),
            ...(body.info || body.custom_fields || {})
        };
        if (Object.keys(infoPayload).length > 0) {
            iInsertCols.push('data');
            iInsertVals.push(JSON.stringify(infoPayload));
            iCols.push(`data = website_student_info.data || EXCLUDED.data`);
        }
        if (iCols.length > 0) {
            const placeholders = iInsertCols.map((_, idx) => `$${idx + 1}`).join(', ');
            iCols.push(`updated_at = CURRENT_TIMESTAMP`);
            await queryDb(`INSERT INTO website_student_info (${iInsertCols.join(', ')})
         VALUES (${placeholders})
         ON CONFLICT (student_id) DO UPDATE SET
           ${iCols.join(', ')}`, iInsertVals);
        }
        if (body.address) {
            const a = body.address;
            await queryDb(`INSERT INTO website_student_addresses (
            website_id, student_id, data, updated_at
         )
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
            data = website_student_addresses.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [
                website.id,
                studentId,
                JSON.stringify(a)
            ]);
        }
        if (body.guardian) {
            const g = body.guardian;
            await queryDb(`INSERT INTO website_student_guardians (
            website_id, student_id, data, updated_at
         )
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
            data = website_student_guardians.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [
                website.id,
                studentId,
                JSON.stringify(g)
            ]);
        }
        if (body.image_url !== undefined && body.image_url?.trim()) {
            let finalImageUrl = body.image_url.trim();
            let finalImageId: string | null = body.image_id ? String(body.image_id).trim() : null;
            if (finalImageUrl.startsWith('data:image')) {
                const up = await uploadProfilePhoto300x300(finalImageUrl, CLOUDINARY_FOLDERS.website(website.id).images.students);
                finalImageUrl = up.secure_url || up.url;
                finalImageId = up.publicId || up.id || null;
            }
            const oldPics = await queryDb(
                `SELECT image_id FROM website_student_pictures WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE AND image_id IS NOT NULL`,
                [website.id, studentId]
            );
            await queryDb(`UPDATE website_student_pictures SET is_primary = FALSE WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE`, [website.id, studentId]);
            await queryDb(
                `INSERT INTO website_student_pictures (website_id, student_id, image_url, image_id, is_primary)
                 VALUES ($1, $2, $3, $4, TRUE)`,
                [website.id, studentId, finalImageUrl, finalImageId]
            );
            for (const oldRow of oldPics.rows) {
                await cleanupReplacedCloudinaryAsset(oldRow.image_id, finalImageId);
            }
        }
        if (body.signature_url !== undefined && body.signature_url?.trim()) {
            await queryDb(`INSERT INTO website_student_signatures (website_id, student_id, signature_url, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET signature_url = EXCLUDED.signature_url, updated_at = CURRENT_TIMESTAMP`, [website.id, studentId, body.signature_url.trim()]);
        }
        await invalidateAllStudentCaches(website.id);
        if (body.is_active === false) {
            await revokeAllStudentSessions(website.id, studentId).catch(() => {});
        }
        return NextResponse.json({
            success: true,
            message: 'Student record updated successfully.',
        });
    }
    catch (error: any) {
        console.error('Error updating student record:', error);
        if (error?.code === '23505') {
            return NextResponse.json({ success: false, error: 'Registration number already exists in this institution. Student registration must be unique.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: 'Failed to update student record.' }, { status: 500 });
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
        const checkRegistrations = searchParams.get('check_registrations');
        if (checkRegistrations !== null) {
            const candidates = Array.from(
                new Set(
                    checkRegistrations
                        .split(',')
                        .map((r: string) => r.trim().replace(/^REG-?/i, '').toLowerCase())
                        .filter(Boolean)
                )
            );
            if (candidates.length === 0) {
                return NextResponse.json({ success: true, payload: { existing: [] } });
            }
            const dupRes = await queryDb(
                `SELECT registration_no
                 FROM website_students
                 WHERE website_id = $1
                   AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = ANY($2::text[])`,
                [website.id, candidates]
            );
            return NextResponse.json({
                success: true,
                payload: {
                    existing: dupRes.rows.map((r: any) =>
                        String(r.registration_no || '').trim().replace(/^REG-?/i, '')
                    ),
                },
            });
        }
        const id = searchParams.get('id');
        const body = await request.json().catch(() => ({}));
        const studentIds = body.student_ids || (id ? [id] : []);
        if (studentIds.length === 0) {
            return NextResponse.json({ success: false, error: 'Student ID(s) required for deletion.' }, { status: 400 });
        }
        await queryDb(`DELETE FROM website_students
       WHERE website_id = $1 AND id = ANY($2::bigint[])`, [website.id, studentIds]);
        await invalidateAllStudentCaches(website.id);
        return NextResponse.json({
            success: true,
            message: `Successfully deleted ${studentIds.length} student record(s).`,
        });
    }
    catch (error: any) {
        console.error('Error deleting student:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete student record(s).' }, { status: 500 });
    }
}
