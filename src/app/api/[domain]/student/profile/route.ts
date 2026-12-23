import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession, comparePassword, hashPassword } from 'src/lib/middleware/students';
import { uploadProfilePhoto300x300, cleanupReplacedCloudinaryAsset, CLOUDINARY_FOLDERS } from 'src/lib/database/cloudinary';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no,
              s.class_id, s.section_id, s.session_id, s.department_id, s.is_completed,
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
              i.data AS info_data,
              c.name AS class_name, c.code AS class_code,
              sec.name AS section_name,
              ses.name AS session_name,
              d.name AS department_name,
              wse.id AS exit_id, wse.exit_type, wse.exit_date, wse.graduation_year,
              COALESCE(wse.is_login_allowed, TRUE) AS is_login_allowed,
              wse.login_allowed_until, wse.login_limit_label
       FROM website_students s
       LEFT JOIN website_student_info i ON s.id = i.student_id
       LEFT JOIN website_classes c ON s.class_id = c.id
       LEFT JOIN website_sections sec ON s.section_id = sec.id
       LEFT JOIN website_sessions ses ON s.session_id = ses.id
       LEFT JOIN website_departments d ON s.department_id = d.id
       LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [session.id, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        const [addrRes, guardRes, picRes, sigRes] = await Promise.all([
            queryDb(`SELECT * FROM website_student_addresses WHERE student_id = $1 LIMIT 1`, [student.id]),
            queryDb(`SELECT * FROM website_student_guardians WHERE student_id = $1 LIMIT 1`, [student.id]),
            queryDb(`SELECT * FROM website_student_pictures WHERE student_id = $1 ORDER BY is_primary DESC, id DESC LIMIT 1`, [student.id]),
            queryDb(`SELECT * FROM website_student_signatures WHERE student_id = $1 LIMIT 1`, [student.id]),
        ]);
        const address = addrRes.rows[0] ? { ...addrRes.rows[0], ...(addrRes.rows[0].data || {}) } : null;
        const guardian = guardRes.rows[0] ? { ...guardRes.rows[0], ...(guardRes.rows[0].data || {}) } : null;
        const picture = picRes.rows[0] || null;
        const signature = sigRes.rows[0] || null;
        const enrichedStudent = {
            ...student,
            registration_number: student.registration_no,
            roll: student.roll_no,
            phone: student.number,
            address: address?.present_address || '',
            present_address: address?.present_address || '',
            permanent_address: address?.permanent_address || '',
            city: address?.city || '',
            district: address?.district || '',
            upazila: address?.upazila || '',
            postal_code: address?.postal_code || '',
            father_name: guardian?.father_name || '',
            father_phone: guardian?.father_phone || '',
            father_occupation: guardian?.father_occupation || '',
            father_nid: guardian?.father_nid || '',
            mother_name: guardian?.mother_name || '',
            mother_phone: guardian?.mother_phone || '',
            mother_occupation: guardian?.mother_occupation || '',
            mother_nid: guardian?.mother_nid || '',
            guardian_name: guardian?.guardian_name || '',
            guardian_relation: guardian?.guardian_relation || 'Father',
            guardian_phone: guardian?.guardian_phone || '',
            guardian_email: guardian?.guardian_email || '',
            guardian_address: guardian?.guardian_address || '',
            image: picture?.image_url || null,
            photo_url: picture?.image_url || null,
            signature_url: signature?.signature_url || null,
            past_school_name: student.info_data?.past_school_name || '',
            past_school_class: student.info_data?.past_school_class || '',
            past_school_result: student.info_data?.past_school_result || '',
            special_note: student.info_data?.special_note || '',
        };
        const payload = {
            student: enrichedStudent,
            address,
            guardian,
            picture,
            signature,
        };
        return NextResponse.json({
            success: true,
            payload,
            paylod: payload,
            student: enrichedStudent,
            address,
            guardian,
            picture,
            signature,
        });
    }
    catch (error: any) {
        console.error('Error fetching student profile:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const body = await request.json().catch(() => ({}));
        const studentRes = await queryDb(`SELECT s.id, i.password, i.name, i.number, i.email, i.data AS info_data
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [session.id, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
        }
        const currentStudent = studentRes.rows[0];
        let newHashedPassword = null;
        if (body.new_password) {
            if (!body.current_password) {
                return NextResponse.json({ success: false, error: 'Current password is required to change your password.' }, { status: 400 });
            }
            const isMatch = await comparePassword(body.current_password, currentStudent.password);
            if (!isMatch) {
                return NextResponse.json({ success: false, error: 'Current password entered is incorrect.' }, { status: 400 });
            }
            if (body.new_password.length < 6) {
                return NextResponse.json({ success: false, error: 'New password must be at least 6 characters long.' }, { status: 400 });
            }
            newHashedPassword = await hashPassword(body.new_password);
        }
        const [existingGuardRes, existingAddrRes] = await Promise.all([
            queryDb(`SELECT data FROM website_student_guardians WHERE student_id = $1`, [session.id]),
            queryDb(`SELECT data FROM website_student_addresses WHERE student_id = $1`, [session.id]),
        ]);
        const existingInfoData = currentStudent.info_data || {};
        const existingGuardianData = existingGuardRes.rows[0]?.data || {};
        const existingAddressData = existingAddrRes.rows[0]?.data || {};
        const updatedInfoData = {
            ...existingInfoData,
            name: body.name?.trim() || existingInfoData.name || currentStudent.name,
            number: body.phone?.trim() || body.number?.trim() || existingInfoData.number || currentStudent.number,
            gender: body.gender || existingInfoData.gender,
            blood_group: body.blood_group !== undefined ? body.blood_group : existingInfoData.blood_group,
            date_of_birth: body.date_of_birth || existingInfoData.date_of_birth,
            religion: body.religion !== undefined ? body.religion : existingInfoData.religion,
            past_school_name: body.past_school_name !== undefined ? body.past_school_name : existingInfoData.past_school_name,
            past_school_class: body.past_school_class !== undefined ? body.past_school_class : existingInfoData.past_school_class,
            past_school_result: body.past_school_result !== undefined ? body.past_school_result : existingInfoData.past_school_result,
            special_note: body.special_note !== undefined ? body.special_note : existingInfoData.special_note,
        };
        const presentAddress = body.present_address?.trim() || body.address?.trim() || null;
        const permanentAddress = body.permanent_address?.trim() || presentAddress || null;
        const addressData = {
            ...existingAddressData,
            present_address: presentAddress ?? existingAddressData.present_address ?? null,
            permanent_address: permanentAddress ?? existingAddressData.permanent_address ?? null,
            city: body.city?.trim() || existingAddressData.city || null,
            district: body.district?.trim() || existingAddressData.district || null,
            upazila: body.upazila?.trim() || existingAddressData.upazila || null,
            postal_code: body.postal_code?.trim() || existingAddressData.postal_code || null,
            country: body.country?.trim() || existingAddressData.country || 'Bangladesh',
        };
        const guardianData = {
            ...existingGuardianData,
            father_name: body.father_name?.trim() || existingGuardianData.father_name || null,
            father_phone: body.father_phone?.trim() || existingGuardianData.father_phone || null,
            father_occupation: body.father_occupation?.trim() || existingGuardianData.father_occupation || null,
            father_nid: body.father_nid?.trim() || existingGuardianData.father_nid || null,
            mother_name: body.mother_name?.trim() || existingGuardianData.mother_name || null,
            mother_phone: body.mother_phone?.trim() || existingGuardianData.mother_phone || null,
            mother_occupation: body.mother_occupation?.trim() || existingGuardianData.mother_occupation || null,
            mother_nid: body.mother_nid?.trim() || existingGuardianData.mother_nid || null,
            guardian_name: body.guardian_name?.trim() || body.father_name?.trim() || existingGuardianData.guardian_name || null,
            guardian_relation: body.guardian_relation?.trim() || existingGuardianData.guardian_relation || 'Father',
            guardian_phone: body.guardian_phone?.trim() || body.father_phone?.trim() || existingGuardianData.guardian_phone || null,
            guardian_email: body.guardian_email?.trim() || existingGuardianData.guardian_email || null,
            guardian_address: body.guardian_address?.trim() || existingGuardianData.guardian_address || null,
        };
        const coreUpdates = ['updated_at = CURRENT_TIMESTAMP'];
        const coreVals: any[] = [];
        let idx = 1;
        if (updatedInfoData.name?.trim()) {
            coreUpdates.push(`name = $${idx++}`);
            coreVals.push(updatedInfoData.name.trim());
        }
        if (updatedInfoData.number?.trim()) {
            const pVal = updatedInfoData.number.trim();
            coreUpdates.push(`number = $${idx++}`);
            coreVals.push(pVal);
            coreUpdates.push(`phone = $${idx++}`);
            coreVals.push(pVal);
        }
        if (updatedInfoData.gender) {
            coreUpdates.push(`gender = $${idx++}`);
            coreVals.push(updatedInfoData.gender);
        }
        if (updatedInfoData.blood_group !== undefined) {
            coreUpdates.push(`blood_group = $${idx++}`);
            coreVals.push(updatedInfoData.blood_group || null);
        }
        if (updatedInfoData.date_of_birth) {
            coreUpdates.push(`date_of_birth = $${idx++}`);
            coreVals.push(updatedInfoData.date_of_birth);
        }
        if (updatedInfoData.religion !== undefined) {
            coreUpdates.push(`religion = $${idx++}`);
            coreVals.push(updatedInfoData.religion || null);
        }
        if (newHashedPassword) {
            coreUpdates.push(`password = $${idx++}`);
            coreVals.push(newHashedPassword);
        }
        coreVals.push(session.id, website.id);
        await queryDb(`UPDATE website_student_info
       SET ${coreUpdates.join(', ')}
       WHERE student_id = $${idx++} AND website_id = $${idx++}`, coreVals);
        await queryDb(`INSERT INTO website_student_info (
          website_id, student_id, data, updated_at
       ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id) DO UPDATE
       SET data = website_student_info.data || EXCLUDED.data,
           updated_at = CURRENT_TIMESTAMP`, [website.id, session.id, JSON.stringify(updatedInfoData)]);
        if (presentAddress || permanentAddress || body.city || body.district) {
            await queryDb(`INSERT INTO website_student_addresses (
            website_id, student_id, data, updated_at
         ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE
         SET data = website_student_addresses.data || EXCLUDED.data,
             updated_at = CURRENT_TIMESTAMP`, [website.id, session.id, JSON.stringify(addressData)]);
        }
        if (body.father_name || body.mother_name || body.guardian_name ||
            body.father_phone || body.mother_phone || body.guardian_phone) {
            await queryDb(`INSERT INTO website_student_guardians (
            website_id, student_id, data, updated_at
         ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE
         SET data = website_student_guardians.data || EXCLUDED.data,
             updated_at = CURRENT_TIMESTAMP`, [website.id, session.id, JSON.stringify(guardianData)]);
        }
        const photoUrl = body.photo_url?.trim() || body.image?.trim();
        if (photoUrl) {
            let finalUrl = photoUrl;
            let finalId: string | null = body.image_id ? String(body.image_id).trim() : null;
            if (finalUrl.startsWith('data:image')) {
                const up = await uploadProfilePhoto300x300(finalUrl, CLOUDINARY_FOLDERS.website(website.id).images.students);
                finalUrl = up.secure_url || up.url;
                finalId = up.publicId || up.id || null;
            }
            const oldPics = await queryDb(
                `SELECT image_id FROM website_student_pictures WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE AND image_id IS NOT NULL`,
                [website.id, session.id]
            );
            await queryDb(`UPDATE website_student_pictures SET is_primary = FALSE WHERE website_id = $1 AND student_id = $2 AND is_primary = TRUE`, [website.id, session.id]);
            await queryDb(
                `INSERT INTO website_student_pictures (website_id, student_id, image_url, image_id, is_primary)
                 VALUES ($1, $2, $3, $4, TRUE)`,
                [website.id, session.id, finalUrl, finalId]
            );
            for (const oldRow of oldPics.rows) {
                await cleanupReplacedCloudinaryAsset(oldRow.image_id, finalId);
            }
        }
        const signatureUrl = body.signature_url?.trim();
        if (signatureUrl) {
            await queryDb(`INSERT INTO website_student_signatures (website_id, student_id, signature_url, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE
         SET signature_url = EXCLUDED.signature_url, updated_at = CURRENT_TIMESTAMP`, [website.id, session.id, signatureUrl]);
        }
        return NextResponse.json({
            success: true,
            message: 'Student profile updated successfully!',
        });
    }
    catch (error: any) {
        console.error('Error updating student profile:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
