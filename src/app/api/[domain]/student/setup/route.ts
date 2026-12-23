import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { hashPassword } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { uploadProfilePhoto300x300, cleanupReplacedCloudinaryAsset, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
function maskEmailHint(email: string | null | undefined): string | null {
    if (!email || typeof email !== 'string') return null;
    const parts = email.split('@');
    if (parts.length !== 2) return '***@***';
    const [u, d] = parts;
    return `${u.slice(0, Math.min(2, u.length))}***@${d}`;
}

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const academicConfig = await getWebsiteAcademicConfig(website.id);
        const [deptsRes, classesRes, sectionsRes, sessionsRes, semestersRes] = await Promise.all([
            academicConfig.use_department
                ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                : Promise.resolve({ rows: [] }),
            academicConfig.use_class
                ? queryDb(`SELECT id, name, code, department_id, session_id FROM website_classes WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [website.id]).catch(() => queryDb(`SELECT id, name, code, department_id, session_id FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id]))
                : Promise.resolve({ rows: [] }),
            academicConfig.use_section
                ? queryDb(`SELECT id, name, class_id FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                : Promise.resolve({ rows: [] }),
            academicConfig.use_session
                ? queryDb(`SELECT id, name, is_current FROM website_sessions WHERE website_id = $1 ORDER BY is_current DESC, id DESC`, [website.id]).catch(() => queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [website.id]))
                : Promise.resolve({ rows: [] }),
            academicConfig.use_semester
                ? queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [website.id]).catch(() => queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1 ORDER BY name ASC`, [website.id]))
                : Promise.resolve({ rows: [] }),
        ]);
        const { searchParams } = new URL(request.url);
        const token = searchParams.get('token')?.trim();
        const emailParam = searchParams.get('email')?.trim();
        const regParam = searchParams.get('registration_no')?.trim();
        const studentIdParam = searchParams.get('student_id')?.trim();
        if (!token && !emailParam && !regParam && !studentIdParam) {
            return NextResponse.json({
                success: true,
                payload: {
                    institution_name: website.name || 'Campus Student Portal',
                    academic_config: academicConfig,
                    departments: deptsRes.rows,
                    classes: classesRes.rows,
                    sections: sectionsRes.rows,
                    sessions: sessionsRes.rows,
                    semesters: semestersRes.rows,
                },
            });
        }
        const res = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
              s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
              COALESCE(s.student_type, 'regular') AS student_type,
              COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
              COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
              COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
              s.admission_fee_payment_id,
              ef.invoice_no AS admission_fee_invoice_no,
              ef.currency AS admission_fee_currency,
              i.student_unique_id, COALESCE(i.is_active, FALSE) AS is_active, i.email AS registered_email,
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
              i.verification_token, i.verification_token_expires,
              d.name AS department_name, c.name AS class_name, sec.name AS section_name, ses.name AS session_name, sem.name AS semester_name
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       LEFT JOIN website_departments d ON s.department_id = d.id
       LEFT JOIN website_classes c ON s.class_id = c.id
       LEFT JOIN website_sections sec ON s.section_id = sec.id
       LEFT JOIN website_sessions ses ON s.session_id = ses.id
       LEFT JOIN website_semesters sem ON s.semester_id = sem.id
       LEFT JOIN website_education_fee_payments ef ON ef.id = s.admission_fee_payment_id
       WHERE s.website_id = $1 
         AND (
           ($2::text IS NOT NULL AND (i.verification_token = $2 OR LOWER(TRIM(s.registration_no)) = LOWER(TRIM($2))))
           OR ($3::text IS NOT NULL AND LOWER(TRIM(s.registration_no)) = LOWER(TRIM($3)))
         )
       LIMIT 1`, [website.id, token || null, regParam || null]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Invalid or unrecognized setup identifier. Please check your details.' }, { status: 404 });
        }
        const student = res.rows[0];
        const hasTokenProof = Boolean(token && student.verification_token && token === student.verification_token);
        if (!student.is_completed && student.verification_token_expires && new Date() > new Date(student.verification_token_expires)) {
            return NextResponse.json({ success: false, error: 'This setup link has expired. Please check your registration record again to continue.' }, { status: 410 });
        }
        if (!student.is_completed && student.admission_fee_required && !student.admission_fee_paid) {
            return NextResponse.json({
                success: false,
                admissionFeePending: true,
                error: 'Admission fee payment is required before you can complete your student account setup.',
                payload: {
                    institution_name: website.name || 'Campus Student Portal',
                    academic_config: academicConfig,
                    departments: deptsRes.rows,
                    classes: classesRes.rows,
                    sections: sectionsRes.rows,
                    sessions: sessionsRes.rows,
                    semesters: semestersRes.rows,
                    student: {
                        id: student.id,
                        registration_no: student.registration_no,
                        roll_no: student.roll_no,
                        name: student.name,
                        department_name: student.department_name,
                        class_name: student.class_name,
                        section_name: student.section_name,
                        session_name: student.session_name,
                        semester_name: student.semester_name,
                        student_type: student.student_type,
                        admission_fee_required: true,
                        admission_fee_amount: Number(student.admission_fee_amount || 0),
                        admission_fee_currency: student.admission_fee_currency || 'BDT',
                        admission_fee_paid: false,
                        admission_fee_payment_id: student.admission_fee_payment_id,
                        admission_fee_invoice_no: student.admission_fee_invoice_no || null,
                    },
                    pay_url: '/pay/education-fees',
                },
            }, { status: 402 });
        }
        const [addrRes, guardRes, picRes, sigRes] = hasTokenProof
            ? await Promise.all([
                queryDb(`SELECT * FROM website_student_addresses WHERE student_id = $1 LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_guardians WHERE student_id = $1 LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_pictures WHERE student_id = $1 ORDER BY id DESC LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_signatures WHERE student_id = $1 LIMIT 1`, [student.id]),
            ])
            : [{ rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }];
        const rawEmail = student.registered_email || student.email || null;
        const safeStudent = hasTokenProof
            ? {
                ...student,
                verification_token: undefined,
                email: rawEmail,
              }
            : {
                id: student.id,
                registration_no: student.registration_no,
                roll_no: student.roll_no,
                student_unique_id: student.student_unique_id,
                name: student.name,
                masked_email: maskEmailHint(rawEmail),
                email_pre_registered: Boolean(rawEmail),
                department_name: student.department_name,
                class_name: student.class_name,
                section_name: student.section_name,
                session_name: student.session_name,
                semester_name: student.semester_name,
                student_type: student.student_type,
                is_completed: Boolean(student.is_completed),
                is_verified: Boolean(student.is_verified),
              };
        return NextResponse.json({
            success: true,
            already_completed: Boolean(student.is_completed),
            is_completed: Boolean(student.is_completed),
            payload: {
                institution_name: website.name || 'Campus Student Portal',
                academic_config: academicConfig,
                departments: deptsRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
                student: safeStudent,
                address: hasTokenProof && addrRes.rows[0] ? { ...addrRes.rows[0], ...(addrRes.rows[0].data || {}) } : null,
                guardian: hasTokenProof && guardRes.rows[0] ? { ...guardRes.rows[0], ...(guardRes.rows[0].data || {}) } : null,
                picture: hasTokenProof ? picRes.rows[0] || null : null,
                signature: hasTokenProof ? sigRes.rows[0] || null : null,
            },
        });
    }
    catch (error: any) {
        console.error('Error validating student setup token:', error);
        return NextResponse.json({ success: false, error: 'Failed to process setup request.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    return handleSetupSubmission(request, context);
}
export async function POST(request: any, context: any) {
    return handleSetupSubmission(request, context);
}
async function handleSetupSubmission(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const body = await request.json();
        if (body.action === 'check' || body.step === 0 || body.step === 'check') {
            const academicConfig = await getWebsiteAcademicConfig(website.id);
            const rawReg = String(body.registration_no || '').trim().replace(/^REG-?/i, '');
            if (!rawReg) {
                return NextResponse.json({ success: false, error: 'Registration number is required.' }, { status: 400 });
            }
            const deptLabel = academicConfig.labels?.department || 'Department';
            const sessionLabel = academicConfig.labels?.session || 'Academic Year';
            const semesterLabel = academicConfig.labels?.semester || 'Semester';
            const classLabel = academicConfig.labels?.class || 'Class';
            const sectionLabel = academicConfig.labels?.section || 'Section';
            if (academicConfig.use_department && academicConfig.require_department && !body.department_id) {
                return NextResponse.json({ success: false, error: `${deptLabel} is required.` }, { status: 400 });
            }
            if (academicConfig.use_session && academicConfig.require_session && !body.session_id) {
                return NextResponse.json({ success: false, error: `${sessionLabel} is required.` }, { status: 400 });
            }
            if (academicConfig.use_semester && academicConfig.require_semester && !body.semester_id) {
                return NextResponse.json({ success: false, error: `${semesterLabel} is required.` }, { status: 400 });
            }
            if (academicConfig.use_class && academicConfig.require_class && !body.class_id) {
                return NextResponse.json({ success: false, error: `${classLabel} is required.` }, { status: 400 });
            }
            if (academicConfig.use_section && academicConfig.require_section && !body.section_id) {
                return NextResponse.json({ success: false, error: `${sectionLabel} is required.` }, { status: 400 });
            }
            const conditions = [
                's.website_id = $1',
                'LOWER(TRIM(s.registration_no)) = LOWER(TRIM($2))'
            ];
            const values: any[] = [website.id, rawReg];
            let pIdx = 3;
            if (academicConfig.use_department && body.department_id) {
                conditions.push(`s.department_id = $${pIdx++}`);
                values.push(parseInt(body.department_id, 10));
            }
            if (academicConfig.use_session && body.session_id) {
                conditions.push(`s.session_id = $${pIdx++}`);
                values.push(parseInt(body.session_id, 10));
            }
            if (academicConfig.use_semester && body.semester_id) {
                conditions.push(`s.semester_id = $${pIdx++}`);
                values.push(parseInt(body.semester_id, 10));
            }
            if (academicConfig.use_class && body.class_id) {
                conditions.push(`s.class_id = $${pIdx++}`);
                values.push(parseInt(body.class_id, 10));
            }
            if (academicConfig.use_section && body.section_id) {
                conditions.push(`s.section_id = $${pIdx++}`);
                values.push(parseInt(body.section_id, 10));
            }
            if (body.roll_no?.trim()) {
                conditions.push(`LOWER(TRIM(COALESCE(s.roll_no, ''))) = LOWER(TRIM($${pIdx++}))`);
                values.push(body.roll_no.trim());
            }
            const res = await queryDb(`
        SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
               s.department_id, s.class_id, s.section_id, s.session_id, s.semester_id,
               COALESCE(s.student_type, 'regular') AS student_type,
               COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
               COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
               COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
               s.admission_fee_payment_id,
               ef.invoice_no AS admission_fee_invoice_no,
               ef.currency AS admission_fee_currency,
               d.name AS department_name, c.name AS class_name,
               sec.name AS section_name, ses.name AS session_name, sem.name AS semester_name,
               i.student_unique_id,
               COALESCE(i.name, i.data->>'name') AS name,
               COALESCE(i.email, i.data->>'email') AS email,
               COALESCE(i.number, i.phone, i.data->>'number') AS number,
               COALESCE(i.gender, i.data->>'gender') AS gender,
               COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
               COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
               COALESCE(i.religion, i.data->>'religion') AS religion,
               COALESCE(i.is_active, FALSE) AS is_active,
               COALESCE(i.is_registered, FALSE) AS is_registered,
               COALESCE(i.is_verified, FALSE) AS is_verified,
               COALESCE(i.verification_status, 'pending_setup') AS verification_status
        FROM website_students s
        LEFT JOIN website_student_info i ON s.id = i.student_id
        LEFT JOIN website_departments d ON s.department_id = d.id
        LEFT JOIN website_classes c ON s.class_id = c.id
        LEFT JOIN website_sections sec ON s.section_id = sec.id
        LEFT JOIN website_sessions ses ON s.session_id = ses.id
        LEFT JOIN website_semesters sem ON s.semester_id = sem.id
        LEFT JOIN website_education_fee_payments ef ON ef.id = s.admission_fee_payment_id
        WHERE ${conditions.join(' AND ')}
        LIMIT 1
      `, values);
            if (res.rows.length === 0) {
                return NextResponse.json({
                    success: false,
                    error: 'No matching student record found. Please check your registration number and selected academic details.'
                }, { status: 404 });
            }
            const student = res.rows[0];
            if (!student.is_completed && student.admission_fee_required && !student.admission_fee_paid) {
                return NextResponse.json({
                    success: false,
                    admissionFeePending: true,
                    error: 'Admission fee payment is required before you can complete your student account setup.',
                    payload: {
                        student: {
                            id: student.id,
                            registration_no: student.registration_no,
                            roll_no: student.roll_no,
                            name: student.name,
                            department_name: student.department_name,
                            class_name: student.class_name,
                            section_name: student.section_name,
                            session_name: student.session_name,
                            semester_name: student.semester_name,
                            student_type: student.student_type,
                            admission_fee_required: true,
                            admission_fee_amount: Number(student.admission_fee_amount || 0),
                            admission_fee_currency: student.admission_fee_currency || 'BDT',
                            admission_fee_paid: false,
                            admission_fee_payment_id: student.admission_fee_payment_id,
                            admission_fee_invoice_no: student.admission_fee_invoice_no || null,
                        },
                        pay_url: '/pay/education-fees',
                    },
                }, { status: 402 });
            }
            if (student.is_completed) {
                return NextResponse.json({
                    success: true,
                    already_completed: true,
                    is_completed: true,
                    message: 'Your student account setup is already completed. Please log in with your credentials.',
                    payload: {
                        student: {
                            id: student.id,
                            registration_no: student.registration_no,
                            roll_no: student.roll_no,
                            department_name: student.department_name,
                            class_name: student.class_name,
                            section_name: student.section_name,
                            session_name: student.session_name,
                            is_completed: true,
                        },
                    },
                });
            }
            return NextResponse.json({
                success: true,
                already_completed: false,
                is_completed: false,
                message: 'Student enrollment verified! Please verify your email and complete your account setup.',
                payload: {
                    setup_token: student.registration_no,
                    student: {
                        id: student.id,
                        registration_no: student.registration_no,
                        roll_no: student.roll_no,
                        student_unique_id: student.student_unique_id,
                        name: student.name,
                        masked_email: maskEmailHint(student.registered_email || student.email),
                        email_pre_registered: Boolean(student.registered_email || student.email),
                        department_id: student.department_id,
                        department_name: student.department_name,
                        class_id: student.class_id,
                        class_name: student.class_name,
                        section_id: student.section_id,
                        section_name: student.section_name,
                        session_id: student.session_id,
                        session_name: student.session_name,
                        semester_id: student.semester_id,
                        semester_name: student.semester_name,
                        student_type: student.student_type,
                        is_completed: false,
                    },
                    address: null,
                    guardian: null,
                    picture: null,
                    signature: null,
                },
            });
        }
        const { token, student_id, registration_no, password, name, email, number, gender, blood_group, date_of_birth, religion, present_address, permanent_address, city, district, upazila, postal_code, country = 'Bangladesh', father_name, father_phone, father_nid, father_occupation, mother_name, mother_phone, mother_nid, mother_occupation, guardian_name, guardian_relation, guardian_phone, guardian_email, guardian_address, image_url, signature_url, } = body;
        const cleanToken = token?.trim() || null;
        const cleanRegNo = registration_no?.trim() || null;
        const parsedStudentId = student_id ? parseInt(String(student_id), 10) : null;
        if (!cleanToken && !cleanRegNo && !parsedStudentId) {
            return NextResponse.json({ success: false, error: 'Student identifier or setup token is required.' }, { status: 400 });
        }
        if (!email?.trim()) {
            return NextResponse.json({ success: false, error: 'Email address is required.' }, { status: 400 });
        }
        const studentCheck = await queryDb(`SELECT s.id, s.registration_no, s.is_completed,
              COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
              COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
              i.student_unique_id,
              i.email AS registered_student_email, i.two_factor_code,
              i.data->>'email' AS info_email, COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.is_verified, FALSE) AS is_verified, i.verification_token, i.verification_token_expires
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       WHERE s.website_id = $1 
         AND (
           ($2::bigint IS NOT NULL AND s.id = $2)
           OR ($3::text IS NOT NULL AND (i.verification_token = $3 OR LOWER(TRIM(s.registration_no)) = LOWER(TRIM($3)) OR LOWER(TRIM(COALESCE(i.email, i.data->>'email'))) = LOWER(TRIM($3))))
           OR ($4::text IS NOT NULL AND LOWER(TRIM(s.registration_no)) = LOWER(TRIM($4)))
         )
       LIMIT 1`, [website.id, parsedStudentId || null, cleanToken, cleanRegNo]);
        if (studentCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Invalid or unrecognized setup identifier.' }, { status: 400 });
        }
        const student = studentCheck.rows[0];
        if (student.admission_fee_required && !student.admission_fee_paid) {
            return NextResponse.json({
                success: false,
                admissionFeePending: true,
                error: 'Admission fee payment is required before completing your student account setup.',
            }, { status: 402 });
        }
        if (student.is_completed) {
            return NextResponse.json({
                success: false,
                already_completed: true,
                error: 'Your student account setup is already completed. Please proceed to login.'
            }, { status: 403 });
        }
        const inputEmail = email.trim().toLowerCase();
        const existingEmail = (student.registered_student_email || student.info_email || '').trim().toLowerCase();
        if (existingEmail && existingEmail !== inputEmail) {
            return NextResponse.json({
                success: false,
                error: 'Submitted email does not match your pre-registered student email address.'
            }, { status: 403 });
        }
        const hasValidSetupToken = Boolean(cleanToken && student.verification_token && cleanToken === student.verification_token && (!student.verification_token_expires || new Date() <= new Date(student.verification_token_expires)));
        let isEmailVerified = Boolean(student.is_verified) && (hasValidSetupToken || Boolean(existingEmail && existingEmail === inputEmail));
        if (!isEmailVerified) {
            const verRecord = await queryDb(`SELECT id FROM website_email_verifications
         WHERE website_id = $1 AND LOWER(email) = $2 AND purpose = 'student_setup' AND is_verified = TRUE
         LIMIT 1`, [website.id, inputEmail]);
            if (verRecord.rows.length > 0 && (hasValidSetupToken || !existingEmail || existingEmail === inputEmail)) {
                isEmailVerified = true;
            }
        }
        if (!isEmailVerified) {
            return NextResponse.json({
                success: false,
                error: 'Institutional email verification is required. Please verify the OTP code sent to your email before continuing.'
            }, { status: 403 });
        }
        const studentUniqueId = student.student_unique_id || `STU-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        if (body.step === 2 || body.step === 'password') {
            if (!password || password.length < 6) {
                return NextResponse.json({ success: false, error: 'Password is required and must be at least 6 characters long.' }, { status: 400 });
            }
            const hashedPassword = await hashPassword(password);
            await queryDb(`INSERT INTO website_student_info (
            website_id, student_id, student_unique_id, email, password,
            is_registered, is_verified, verification_status, data, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, TRUE, TRUE, 'verified', $6, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
            student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
            email = COALESCE(EXCLUDED.email, website_student_info.email),
            password = EXCLUDED.password,
            is_registered = TRUE,
            is_verified = TRUE,
            verification_status = 'verified',
            data = website_student_info.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, studentUniqueId, inputEmail, hashedPassword, JSON.stringify({ email: inputEmail })]);
            return NextResponse.json({
                success: true,
                message: 'Password set up successfully! Proceed to enter personal details.',
                step: 2,
                student_id: student.id,
            });
        }
        if (body.step === 3 || body.step === 'personal') {
            if (!name?.trim()) {
                return NextResponse.json({ success: false, error: 'Student full name is required.' }, { status: 400 });
            }
            const cleanNum = number?.trim() || null;
            const personalData = {
                name: name.trim(),
                number: cleanNum,
                gender: gender || 'Male',
                blood_group: blood_group || null,
                date_of_birth: date_of_birth || null,
                religion: religion || null,
            };
            await queryDb(`INSERT INTO website_student_info (
            website_id, student_id, student_unique_id, name, number, phone,
            gender, blood_group, date_of_birth, religion, data, updated_at
         )
         VALUES ($1, $2, $3, $4, $5, $5, $6, $7, $8, $9, $10, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
            student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
            name = COALESCE(EXCLUDED.name, website_student_info.name),
            number = COALESCE(EXCLUDED.number, website_student_info.number),
            phone = COALESCE(EXCLUDED.phone, website_student_info.phone),
            gender = COALESCE(EXCLUDED.gender, website_student_info.gender),
            blood_group = COALESCE(EXCLUDED.blood_group, website_student_info.blood_group),
            date_of_birth = COALESCE(EXCLUDED.date_of_birth, website_student_info.date_of_birth),
            religion = COALESCE(EXCLUDED.religion, website_student_info.religion),
            data = website_student_info.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [
                website.id,
                student.id,
                studentUniqueId,
                personalData.name,
                personalData.number,
                personalData.gender,
                personalData.blood_group,
                personalData.date_of_birth,
                personalData.religion,
                JSON.stringify(personalData),
            ]);
            return NextResponse.json({
                success: true,
                message: 'Personal information saved successfully! Proceed to enter guardian information.',
                step: 3,
            });
        }
        if (body.step === 4 || body.step === 'guardian') {
            const guardianPayload = {
                father_name: father_name?.trim() || null,
                father_phone: father_phone?.trim() || null,
                father_nid: father_nid?.trim() || null,
                father_occupation: father_occupation?.trim() || null,
                mother_name: mother_name?.trim() || null,
                mother_phone: mother_phone?.trim() || null,
                mother_nid: mother_nid?.trim() || null,
                mother_occupation: mother_occupation?.trim() || null,
                guardian_name: guardian_name?.trim() || father_name?.trim() || null,
                guardian_relation: guardian_relation?.trim() || 'Father',
                guardian_phone: guardian_phone?.trim() || father_phone?.trim() || null,
                guardian_email: guardian_email?.trim() || null,
                guardian_address: guardian_address?.trim() || null,
            };
            await queryDb(`INSERT INTO website_student_guardians (
            website_id, student_id, data, updated_at
         )
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
            data = website_student_guardians.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, JSON.stringify(guardianPayload)]);
            return NextResponse.json({
                success: true,
                message: 'Guardian information saved successfully! Proceed to enter address information.',
                step: 4,
            });
        }
        let hashedPassword = null;
        if (password && password.length >= 6) {
            hashedPassword = await hashPassword(password);
        }
        const [currentInfoRes, currentGuardRes, currentAddrRes] = await Promise.all([
            queryDb(`SELECT data FROM website_student_info WHERE student_id = $1 AND website_id = $2`, [student.id, website.id]),
            queryDb(`SELECT data FROM website_student_guardians WHERE student_id = $1 AND website_id = $2`, [student.id, website.id]),
            queryDb(`SELECT data FROM website_student_addresses WHERE student_id = $1 AND website_id = $2`, [student.id, website.id]),
        ]);
        const existingStudentData = currentInfoRes.rows[0]?.data || {};
        const existingGuardianData = currentGuardRes.rows[0]?.data || {};
        const existingAddressData = currentAddrRes.rows[0]?.data || {};
        const finalInfo = {
            ...existingStudentData,
            name: name?.trim() || existingStudentData.name || null,
            email: inputEmail,
            number: number || existingStudentData.number || null,
            gender: gender || existingStudentData.gender || null,
            blood_group: blood_group || existingStudentData.blood_group || null,
            date_of_birth: date_of_birth || existingStudentData.date_of_birth || null,
            religion: religion || existingStudentData.religion || null,
        };
        const addressPayload = {
            ...existingAddressData,
            present_address: present_address?.trim() || existingAddressData.present_address || null,
            permanent_address: permanent_address?.trim() || present_address?.trim() || existingAddressData.permanent_address || null,
            city: city?.trim() || existingAddressData.city || null,
            district: district?.trim() || existingAddressData.district || null,
            upazila: upazila?.trim() || existingAddressData.upazila || null,
            postal_code: postal_code?.trim() || existingAddressData.postal_code || null,
            country: country?.trim() || existingAddressData.country || 'Bangladesh',
        };
        const finalGuardian = {
            ...existingGuardianData,
            father_name: father_name?.trim() || existingGuardianData.father_name || null,
            father_phone: father_phone?.trim() || existingGuardianData.father_phone || null,
            father_nid: father_nid?.trim() || existingGuardianData.father_nid || null,
            father_occupation: father_occupation?.trim() || existingGuardianData.father_occupation || null,
            mother_name: mother_name?.trim() || existingGuardianData.mother_name || null,
            mother_phone: mother_phone?.trim() || existingGuardianData.mother_phone || null,
            mother_nid: mother_nid?.trim() || existingGuardianData.mother_nid || null,
            mother_occupation: mother_occupation?.trim() || existingGuardianData.mother_occupation || null,
            guardian_name: guardian_name?.trim() || father_name?.trim() || existingGuardianData.guardian_name || null,
            guardian_relation: guardian_relation?.trim() || existingGuardianData.guardian_relation || 'Father',
            guardian_phone: guardian_phone?.trim() || father_phone?.trim() || existingGuardianData.guardian_phone || null,
            guardian_email: guardian_email?.trim() || existingGuardianData.guardian_email || null,
            guardian_address: guardian_address?.trim() || existingGuardianData.guardian_address || null,
        };
        await queryDb(`INSERT INTO website_student_info (
          website_id, student_id, student_unique_id, name, email, phone, number,
          gender, blood_group, date_of_birth, religion, password,
          is_active, is_registered, is_verified, verification_status,
          verified_at, verification_notes, data, updated_at
       )
       VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11, TRUE, TRUE, TRUE, 'verified', CURRENT_TIMESTAMP, 'Verified via institutional email mailer OTP', $12, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id)
       DO UPDATE SET
          student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
          name = COALESCE(EXCLUDED.name, website_student_info.name),
          email = EXCLUDED.email,
          phone = COALESCE(EXCLUDED.phone, website_student_info.phone),
          number = COALESCE(EXCLUDED.number, website_student_info.number),
          gender = COALESCE(EXCLUDED.gender, website_student_info.gender),
          blood_group = COALESCE(EXCLUDED.blood_group, website_student_info.blood_group),
          date_of_birth = COALESCE(EXCLUDED.date_of_birth, website_student_info.date_of_birth),
          religion = COALESCE(EXCLUDED.religion, website_student_info.religion),
          password = COALESCE(EXCLUDED.password, website_student_info.password),
          is_active = TRUE,
          is_registered = TRUE,
          is_verified = TRUE,
          verification_status = 'verified',
          verified_at = COALESCE(website_student_info.verified_at, CURRENT_TIMESTAMP),
          data = website_student_info.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP`, [
            website.id,
            student.id,
            studentUniqueId,
            finalInfo.name,
            inputEmail,
            finalInfo.number,
            finalInfo.gender,
            finalInfo.blood_group,
            finalInfo.date_of_birth,
            finalInfo.religion,
            hashedPassword,
            JSON.stringify(finalInfo),
        ]);
        await queryDb(`UPDATE website_students
       SET is_completed = TRUE,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2`, [student.id, website.id]);
        await queryDb(`INSERT INTO website_student_addresses (
          website_id, student_id, data, updated_at
       )
       VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id)
       DO UPDATE SET
          data = website_student_addresses.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, JSON.stringify(addressPayload)]);
        if (father_name || mother_name || guardian_name) {
            await queryDb(`INSERT INTO website_student_guardians (
            website_id, student_id, data, updated_at
         )
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET
            data = website_student_guardians.data || EXCLUDED.data,
            updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, JSON.stringify(finalGuardian)]);
        }
        if (image_url?.trim()) {
            let finalUrl = image_url.trim();
            let finalId: string | null = null;
            if (finalUrl.startsWith('data:image')) {
                const up = await uploadProfilePhoto300x300(finalUrl, CLOUDINARY_FOLDERS.website(website.id).images.students);
                finalUrl = up.secure_url || up.url;
                finalId = up.publicId || up.id || null;
            }
            const oldPics = await queryDb(
                `SELECT image_id FROM website_student_pictures WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE AND image_id IS NOT NULL`,
                [website.id, student.id]
            );
            await queryDb(`UPDATE website_student_pictures SET is_primary = FALSE WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE`, [website.id, student.id]);
            await queryDb(
                `INSERT INTO website_student_pictures (website_id, student_id, image_url, image_id, is_primary)
                 VALUES ($1, $2, $3, $4, TRUE)`,
                [website.id, student.id, finalUrl, finalId]
            );
            for (const oldRow of oldPics.rows) {
                await cleanupReplacedCloudinaryAsset(oldRow.image_id, finalId);
            }
        }
        if (signature_url?.trim()) {
            await queryDb(`INSERT INTO website_student_signatures (website_id, student_id, signature_url, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id)
         DO UPDATE SET signature_url = EXCLUDED.signature_url, updated_at = CURRENT_TIMESTAMP`, [website.id, student.id, signature_url.trim()]);
        }
        return NextResponse.json({
            success: true,
            message: 'Account setup completed successfully! Your student account is now verified and active. You can log in directly to your student portal.',
            payload: {
                student_id: student.id,
                is_completed: true,
                verification_status: 'verified',
                is_active: true,
                requires_admin_verification: false,
            },
        });
    }
    catch (error: any) {
        console.error('Error submitting student setup:', error);
        return NextResponse.json({ success: false, error: 'Internal server error while saving setup details.' }, { status: 500 });
    }
}
