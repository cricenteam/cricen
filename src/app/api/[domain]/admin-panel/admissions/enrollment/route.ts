import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { queryDb } from 'src/lib/database/db';
import {
    getAdmissionActionPermissions,
    resolveAdminActorId,
    verifyAdmissionAdminAccess,
} from 'src/lib/middleware/admission-auth';
import { hashPassword } from 'src/lib/middleware/students';
import { checkInstitutionEmailAvailability } from 'src/lib/database/emailUniqueness';
import { getWebsiteHeadcountUsageAndLimits } from 'src/lib/database/usageLimiter';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';
import { buildStudentSetupUrl } from 'src/lib/student/urls';
import {
    fetchAdmissionApplicantsCache,
    invalidateAdmissionsCache,
    invalidateStudentExitsCache,
    invalidateStudentFilterMetadataCache,
    invalidateStudentIdsCache,
    invalidateStudentsCache,
    invalidateStudentVerifyCache,
} from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const { searchParams } = new URL(request.url);
        const circularId = searchParams.get('circular_id') || searchParams.get('admission_id');
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const permissions = getAdmissionActionPermissions(auth);

        const cacheKey = `enrollment:${circularId || 'all'}:${academicConfig.use_department ? 1 : 0}${academicConfig.use_session ? 1 : 0}${academicConfig.use_semester ? 1 : 0}${academicConfig.use_class ? 1 : 0}${academicConfig.use_section ? 1 : 0}`;
        const payload = await fetchAdmissionApplicantsCache(websiteId, cacheKey, async () => {
            const candidateParams: any[] = [websiteId];
            let circularFilterSql = '';
            if (circularId) {
                circularFilterSql = ` AND a.admission_id = $2`;
                candidateParams.push(parseInt(circularId, 10));
            }

            const [candidatesRes, enrolledRes, departmentsRes, classesRes, sessionsRes, semestersRes, sectionsRes] = await Promise.all([
                queryDb(`
      SELECT a.*,
             adm.title AS circular_title,
             adm.department_id AS circular_department_id,
             adm.class_id AS circular_class_id,
             adm.session_id AS circular_session_id,
             adm.semester_id AS circular_semester_id,
             d.name AS department_name,
             c.name AS class_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             inf.data AS info_data,
             grd.data AS guardian_data,
             addr.data AS address_data,
             grd.data->>'father_name' AS father_name,
             grd.data->>'father_phone' AS father_phone,
             grd.data->>'mother_name' AS mother_name,
             grd.data->>'guardian_name' AS guardian_name,
             grd.data->>'guardian_phone' AS guardian_phone,
             addr.data->>'present_address' AS present_address,
             addr.data->>'permanent_address' AS permanent_address,
             img.photo_url, img.signature_url
      FROM website_admission_applicants a
      JOIN website_admissions adm ON adm.id = a.admission_id
      LEFT JOIN website_departments d ON d.id = adm.department_id
      LEFT JOIN website_classes c ON c.id = adm.class_id
      LEFT JOIN website_sessions ses ON ses.id = adm.session_id
      LEFT JOIN website_semesters sem ON sem.id = adm.semester_id
      LEFT JOIN website_admission_applicant_info inf ON inf.applicant_id = a.id
      LEFT JOIN website_admission_applicant_guardians grd ON grd.applicant_id = a.id
      LEFT JOIN website_admission_applicant_addresses addr ON addr.applicant_id = a.id
      LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
      WHERE a.website_id = $1 AND a.status IN ('selected', 'accepted')${circularFilterSql}
      ORDER BY a.merit_position ASC NULLS LAST, a.created_at ASC
    `, candidateParams),
                queryDb(`
      SELECT a.id, a.application_no, a.applicant_name, a.email, a.phone,
             a.enrolled_at, a.enrolled_student_id,
             s.registration_no, s.roll_no AS student_roll_no,
             d.name AS department_name,
             c.name AS class_name,
             ses.name AS session_name,
             sem.name AS semester_name
      FROM website_admission_applicants a
      JOIN website_students s ON s.id = a.enrolled_student_id
      LEFT JOIN website_departments d ON d.id = s.department_id
      LEFT JOIN website_classes c ON c.id = s.class_id
      LEFT JOIN website_sessions ses ON ses.id = s.session_id
      LEFT JOIN website_semesters sem ON sem.id = s.semester_id
      WHERE a.website_id = $1 AND a.status = 'enrolled'
      ORDER BY a.enrolled_at DESC LIMIT 20
    `, [websiteId]),
                academicConfig.use_department
                    ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_class
                    ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_session
                    ? queryDb(`SELECT id, name, status, (status = 'active') AS is_current FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_semester
                    ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_section
                    ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
            ]);

            const enrichedCandidates = candidatesRes.rows.map((row: any) => ({
                ...row,
                ...(row.info_data || {}),
                ...(row.guardian_data || {}),
                ...(row.address_data || {}),
                roll_no: row.exam_roll || row.info_data?.roll_no || null,
                merit_rank: row.merit_position ?? null,
                merit_score: row.score ?? 0
            }));
            return {
                candidates: enrichedCandidates,
                ready_candidates: enrichedCandidates,
                recently_enrolled: enrolledRes.rows,
                departments: departmentsRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
            };
        });
        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            academicConfig,
            permissions,
            ...payload,
        });
    }
    catch (error: any) {
        console.error('Error in GET /admin/panel/admissions/enrollment:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const {
            applicant_id,
            applicant_ids,
            circular_id,
            admission_id,
            admit_count,
            department_id,
            class_id,
            section_id,
            session_id,
            semester_id,
            roll_no,
            registration_no,
            student_type = 'regular',
            assign_admission_fee = false,
            admission_fee_amount = 0,
            admission_fee_title = 'Student Admission Fee',
            admission_fee_currency,
            due_date = null,
        } = body;

        const targetCircularId = circular_id || admission_id;
        let targetApplicantIds: number[] = [];
        if (Array.isArray(applicant_ids) && applicant_ids.length > 0) {
            targetApplicantIds = applicant_ids.map((x: any) => parseInt(x, 10)).filter((n: number) => !Number.isNaN(n) && n > 0);
        } else if (applicant_id) {
            const parsed = parseInt(applicant_id, 10);
            if (!Number.isNaN(parsed) && parsed > 0) targetApplicantIds = [parsed];
        } else if (targetCircularId && Number(admit_count) > 0) {
            const pickLimit = Math.min(500, Math.max(1, parseInt(admit_count, 10)));
            const pickRes = await queryDb(
                `SELECT id FROM website_admission_applicants
                 WHERE website_id = $1 AND admission_id = $2 AND status IN ('selected', 'accepted')
                 ORDER BY merit_position ASC NULLS LAST, score DESC NULLS LAST, created_at ASC
                 LIMIT $3`,
                [auth.website.id, parseInt(targetCircularId, 10), pickLimit]
            );
            targetApplicantIds = pickRes.rows.map((r: any) => Number(r.id));
        }

        if (targetApplicantIds.length === 0) {
            return NextResponse.json({ success: false, error: 'Select at least one applicant or specify a circular and admission count.' }, { status: 400 });
        }

        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const deptLabel = academicConfig.labels?.department || 'Department';
        const sessionLabel = academicConfig.labels?.session || 'Academic Year';
        const semesterLabel = academicConfig.labels?.semester || 'Semester';
        const classLabel = academicConfig.labels?.class || 'Class';
        const sectionLabel = academicConfig.labels?.section || 'Section';
        const normalizedStudentType = String(student_type || 'regular').toLowerCase() === 'irregular' ? 'irregular' : 'regular';
        const feeRequired = Boolean(assign_admission_fee) && Number(admission_fee_amount) > 0;
        const parsedAdmFee = feeRequired ? Number(admission_fee_amount) : 0;
        const adminId = resolveAdminActorId(auth);
        const year = new Date().getFullYear();

        const headcountLimits = await getWebsiteHeadcountUsageAndLimits(auth.website.id);
        if (headcountLimits.studentsRemaining <= 0) {
            return NextResponse.json(
                {
                    success: false,
                    quotaExceeded: true,
                    error: `Students limit reached (${headcountLimits.activeStudents}/${headcountLimits.maxStudents} active under "${headcountLimits.packageName}" plan). Please upgrade your package to enroll more students.`,
                },
                { status: 403 }
            );
        }

        const enrolledStudents: any[] = [];
        const skippedErrors: Array<{ applicant_id: number; error: string }> = [];
        let lastSetupUrl = '';

        for (let idx = 0; idx < targetApplicantIds.length; idx++) {
            const appId = targetApplicantIds[idx];
            if (headcountLimits.activeStudents + enrolledStudents.length >= headcountLimits.maxStudents) {
                skippedErrors.push({
                    applicant_id: appId,
                    error: `Student quota limit (${headcountLimits.maxStudents}) reached under "${headcountLimits.packageName}" package.`,
                });
                continue;
            }
            const appRes = await queryDb(`
              SELECT a.*,
                     adm.class_id AS circular_class_id, adm.session_id AS circular_session_id,
                     adm.semester_id AS circular_semester_id, adm.department_id AS circular_department_id
              FROM website_admission_applicants a
              JOIN website_admissions adm ON adm.id = a.admission_id
              WHERE a.id = $1 AND a.website_id = $2
            `, [appId, auth.website.id]);
            if (appRes.rows.length === 0) {
                skippedErrors.push({ applicant_id: appId, error: 'Applicant record not found.' });
                continue;
            }
            const candidate = appRes.rows[0];
            if (candidate.status === 'enrolled') {
                skippedErrors.push({ applicant_id: appId, error: `Already enrolled (Student ID #${candidate.enrolled_student_id}).` });
                continue;
            }
            if (candidate.status !== 'selected' && candidate.status !== 'accepted') {
                skippedErrors.push({ applicant_id: appId, error: `Current status '${candidate.status}' is not selected.` });
                continue;
            }

            const finalDeptId = academicConfig.use_department
                ? (department_id ? parseInt(department_id, 10) : (candidate.circular_department_id || null))
                : null;
            const finalClassId = academicConfig.use_class
                ? (class_id ? parseInt(class_id, 10) : (candidate.circular_class_id || null))
                : null;
            const finalSessionId = academicConfig.use_session
                ? (session_id ? parseInt(session_id, 10) : (candidate.circular_session_id || null))
                : null;
            const finalSemesterId = academicConfig.use_semester
                ? (semester_id ? parseInt(semester_id, 10) : (candidate.circular_semester_id || null))
                : null;
            const finalSectionId = academicConfig.use_section && section_id ? parseInt(section_id, 10) : null;

            if (academicConfig.use_department && academicConfig.require_department && !finalDeptId) {
                return NextResponse.json({ success: false, error: `${deptLabel} is required for enrollment.` }, { status: 400 });
            }
            if (academicConfig.use_session && academicConfig.require_session && !finalSessionId) {
                return NextResponse.json({ success: false, error: `${sessionLabel} is required for enrollment.` }, { status: 400 });
            }
            if (academicConfig.use_semester && academicConfig.require_semester && !finalSemesterId) {
                return NextResponse.json({ success: false, error: `${semesterLabel} is required for enrollment.` }, { status: 400 });
            }
            if (academicConfig.use_class && academicConfig.require_class && !finalClassId) {
                return NextResponse.json({ success: false, error: `${classLabel} is required for enrollment.` }, { status: 400 });
            }
            if (academicConfig.use_section && academicConfig.require_section && !finalSectionId) {
                return NextResponse.json({ success: false, error: `${sectionLabel} is required for enrollment.` }, { status: 400 });
            }

            const cleanReg = targetApplicantIds.length === 1 && registration_no?.trim()
                ? registration_no.trim().replace(/^REG-?/i, '')
                : '';
            const finalRegNo = cleanReg || `${year}-${String(appId).padStart(4, '0')}`;
            const studentUniqueId = `STU-${Date.now().toString().slice(-6)}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
            const finalRoll = (targetApplicantIds.length === 1 && roll_no?.trim()) ? roll_no.trim() : (candidate.exam_roll || String(candidate.merit_position || appId));

            const regCheck = await queryDb(`
              SELECT id FROM website_students
              WHERE website_id = $1
                AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2))
            `, [auth.website.id, finalRegNo]);
            if (regCheck.rows.length > 0) {
                skippedErrors.push({ applicant_id: appId, error: `Registration number '${finalRegNo}' is already taken.` });
                continue;
            }

            const candidateEmail = candidate.email ? candidate.email.toLowerCase().trim() : null;
            if (candidateEmail) {
                const emailAvail = await checkInstitutionEmailAvailability(auth.website.id, candidateEmail, {
                    excludeRole: 'applicant',
                    excludeId: appId
                });
                if (!emailAvail.available) {
                    skippedErrors.push({ applicant_id: appId, error: emailAvail.message || 'Email conflict' });
                    continue;
                }
            }

            const setupToken = crypto.randomBytes(32).toString('hex');
            const setupTokenExpires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
            const enrollResult = await queryDb(`SELECT fn_enroll_admission_applicant($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12) AS new_student_id`, [
                auth.website.id,
                appId,
                finalSessionId,
                finalClassId,
                finalSectionId,
                finalDeptId,
                finalRoll,
                finalRegNo,
                studentUniqueId,
                setupToken,
                setupTokenExpires,
                adminId
            ]);
            const newStudentId = enrollResult.rows[0]?.new_student_id;
            if (!newStudentId) {
                skippedErrors.push({ applicant_id: appId, error: 'Enrollment procedure did not return a student ID.' });
                continue;
            }

            let feePaymentId: number | null = null;
            let invoiceNo: string | null = null;
            const currencyCode = String(admission_fee_currency || auth.website.currency || 'BDT').toUpperCase();

            if (feeRequired && parsedAdmFee > 0) {
                invoiceNo = `INV-STADM-${year}-${newStudentId}`;
                const feeIns = await queryDb(
                    `INSERT INTO website_education_fee_payments (
                       website_id, student_id, department_id, class_id, section_id, session_id, semester_id,
                       invoice_no, title, fee_type, amount, paid_amount, due_date, payment_status, currency, notes
                     ) VALUES (
                       $1, $2, $3, $4, $5, $6, $7,
                       $8, $9, 'admission', $10, 0, $11, 'unpaid', $12, $13
                     ) RETURNING id`,
                    [
                        auth.website.id,
                        newStudentId,
                        finalDeptId,
                        finalClassId,
                        finalSectionId,
                        finalSessionId,
                        finalSemesterId,
                        invoiceNo,
                        admission_fee_title || 'Student Admission Fee',
                        parsedAdmFee,
                        due_date || null,
                        currencyCode,
                        `Appointed during admission enrollment for application #${candidate.application_no}`
                    ]
                );
                feePaymentId = feeIns.rows[0]?.id || null;
            }

            await queryDb(
                `UPDATE website_students
                 SET semester_id = COALESCE($1, semester_id),
                     student_type = $2,
                     admission_fee_required = $3,
                     admission_fee_amount = $4,
                     admission_fee_paid = $5,
                     admission_fee_payment_id = $6,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $7 AND website_id = $8`,
                [
                    finalSemesterId,
                    normalizedStudentType,
                    feeRequired,
                    parsedAdmFee,
                    false,
                    feePaymentId,
                    newStudentId,
                    auth.website.id
                ]
            );

            const instName = auth.website.name || 'Campus Student Portal';
            const setupUrl = candidateEmail ? buildStudentSetupUrl(auth.website, setupToken, request, candidateEmail) : '';
            lastSetupUrl = setupUrl;

            const smsText = feeRequired
                ? `Congratulations ${candidate.applicant_name}! Admitted to ${instName}. Reg No: ${finalRegNo}. Please pay Admission Fee (${currencyCode} ${parsedAdmFee}, Invoice ${invoiceNo}) on Pay/Applicant Portal to activate your Student account.`
                : `Congratulations ${candidate.applicant_name}! Admitted to ${instName}. Reg No: ${finalRegNo}, ID: ${studentUniqueId}. Complete your student account setup online.`;

            const emailParagraphs = [
                `Congratulations! Your admission application (<strong>#${candidate.application_no}</strong>) has been finalized and you have been admitted to <strong>${instName}</strong>.`,
                `<div style="margin: 12px 0; padding: 14px 18px; background-color: #f1f5f9; border-left: 4px solid #2457E8; border-radius: 4px; font-size: 13px; color: #1e293b;">
                  <div style="margin-bottom: 6px;"><strong>Registration No:</strong> <code style="font-family: monospace; font-size: 14px; font-weight: 700;">${finalRegNo}</code></div>
                  <div style="margin-bottom: 6px;"><strong>Student Unique ID:</strong> <code style="font-family: monospace; font-size: 13px;">${studentUniqueId}</code></div>
                  ${finalRoll ? `<div style="margin-bottom: 6px;"><strong>Roll No:</strong> ${finalRoll}</div>` : ''}
                  <div><strong>Student Category:</strong> ${normalizedStudentType.toUpperCase()}</div>
                </div>`,
                feeRequired
                    ? `<strong>Admission Fee Required:</strong> An admission fee of <strong>${currencyCode} ${parsedAdmFee}</strong> (Invoice: <code>${invoiceNo}</code>) has been appointed. Your student account setup will unlock immediately after settling this fee.`
                    : `No post-enrollment admission fee is pending. You can proceed directly to set up your password and sign in to your Student Portal.`,
            ];

            const enrollmentSteps = feeRequired
                ? [
                    `Pay your Admission Fee (${currencyCode} ${parsedAdmFee}, Invoice: ${invoiceNo}) via the Payment Page or Campus Counter.`,
                    `Open the Student Account Setup page with your Registration No (${finalRegNo}) to choose your password.`,
                    'Log in to the Student Portal once setup is complete.',
                ]
                : [
                    `Open the Student Account Setup page using the button below with your Registration No (${finalRegNo}).`,
                    'Create your password to verify your email and activate your Student Portal account.',
                    'Log in to access your class schedule, notices, and digital ID card.',
                ];

            await notifyRecipientWithSmsFallback({
                websiteId: auth.website.id,
                websiteName: instName,
                phone: candidate.phone || null,
                email: candidateEmail,
                recipientName: candidate.applicant_name || 'Student',
                recipientType: 'student',
                recipientId: newStudentId,
                purpose: 'admission_enrollment',
                smsMessage: smsText,
                emailSubject: `Admission Confirmed & Portal Instructions - ${instName}`,
                emailParagraphs,
                steps: enrollmentSteps,
                expiryText: 'Setup token valid for 7 days',
                actionUrl: setupUrl || undefined,
                actionText: feeRequired ? 'Open Student Setup' : 'Complete Student Account Setup',
            }).catch((e: any) => console.warn('Enrollment notify warning:', e?.message));

            enrolledStudents.push({
                id: newStudentId,
                applicant_id: appId,
                name: candidate.applicant_name,
                registration_no: finalRegNo,
                roll_no: finalRoll,
                email: candidateEmail,
                student_unique_id: studentUniqueId,
                student_type: normalizedStudentType,
                admission_fee_required: feeRequired,
                admission_fee_amount: parsedAdmFee,
                invoice_no: invoiceNo,
            });
        }

        if (enrolledStudents.length === 0) {
            return NextResponse.json({
                success: false,
                error: skippedErrors[0]?.error || 'No candidates could be enrolled.',
                skipped: skippedErrors,
            }, { status: 400 });
        }

        await Promise.all([
            invalidateAdmissionsCache(auth.website.id),
            invalidateStudentsCache(auth.website.id),
            invalidateStudentVerifyCache(auth.website.id),
            invalidateStudentFilterMetadataCache(auth.website.id),
            invalidateStudentIdsCache(auth.website.id),
            invalidateStudentExitsCache(auth.website.id),
        ]).catch(() => {});

        return NextResponse.json({
            success: true,
            message:
                enrolledStudents.length === 1
                    ? `Candidate '${enrolledStudents[0].name}' admitted & enrolled${feeRequired ? ` with ${admission_fee_currency || 'BDT'} ${parsedAdmFee} admission fee.` : ' successfully!'}`
                    : `Successfully admitted & enrolled ${enrolledStudents.length} students${skippedErrors.length > 0 ? ` (${skippedErrors.length} skipped)` : ''}.`,
            setup_url: lastSetupUrl,
            student: enrolledStudents[0],
            enrolled_students: enrolledStudents,
            enrolled_count: enrolledStudents.length,
            skipped: skippedErrors,
        });
    }
    catch (error: any) {
        console.error('Error in POST /admin/panel/admissions/enrollment:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
