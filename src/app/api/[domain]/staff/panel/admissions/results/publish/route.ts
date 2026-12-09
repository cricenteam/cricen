import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
    getAdmissionActionPermissions,
    resolveStaffActorId,
    verifyAdmissionStaffAccess,
} from 'src/lib/middleware/admission-auth';
import { hashPassword } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
    fetchAdmissionResultsCache,
    invalidateAdmissionsCache,
    invalidateStudentExitsCache,
    invalidateStudentFilterMetadataCache,
    invalidateStudentIdsCache,
    invalidateStudentsCache,
    invalidateStudentVerifyCache,
} from 'src/lib/redis/redisClient';
export const dynamic = 'force-dynamic';
export async function enrollSelectedApplicant({ websiteId, circular, applicant, meritPosition }: any) {
    try {
        const currentYear = new Date().getFullYear();
        const cleanEmail = applicant.email ? applicant.email.toLowerCase().trim() : '';
        const academicConfig = await getWebsiteAcademicConfig(websiteId);
        let studentId = applicant.enrolled_student_id;
        if (!studentId && cleanEmail) {
            const existingStudent = await queryDb(`SELECT student_id AS id FROM website_student_info WHERE website_id = $1 AND LOWER(email) = $2 LIMIT 1`, [websiteId, cleanEmail]);
            if (existingStudent.rows.length > 0) {
                studentId = existingStudent.rows[0].id;
            }
        }
        if (!studentId) {
            const regSeq = 1000 + parseInt(applicant.id, 10);
            let regNo = `${currentYear}${regSeq}`;
            let counter = 0;
            while (true) {
                const check = await queryDb(`SELECT id FROM website_students WHERE website_id = $1 AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2)) LIMIT 1`, [websiteId, regNo]);
                if (check.rows.length === 0)
                    break;
                counter++;
                regNo = `${currentYear}${regSeq + counter}`;
            }
            const studentUniqueId = `STU${currentYear}${regSeq}`;
            const rollNo = applicant.exam_roll || String(meritPosition || regSeq);
            const deptId = academicConfig.use_department ? (circular.department_id || null) : null;
            const classId = academicConfig.use_class ? (circular.class_id || null) : null;
            const sessionId = academicConfig.use_session ? (circular.session_id || null) : null;
            const newStudentRes = await queryDb(`INSERT INTO website_students (
          website_id, department_id, class_id, session_id,
          registration_no, roll_no, is_completed
        ) VALUES (
          $1, $2, $3, $4,
          $5, $6, FALSE
        )
        ON CONFLICT (website_id, registration_no) DO UPDATE SET
          roll_no = EXCLUDED.roll_no,
          updated_at = CURRENT_TIMESTAMP
        RETURNING id`, [
                websiteId,
                deptId,
                classId,
                sessionId,
                regNo,
                rollNo,
            ]);
            studentId = newStudentRes.rows[0].id;
            const studentInfoData = {
                name: applicant.applicant_name,
                email: cleanEmail || null,
                number: applicant.phone || null,
                ...(applicant.info_data || {})
            };
            const admissionSnapshot = {
                application_no: applicant.application_no || null,
                admission_id: circular.id || null,
                exam_roll: applicant.exam_roll || null,
                exam_score: applicant.score ?? null,
                merit_position: meritPosition ?? applicant.merit_position ?? null,
                raw_applicant_info: applicant.info_data || {},
            };
            await queryDb(`INSERT INTO website_student_info (
          website_id, student_id, student_unique_id, name, email, phone, number,
          admission_applicant_id, admission_snapshot,
          is_active, verification_status, is_registered, data, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6, $6,
          $7, $8::jsonb,
          FALSE, 'pending_setup', FALSE, $9, CURRENT_TIMESTAMP
        )
        ON CONFLICT (student_id) DO UPDATE SET
          student_unique_id = COALESCE(website_student_info.student_unique_id, EXCLUDED.student_unique_id),
          name = COALESCE(website_student_info.name, EXCLUDED.name),
          email = COALESCE(website_student_info.email, EXCLUDED.email),
          phone = COALESCE(website_student_info.phone, EXCLUDED.phone),
          number = COALESCE(website_student_info.number, EXCLUDED.number),
          admission_applicant_id = COALESCE(website_student_info.admission_applicant_id, EXCLUDED.admission_applicant_id),
          data = website_student_info.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP`, [
                websiteId,
                studentId,
                studentUniqueId,
                applicant.applicant_name || null,
                cleanEmail || null,
                applicant.phone || null,
                applicant.id || null,
                JSON.stringify(admissionSnapshot),
                JSON.stringify(studentInfoData)
            ]);
            const studentAddrData = {
                ...(applicant.address_data || {})
            };
            await queryDb(`INSERT INTO website_student_addresses (
          website_id, student_id, data, updated_at
        ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id) DO UPDATE SET
          data = website_student_addresses.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP`, [websiteId, studentId, JSON.stringify(studentAddrData)]);
            const studentGuardData = {
                ...(applicant.guardian_data || {})
            };
            await queryDb(`INSERT INTO website_student_guardians (
          website_id, student_id, data, updated_at
        ) VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
        ON CONFLICT (student_id) DO UPDATE SET
          data = website_student_guardians.data || EXCLUDED.data,
          updated_at = CURRENT_TIMESTAMP`, [websiteId, studentId, JSON.stringify(studentGuardData)]);
            if (applicant.photo_url) {
                await queryDb(`INSERT INTO website_student_pictures (
            website_id, student_id, image_url, image_id, is_primary
          ) VALUES ($1, $2, $3, $4, TRUE)
          ON CONFLICT DO NOTHING`, [websiteId, studentId, applicant.photo_url, applicant.photo_public_id || applicant.photo_id || null]);
            }
            if (applicant.signature_url) {
                await queryDb(`INSERT INTO website_student_signatures (
            website_id, student_id, signature_url, signature_id
          ) VALUES ($1, $2, $3, $4)
          ON CONFLICT (student_id) DO UPDATE SET
            signature_url = EXCLUDED.signature_url,
            updated_at = CURRENT_TIMESTAMP`, [websiteId, studentId, applicant.signature_url, applicant.signature_public_id || applicant.signature_id || null]);
            }
        }
        await queryDb(`UPDATE website_admission_applicants
       SET status = 'enrolled',
           enrolled_student_id = $1,
           enrolled_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2`, [studentId, applicant.id]);
        return studentId;
    }
    catch (err: any) {
        console.error(`Error enrolling applicant ID ${applicant?.id}:`, err);
        return null;
    }
}
export async function autoPublishDueResults(websiteId: any) {
    try {
        const dueRes = await queryDb(`
      SELECT a.id, a.title, a.department_id, a.class_id, a.session_id
      FROM website_admissions a
      WHERE a.website_id = $1 
        AND a.result_date IS NOT NULL 
        AND a.result_date <= CURRENT_DATE
        AND a.is_result_published = FALSE
    `, [websiteId]);
        for (const circ of dueRes.rows) {
            const selRes = await queryDb(`
        SELECT a.id, a.application_no, a.exam_roll, a.applicant_name, a.score,
               a.selection_notes, a.email, a.phone, a.merit_position,
               inf.data AS info_data,
               g.data AS guardian_data,
               addr.data AS address_data,
               a.enrolled_student_id,
               img.photo_url,
               img.photo_public_id,
               img.signature_url,
               img.signature_public_id
        FROM website_admission_applicants a
        LEFT JOIN website_admission_applicant_info inf ON inf.applicant_id = a.id
        LEFT JOIN website_admission_applicant_guardians g ON g.applicant_id = a.id
        LEFT JOIN website_admission_applicant_addresses addr ON addr.applicant_id = a.id
        LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
        WHERE a.website_id = $1 AND a.admission_id = $2 AND a.status IN ('selected', 'accepted', 'enrolled')
        ORDER BY a.score DESC NULLS LAST, a.created_at ASC
      `, [websiteId, circ.id]);
            let merit = 1;
            for (const cand of selRes.rows) {
                await queryDb(`
          INSERT INTO website_admission_results (
            website_id, admission_id, applicant_id, roll_no, applicant_name,
            merit_position, score, selection_status, remarks, is_published, published_at
          ) VALUES (
            $1, $2, $3, $4, $5,
            $6, $7, 'selected', $8, true, CURRENT_TIMESTAMP
          )
          ON CONFLICT (admission_id, applicant_id) DO UPDATE SET
            roll_no = EXCLUDED.roll_no,
            applicant_name = EXCLUDED.applicant_name,
            score = EXCLUDED.score,
            merit_position = EXCLUDED.merit_position,
            is_published = true,
            updated_at = CURRENT_TIMESTAMP
        `, [
                    websiteId,
                    circ.id,
                    cand.id,
                    cand.exam_roll || `ROL-${cand.id}`,
                    cand.applicant_name,
                    merit,
                    cand.score || 0.00,
                    cand.selection_notes || 'Selected in Official Merit Intake'
                ]);
                await enrollSelectedApplicant({
                    websiteId,
                    circular: circ,
                    applicant: cand,
                    meritPosition: merit
                });
                merit++;
            }
            await queryDb(`
        UPDATE website_admissions
        SET is_result_published = TRUE,
            result_published_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND website_id = $2
      `, [circ.id, websiteId]);
        }
        if (dueRes.rows.length > 0) {
            await Promise.all([
                invalidateAdmissionsCache(websiteId),
                invalidateStudentsCache(websiteId),
                invalidateStudentVerifyCache(websiteId),
                invalidateStudentFilterMetadataCache(websiteId),
                invalidateStudentIdsCache(websiteId),
                invalidateStudentExitsCache(websiteId),
            ]).catch(() => {});
        }
    }
    catch (err: any) {
        console.error('Error auto-publishing due results:', err);
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const admission_id = body.admission_id || body.circular_id;
        const { remarks_template = 'Selected in Official Merit Intake' } = body;
        if (!admission_id) {
            return NextResponse.json({ success: false, error: 'admission_id or circular_id is required.' }, { status: 400 });
        }
        const admId = parseInt(admission_id, 10);
        const admCheck = await queryDb(`
      SELECT id, title, department_id, class_id, session_id
      FROM website_admissions
      WHERE id = $1 AND website_id = $2
    `, [admId, auth.website.id]);
        if (admCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        const circular = admCheck.rows[0];
        const staffId = resolveStaffActorId(auth);
        const selectedRes = await queryDb(`
      SELECT a.id, a.application_no, a.exam_roll, a.applicant_name, a.score,
             a.selection_notes, a.email, a.phone, a.merit_position,
             inf.data AS info_data,
             g.data AS guardian_data,
             addr.data AS address_data,
             a.enrolled_student_id,
             img.photo_url,
             img.photo_public_id,
             img.signature_url,
             img.signature_public_id
      FROM website_admission_applicants a
      LEFT JOIN website_admission_applicant_info inf ON inf.applicant_id = a.id
      LEFT JOIN website_admission_applicant_guardians g ON g.applicant_id = a.id
      LEFT JOIN website_admission_applicant_addresses addr ON addr.applicant_id = a.id
      LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
      WHERE a.website_id = $1 AND a.admission_id = $2 AND a.status IN ('selected', 'accepted', 'enrolled')
      ORDER BY a.score DESC NULLS LAST, a.created_at ASC
    `, [auth.website.id, admId]);
        if (selectedRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'No accepted/selected candidates found for this circular. Please select candidates before publishing results.'
            }, { status: 400 });
        }
        await queryDb(`
      DELETE FROM website_admission_results
      WHERE website_id = $1 AND admission_id = $2
    `, [auth.website.id, admId]);
        let merit = 1;
        let enrolledCount = 0;
        for (const cand of selectedRes.rows) {
            await queryDb(`
        INSERT INTO website_admission_results (
          website_id, admission_id, applicant_id, roll_no, applicant_name,
          merit_position, score, selection_status, remarks, is_published,
          published_by_staff_id, published_at
        ) VALUES (
          $1, $2, $3, $4, $5,
          $6, $7, 'selected', $8, true,
          $9, CURRENT_TIMESTAMP
        )
      `, [
                auth.website.id,
                admId,
                cand.id,
                cand.exam_roll || `ROL-${cand.id}`,
                cand.applicant_name,
                merit,
                cand.score || 0.00,
                cand.selection_notes || remarks_template,
                staffId
            ]);
            const enrolledStudentId = await enrollSelectedApplicant({
                websiteId: auth.website.id,
                circular,
                applicant: cand,
                meritPosition: merit
            });
            if (enrolledStudentId) {
                enrolledCount++;
            }
            merit++;
        }
        await queryDb(`
      UPDATE website_admissions
      SET is_result_published = TRUE,
          result_published_at = CURRENT_TIMESTAMP,
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $1 AND website_id = $2
    `, [admId, auth.website.id]);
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
            message: `Results published for ${selectedRes.rows.length} candidates. Registered ${enrolledCount} students into website_students.`,
            published_count: selectedRes.rows.length,
            enrolled_count: enrolledCount,
            circular: circular
        });
    }
    catch (error: any) {
        console.error('Error in POST /staff/panel/admissions/results/publish:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        await autoPublishDueResults(auth.website.id);
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const permissions = getAdmissionActionPermissions(auth);
        const { searchParams } = new URL(request.url);
        const admissionId = searchParams.get('admission_id') || searchParams.get('circular_id');

        const payload = await fetchAdmissionResultsCache(auth.website.id, `results:${admissionId || 'all'}`, async () => {
            let sql = `
      SELECT r.*, a.email, a.phone, a.application_no, a.exam_roll,
             a.status AS applicant_status, a.enrolled_student_id,
             adm.title AS circular_title, adm.is_result_published, adm.result_published_at,
             d.name AS department_name,
             c.name AS class_name,
             ses.name AS session_name,
             img.photo_url
      FROM website_admission_results r
      JOIN website_admission_applicants a ON a.id = r.applicant_id
      JOIN website_admissions adm ON adm.id = r.admission_id
      LEFT JOIN website_departments d ON d.id = adm.department_id
      LEFT JOIN website_classes c ON c.id = adm.class_id
      LEFT JOIN website_sessions ses ON ses.id = adm.session_id
      LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
      WHERE r.website_id = $1
    `;
            const params: any[] = [auth.website.id];
            if (admissionId) {
                sql += ` AND r.admission_id = $2`;
                params.push(parseInt(admissionId, 10));
            }
            sql += ` ORDER BY r.merit_position ASC NULLS LAST, r.score DESC`;
            const [res, selectedCountRes] = await Promise.all([
                queryDb(sql, params),
                queryDb(
                    `SELECT COUNT(*)::int AS cnt FROM website_admission_applicants
                 WHERE website_id = $1 AND status IN ('selected', 'accepted', 'enrolled')${admissionId ? ' AND admission_id = $2' : ''}`,
                    params
                ),
            ]);
            const enrichedResults = res.rows.map((row: any) => ({
                ...row,
                merit_rank: row.merit_position ?? null,
                merit_score: row.score ?? 0,
                status: row.selection_status || 'selected',
            }));
            return {
                results: enrichedResults,
                total_published: enrichedResults.length,
                total_selected_available: selectedCountRes.rows[0]?.cnt || 0,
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
        console.error('Error in GET /staff/panel/admissions/results/publish:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
