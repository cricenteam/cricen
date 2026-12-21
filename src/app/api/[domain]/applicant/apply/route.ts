import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { requireApplicant } from 'src/lib/middleware/applicant';
import { validateSubmissionPayload } from '@/lib/form-criteria-engine';
import { notifyAdminAllowed } from 'src/lib/notifications/service';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status });
    }
    const websiteId = auth.website.id;

    const appsRes = await queryDb(
      `SELECT ap.*,
              a.title AS circular_title,
              a.selection_method,
              a.is_result_published,
              a.result_date,
              d.name AS department_name,
              c.name AS class_name,
              s.name AS session_name,
              sem.name AS semester_name,
              COALESCE(af.amount, 0) AS configured_application_fee,
              COALESCE(af.currency, 'BDT') AS configured_fee_currency,
              af.fee_title AS configured_fee_title,
              p.id AS payment_id,
              p.invoice_no,
              p.amount AS invoice_amount,
              p.paid_amount,
              p.payment_status,
              p.paid_date,
              ex.exam_date,
              ex.venue AS exam_venue,
              r.selection_status AS published_result_status,
              r.merit_position AS published_merit_position,
              r.score AS published_score,
              r.is_published AS result_row_published,
              st.id AS student_id,
              st.registration_no,
              st.roll_no AS student_roll_no,
              st.admission_fee_required,
              st.admission_fee_amount,
              st.admission_fee_paid,
              st.admission_fee_payment_id,
              edup.invoice_no AS admission_fee_invoice_no,
              edup.status AS admission_fee_invoice_status,
              COALESCE(i.data, '{}'::jsonb) AS info_data,
              COALESCE(g.data, '{}'::jsonb) AS guardian_data,
              COALESCE(ad.data, '{}'::jsonb) AS address_data
       FROM website_admission_applicants ap
       JOIN website_admissions a ON a.id = ap.admission_id
       LEFT JOIN website_departments d ON d.id = a.department_id
       LEFT JOIN website_classes c ON c.id = a.class_id
       LEFT JOIN website_sessions s ON s.id = a.session_id
       LEFT JOIN website_semesters sem ON sem.id = a.semester_id
       LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
       LEFT JOIN website_admission_fee_payments p ON p.applicant_id = ap.id AND p.website_id = ap.website_id
       LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
       LEFT JOIN website_admission_results r ON r.applicant_id = ap.id AND r.admission_id = a.id AND r.is_published = TRUE
       LEFT JOIN website_students st ON st.id = ap.enrolled_student_id AND st.website_id = ap.website_id
       LEFT JOIN website_education_fee_payments edup ON edup.id = st.admission_fee_payment_id AND edup.website_id = ap.website_id
       LEFT JOIN website_admission_applicant_info i ON i.applicant_id = ap.id
       LEFT JOIN website_admission_applicant_guardians g ON g.applicant_id = ap.id
       LEFT JOIN website_admission_applicant_addresses ad ON ad.applicant_id = ap.id
       WHERE ap.website_id = $1
         AND (ap.applicant_account_id = $2 OR LOWER(TRIM(ap.email)) = LOWER($3))
       ORDER BY ap.created_at DESC`,
      [websiteId, auth.applicant.id, auth.applicant.email]
    );

    return NextResponse.json({
      success: true,
      applications: appsRes.rows,
    });
  } catch (err: any) {
    console.error('GET /applicant/apply error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status });
    }
    if (!auth.applicant.email_verified) {
      return NextResponse.json({ success: false, error: 'Please verify your email first.' }, { status: 403 });
    }

    const website = auth.website;
    const account = auth.applicant;
    const body = await request.json().catch(() => ({}));
    const admId = Number(body.admission_id || body.circular_id || 0);
    if (!admId) {
      return NextResponse.json({ success: false, error: 'Please select an admission circular.' }, { status: 400 });
    }

    const circRes = await queryDb(
      `SELECT a.*, COALESCE(af.amount, 0) AS fee_amount, COALESCE(af.currency, 'BDT') AS fee_currency, af.fee_title
       FROM website_admissions a
       LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
       WHERE a.id = $1 AND a.website_id = $2`,
      [admId, website.id]
    );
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

    const cleanEmail = String(account.email).toLowerCase().trim();
    const candidateName = String(body.applicant_name || body.name || account.name || '').trim();
    const candidatePhone = String(body.phone || account.phone || '').trim();
    const gender = String(body.gender || 'Male').trim();
    const dob = body.date_of_birth || null;

    if (!candidateName || !candidatePhone) {
      return NextResponse.json({ success: false, error: 'Applicant name and phone are required.' }, { status: 400 });
    }

    const feeAmount = Math.max(0, Number(circular.fee_amount ?? 0));
    const feeCurrency = circular.fee_currency || 'BDT';

    const existingCheck = await queryDb(
      `SELECT id, application_no, status, enrolled_student_id
       FROM website_admission_applicants
       WHERE website_id = $1 AND admission_id = $2 AND (applicant_account_id = $3 OR LOWER(TRIM(email)) = $4)
       LIMIT 1`,
      [website.id, admId, account.id, cleanEmail]
    );
    const existingApp = existingCheck.rows[0] || null;
    if (existingApp && !['unpaid', 'pending', 'pending_payment'].includes(String(existingApp.status || '').toLowerCase())) {
      return NextResponse.json(
        {
          success: false,
          error: `You have already submitted Application #${existingApp.application_no} (status: ${existingApp.status}).`,
        },
        { status: 409 }
      );
    }

    const submittedCustom = body.custom_fields && typeof body.custom_fields === 'object' ? body.custom_fields : {};
    const personalData = {
      gender,
      date_of_birth: dob,
      blood_group: body.blood_group || submittedCustom.blood_group || null,
      religion: body.religion || submittedCustom.religion || null,
      last_class: String(body.last_class || '').trim() || 'N/A',
      last_class_grade:
        body.last_class_grade !== undefined && body.last_class_grade !== '' && body.last_class_grade !== null
          ? Number(body.last_class_grade)
          : null,
      last_institution: String(body.last_institution || '').trim() || 'N/A',
      photo_url: body.photo_url || null,
      signature_url: body.signature_url || null,
      ...submittedCustom,
    };
    const guardianData = {
      father_name: body.father_name || null,
      father_phone: body.father_phone || null,
      father_occupation: body.father_occupation || null,
      mother_name: body.mother_name || null,
      mother_phone: body.mother_phone || null,
      mother_occupation: body.mother_occupation || null,
      guardian_name: body.guardian_name || body.father_name || null,
      guardian_phone: body.guardian_phone || body.father_phone || null,
      guardian_relation: body.guardian_relation || 'Father',
      guardian_email: body.guardian_email || null,
      guardian_address: body.guardian_address || null,
      ...(body.guardian_custom_fields || {}),
    };
    const addressData = {
      present_address: body.present_address || body.address || null,
      permanent_address: body.permanent_address || body.address || null,
      city: body.city || null,
      district: body.district || null,
      upazila: body.upazila || null,
      postal_code: body.postal_code || null,
      country: body.country || 'Bangladesh',
      ...(body.address_custom_fields || {}),
    };

    const payload = {
      core: {
        applicant_name: candidateName,
        name: candidateName,
        email: cleanEmail,
        phone: candidatePhone,
        gender,
        date_of_birth: dob,
      },
      info: personalData,
      guardians: guardianData,
      addresses: addressData,
    };

    const result = await withTransaction(async (txQuery) => {
      await txQuery(`SELECT pg_advisory_xact_lock($1, 9101)`, [Number(website.id)]);

      const validation = await validateSubmissionPayload({
        clientOrPool: { query: txQuery },
        websiteId: website.id,
        admissionId: admId,
        applicantId: existingApp?.id || null,
        mode: 'admission',
        payload,
      });
      if (!validation.valid) {
        const valErr: any = new Error(validation.errors[0] || 'Application requirements not met.');
        valErr.isValidationError = true;
        valErr.errors = validation.errors;
        throw valErr;
      }

      const initialStatus = feeAmount > 0 ? 'unpaid' : 'submitted';
      let applicantRow: any;
      let appNumber: string;

      if (existingApp) {
        appNumber = existingApp.application_no;
        const upd = await txQuery(
          `UPDATE website_admission_applicants
           SET applicant_account_id = $1,
               applicant_name = $2,
               name = $2,
               email = $3,
               phone = $4,
               gender = $5,
               date_of_birth = $6,
               last_class = $7,
               last_class_grade = $8,
               last_institution = $9,
               email_verified = TRUE,
               status = $10,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $11 AND website_id = $12
           RETURNING *`,
          [
            account.id,
            candidateName,
            cleanEmail,
            candidatePhone,
            gender,
            dob,
            personalData.last_class,
            personalData.last_class_grade,
            personalData.last_institution,
            initialStatus,
            existingApp.id,
            website.id,
          ]
        );
        applicantRow = upd.rows[0];
      } else {
        const year = new Date().getFullYear();
        const maxSeqRes = await txQuery(
          `SELECT COALESCE(MAX(id), 0)::bigint AS max_id, COUNT(*)::int AS total
           FROM website_admission_applicants WHERE website_id = $1`,
          [website.id]
        );
        const seq = Math.max(Number(maxSeqRes.rows[0].total || 0), Number(maxSeqRes.rows[0].max_id || 0)) + 1001;
        appNumber = `APP-${year}-${seq}`;
        const ins = await txQuery(
          `INSERT INTO website_admission_applicants (
             website_id, admission_id, applicant_account_id, application_no, applicant_name, name,
             email, phone, gender, date_of_birth, last_class, last_class_grade, last_institution,
             email_verified, status
           ) VALUES (
             $1, $2, $3, $4, $5, $5,
             $6, $7, $8, $9, $10, $11, $12,
             TRUE, $13
           ) RETURNING *`,
          [
            website.id,
            admId,
            account.id,
            appNumber,
            candidateName,
            cleanEmail,
            candidatePhone,
            gender,
            dob,
            personalData.last_class,
            personalData.last_class_grade,
            personalData.last_institution,
            initialStatus,
          ]
        );
        applicantRow = ins.rows[0];
      }

      await txQuery(
        `INSERT INTO website_admission_applicant_info (website_id, applicant_id, data, updated_at)
         VALUES ($1, $2, $3::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT (applicant_id) DO UPDATE SET data = website_admission_applicant_info.data || EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
        [website.id, applicantRow.id, JSON.stringify(personalData)]
      );
      await txQuery(
        `INSERT INTO website_admission_applicant_guardians (website_id, applicant_id, data, updated_at)
         VALUES ($1, $2, $3::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT (applicant_id) DO UPDATE SET data = website_admission_applicant_guardians.data || EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
        [website.id, applicantRow.id, JSON.stringify(guardianData)]
      );
      await txQuery(
        `INSERT INTO website_admission_applicant_addresses (website_id, applicant_id, data, updated_at)
         VALUES ($1, $2, $3::jsonb, CURRENT_TIMESTAMP)
         ON CONFLICT (applicant_id) DO UPDATE SET data = website_admission_applicant_addresses.data || EXCLUDED.data, updated_at = CURRENT_TIMESTAMP`,
        [website.id, applicantRow.id, JSON.stringify(addressData)]
      );

      let invoiceRef: string | null = null;
      if (feeAmount > 0) {
        invoiceRef = `INV-ADM-${appNumber}`;
        const payCheck = await txQuery(
          `SELECT id FROM website_admission_fee_payments WHERE applicant_id = $1 AND website_id = $2 LIMIT 1`,
          [applicantRow.id, website.id]
        );
        if (payCheck.rows.length === 0) {
          await txQuery(
            `INSERT INTO website_admission_fee_payments (
               website_id, applicant_id, admission_id, gateway_code, amount, currency, payment_status, invoice_no, notes
             ) VALUES ($1, $2, $3, 'online', $4, $5, 'pending', $6, $7)`,
            [
              website.id,
              applicantRow.id,
              admId,
              feeAmount,
              feeCurrency,
              invoiceRef,
              circular.fee_title || 'Admission Application Fee',
            ]
          );
        }
      }

      return { applicant: applicantRow, appNumber, feeAmount, feeCurrency, invoiceRef };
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
    }).catch(() => {});

    return NextResponse.json({
      success: true,
      message:
        result.feeAmount > 0
          ? 'Application submitted. Please pay the admission application fee from Payments.'
          : 'Application submitted successfully.',
      application: result.applicant,
      fee_amount: result.feeAmount,
      fee_currency: result.feeCurrency,
      invoice_ref: result.invoiceRef,
    }, { status: 201 });
  } catch (err: any) {
    if (err.isValidationError) {
      return NextResponse.json({ success: false, error: err.message, errors: err.errors || [err.message] }, { status: 422 });
    }
    console.error('POST /applicant/apply error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
