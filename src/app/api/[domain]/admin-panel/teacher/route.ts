import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { getTeacherActionPermissions, verifyTeacherAdminAccess, buildTeacherVerificationUrl } from 'src/lib/middleware/teacher-auth';
import { hashPassword } from 'src/lib/middleware/admin';
import { sendEmail, buildStyledEmail } from 'src/lib/database/mailer';
import {
    uploadImage,
    deleteImage,
    uploadProfilePhoto300x300,
    cleanupReplacedCloudinaryAsset,
    CLOUDINARY_FOLDERS,
} from 'src/lib/database/cloudinary';
import { checkInstitutionEmailAvailability, checkInstitutionPhoneAvailability } from 'src/lib/database/emailUniqueness';
import { getWebsiteUrl } from 'src/lib/database/secret';
import { checkTeacherQuota } from 'src/lib/database/usageLimiter';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import {
    fetchTeacherSettingsCache,
    fetchTeachersListCache,
    invalidateAcademicHeadsCache,
    invalidateTeacherAssignCache,
    invalidateTeacherDesignationsCache,
    invalidateTeacherQualificationsCache,
    invalidateTeacherSettingsCache,
    invalidateTeachersCache,
} from 'src/lib/redis/redisClient';

const TEACHER_MODULES = ['teachers', 'teacher-management', 'teacher-list', 'teacher-registration', 'teacher-update', 'teacher-id-card-download'];

async function getCachedTeacherSettings(websiteId: number | string) {
    return fetchTeacherSettingsCache(websiteId, async () => {
        const res = await queryDb(`SELECT * FROM website_teacher_settings WHERE website_id = $1 LIMIT 1`, [websiteId]);
        return {
            settings: res.rows[0] || {
                require_verification: true,
                enable_two_factor: false,
                allow_password_recovery: true,
                max_daily_periods: 6,
                check_in_grace_minutes: 15,
                default_probation_months: 6,
                id_card_prefix: 'FAC-',
            },
            stats: null,
        };
    }).then((d) => d?.settings || { require_verification: true, id_card_prefix: 'FAC-' });
}

