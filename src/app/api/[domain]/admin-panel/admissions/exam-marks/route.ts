import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getAdmissionActionPermissions, verifyAdmissionAdminAccess } from 'src/lib/middleware/admission-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchAdmissionApplicantsCache, invalidateAdmissionsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const admissionId = searchParams.get('admission_id');
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const permissions = getAdmissionActionPermissions(auth);
        if (!admissionId) {
            const circulars = await fetchAdmissionApplicantsCache(auth.website.id, 'exam-circulars', async () => {
                const circularsRes = await queryDb(`
        SELECT a.id, a.title, a.start_date, a.end_date, a.capacity,
               a.department_id, a.class_id, a.session_id, a.semester_id,
               d.name AS department_name,
               c.name AS class_name, c.max_seats AS class_max_seats,
               ses.name AS session_name,
               sem.name AS semester_name,
               ex.exam_date, ex.admit_publish_date, ex.venue AS exam_venue
        FROM website_admissions a
        LEFT JOIN website_departments d ON d.id = a.department_id
        LEFT JOIN website_classes c ON c.id = a.class_id
        LEFT JOIN website_sessions ses ON ses.id = a.session_id
        LEFT JOIN website_semesters sem ON sem.id = a.semester_id
        LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
        WHERE a.website_id = $1 AND a.selection_method = 'exam'
        ORDER BY a.created_at DESC
      `, [auth.website.id]);
                return circularsRes.rows;
            });
            return NextResponse.json({
                success: true,
                academic_config: academicConfig,
                academicConfig,
                permissions,
                circulars,
            });
        }
        const admId = parseInt(admissionId, 10);
        const statusParam = searchParams.get('status') || '';
        const payload = await fetchAdmissionApplicantsCache(auth.website.id, `exam-marks:${admId}:${statusParam || 'eligible'}`, async () => {
            const circularRes = await queryDb(`
      SELECT a.id, a.title, a.capacity, a.selection_method, a.result_date,
             a.department_id, a.class_id, a.session_id, a.semester_id,
             d.name AS department_name,
             c.name AS class_name, c.max_seats AS class_max_seats,
             ses.name AS session_name,
             sem.name AS semester_name,
             ex.id AS exam_id, ex.exam_date, ex.admit_publish_date, ex.venue, ex.instructions
      FROM website_admissions a
      LEFT JOIN website_departments d ON d.id = a.department_id
      LEFT JOIN website_classes c ON c.id = a.class_id
      LEFT JOIN website_sessions ses ON ses.id = a.session_id
      LEFT JOIN website_semesters sem ON sem.id = a.semester_id
      LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
      WHERE a.id = $1 AND a.website_id = $2
    `, [admId, auth.website.id]);
            if (circularRes.rows.length === 0) {
                return null;
            }
            const circular = circularRes.rows[0];
            const subjectsRes = await queryDb(`
      SELECT id, title, mark, time
      FROM website_admission_exam_subjects
      WHERE admission_id = $1 AND website_id = $2
      ORDER BY id ASC
    `, [admId, auth.website.id]);
            const subjects = subjectsRes.rows;
            const appValues: any[] = [admId, auth.website.id];
            let statusFilterSql = `AND a.status IN ('completed', 'selected', 'accepted', 'rejected')`;
            if (statusParam === 'all') {
                statusFilterSql = '';
            }
            else if (statusParam) {
                appValues.push(statusParam);
                statusFilterSql = `AND a.status = $3`;
            }
            const applicantsRes = await queryDb(`
      SELECT a.id, a.application_no, a.exam_roll,
             COALESCE(a.exam_roll, 'ROL-' || a.id) AS roll_no,
             a.applicant_name, a.email, a.phone,
             a.status, a.score, a.merit_position,
             COALESCE(inf.data->>'last_class', '') AS last_class,
             COALESCE(inf.data->>'last_class_grade', inf.data->>'previous_gpa', '') AS last_class_grade,
             COALESCE(inf.data->>'last_institution', inf.data->>'previous_school', '') AS last_institution,
             COALESCE(p.payment_status, 'unpaid') AS payment_status,
             COALESCE(img.photo_url, inf.data->>'photo_url') AS photo_url
      FROM website_admission_applicants a
      LEFT JOIN website_admission_fee_payments p ON p.applicant_id = a.id
      LEFT JOIN website_admission_applicant_images img ON img.applicant_id = a.id
      LEFT JOIN website_admission_applicant_info inf ON inf.applicant_id = a.id
      WHERE a.admission_id = $1 AND a.website_id = $2
        ${statusFilterSql}
      ORDER BY a.score DESC NULLS LAST, a.created_at ASC
    `, appValues);
            const marksRes = await queryDb(`
      SELECT m.id, m.subject_id, m.applicant_id, m.marks_obtained, m.remarks
      FROM website_admission_exam_marks m
      WHERE m.admission_id = $1 AND m.website_id = $2
    `, [admId, auth.website.id]);
            const marksByApplicant: any = {};
            for (const m of marksRes.rows) {
                if (!marksByApplicant[m.applicant_id]) {
                    marksByApplicant[m.applicant_id] = {};
                }
                marksByApplicant[m.applicant_id][m.subject_id] = {
                    marks_obtained: parseFloat(m.marks_obtained) || 0,
                    remarks: m.remarks || ''
                };
            }
            const applicantsWithMarks = applicantsRes.rows.map((app: any) => {
                const appMarks = marksByApplicant[app.id] || {};
                let totalMarksObtained = 0;
                let totalMaxMarks = 0;
                const marksBreakdown = subjects.map((sub: any) => {
                    const markEntry = appMarks[sub.id];
                    const obtained = markEntry ? markEntry.marks_obtained : null;
                    if (obtained !== null) {
                        totalMarksObtained += obtained;
                    }
                    totalMaxMarks += parseFloat(sub.mark) || 0;
                    return {
                        subject_id: sub.id,
                        subject_title: sub.title,
                        max_mark: parseFloat(sub.mark) || 0,
                        marks_obtained: obtained,
                        remarks: markEntry?.remarks || ''
                    };
                });
                return {
                    ...app,
                    marks_breakdown: marksBreakdown,
                    total_marks_obtained: totalMarksObtained,
                    total_max_marks: totalMaxMarks,
                    marks_percentage: totalMaxMarks > 0 ? ((totalMarksObtained / totalMaxMarks) * 100).toFixed(2) : 0
                };
            });
            return {
                circular,
                subjects,
                applicants: applicantsWithMarks,
            };
        });
        if (!payload) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            academicConfig,
            permissions,
            ...payload,
        });
    }
    catch (error: any) {
        console.error('Error in GET /admin/panel/admissions/exam-marks:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { admission_id, marks_records = [] } = body;
        if (!admission_id) {
            return NextResponse.json({ success: false, error: 'admission_id is required.' }, { status: 400 });
        }
        if (!Array.isArray(marks_records) || marks_records.length === 0) {
            return NextResponse.json({ success: false, error: 'marks_records must be a non-empty array.' }, { status: 400 });
        }
        const admId = parseInt(admission_id, 10);
        const checkRes = await queryDb(`SELECT id FROM website_admissions WHERE id = $1 AND website_id = $2`, [admId, auth.website.id]);
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        let updatedCount = 0;
        for (const record of marks_records) {
            const { applicant_id, subject_id, marks_obtained, remarks } = record;
            if (!applicant_id || !subject_id)
                continue;
            const marksVal = Math.max(0, parseFloat(marks_obtained) || 0);
            await queryDb(`
        INSERT INTO website_admission_exam_marks (
          website_id, admission_id, subject_id, applicant_id, marks_obtained, remarks
        ) VALUES (
          $1, $2, $3, $4, $5, $6
        )
        ON CONFLICT (admission_id, subject_id, applicant_id)
        DO UPDATE SET
          marks_obtained = EXCLUDED.marks_obtained,
          remarks = EXCLUDED.remarks,
          updated_at = CURRENT_TIMESTAMP
      `, [
                auth.website.id,
                admId,
                parseInt(subject_id, 10),
                parseInt(applicant_id, 10),
                marksVal,
                remarks || null
            ]);
            updatedCount++;
        }
        await queryDb(`
      UPDATE website_admission_applicants a
      SET score = COALESCE((
        SELECT SUM(m.marks_obtained)
        FROM website_admission_exam_marks m
        WHERE m.applicant_id = a.id AND m.admission_id = $1
      ), 0),
      updated_at = CURRENT_TIMESTAMP
      WHERE a.admission_id = $1 AND a.website_id = $2
    `, [admId, auth.website.id]);
        await invalidateAdmissionsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Successfully saved ${updatedCount} subject marks entries. Total scores recalculated.`,
            updated_count: updatedCount
        });
    }
    catch (error: any) {
        console.error('Error in POST /admin/panel/admissions/exam-marks:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
