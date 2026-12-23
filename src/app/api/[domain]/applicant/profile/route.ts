import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  requireApplicant,
  hashApplicantPassword,
  compareApplicantPassword,
  invalidateApplicantSession,
} from 'src/lib/middleware/applicant';
import {
  uploadProfilePhoto300x300,
  cleanupReplacedCloudinaryAsset,
  CLOUDINARY_FOLDERS,
} from 'src/lib/database/cloudinary';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status });
    }

    const accRes = await queryDb(
      `SELECT id, website_id, name, email, phone, email_verified, profile_data, last_login_at, created_at
       FROM website_applicant_accounts
       WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [auth.applicant.id, auth.website.id]
    );
    const account = accRes.rows[0] || auth.applicant;

    const latestAppRes = await queryDb(
      `SELECT a.id, a.gender, a.date_of_birth, a.last_class, a.last_class_grade, a.last_institution,
              COALESCE(i.data, '{}'::jsonb) AS info_data,
              COALESCE(g.data, '{}'::jsonb) AS guardian_data,
              COALESCE(ad.data, '{}'::jsonb) AS address_data
       FROM website_admission_applicants a
       LEFT JOIN website_admission_applicant_info i ON i.applicant_id = a.id
       LEFT JOIN website_admission_applicant_guardians g ON g.applicant_id = a.id
       LEFT JOIN website_admission_applicant_addresses ad ON ad.applicant_id = a.id
       WHERE a.website_id = $1 AND (a.applicant_account_id = $2 OR LOWER(TRIM(a.email)) = LOWER($3))
       ORDER BY a.updated_at DESC NULLS LAST, a.id DESC
       LIMIT 1`,
      [auth.website.id, auth.applicant.id, auth.applicant.email]
    );

    return NextResponse.json({
      success: true,
      profile: account,
      latest_application_details: latestAppRes.rows[0] || null,
    });
  } catch (err: any) {
    console.error('GET /applicant/profile error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await requireApplicant(request, context);
    if (auth.error || !auth.applicant) {
      return NextResponse.json({ success: false, error: auth.error || 'Unauthorized' }, { status: auth.status });
    }
    const body = await request.json().catch(() => ({}));
    const name = body.name !== undefined ? String(body.name).trim() : auth.applicant.name;
    const phone = body.phone !== undefined ? String(body.phone).trim() : auth.applicant.phone;
    const rawProfileData =
      body.profile_data && typeof body.profile_data === 'object' ? { ...body.profile_data } : {};
    const photoInput = body.photo || body.photo_url || rawProfileData.photo_url;
    let uploadedPhotoId: string | null = null;
    let previousPhotoId: string | null = null;

    if (typeof photoInput === 'string' && photoInput.startsWith('data:image/')) {
      const prevRes = await queryDb(
        `SELECT profile_data FROM website_applicant_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [auth.applicant.id, auth.website.id]
      );
      previousPhotoId = prevRes.rows[0]?.profile_data?.photo_id || null;
      const up = await uploadProfilePhoto300x300(
        photoInput,
        CLOUDINARY_FOLDERS.website(auth.website.id).images.applicants
      );
      rawProfileData.photo_url = up.secure_url || up.url;
      rawProfileData.photo_id = up.publicId || up.id || null;
      uploadedPhotoId = rawProfileData.photo_id;
    }

    const profileData = Object.keys(rawProfileData).length > 0 ? rawProfileData : undefined;

    if (!name || !phone) {
      return NextResponse.json({ success: false, error: 'Name and phone number cannot be empty.' }, { status: 400 });
    }

    if (body.newPassword) {
      const currentPwd = String(body.currentPassword || '');
      const newPwd = String(body.newPassword || '');
      if (newPwd.length < 8) {
        return NextResponse.json({ success: false, error: 'New password must be at least 8 characters.' }, { status: 400 });
      }
      const pwdRes = await queryDb(
        `SELECT password FROM website_applicant_accounts WHERE id = $1 AND website_id = $2`,
        [auth.applicant.id, auth.website.id]
      );
      const valid = await compareApplicantPassword(currentPwd, pwdRes.rows[0]?.password || '');
      if (!valid) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 400 });
      }
      const hashed = await hashApplicantPassword(newPwd);
      await queryDb(
        `UPDATE website_applicant_accounts SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [hashed, auth.applicant.id]
      );
    }

    const updated = await queryDb(
      `UPDATE website_applicant_accounts
       SET name = $1,
           phone = $2,
           profile_data = CASE WHEN $3::jsonb IS NOT NULL THEN COALESCE(profile_data, '{}'::jsonb) || $3::jsonb ELSE profile_data END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING id, website_id, name, email, phone, email_verified, profile_data, last_login_at, created_at`,
      [name, phone, profileData ? JSON.stringify(profileData) : null, auth.applicant.id, auth.website.id]
    );

    await invalidateApplicantSession(null, auth.applicant.id);
    if (previousPhotoId && uploadedPhotoId) {
      await cleanupReplacedCloudinaryAsset(previousPhotoId, uploadedPhotoId);
    }

    return NextResponse.json({
      success: true,
      message: 'Applicant profile updated.',
      profile: updated.rows[0],
    });
  } catch (err: any) {
    console.error('PUT /applicant/profile error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
