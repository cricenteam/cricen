import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import { withTenantTransaction } from '@/lib/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { hashPassword } from 'src/lib/middleware/students';
import { validateSubmissionPayload } from '@/lib/form-criteria-engine';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const token = searchParams.get('token')?.trim();
        const email = searchParams.get('email')?.trim();
        const registrationNo = searchParams.get('registration_no')?.trim();
        const studentId = searchParams.get('student_id')?.trim();
        if (!token && !registrationNo) {
            return NextResponse.json({
                success: false,
                error: 'Setup verification token or registration_no is required.'
            }, { status: 400 });
        }
        const studentRes = await queryDb(`
      SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
             s.class_id, s.section_id, s.session_id, s.department_id, s.semester_id,
             COALESCE(s.student_type, 'regular') AS student_type,
             COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
             COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
             COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
             s.admission_fee_payment_id,
             ef.invoice_no AS admission_fee_invoice_no,
             i.student_unique_id,
             COALESCE(i.name, i.data->>'name') AS name,
             COALESCE(i.email, i.data->>'email') AS email,
             COALESCE(i.phone, i.number, i.data->>'phone') AS phone,
             COALESCE(i.number, i.phone, i.data->>'number') AS number,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
             COALESCE(i.religion, i.data->>'religion') AS religion,
             COALESCE(i.is_active, FALSE) AS is_active,
             COALESCE(i.is_verified, FALSE) AS is_verified,
             i.verification_token_expires,
             i.data AS info_data,
             i.admission_snapshot,
             COALESCE(i.verification_status, 'pending_setup') AS verification_status,
             COALESCE(i.is_registered, FALSE) AS is_registered,
             i.verification_token,
             c.name AS class_name, sec.name AS section_name, ses.name AS session_name,
             d.name AS department_name, sem.name AS semester_name
      FROM website_students s
      LEFT JOIN website_student_info i ON i.student_id = s.id
      LEFT JOIN website_classes c ON s.class_id = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON s.session_id = ses.id
      LEFT JOIN website_departments d ON s.department_id = d.id
      LEFT JOIN website_semesters sem ON s.semester_id = sem.id
      LEFT JOIN website_education_fee_payments ef ON ef.id = s.admission_fee_payment_id
      WHERE s.website_id = $1
        AND (
          ($2::text IS NOT NULL AND i.verification_token = $2) OR
          ($3::text IS NOT NULL AND (LOWER(TRIM(s.registration_no)) = LOWER(TRIM($3)) OR s.roll_no = $3 OR i.student_unique_id = $3))
        )
      LIMIT 1
    `, [
            website.id,
            token || null,
            registrationNo || null
        ]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        const hasTokenProof = Boolean(token && student.verification_token && token === student.verification_token && (!student.verification_token_expires || new Date() <= new Date(student.verification_token_expires)));
        const [addrRes, guardRes, picRes, sigRes] = hasTokenProof
            ? await Promise.all([
                queryDb(`SELECT * FROM website_student_addresses WHERE student_id = $1 LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_guardians WHERE student_id = $1 LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_pictures WHERE student_id = $1 ORDER BY id DESC LIMIT 1`, [student.id]),
                queryDb(`SELECT * FROM website_student_signatures WHERE student_id = $1 LIMIT 1`, [student.id])
            ])
            : [{ rows: [] }, { rows: [] }, { rows: [] }, { rows: [] }];
        const maskEm = (em: string | null) => {
            if (!em || !em.includes('@')) return null;
            const [u, dom] = em.split('@');
            return `${u.slice(0, Math.min(2, u.length))}***@${dom}`;
        };
        return NextResponse.json({
            success: true,
            already_completed: Boolean(student.is_completed),
            is_completed: Boolean(student.is_completed),
            payload: {
                student: {
                    id: student.id,
                    registration_no: student.registration_no,
                    roll_no: student.roll_no,
                    student_unique_id: student.student_unique_id,
                    is_completed: Boolean(student.is_completed),
                    name: student.name,
                    email: hasTokenProof ? student.email : null,
                    masked_email: maskEm(student.email),
                    phone: hasTokenProof ? (student.phone || student.number) : null,
                    gender: hasTokenProof ? student.gender : null,
                    blood_group: hasTokenProof ? student.blood_group : null,
                    date_of_birth: hasTokenProof ? student.date_of_birth : null,
                    religion: hasTokenProof ? student.religion : null,
                    class_name: student.class_name,
                    section_name: student.section_name,
                    session_name: student.session_name,
                    department_name: student.department_name,
                    semester_name: student.semester_name,
                    student_type: student.student_type,
                    is_active: student.is_active,
                    is_verified: student.is_verified,
                    is_registered: student.is_registered,
                    verification_status: student.verification_status
                },
                info_data: hasTokenProof ? (student.info_data || {}) : {},
                admission_snapshot: hasTokenProof ? (student.admission_snapshot || {}) : {},
                address: hasTokenProof && addrRes.rows[0] ? { ...addrRes.rows[0], ...(addrRes.rows[0].data || {}) } : null,
                guardian: hasTokenProof && guardRes.rows[0] ? { ...guardRes.rows[0], ...(guardRes.rows[0].data || {}) } : null,
                picture: hasTokenProof ? (picRes.rows[0] || null) : null,
                signature: hasTokenProof ? (sigRes.rows[0] || null) : null
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching student setup context:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const body = await request.json().catch(() => ({}));
        const { action, email, code, registration_no, token, student_id, password, custom_fields = {}, info = {}, guardians = {}, addresses = {}, name, number, gender, blood_group, date_of_birth, religion } = body;
        const cleanEmail = email?.trim()?.toLowerCase() || null;
        const cleanRegNo = registration_no?.trim() || null;
        const cleanToken = token?.trim() || null;
        const targetStudentId = student_id ? parseInt(student_id, 10) : null;
        const studentRes = await queryDb(`
      SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.is_completed,
             COALESCE(s.admission_fee_required, FALSE) AS admission_fee_required,
             COALESCE(s.admission_fee_amount, 0) AS admission_fee_amount,
             COALESCE(s.admission_fee_paid, FALSE) AS admission_fee_paid,
             s.admission_fee_payment_id,
             ef.invoice_no AS admission_fee_invoice_no,
             i.student_unique_id,
             COALESCE(i.email, i.data->>'email') AS email,
             COALESCE(i.phone, i.number) AS phone, i.number,
             COALESCE(i.name, i.data->>'name') AS name,
             i.gender, i.date_of_birth,
             i.two_factor_code, i.two_factor_expires, i.verification_token,
             i.verification_token_expires,
             COALESCE(i.is_active, FALSE) AS is_active,
             COALESCE(i.is_verified, FALSE) AS is_verified,
             i.data AS info_data, i.admission_snapshot
      FROM website_students s
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_education_fee_payments ef ON ef.id = s.admission_fee_payment_id
      WHERE s.website_id = $1
        AND (
          ($2::bigint IS NOT NULL AND s.id = $2) OR
          ($3::text IS NOT NULL AND i.verification_token = $3) OR
          ($4::text IS NOT NULL AND (LOWER(TRIM(s.registration_no)) = LOWER(TRIM($4)) OR s.roll_no = $4 OR i.student_unique_id = $4)) OR
          ($5::text IS NOT NULL AND LOWER(TRIM(COALESCE(i.email, i.data->>'email'))) = $5)
        )
      LIMIT 1
    `, [website.id, targetStudentId, cleanToken, cleanRegNo, cleanEmail]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        if (student.admission_fee_required && !student.admission_fee_paid) {
            return NextResponse.json({
                success: false,
                admissionFeePending: true,
                invoice_no: student.admission_fee_invoice_no || null,
                amount: Number(student.admission_fee_amount || 0),
                error: 'Admission fee payment is required before verifying and completing student setup.',
            }, { status: 402 });
        }
        if (student.is_completed) {
            return NextResponse.json({
                success: false,
                already_completed: true,
                error: 'Student account setup is already completed. Please log in.'
            }, { status: 403 });
        }
        if (action === 'finalize' || body.finalize === true || password || Object.keys(custom_fields).length > 0 || Object.keys(info).length > 0) {
            const existingStuEmail = (student.email || '').trim().toLowerCase();
            const targetVerifyEmail = cleanEmail || existingStuEmail;
            if (existingStuEmail && cleanEmail && existingStuEmail !== cleanEmail) {
                return NextResponse.json({ success: false, error: 'Submitted email does not match registered student email.' }, { status: 403 });
            }
            const hasValidSetupToken = Boolean(cleanToken && student.verification_token && cleanToken === student.verification_token && (!student.verification_token_expires || new Date() <= new Date(student.verification_token_expires)));
            let isProofValid = Boolean(student.is_verified) && (hasValidSetupToken || Boolean(existingStuEmail && existingStuEmail === targetVerifyEmail));
            if (!isProofValid && code?.trim()) {
                const finalizeCode = String(code).trim();
                if (student.two_factor_code && student.two_factor_code === finalizeCode && (!student.two_factor_expires || new Date() <= new Date(student.two_factor_expires))) {
                    isProofValid = true;
                } else if (targetVerifyEmail) {
                    const otpRes = await queryDb(
                        `SELECT id FROM website_email_verifications
                         WHERE website_id = $1 AND LOWER(email) = $2 AND purpose = 'student_setup' AND otp_code = $3
                           AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
                         ORDER BY id DESC LIMIT 1`,
                        [website.id, targetVerifyEmail, finalizeCode]
                    );
                    if (otpRes.rows.length > 0) isProofValid = true;
                }
            }
            if (!isProofValid && hasValidSetupToken && targetVerifyEmail) {
                const verCheck = await queryDb(
                    `SELECT id FROM website_email_verifications
                     WHERE website_id = $1 AND LOWER(email) = $2 AND purpose = 'student_setup' AND is_verified = TRUE
                     ORDER BY id DESC LIMIT 1`,
                    [website.id, targetVerifyEmail]
                );
                if (verCheck.rows.length > 0) isProofValid = true;
            }
            if (!isProofValid) {
                return NextResponse.json({
                    success: false,
                    error: 'Email verification is required before completing account setup.'
                }, { status: 403 });
            }
            return await withTenantTransaction(website.id, async (client: any) => {
                const infoRes = await client.query(`SELECT data, admission_snapshot, student_unique_id FROM website_student_info WHERE student_id = $1 AND website_id = $2`, [student.id, website.id]);
                const existingData = infoRes.rows[0]?.data || {};
                const studentUniqueId = infoRes.rows[0]?.student_unique_id || student.student_unique_id || `STU-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
                const submittedInfo = {
                    ...existingData,
                    ...(info && typeof info === 'object' ? info : {}),
                    ...(custom_fields && typeof custom_fields === 'object' ? custom_fields : {}),
                    ...(name ? { name: name.trim() } : {}),
                    ...(number ? { number: number.trim() } : {}),
                    ...(gender ? { gender } : {}),
                    ...(blood_group ? { blood_group } : {}),
                    ...(date_of_birth ? { date_of_birth } : {}),
                    ...(religion ? { religion } : {})
                };
                const resolvedEmail = cleanEmail || student.email || submittedInfo.email || null;
                const resolvedName = submittedInfo.name || student.name || null;
                const resolvedNumber = submittedInfo.number || student.phone || student.number || null;
                const resolvedGender = submittedInfo.gender || student.gender || null;
                const resolvedDob = submittedInfo.date_of_birth || student.date_of_birth || null;
                const mergedPayload = {
                    core: {
                        date_of_birth: resolvedDob,
                        gender: resolvedGender,
                        name: resolvedName,
                        email: resolvedEmail
                    },
                    info: submittedInfo,
                    guardians: { ...(guardians || {}), ...(body.guardian_data || {}) },
                    addresses: { ...(addresses || {}), ...(body.address_data || {}) }
                };
                const validation = await validateSubmissionPayload({
                    clientOrPool: client,
                    websiteId: website.id,
                    studentId: student.id,
                    mode: 'student',
                    payload: mergedPayload
                });
                if (!validation.valid) {
                    const valError: any = new Error(validation.errors[0] || 'Onboarding requirements not met.');
                    valError.isValidationError = true;
                    valError.errors = validation.errors;
                    throw valError;
                }
                let hashedPassword = null;
                if (password) {
                    if (String(password).length < 6) {
                        const passErr: any = new Error('Password must be at least 6 characters long.');
                        passErr.isValidationError = true;
                        passErr.errors = ['Password must be at least 6 characters long.'];
                        throw passErr;
                    }
                    hashedPassword = await hashPassword(String(password).trim());
                }
                await client.query(`
          INSERT INTO website_student_info (
            website_id, student_id, student_unique_id, name, email, phone, number,
            gender, blood_group, date_of_birth, religion, password,
            is_active, is_registered, is_verified, verification_status, verified_at,
            data, updated_at
          ) VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9, $10, $11, TRUE, TRUE, TRUE, 'verified', CURRENT_TIMESTAMP, $12, CURRENT_TIMESTAMP)
          ON CONFLICT (student_id) DO UPDATE SET
            student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
            name = COALESCE(EXCLUDED.name, website_student_info.name),
            email = COALESCE(EXCLUDED.email, website_student_info.email),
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
            updated_at = CURRENT_TIMESTAMP
        `, [
                    website.id,
                    student.id,
                    studentUniqueId,
                    resolvedName,
                    resolvedEmail,
                    resolvedNumber,
                    resolvedGender,
                    submittedInfo.blood_group || null,
                    resolvedDob,
                    submittedInfo.religion || null,
                    hashedPassword,
                    JSON.stringify(submittedInfo),
                ]);
                await client.query(`
          UPDATE website_students
          SET is_completed = TRUE,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $1 AND website_id = $2
        `, [student.id, website.id]);
                if (Object.keys(mergedPayload.guardians).length > 0) {
                    await client.query(`
            INSERT INTO website_student_guardians (website_id, student_id, data, updated_at)
            VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
            ON CONFLICT (student_id) DO UPDATE SET
              data = website_student_guardians.data || EXCLUDED.data,
              updated_at = CURRENT_TIMESTAMP
          `, [website.id, student.id, JSON.stringify(mergedPayload.guardians)]);
                }
                if (Object.keys(mergedPayload.addresses).length > 0) {
                    await client.query(`
            INSERT INTO website_student_addresses (website_id, student_id, data, updated_at)
            VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
            ON CONFLICT (student_id) DO UPDATE SET
              data = website_student_addresses.data || EXCLUDED.data,
              updated_at = CURRENT_TIMESTAMP
          `, [website.id, student.id, JSON.stringify(mergedPayload.addresses)]);
                }
                return NextResponse.json({
                    success: true,
                    message: 'Student account setup completed successfully. You can now log in.',
                    student_id: student.id,
                    is_completed: true,
                    verification_status: 'verified'
                });
            });
        }
        if (!code?.trim()) {
            return NextResponse.json({ success: false, error: '6-digit verification code is required.' }, { status: 400 });
        }
        const cleanCode = code.trim();
        let isCodeValid = false;
        if (student.two_factor_code && student.two_factor_code === cleanCode) {
            if (!student.two_factor_expires || new Date() <= new Date(student.two_factor_expires)) {
                isCodeValid = true;
            }
        }
        if (!isCodeValid && cleanEmail) {
            const verCheck = await queryDb(`
        SELECT id FROM website_email_verifications
        WHERE website_id = $1 AND LOWER(email) = $2 AND otp_code = $3 AND (expires_at IS NULL OR expires_at > CURRENT_TIMESTAMP)
        ORDER BY id DESC LIMIT 1
      `, [website.id, cleanEmail, cleanCode]);
            if (verCheck.rows.length > 0) {
                isCodeValid = true;
            }
        }
        if (!isCodeValid) {
            return NextResponse.json({
                success: false,
                error: 'Invalid or expired verification code. Please check your email and try again.'
            }, { status: 400 });
        }
        if (cleanEmail) {
            await queryDb(`
          UPDATE website_email_verifications
          SET is_verified = TRUE
          WHERE website_id = $1 AND LOWER(email) = $2 AND otp_code = $3
        `, [website.id, cleanEmail, cleanCode]).catch(() => { });
        }
        const generatedUniqueId = student.student_unique_id || `STU-${Date.now().toString(36).toUpperCase()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
        const setupToken = student.verification_token || crypto.randomBytes(24).toString('hex');
        await queryDb(`
      INSERT INTO website_student_info (
        website_id, student_id, student_unique_id, email, is_verified, two_factor_code, two_factor_expires,
        verification_token, verification_token_expires, updated_at
      ) VALUES ($1, $2, $3, $4, TRUE, NULL, NULL, $5, CURRENT_TIMESTAMP + INTERVAL '7 days', CURRENT_TIMESTAMP)
      ON CONFLICT (student_id) DO UPDATE SET
        student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
        email = COALESCE(website_student_info.email, EXCLUDED.email),
        is_verified = TRUE,
        two_factor_code = NULL,
        two_factor_expires = NULL,
        verification_token = COALESCE(website_student_info.verification_token, EXCLUDED.verification_token),
        verification_token_expires = COALESCE(website_student_info.verification_token_expires, EXCLUDED.verification_token_expires),
        updated_at = CURRENT_TIMESTAMP
    `, [website.id, student.id, generatedUniqueId, cleanEmail || student.email, setupToken]);
        return NextResponse.json({
            success: true,
            message: 'Email address verified successfully! You may now complete your student onboarding profile.',
            payload: {
                verified: true,
                setup_token: setupToken,
                student: {
                    id: student.id,
                    registration_no: student.registration_no,
                    roll_no: student.roll_no,
                    student_unique_id: generatedUniqueId,
                    email: cleanEmail || student.email,
                    name: student.name
                },
                info_data: student.info_data || {},
                admission_snapshot: student.admission_snapshot || {}
            }
        });
    }
    catch (error: any) {
        if (error.isValidationError) {
            return NextResponse.json({
                success: false,
                error: error.message,
                errors: error.errors || [error.message],
                validation_errors: error.errors || [error.message]
            }, { status: 422 });
        }
        console.error('Error in student setup verify-code:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
