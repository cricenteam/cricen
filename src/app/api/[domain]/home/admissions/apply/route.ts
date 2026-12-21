import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { withTenantTransaction } from '@/lib/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { checkInstitutionEmailAvailability } from 'src/lib/database/emailUniqueness';
import { validateSubmissionPayload } from '@/lib/form-criteria-engine';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { authenticateApplicant, requireApplicant } from 'src/lib/middleware/applicant';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const admissionId = searchParams.get('admission_id');
        let sql = `
      SELECT a.*, c.name AS class_name, s.name AS session_name,
             d.name AS department_name,
             af.fee_title, af.amount AS fee_amount, af.currency AS fee_currency, af.late_fee,
             ex.exam_date AS admission_exam_date, ex.admit_publish_date AS admission_admit_publish_date,
             ex.venue AS exam_venue, ex.instructions AS exam_instructions
      FROM website_admissions a
      LEFT JOIN website_classes c ON c.id = a.class_id
      LEFT JOIN website_sessions s ON s.id = a.session_id
      LEFT JOIN website_departments d ON d.id = a.department_id
      LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
      LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
      WHERE a.website_id = $1 AND a.is_published = TRUE AND a.status IN ('open', 'upcoming')
    `;
        const params = [website.id];
        if (admissionId) {
            sql += ` AND a.id = $2`;
            params.push(parseInt(admissionId, 10));
        }
        sql += ` ORDER BY a.created_at DESC`;
        const res = await queryDb(sql, params);
        const examSubjectsRes = await queryDb(`
      SELECT id, admission_id, admission_exam_id, title, mark, time
      FROM website_admission_exam_subjects
      WHERE website_id = $1
      ORDER BY id ASC
    `, [website.id]);
        const subjectsByAdmission: any = {};
        for (const sub of examSubjectsRes.rows) {
            if (!subjectsByAdmission[sub.admission_id]) {
                subjectsByAdmission[sub.admission_id] = [];
            }
            subjectsByAdmission[sub.admission_id].push(sub);
        }
        const circularsWithSubjects = res.rows.map((circ: any) => {
            const activeSnapshot = Array.isArray(circ.form_schema_snapshot) && circ.form_schema_snapshot.length > 0
                ? circ.form_schema_snapshot
                : [];
            return {
                ...circ,
                form_schema_snapshot: activeSnapshot,
                criteria_rules: circ.criteria_rules || {
                    age: { enabled: false, min_years: null, max_years: null, as_of_date: null },
                    rules: { all: [] }
                },
                exam_subjects: subjectsByAdmission[circ.id] || []
            };
        });
        return NextResponse.json({
            success: true,
            circulars: circularsWithSubjects,
            circular: circularsWithSubjects[0] || null
        });
    }
    catch (error: any) {
        console.error('Error in GET /admissions/apply:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await requireApplicant(request, context);
        if (auth.error || !auth.applicant) {
            return NextResponse.json({
                success: false,
                auth_required: true,
                error: 'Applicant registration and sign-in are required before submitting an admission application.',
                login_url: '/auth/applicant',
                register_url: '/auth/applicant?mode=register',
            }, { status: 401 });
        }
        if (!auth.applicant.email_verified) {
            return NextResponse.json({
                success: false,
                verification_required: true,
                error: 'Please verify your applicant email address before submitting an application.',
            }, { status: 403 });
        }
        const website = auth.website;
        const body = await request.json().catch(() => ({}));
        const { admission_id, circular_id, applicant_name, phone, gender = 'Male', date_of_birth, father_name, father_phone, father_occupation, mother_name, mother_phone, mother_occupation, guardian_name, guardian_phone, guardian_relation, address, present_address, permanent_address, last_class, last_class_grade, last_institution, previous_school, previous_gpa } = body;
        const targetAdmId = admission_id || circular_id;
        if (!targetAdmId) {
            return NextResponse.json({ success: false, error: 'Please select an admission circular target.' }, { status: 400 });
        }
        const admId = parseInt(targetAdmId, 10);
        const circRes = await queryDb(`
      SELECT a.*, af.amount AS fee_amount, af.currency AS fee_currency
      FROM website_admissions a
      LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
      WHERE a.id = $1 AND a.website_id = $2
    `, [admId, website.id]);
        if (circRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        const circular = circRes.rows[0];
        if (!circular.is_published || String(circular.status || '').toLowerCase() !== 'open') {
            return NextResponse.json({ success: false, error: 'This admission circular is not currently open for applications.' }, { status: 400 });
        }
        const nowMs = Date.now();
        if (circular.start_date && new Date(circular.start_date).getTime() > nowMs) {
            return NextResponse.json({ success: false, error: 'Admission application window has not opened yet.' }, { status: 400 });
        }
        if (circular.end_date) {
            const endDt = new Date(circular.end_date);
            endDt.setHours(23, 59, 59, 999);
            if (endDt.getTime() < nowMs) {
                return NextResponse.json({ success: false, error: 'Admission application deadline has closed.' }, { status: 400 });
            }
        }
        const candidateName = (applicant_name || body.name || auth.applicant.name || '').trim();
        if (!candidateName) {
            return NextResponse.json({ success: false, error: 'Applicant candidate name is required.' }, { status: 400 });
        }
        const cleanEmail = String(auth.applicant.email || '').toLowerCase().trim();
        const candidatePhone = String(phone || auth.applicant.phone || '').trim();
        if (!candidatePhone) {
            return NextResponse.json({ success: false, error: 'Contact phone number is required.' }, { status: 400 });
        }
        const existingAppCheck = await queryDb(`
      SELECT id, application_no, status FROM website_admission_applicants
      WHERE website_id = $1 AND admission_id = $2 AND (applicant_account_id = $3 OR LOWER(email) = $4)
      LIMIT 1
    `, [website.id, admId, auth.applicant.id, cleanEmail]);
        const existingApp = existingAppCheck.rows[0] || null;
        const emailAvailability = await checkInstitutionEmailAvailability(website.id, cleanEmail, {
            excludeRole: 'applicant',
            excludeId: existingApp?.id || auth.applicant.id,
        });
        if (!emailAvailability.available) {
            return NextResponse.json({
                success: false,
                error: emailAvailability.message || 'This email address cannot be used for admission application.',
                conflict_role: emailAvailability.conflictRole
            }, { status: 409 });
        }
        const verifiedCheck: any = null;
        const submittedCustom = body.custom_fields && typeof body.custom_fields === 'object' ? { ...body.custom_fields } : {};
        const resolvedLastClass = last_class ? last_class.trim() : (body.past_school_class || 'N/A');
        const resolvedLastGrade = last_class_grade !== undefined && last_class_grade !== '' && last_class_grade !== null
            ? parseFloat(last_class_grade)
            : (previous_gpa ? parseFloat(previous_gpa) : null);
        const resolvedLastInst = last_institution ? last_institution.trim() : (previous_school || body.past_school_name || 'N/A');
        const resolvedGender = body.gender || submittedCustom.gender || gender || 'Male';
        const resolvedDob = body.date_of_birth || submittedCustom.date_of_birth || date_of_birth || null;
        const personalData = {
            gender: resolvedGender,
            date_of_birth: resolvedDob,
            blood_group: body.blood_group || submittedCustom.blood_group || null,
            religion: body.religion || submittedCustom.religion || null,
            last_class: resolvedLastClass,
            last_class_grade: resolvedLastGrade,
            last_institution: resolvedLastInst,
            ...submittedCustom
        };
        const guardianData = {
            father_name: father_name || body.father_name || null,
            father_phone: father_phone || body.father_phone || null,
            father_occupation: father_occupation || body.father_occupation || null,
            mother_name: mother_name || body.mother_name || null,
            mother_phone: mother_phone || body.mother_phone || null,
            mother_occupation: mother_occupation || body.mother_occupation || null,
            guardian_name: guardian_name || father_name || null,
            guardian_phone: guardian_phone || father_phone || null,
            guardian_relation: guardian_relation || 'Father',
            guardian_email: body.guardian_email || null,
            guardian_address: body.guardian_address || null,
            ...(body.guardian_custom_fields || {})
        };
        const addressData = {
            present_address: present_address || address || null,
            permanent_address: permanent_address || address || null,
            city: body.city || null,
            district: body.district || null,
            upazila: body.upazila || null,
            postal_code: body.postal_code || null,
            country: body.country || 'Bangladesh',
            ...(body.address_custom_fields || {})
        };
        const payload = {
            core: {
                applicant_name: candidateName,
                name: candidateName,
                email: cleanEmail,
                phone: candidatePhone,
                gender: resolvedGender,
                date_of_birth: resolvedDob,
            },
            info: personalData,
            guardians: guardianData,
            addresses: addressData
        };
        const result = await withTenantTransaction(website.id, async (client: any) => {
            await client.query(`SELECT pg_advisory_xact_lock($1, 9101)`, [Number(website.id)]);
            const linkedAccountId = auth.applicant.id;
            const validation = await validateSubmissionPayload({
                clientOrPool: client,
                websiteId: website.id,
                admissionId: admId,
                applicantId: existingApp?.id || null,
                mode: 'admission',
                payload
            });
            if (!validation.valid) {
                const valError: any = new Error(validation.errors[0] || 'Application requirements not met.');
                valError.isValidationError = true;
                valError.errors = validation.errors;
                throw valError;
            }
            const feeAmount = circular.fee_amount !== null && circular.fee_amount !== undefined ? Math.max(0, parseFloat(circular.fee_amount)) : 0;
            const initialStatus = feeAmount > 0 ? 'unpaid' : 'submitted';
            let applicant;
            let appNumber;
            if (existingAppCheck.rows.length > 0) {
                const existing = existingAppCheck.rows[0];
                appNumber = existing.application_no;
                const updateRes = await client.query(`
          UPDATE website_admission_applicants
          SET applicant_name = $1,
              name = $1,
              email = $2,
              phone = $3,
              gender = $4,
              date_of_birth = $5,
              applicant_account_id = COALESCE(applicant_account_id, $6),
              status = $7,
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $8 AND website_id = $9
          RETURNING *
        `, [
                    candidateName,
                    cleanEmail,
                    candidatePhone,
                    resolvedGender,
                    resolvedDob,
                    linkedAccountId,
                    initialStatus,
                    existing.id,
                    website.id
                ]);
                applicant = updateRes.rows[0];
            }
            else {
                const countRes = await client.query(`SELECT COALESCE(MAX(id), 0)::bigint AS max_id, COUNT(*)::int AS count FROM website_admission_applicants WHERE website_id = $1`, [website.id]);
                const seq = Math.max(Number(countRes.rows[0].count || 0), Number(countRes.rows[0].max_id || 0)) + 1001;
                const year = new Date().getFullYear();
                appNumber = `APP-${year}-${seq}`;
                const insertApp = await client.query(`
          INSERT INTO website_admission_applicants (
            website_id, admission_id, applicant_account_id, application_no, applicant_name, name, email,
            phone, gender, date_of_birth, status
          ) VALUES (
            $1, $2, $3, $4, $5, $5, $6,
            $7, $8, $9, $10
          ) RETURNING *
        `, [
                    website.id,
                    admId,
                    linkedAccountId,
                    appNumber,
                    candidateName,
                    cleanEmail,
                    candidatePhone,
                    resolvedGender,
                    resolvedDob,
                    initialStatus
                ]);
                applicant = insertApp.rows[0];
            }
            await client.query(`
        INSERT INTO website_admission_applicant_info (website_id, applicant_id, data, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (applicant_id) DO UPDATE SET
          data = website_admission_applicant_info.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP
      `, [website.id, applicant.id, JSON.stringify(personalData)]);
            await client.query(`
        INSERT INTO website_admission_applicant_guardians (website_id, applicant_id, data, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (applicant_id) DO UPDATE SET
          data = website_admission_applicant_guardians.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP
      `, [website.id, applicant.id, JSON.stringify(guardianData)]);
            await client.query(`
        INSERT INTO website_admission_applicant_addresses (website_id, applicant_id, data, updated_at)
        VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (applicant_id) DO UPDATE SET
          data = website_admission_applicant_addresses.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP
      `, [website.id, applicant.id, JSON.stringify(addressData)]);
            const feeCurrency = circular.fee_currency || 'BDT';
            const invoiceRef = feeAmount > 0 ? `INV-ADM-${appNumber}` : null;
            if (feeAmount > 0) {
                const existingPayment = await client.query(`SELECT id, payment_status FROM website_admission_fee_payments WHERE applicant_id = $1 AND website_id = $2 LIMIT 1`, [applicant.id, website.id]);
                if (existingPayment.rows.length === 0) {
                    await client.query(`
          INSERT INTO website_admission_fee_payments (
            website_id, applicant_id, admission_id,
            gateway_code, amount, currency, transaction_id, payment_status, invoice_no
          ) VALUES (
            $1, $2, $3,
            'online', $4, $5, NULL, 'pending', $6
          )
        `, [
                        website.id,
                        applicant.id,
                        admId,
                        feeAmount,
                        feeCurrency,
                        invoiceRef
                    ]);
                }
            }
            if (verifiedCheck && verifiedCheck.rows && verifiedCheck.rows.length > 0) {
                await client.query(`DELETE FROM website_email_verifications WHERE id = $1`, [verifiedCheck.rows[0].id]);
            }
            return {
                applicant,
                appNumber,
                feeAmount,
                feeCurrency,
                invoiceRef
            };
        });
        await notifyAdminAllowed({
            websiteId: website.id,
            moduleSlugs: ['admission-applicants', 'admissions'],
            type: 'admission_application',
            title: `New Admission Application (${result.appNumber})`,
            message: `${result.applicant.applicant_name} applied for ${circular.title || 'Admission'}.`,
            link: '/admin-panel/admission-applicants',
            referenceType: 'admission_applicant',
            referenceId: result.applicant.id,
        });
        return NextResponse.json({
            success: true,
            message: result.feeAmount > 0
                ? 'Admission application registered successfully. Please proceed with payment.'
                : 'Admission application submitted successfully.',
            applicant_id: result.applicant.id,
            application_number: result.appNumber,
            fee_amount: result.feeAmount,
            fee_currency: result.feeCurrency,
            invoice_ref: result.invoiceRef,
            applicant: {
                id: result.applicant.id,
                application_no: result.appNumber,
                applicant_name: result.applicant.applicant_name,
                email: result.applicant.email,
                phone: result.applicant.phone,
                fee_amount: result.feeAmount,
                currency: result.feeCurrency,
                payment_status: result.feeAmount > 0 ? 'pending' : 'not_required'
            },
            payment: result.feeAmount > 0 ? {
                payment_url: `/pay/admission-fees/${result.applicant.id}`,
                invoice_ref: result.invoiceRef
            } : null,
            next_step: result.feeAmount > 0 ? `/pay/admission-fees/${result.applicant.id}` : '/applicant'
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
        console.error('Error in POST /admissions/apply:', error);
        return NextResponse.json({ success: false, error: 'Failed to submit admission application.' }, { status: 500 });
    }
}
