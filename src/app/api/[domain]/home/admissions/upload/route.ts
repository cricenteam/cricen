import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { uploadImage, uploadProfilePhoto300x300, cleanupReplacedCloudinaryAsset, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
import { authenticateApplicant } from 'src/lib/middleware/applicant';
const maskVal = (val: any) => (val ? `${String(val).slice(0, 2)}****` : null);
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const applicantId = searchParams.get('id');
        const applicationNo = searchParams.get('application_no');
        if (!applicantId && !applicationNo) {
            return NextResponse.json({ success: false, error: 'Applicant ID or Application Number is required.' }, { status: 400 });
        }
        const authedApplicant = await authenticateApplicant(request, website.id).catch(() => null);
        const query = `
      SELECT 
        a.id, a.admission_id, a.applicant_account_id, a.application_no, a.roll_no, a.applicant_name,
        a.email, a.phone, a.status, a.created_at,
        c.title AS circular_title,
        cls.name AS class_name, ses.name AS session_name,
        COALESCE(p.payment_status, 'unpaid') AS payment_status,
        COALESCE(p.amount, af.amount, 0) AS fee_amount,
        COALESCE(p.currency, af.currency, 'BDT') AS fee_currency,
        img.photo_url,
        img.signature_url
      FROM website_admission_applicants a
      JOIN website_admissions c ON a.admission_id = c.id
      LEFT JOIN website_classes cls ON cls.id = c.class_id
      LEFT JOIN website_sessions ses ON ses.id = c.session_id
      LEFT JOIN website_admission_fees af ON af.admission_id = c.id AND af.status = 'active'
      LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
      LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
      WHERE a.website_id = $1 AND (${applicantId ? 'CAST(a.id AS TEXT) = $2' : 'a.application_no = $2'})
      ORDER BY p.id DESC
      LIMIT 1
    `;
        const res = await queryDb(query, [website.id, String(applicantId || applicationNo)]);
        if (res.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
        }
        const applicant = res.rows[0];
        const isOwner = Boolean(
            authedApplicant &&
            (Number(applicant.applicant_account_id) === Number(authedApplicant.id) ||
                String(applicant.email || '').toLowerCase() === String(authedApplicant.email || '').toLowerCase())
        );
        return NextResponse.json({
            success: true,
            is_owner: isOwner,
            applicant: {
                id: applicant.id,
                admission_id: applicant.admission_id,
                application_no: applicant.application_no,
                roll_no: applicant.roll_no,
                applicant_name: applicant.applicant_name,
                email: isOwner ? applicant.email : maskVal(applicant.email),
                phone: isOwner ? applicant.phone : maskVal(applicant.phone),
                status: applicant.status,
                payment_status: Number(applicant.fee_amount || 0) <= 0 ? 'paid' : applicant.payment_status,
                fee_amount: Number(applicant.fee_amount || 0),
                fee_currency: applicant.fee_currency,
                circular_title: applicant.circular_title,
                session_name: applicant.session_name,
                class_name: applicant.class_name,
                photo_url: applicant.photo_url,
                signature_url: applicant.signature_url,
                image: applicant.photo_url,
                signature: applicant.signature_url,
                created_at: applicant.created_at
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching applicant for media upload:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        let applicantId, photoData, signatureData, verifyAppNo = '', verifyPhone = '';
        const contentType = request.headers.get('content-type') || '';
        if (contentType.includes('multipart/form-data')) {
            const formData = await request.formData();
            applicantId = formData.get('id') || formData.get('applicant_id');
            photoData = formData.get('photo') || formData.get('image');
            signatureData = formData.get('signature');
            verifyAppNo = String(formData.get('application_no') || '').trim();
            verifyPhone = String(formData.get('phone') || '').trim();
        }
        else {
            const json = await request.json();
            applicantId = json.id || json.applicant_id;
            photoData = json.photo || json.image || json.photo_url;
            signatureData = json.signature || json.signature_url;
            verifyAppNo = String(json.application_no || '').trim();
            verifyPhone = String(json.phone || '').trim();
        }
        if (!applicantId) {
            return NextResponse.json({ success: false, error: 'Applicant ID is required.' }, { status: 400 });
        }
        if (!photoData || !signatureData) {
            return NextResponse.json({ success: false, error: 'Both candidate photo and signature are required.' }, { status: 400 });
        }
        const appId = parseInt(applicantId, 10);
        const authedApplicant = await authenticateApplicant(request, website.id).catch(() => null);
        const appRes = await queryDb(`SELECT a.id, a.admission_id, a.applicant_account_id, a.email, a.phone, a.status, a.applicant_name, a.application_no, a.exam_roll, a.roll_no,
              COALESCE(af.amount, 0) AS configured_fee,
              COALESCE(p.payment_status, 'unpaid') AS payment_status
       FROM website_admission_applicants a
       LEFT JOIN website_admission_fees af ON af.admission_id = a.admission_id AND af.status = 'active'
       LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
       WHERE a.id = $1 AND a.website_id = $2
       ORDER BY p.id DESC
       LIMIT 1`, [appId, website.id]);
        if (appRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Applicant record not found.' }, { status: 404 });
        }
        const applicant = appRes.rows[0];
        const isAuthedOwner = Boolean(
            authedApplicant &&
            (Number(applicant.applicant_account_id) === Number(authedApplicant.id) ||
                String(applicant.email || '').toLowerCase() === String(authedApplicant.email || '').toLowerCase())
        );
        const hasVerifiedProof = Boolean(
            verifyAppNo &&
            verifyPhone &&
            verifyAppNo.toUpperCase() === String(applicant.application_no || '').toUpperCase() &&
            verifyPhone === String(applicant.phone || '').trim()
        );
        if (!isAuthedOwner && !hasVerifiedProof) {
            return NextResponse.json({
                success: false,
                error: 'Sign in to the Applicant Portal (or provide matching application_no & phone) to upload candidate documents.'
            }, { status: 401 });
        }
        const feeRequired = Number(applicant.configured_fee || 0) > 0;
        const isPaid = ['paid', 'completed'].includes(String(applicant.payment_status || '').toLowerCase());
        if (feeRequired && !isPaid) {
            return NextResponse.json({
                success: false,
                error: 'Application fee has not been cleared. Please complete payment before uploading candidate portrait and signature.'
            }, { status: 403 });
        }
        const existingImgRes = await queryDb(
            `SELECT photo_public_id, signature_public_id FROM website_admission_applicant_images WHERE applicant_id = $1 AND website_id = $2 LIMIT 1`,
            [appId, website.id]
        );
        const oldPhotoId = existingImgRes.rows[0]?.photo_public_id || null;
        const oldSigId = existingImgRes.rows[0]?.signature_public_id || null;

        let photoUrl = photoData;
        let photoPublicId = oldPhotoId;
        let signatureUrl = signatureData;
        let signaturePublicId = oldSigId;
        const applicantFolders = CLOUDINARY_FOLDERS.website(website.id);
        if (
            (typeof photoData === 'string' && photoData.startsWith('data:image')) ||
            (photoData && typeof photoData === 'object' && typeof photoData.arrayBuffer === 'function')
        ) {
            const cloudPhoto = await uploadProfilePhoto300x300(photoData, applicantFolders.images.applicants);
            photoUrl = cloudPhoto.secure_url || cloudPhoto.url;
            photoPublicId = cloudPhoto.publicId || cloudPhoto.id || null;
        }
        if (
            (typeof signatureData === 'string' && signatureData.startsWith('data:image')) ||
            (signatureData && typeof signatureData === 'object' && typeof signatureData.arrayBuffer === 'function')
        ) {
            const cloudSig = await uploadImage(signatureData, `${applicantFolders.images.applicants}/signatures`);
            signatureUrl = cloudSig.secure_url || cloudSig.url;
            signaturePublicId = cloudSig.publicId || cloudSig.id || null;
        }
        await Promise.all([
            cleanupReplacedCloudinaryAsset(oldPhotoId, photoPublicId),
            cleanupReplacedCloudinaryAsset(oldSigId, signaturePublicId),
        ]);
        await queryDb(`
      INSERT INTO website_admission_applicant_images (
        website_id, applicant_id, photo_url, photo_public_id, signature_url, signature_public_id, created_at, updated_at
      ) VALUES (
        $1, $2, $3, $4, $5, $6, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
      )
      ON CONFLICT (applicant_id)
      DO UPDATE SET
        photo_url = EXCLUDED.photo_url,
        photo_public_id = EXCLUDED.photo_public_id,
        signature_url = EXCLUDED.signature_url,
        signature_public_id = EXCLUDED.signature_public_id,
        updated_at = CURRENT_TIMESTAMP
    `, [
            website.id,
            appId,
            photoUrl,
            photoPublicId,
            signatureUrl,
            signaturePublicId
        ]);
        const admRes = await queryDb(`SELECT a.id, a.selection_method, a.exam_date,
              ex.exam_date AS admission_exam_date, ex.admit_publish_date, ex.venue
       FROM website_admissions a
       LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
       WHERE a.id = $1`, [applicant.admission_id]);
        const circular = admRes.rows[0];
        let generatedExamRoll = applicant.exam_roll || applicant.roll_no || null;
        if (circular && circular.selection_method === 'exam' && !generatedExamRoll) {
            const completedCountRes = await queryDb(`SELECT COUNT(*)::int AS count
         FROM website_admission_applicants
         WHERE admission_id = $1 AND website_id = $2 AND exam_roll IS NOT NULL`, [applicant.admission_id, website.id]);
            const completedSeq = (completedCountRes.rows[0]?.count || 0) + 1;
            const currentYear = new Date().getFullYear();
            generatedExamRoll = `${currentYear}${completedSeq}`;
        }
        await queryDb(`
      UPDATE website_admission_applicants
      SET status = 'completed',
          exam_roll = COALESCE($1, exam_roll),
          roll_no = COALESCE($1, roll_no),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $2 AND website_id = $3
    `, [generatedExamRoll, appId, website.id]);
        return NextResponse.json({
            success: true,
            message: 'Candidate documents successfully uploaded and intake status marked as completed!',
            applicant_id: appId,
            photo_url: photoUrl,
            signature_url: signatureUrl,
            status: 'completed',
            exam_roll: generatedExamRoll,
            roll_no: generatedExamRoll
        });
    }
    catch (error: any) {
        console.error('Error uploading candidate media:', error);
        return NextResponse.json({ success: false, error: error.message || 'Media upload failed.' }, { status: 500 });
    }
}