async function invalidateTeacherDependents(websiteId: number | string, teacherId?: number | string) {
    await Promise.all([
        invalidateTeachersCache(websiteId),
        invalidateTeacherDesignationsCache(websiteId),
        invalidateTeacherSettingsCache(websiteId),
        invalidateAcademicHeadsCache(websiteId),
        invalidateTeacherAssignCache(websiteId),
        ...(teacherId ? [invalidateTeacherQualificationsCache(websiteId, teacherId)] : []),
    ]);
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'view', TEACHER_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const [academicConfig, settings] = await Promise.all([
            getWebsiteAcademicConfig(website),
            getCachedTeacherSettings(website.id),
        ]);
        const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
        const permissions = getTeacherActionPermissions(auth, TEACHER_MODULES);

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const email = searchParams.get('email');
        const search = searchParams.get('search')?.trim() || '';
        const designationId = searchParams.get('designation_id') || '';
        const departmentId = searchParams.get('department_id') || '';
        const status = searchParams.get('status') || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        if (id || email) {
            let queryStr = `
        SELECT wt.id, wt.website_id, wt.designation_id, wt.name, wt.email, wt.number, COALESCE(wt.phone, wt.number) AS phone,
               wt.emergency_contact, wt.gender, wt.blood_group, wt.date_of_birth, wt.religion,
               wt.address, wt.permanent_address, wt.joining_date, wt.salary, wt.photo_url,
               wt.photo_id, wt.is_active, wt.is_registered, wt.created_at, wt.updated_at,
               wd.title AS designation_title, wd.display_order AS designation_order,
               ts.payroll_id,
               tp.title AS payroll_title,
               tp.grade_code AS payroll_grade_code,
               tp.basic_salary AS payroll_basic_salary,
               (COALESCE(tp.basic_salary, 0) + COALESCE(tp.house_rent, 0) + COALESCE(tp.medical_allowance, 0) + COALESCE(tp.transport_allowance, 0) + COALESCE(tp.other_allowance, 0)) AS payroll_gross_salary,
               ((COALESCE(tp.basic_salary, 0) + COALESCE(tp.house_rent, 0) + COALESCE(tp.medical_allowance, 0) + COALESCE(tp.transport_allowance, 0) + COALESCE(tp.other_allowance, 0)) - 
                (COALESCE(tp.provident_fund, 0) + COALESCE(tp.tax_deduction, 0) + COALESCE(tp.other_deductions, 0))) AS payroll_net_salary
        FROM website_teachers wt
        LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id AND wd.website_id = wt.website_id
        LEFT JOIN website_teacher_salaries ts ON ts.teacher_id = wt.id AND ts.website_id = wt.website_id
        LEFT JOIN website_teacher_payrolls tp ON tp.id = ts.payroll_id AND tp.website_id = wt.website_id
        WHERE wt.website_id = $1
      `;
            const queryParams = [website.id];
            if (id) {
                queryStr += ` AND wt.id = $2`;
                queryParams.push(id);
            }
            else {
                queryStr += ` AND LOWER(wt.email) = LOWER($2)`;
                queryParams.push((email || '').trim());
            }
            const res = await queryDb(queryStr, queryParams);
            if (res.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Teacher not found.' }, { status: 404 });
            }
            const teacher = res.rows[0];
            const [qualRes, subjRes, periodsRes, headRes] = await Promise.all([
                queryDb(`SELECT id, degree, institute, board, passing_year, result, certificate_url, certificate_id, created_at
                         FROM website_teacher_qualifications
                         WHERE website_id = $1 AND teacher_id = $2
                         ORDER BY passing_year DESC NULLS LAST, id DESC`, [website.id, teacher.id]),
                queryDb(`SELECT wta.id, wta.subject_id, wta.class_id, wta.session_id, wta.department_id, wta.section_id, wta.role, wta.is_primary,
                                ws.name AS subject_name, ws.code AS subject_code,
                                wc.name AS class_name,
                                wses.name AS session_name,
                                wdp.name AS department_name,
                                wsec.name AS section_name
                         FROM website_teacher_academics wta
                         LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
                         LEFT JOIN website_classes wc ON wc.id = wta.class_id
                         LEFT JOIN website_sessions wses ON wses.id = wta.session_id
                         LEFT JOIN website_departments wdp ON wdp.id = wta.department_id
                         LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
                         WHERE wta.website_id = $1 AND wta.teacher_id = $2
                         ORDER BY wta.is_primary DESC, ws.name ASC NULLS LAST`, [website.id, teacher.id]),
                queryDb(`SELECT wr.id, wr.period_id, was.class_id, was.session_id, was.department_id, was.section_id, wr.day_id,
                                wr.room_number,
                                wp.name AS period_name, wp.start_time, wp.end_time,
                                wd.name AS day_name,
                                ws.name AS subject_name,
                                wc.name AS class_name,
                                wses.name AS session_name,
                                wdp.name AS department_name,
                                wsec.name AS section_name
                         FROM website_routines wr
                         JOIN website_academic_subject was ON was.id = wr.academic_subject_id
                         JOIN website_subjects ws ON ws.id = was.subject_id
                         JOIN website_periods wp ON wp.id = wr.period_id
                         LEFT JOIN website_days wd ON wd.id = wr.day_id
                         LEFT JOIN website_classes wc ON wc.id = was.class_id
                         LEFT JOIN website_sessions wses ON wses.id = was.session_id
                         LEFT JOIN website_departments wdp ON wdp.id = was.department_id
                         LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                         WHERE wr.website_id = $1 AND (
                           wr.teacher_id = $2 OR (
                             wr.teacher_id IS NULL AND EXISTS (
                               SELECT 1 FROM website_teacher_academics wta
                               WHERE wta.website_id = wr.website_id
                                 AND wta.teacher_id = $2
                                 AND wta.subject_id = was.subject_id
                                 AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                                 AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                                 AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                                 AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                             )
                           )
                         )
                         ORDER BY wd.day_order ASC, wp.start_time ASC`, [website.id, teacher.id]),
                queryDb(`SELECT ah.id, ah.department_id, ah.session_id, ah.class_id, ah.section_id, ah.role, ah.is_active,
                                wd.name AS department_name, ws.name AS session_name, wc.name AS class_name, wsec.name AS section_name
                         FROM website_academic_head ah
                         LEFT JOIN website_departments wd ON wd.id = ah.department_id
                         LEFT JOIN website_sessions ws ON ws.id = ah.session_id
                         LEFT JOIN website_classes wc ON wc.id = ah.class_id
                         LEFT JOIN website_sections wsec ON wsec.id = ah.section_id
                         WHERE ah.website_id = $1 AND ah.teacher_id = $2 AND ah.is_active = TRUE
                         ORDER BY ah.id ASC`, [website.id, teacher.id]),
            ]);
            teacher.qualifications = qualRes.rows;
            teacher.subjects = subjRes.rows;
            teacher.academics = subjRes.rows;
            teacher.class_periods = periodsRes.rows;
            teacher.head_roles = headRes.rows;
            return NextResponse.json({
                success: true,
                teacher,
                academicConfig,
                enabledDimensions,
                settings,
                permissions,
            });
        }

        const cacheKey = JSON.stringify({
            search,
            designationId,
            departmentId: academicConfig.use_department ? departmentId : '',
            status,
            page,
            limit,
            use_department: academicConfig.use_department,
        });

        const listData = await fetchTeachersListCache(website.id, cacheKey, async () => {
            const whereClauses = ['wt.website_id = $1'];
            const params: any[] = [website.id];
            let paramIndex = 2;
            if (search) {
                whereClauses.push(`(wt.name ILIKE $${paramIndex} OR wt.email ILIKE $${paramIndex} OR wt.number ILIKE $${paramIndex})`);
                params.push(`%${search}%`);
                paramIndex++;
            }
            if (designationId && designationId !== 'all') {
                whereClauses.push(`wt.designation_id = $${paramIndex}`);
                params.push(designationId);
                paramIndex++;
            }
            if (academicConfig.use_department && departmentId && departmentId !== 'all') {
                whereClauses.push(`(
                    EXISTS (SELECT 1 FROM website_teacher_academics wta WHERE wta.website_id = wt.website_id AND wta.teacher_id = wt.id AND wta.department_id = $${paramIndex})
                    OR EXISTS (SELECT 1 FROM website_academic_head wah WHERE wah.website_id = wt.website_id AND wah.teacher_id = wt.id AND wah.department_id = $${paramIndex})
                )`);
                params.push(departmentId);
                paramIndex++;
            }
            if (status === 'active') {
                whereClauses.push(`wt.is_active = TRUE`);
            }
            else if (status === 'inactive') {
                whereClauses.push(`wt.is_active = FALSE`);
            }
            const whereStr = whereClauses.join(' AND ');
            const countRes = await queryDb(`SELECT COUNT(*)::int AS count FROM website_teachers wt WHERE ${whereStr}`, params);
            const total = countRes.rows[0]?.count || 0;
            const statsRes = await queryDb(`SELECT
             COUNT(*)::int AS total_teachers,
             COUNT(*) FILTER (WHERE is_active = TRUE)::int AS active_teachers,
             COUNT(*) FILTER (WHERE is_active = FALSE)::int AS inactive_teachers,
             COUNT(DISTINCT designation_id)::int AS total_designations,
             ${academicConfig.use_department
                    ? `(SELECT COUNT(*)::int FROM website_departments WHERE website_id = $1 AND is_active = TRUE)`
                    : `0::int`} AS total_departments
           FROM website_teachers
           WHERE website_id = $1`, [website.id]);
            const stats = statsRes.rows[0] || {
                total_teachers: 0,
                active_teachers: 0,
                inactive_teachers: 0,
                total_designations: 0,
                total_departments: 0,
            };
            const listQuery = `
          SELECT wt.id, wt.website_id, wt.designation_id, wt.name, wt.email, wt.number, COALESCE(wt.phone, wt.number) AS phone,
                 wt.emergency_contact, wt.gender, wt.blood_group, wt.date_of_birth, wt.religion,
                 wt.address, wt.permanent_address, wt.joining_date, wt.salary, wt.photo_url,
                 wt.photo_id, wt.is_active, wt.is_registered, wt.created_at, wt.updated_at,
                 wd.title AS designation_title,
                 (
                   SELECT d.name
                   FROM website_teacher_academics wta
                   JOIN website_departments d ON d.id = wta.department_id
                   WHERE wta.website_id = wt.website_id AND wta.teacher_id = wt.id AND wta.department_id IS NOT NULL
                   ORDER BY wta.is_primary DESC, wta.id ASC
                   LIMIT 1
                 ) AS department_name,
                 ts.payroll_id,
                 tp.title AS payroll_title,
                 tp.grade_code AS payroll_grade_code,
                 tp.basic_salary AS payroll_basic_salary,
                 (SELECT COUNT(*)::int FROM website_teacher_qualifications wtq WHERE wtq.teacher_id = wt.id) AS qualification_count,
                 (SELECT COUNT(*)::int FROM website_teacher_academics wta WHERE wta.teacher_id = wt.id AND wta.subject_id IS NOT NULL) AS subject_count,
                 (SELECT COUNT(*)::int FROM website_teacher_academics wta WHERE wta.teacher_id = wt.id) AS academic_count,
                 (SELECT COUNT(*)::int FROM website_academic_head wah WHERE wah.teacher_id = wt.id AND wah.website_id = wt.website_id AND wah.is_active = TRUE) AS head_count
          FROM website_teachers wt
          LEFT JOIN website_teacher_designation wd ON wd.id = wt.designation_id AND wd.website_id = wt.website_id
          LEFT JOIN website_teacher_salaries ts ON ts.teacher_id = wt.id AND ts.website_id = wt.website_id
          LEFT JOIN website_teacher_payrolls tp ON tp.id = ts.payroll_id AND tp.website_id = wt.website_id
          WHERE ${whereStr}
          ORDER BY wt.is_active DESC, wd.display_order ASC NULLS LAST, wt.name ASC
          LIMIT $${paramIndex} OFFSET $${paramIndex + 1}
        `;
            params.push(limit, offset);
            const listRes = await queryDb(listQuery, params);
            return {
                teachers: listRes.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit) || 1,
                },
                stats,
            };
        });

        return NextResponse.json({
            success: true,
            ...listData,
            academicConfig,
            enabledDimensions,
            settings,
            permissions,
        });
    }
    catch (error: any) {
        console.error('Error fetching teachers list:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch teachers.' }, { status: 500 });
    }
}
async function parseTeacherRequest(request: any) {
    const contentType = request.headers.get('content-type') || '';
    let body: any = {};
    let imageFile = null;
    if (contentType.includes('multipart/form-data') || contentType.includes('form-data')) {
        const formData = await request.formData();
        for (const [key, value] of formData.entries()) {
            if (value && typeof value === 'object' && typeof value.arrayBuffer === 'function') {
                if (key === 'file' || key === 'photo' || key === 'image') {
                    imageFile = value;
                }
            }
            else {
                body[key] = value;
            }
        }
        if (typeof body.qualifications === 'string') {
            try {
                body.qualifications = JSON.parse(body.qualifications);
            }
            catch (e: any) {
                body.qualifications = [];
            }
        }
    }
    else {
        body = await request.json().catch(() => ({}));
    }
    return { body, imageFile };
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'create', ['teacher-registration', 'teacher-list']);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { body, imageFile } = await parseTeacherRequest(request);
        const { name, email, number, emergency_contact = null, gender = 'male', blood_group = null, date_of_birth = null, religion = null, address = null, permanent_address = null, joining_date = null, salary = 0.00, payroll_id = null, designation_id = null, photo_url = null, photo_id = null, password = null, is_active, qualifications = [], } = body;
        const cleanName = (name || '').trim();
        const cleanEmail = (email || '').trim().toLowerCase();
        const cleanNumber = (number || body.phone || '').trim();
        if (!cleanName) {
            return NextResponse.json({ success: false, error: 'Teacher full name is required.' }, { status: 400 });
        }
        if (!cleanEmail) {
            return NextResponse.json({ success: false, error: 'Teacher email address is required.' }, { status: 400 });
        }
        if (!cleanNumber) {
            return NextResponse.json({ success: false, error: 'Teacher contact number is required.' }, { status: 400 });
        }
        if (password && String(password).trim() && String(password).trim().length < 6) {
            return NextResponse.json({ success: false, error: 'Password must be at least 6 characters.' }, { status: 400 });
        }
        const cleanDesignationId = designation_id ? Number(designation_id) : null;
        if (!cleanDesignationId) {
            return NextResponse.json({ success: false, error: 'Teacher designation is required. Every teacher must have an assigned designation.' }, { status: 400 });
        }
        const [emailAvail, phoneAvail, desRes, teacherSettings] = await Promise.all([
            checkInstitutionEmailAvailability(website.id, cleanEmail),
            checkInstitutionPhoneAvailability(website.id, cleanNumber),
            queryDb(`SELECT id, title FROM website_teacher_designation WHERE id = $1 AND website_id = $2 LIMIT 1`, [cleanDesignationId, website.id]),
            getCachedTeacherSettings(website.id),
        ]);
        try {
            await checkTeacherQuota(website.id, 1);
        } catch (quotaErr: any) {
            return NextResponse.json(
                { success: false, error: quotaErr.message, quotaExceeded: true },
                { status: quotaErr.status || 403 }
            );
        }
        if (!emailAvail.available) {
            return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
        }
        if (!phoneAvail.available) {
            return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
        }
        const trimmedEmail = cleanEmail;
        const trimmedNumber = cleanNumber;
        if (desRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Selected designation does not exist in this institution.' }, { status: 400 });
        }
        const verifiedDesignationId = desRes.rows[0].id;
        let finalSalary = Number(salary) || 0.00;
        let selectedPayroll = null;
        const targetPayrollId = payroll_id || body.payrollId || null;
        if (targetPayrollId && String(targetPayrollId).trim() !== '' && String(targetPayrollId) !== '0') {
            const payrollCheck = await queryDb(`SELECT id, title, grade_code, basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                provident_fund, tax_deduction, other_deductions
         FROM website_teacher_payrolls WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(targetPayrollId), website.id]);
            if (payrollCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected payroll scale not found in this institution.' }, { status: 400 });
            }
            selectedPayroll = payrollCheck.rows[0];
            const gross = Number(selectedPayroll.basic_salary) + Number(selectedPayroll.house_rent) + Number(selectedPayroll.medical_allowance) + Number(selectedPayroll.transport_allowance) + Number(selectedPayroll.other_allowance);
            const deductions = Number(selectedPayroll.provident_fund) + Number(selectedPayroll.tax_deduction) + Number(selectedPayroll.other_deductions);
            finalSalary = Math.max(0, gross - deductions);
        }
        const demoPassword = password && String(password).trim()
            ? String(password).trim()
            : `Teacher@${Math.floor(100000 + Math.random() * 900000)}`;
        const hashedPassword = await hashPassword(demoPassword);
        const verificationToken = crypto.randomBytes(32).toString('hex');
        const cleanDateOfBirth = date_of_birth && String(date_of_birth).trim() ? String(date_of_birth).trim() : null;
        const cleanJoiningDate = joining_date && String(joining_date).trim() ? String(joining_date).trim() : null;
        let initialPhotoUrl = photo_url && !String(photo_url).startsWith('blob:') ? String(photo_url).trim() : null;
        let initialPhotoId = photo_id?.trim() || null;
        let uploadedInitialPhotoId: string | null = null;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(
                imageFile,
                CLOUDINARY_FOLDERS.website(website.id).images.teachers
            );
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload teacher profile photo.' }, { status: 500 });
            }
            initialPhotoUrl = uploadRes.secure_url;
            initialPhotoId = uploadRes.publicId || null;
            uploadedInitialPhotoId = initialPhotoId;
        }
        const hasExplicitPassword = Boolean(password && String(password).trim());
        const shouldBeActive = is_active === undefined || is_active === null || is_active === ''
            ? !Boolean(teacherSettings?.require_verification)
            : (is_active === true || is_active === 'true');
        const shouldBeRegistered = !Boolean(teacherSettings?.require_verification) && hasExplicitPassword && shouldBeActive;
        let insertRes;
        try {
            insertRes = await queryDb(`INSERT INTO website_teachers (
         website_id, designation_id, name, email, number, phone, emergency_contact,
         gender, blood_group, date_of_birth, religion, address, permanent_address,
         joining_date, salary, photo_url, photo_id, password, is_active, is_registered,
         failed_login_attempts, locked_until,
         verification_token, verification_token_expires
       ) VALUES (
         $1, $2, $3, $4, $5, $5, $6,
         $7, $8, $9, $10, $11, $12,
         COALESCE($13::date, CURRENT_DATE), $14, $15, $16, $17, $18, $19,
         0, NULL,
         $20, CURRENT_TIMESTAMP + INTERVAL '7 days'
       ) RETURNING *`, [
                website.id,
                verifiedDesignationId,
                name.trim(),
                trimmedEmail,
                trimmedNumber,
                emergency_contact?.trim() || null,
                ['male', 'female', 'other'].includes(gender) ? gender : 'male',
                blood_group?.trim() || null,
                cleanDateOfBirth,
                religion?.trim() || null,
                address?.trim() || null,
                permanent_address?.trim() || null,
                cleanJoiningDate,
                finalSalary,
                initialPhotoUrl,
                initialPhotoId,
                hashedPassword,
                shouldBeActive,
                shouldBeRegistered,
                verificationToken,
            ]);
        } catch (dbErr) {
            if (uploadedInitialPhotoId) {
                await cleanupReplacedCloudinaryAsset(uploadedInitialPhotoId).catch(() => {});
            }
            throw dbErr;
        }
        const createdTeacher = insertRes.rows[0];
        if (selectedPayroll) {
            await queryDb(`INSERT INTO website_teacher_salaries (
           website_id, teacher_id, payroll_id, effective_date, status, remarks
         ) VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), 'active', 'Assigned on teacher registration')
         ON CONFLICT (website_id, teacher_id) DO UPDATE SET
           payroll_id = EXCLUDED.payroll_id,
           effective_date = EXCLUDED.effective_date,
           status = EXCLUDED.status,
           updated_at = CURRENT_TIMESTAMP`, [website.id, createdTeacher.id, selectedPayroll.id, joining_date || null]);
            createdTeacher.payroll_id = selectedPayroll.id;
            createdTeacher.payroll_title = selectedPayroll.title;
            createdTeacher.payroll_grade_code = selectedPayroll.grade_code;
        }
        if (Array.isArray(qualifications) && qualifications.length > 0) {
            for (const q of qualifications) {
                if (q && q.degree && q.institute) {
                    await queryDb(`INSERT INTO website_teacher_qualifications (
               website_id, teacher_id, degree, institute, board, passing_year, result, certificate_url, certificate_id
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [
                        website.id,
                        createdTeacher.id,
                        q.degree.trim(),
                        q.institute.trim(),
                        q.board?.trim() || null,
                        q.passing_year ? parseInt(q.passing_year, 10) : null,
                        q.result?.trim() || null,
                        q.certificate_url?.trim() || null,
                        q.certificate_id?.trim() || null,
                    ]).catch((e: any) => console.error('Error inserting initial qualification:', e));
                }
            }
        }
        const verificationUrl = buildTeacherVerificationUrl(website, verificationToken, request);
        let emailSent = false;
        let emailError = null;
        try {
            const emailHtml = buildStyledEmail({
                title: 'Teacher Account Verification',
                institutionName: website.name,
                bodyHtml: `
                  <p style="margin: 0 0 14px 0;">Dear ${name.trim()},</p>
                  <p style="margin: 0 0 14px 0;">You have been registered as a teacher at ${website.name}.</p>
                  <p style="margin: 0;">Click the verification button below to confirm your account and configure your portal password.</p>
                `,
                actionUrl: verificationUrl,
                actionText: 'Verify Your Account',
                footerNote: 'This verification link is valid for 7 days.',
            });
            await sendEmail({
                to: trimmedEmail,
                toName: name.trim(),
                fromName: website.name || undefined,
                subject: `${website.name} - Verify Your Teacher Account`,
                html: emailHtml,
                text: `Dear ${name.trim()},\n\nYou have been registered as a teacher at ${website.name}.\n\nClick the link below to verify your account and configure your portal password:\n${verificationUrl}\n\nThis verification link is valid for 7 days.`,
                websiteId: website.id,
                recipientType: 'teacher',
                recipientId: createdTeacher.id,
                purpose: 'teacher_verification',
            });
            emailSent = true;
        }
        catch (mailErr: any) {
            emailError = mailErr.message;
            console.warn('[Admin Teacher Create] Verification email dispatch note:', mailErr.message);
        }
        if (createdTeacher) {
            createdTeacher.designation_title = desRes.rows[0]?.title || null;
            delete createdTeacher.password;
            delete createdTeacher.two_factor_code;
            delete createdTeacher.two_factor_expires;
        }
        await invalidateTeacherDependents(website.id, createdTeacher?.id);
        return NextResponse.json({
            success: true,
            teacher: createdTeacher,
            verificationUrl,
            emailSent,
            emailError: emailSent ? null : emailError,
            message: shouldBeActive
                ? (emailSent
                    ? 'Teacher registered and activated successfully. Welcome notification sent to email.'
                    : 'Teacher registered and activated successfully.')
                : (emailSent
                    ? 'Teacher registered with status inactive (pending verification). Verification link dispatched to email.'
                    : 'Teacher registered (inactive pending verification). Verification link generated.'),
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Error registering teacher:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to register teacher.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { body, imageFile } = await parseTeacherRequest(request);
        const { id, name, email, number, emergency_contact, gender, blood_group, date_of_birth, religion, address, permanent_address, joining_date, salary, payroll_id, designation_id, photo_url, photo_id, password, is_active, } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Teacher ID is required for update.' }, { status: 400 });
        }
        const checkRes = await queryDb(`SELECT * FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`, [id, website.id]);
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher not found or access denied.' }, { status: 404 });
        }
        const currentTeacher = checkRes.rows[0];
        const cleanName = name !== undefined ? name.trim() : undefined;
        const cleanEmail = email !== undefined ? email.trim().toLowerCase() : undefined;
        const cleanNumber = number !== undefined || body.phone !== undefined ? (number || body.phone || '').trim() : undefined;
        if (cleanName !== undefined && !cleanName) {
            return NextResponse.json({ success: false, error: 'Teacher name cannot be empty.' }, { status: 400 });
        }
        if (cleanEmail !== undefined && !cleanEmail) {
            return NextResponse.json({ success: false, error: 'Teacher email address cannot be empty.' }, { status: 400 });
        }
        if (cleanNumber !== undefined && !cleanNumber) {
            return NextResponse.json({ success: false, error: 'Teacher contact number cannot be empty.' }, { status: 400 });
        }
        if (cleanEmail) {
            const emailAvail = await checkInstitutionEmailAvailability(website.id, cleanEmail, {
                excludeRole: 'teacher',
                excludeId: id,
            });
            if (!emailAvail.available) {
                return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
            }
        }
        if (cleanNumber) {
            const phoneAvail = await checkInstitutionPhoneAvailability(website.id, cleanNumber, {
                excludeRole: 'teacher',
                excludeId: id,
            });
            if (!phoneAvail.available) {
                return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
            }
        }
        let passwordHash = currentTeacher.password;
        if (password && password.trim()) {
            if (password.trim().length < 6) {
                return NextResponse.json({ success: false, error: 'Password must be at least 6 characters.' }, { status: 400 });
            }
            passwordHash = await hashPassword(password.trim());
        }
        let verifiedDesignationId = currentTeacher.designation_id;
        if (designation_id !== undefined) {
            if (!designation_id ||
                String(designation_id).trim() === '' ||
                String(designation_id) === '0' ||
                String(designation_id) === 'null' ||
                String(designation_id) === 'none') {
                return NextResponse.json({ success: false, error: 'Teacher designation is required. Every teacher must have an assigned designation.' }, { status: 400 });
            }
            const desRes = await queryDb(`SELECT id FROM website_teacher_designation WHERE id = $1 AND website_id = $2 LIMIT 1`, [designation_id, website.id]);
            if (desRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected designation does not exist in this institution.' }, { status: 400 });
            }
            verifiedDesignationId = desRes.rows[0].id;
        }
        const finalEmergencyContact = emergency_contact !== undefined
            ? (emergency_contact?.trim() || null)
            : currentTeacher.emergency_contact;
        const finalBloodGroup = blood_group !== undefined
            ? (blood_group?.trim() || null)
            : currentTeacher.blood_group;
        const finalDateOfBirth = date_of_birth !== undefined
            ? (date_of_birth || null)
            : currentTeacher.date_of_birth;
        const finalReligion = religion !== undefined
            ? (religion?.trim() || null)
            : currentTeacher.religion;
        const finalAddress = address !== undefined
            ? (address?.trim() || null)
            : currentTeacher.address;
        const finalPermanentAddress = permanent_address !== undefined
            ? (permanent_address?.trim() || null)
            : currentTeacher.permanent_address;
        const finalJoiningDate = joining_date !== undefined
            ? (joining_date || null)
            : currentTeacher.joining_date;
        const targetPayrollId = payroll_id !== undefined ? payroll_id : body.payrollId;
        let selectedPayroll = null;
        let computedSalary = undefined;
        if (targetPayrollId !== undefined) {
            if (targetPayrollId &&
                String(targetPayrollId).trim() !== '' &&
                String(targetPayrollId) !== '0' &&
                String(targetPayrollId) !== 'null' &&
                String(targetPayrollId) !== 'none') {
                const payrollCheck = await queryDb(`SELECT id, title, grade_code, basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                  provident_fund, tax_deduction, other_deductions
           FROM website_teacher_payrolls WHERE id = $1 AND website_id = $2 LIMIT 1`, [Number(targetPayrollId), website.id]);
                if (payrollCheck.rows.length > 0) {
                    selectedPayroll = payrollCheck.rows[0];
                    const gross = Number(selectedPayroll.basic_salary) +
                        Number(selectedPayroll.house_rent) +
                        Number(selectedPayroll.medical_allowance) +
                        Number(selectedPayroll.transport_allowance) +
                        Number(selectedPayroll.other_allowance);
                    const deductions = Number(selectedPayroll.provident_fund) +
                        Number(selectedPayroll.tax_deduction) +
                        Number(selectedPayroll.other_deductions);
                    computedSalary = Math.max(0, gross - deductions);
                }
            }
            else {
                computedSalary = 0.00;
            }
        }
        const finalSalaryToUpdate = computedSalary !== undefined
            ? computedSalary
            : salary !== undefined && salary !== null && salary !== ''
                ? Number(salary)
                : null;

        let finalPhotoUrl = currentTeacher.photo_url;
        let finalPhotoId = currentTeacher.photo_id;
        let uploadedReplacementId: string | null = null;
        if (imageFile) {
            const uploadRes = await uploadProfilePhoto300x300(
                imageFile,
                CLOUDINARY_FOLDERS.website(website.id).images.teachers
            );
            if (!uploadRes?.secure_url) {
                return NextResponse.json({ success: false, error: 'Failed to upload replacement teacher photo.' }, { status: 500 });
            }
            finalPhotoUrl = uploadRes.secure_url;
            finalPhotoId = uploadRes.publicId || null;
            uploadedReplacementId = finalPhotoId;
        } else if (photo_url !== undefined) {
            const cleanIncomingPhoto = String(photo_url || '').trim();
            if (!cleanIncomingPhoto) {
                finalPhotoUrl = null;
                finalPhotoId = null;
            } else if (!cleanIncomingPhoto.startsWith('blob:')) {
                finalPhotoUrl = cleanIncomingPhoto;
                if (photo_id !== undefined) {
                    finalPhotoId = photo_id?.trim() || null;
                }
            }
        }

        let updateRes;
        try {
            updateRes = await queryDb(`UPDATE website_teachers
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           number = COALESCE($3, number),
           phone = COALESCE($3, phone),
           emergency_contact = $4,
           gender = COALESCE($5, gender),
           blood_group = $6,
           date_of_birth = $7,
           religion = $8,
           address = $9,
           permanent_address = $10,
           joining_date = COALESCE($11::date, joining_date),
           salary = COALESCE($12, salary),
           designation_id = $13,
           photo_url = $14,
           photo_id = $15,
           password = $16,
           is_active = COALESCE($17, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $18 AND website_id = $19
       RETURNING *`, [
                cleanName || null,
                cleanEmail || null,
                cleanNumber || null,
                finalEmergencyContact,
                gender && ['male', 'female', 'other'].includes(gender) ? gender : null,
                finalBloodGroup,
                finalDateOfBirth,
                finalReligion,
                finalAddress,
                finalPermanentAddress,
                finalJoiningDate,
                finalSalaryToUpdate,
                verifiedDesignationId,
                finalPhotoUrl,
                finalPhotoId,
                passwordHash,
                is_active !== undefined ? (is_active === true || is_active === 'true') : null,
                id,
                website.id,
            ]);
        } catch (dbErr) {
            if (uploadedReplacementId) {
                await cleanupReplacedCloudinaryAsset(uploadedReplacementId).catch(() => {});
            }
            throw dbErr;
        }
        let updatedTeacher = updateRes.rows[0];
        if (currentTeacher.photo_id && currentTeacher.photo_id !== finalPhotoId) {
            await cleanupReplacedCloudinaryAsset(currentTeacher.photo_id, finalPhotoId);
        }
        if (targetPayrollId !== undefined) {
            if (selectedPayroll) {
                await queryDb(`INSERT INTO website_teacher_salaries (
             website_id, teacher_id, payroll_id, effective_date, status, remarks
           ) VALUES ($1, $2, $3, COALESCE($4::date, CURRENT_DATE), 'active', 'Updated from teacher profile')
           ON CONFLICT (website_id, teacher_id) DO UPDATE SET
             payroll_id = EXCLUDED.payroll_id,
             effective_date = COALESCE(EXCLUDED.effective_date, website_teacher_salaries.effective_date),
             status = 'active',
             updated_at = CURRENT_TIMESTAMP`, [website.id, id, selectedPayroll.id, joining_date || null]);
                updatedTeacher.payroll_id = selectedPayroll.id;
                updatedTeacher.payroll_title = selectedPayroll.title;
                updatedTeacher.payroll_grade_code = selectedPayroll.grade_code;
                updatedTeacher.payroll_basic_salary = selectedPayroll.basic_salary;
            }
            else if (!targetPayrollId ||
                String(targetPayrollId) === '0' ||
                String(targetPayrollId) === 'null' ||
                String(targetPayrollId) === 'none') {
                await queryDb(`DELETE FROM website_teacher_salaries WHERE website_id = $1 AND teacher_id = $2`, [website.id, id]);
                updatedTeacher.payroll_id = null;
                updatedTeacher.payroll_title = null;
                updatedTeacher.payroll_grade_code = null;
                updatedTeacher.payroll_basic_salary = null;
            }
        }
        if (updatedTeacher) {
            delete updatedTeacher.password;
            delete updatedTeacher.two_factor_code;
            delete updatedTeacher.two_factor_expires;
        }
        await invalidateTeacherDependents(website.id, id);
        return NextResponse.json({
            success: true,
            teacher: updatedTeacher,
            message: 'Teacher profile updated successfully.',
        });
    }
    catch (error: any) {
        console.error('Error updating teacher:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to update teacher.' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Teacher ID parameter is required.' }, { status: 400 });
        }
        const delRes = await queryDb(`DELETE FROM website_teachers WHERE id = $1 AND website_id = $2 RETURNING id, name, email, photo_id`, [id, website.id]);
        if (delRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher record not found or already deleted.' }, { status: 404 });
        }
        if (delRes.rows[0].photo_id) {
            deleteImage(delRes.rows[0].photo_id).catch(() => { });
        }
        await invalidateTeacherDependents(website.id, id);
        return NextResponse.json({
            success: true,
            message: `Teacher ${delRes.rows[0].name} deleted successfully.`,
        });
    }
    catch (error: any) {
        console.error('Error deleting teacher:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete teacher.' }, { status: 500 });
    }
}
