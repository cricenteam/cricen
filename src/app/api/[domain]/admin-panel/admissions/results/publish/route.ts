import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import {
    getAdmissionActionPermissions,
    resolveAdminActorId,
    verifyAdmissionAdminAccess,
} from 'src/lib/middleware/admission-auth';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
    fetchAdmissionResultsCache,
    invalidateAdmissionsCache,
} from 'src/lib/redis/redisClient';
import { autoPublishDueResults } from 'src/lib/admissions/resultPublishHelper';
export const dynamic = 'force-dynamic';

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const admission_id = body.admission_id || body.circular_id;
        const { remarks_template = 'Selected in Official Merit Intake', notify_applicants = true } = body;
        if (!admission_id) {
            return NextResponse.json({ success: false, error: 'admission_id or circular_id is required.' }, { status: 400 });
        }
        const admId = parseInt(admission_id, 10);
        const admCheck = await queryDb(`
      SELECT id, title, department_id, class_id, session_id, semester_id
      FROM website_admissions
      WHERE id = $1 AND website_id = $2
    `, [admId, auth.website.id]);
        if (admCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        const circular = admCheck.rows[0];
        const adminId = resolveAdminActorId(auth);
        const selectedRes = await queryDb(`
      SELECT a.id, a.application_no, a.exam_roll, a.applicant_name, a.score,
             a.selection_notes, a.email, a.phone, a.merit_position
      FROM website_admission_applicants a
      WHERE a.website_id = $1 AND a.admission_id = $2 AND a.status IN ('selected', 'accepted', 'enrolled')
      ORDER BY a.merit_position ASC NULLS LAST, a.score DESC NULLS LAST, a.created_at ASC
    `, [auth.website.id, admId]);
        if (selectedRes.rows.length === 0) {
            return NextResponse.json({
                success: false,
                error: 'No accepted/selected candidates found for this circular. Please select candidates before publishing results.'
            }, { status: 400 });
        }

        await withTransaction(async (txQuery) => {
            await txQuery(`DELETE FROM website_admission_results WHERE website_id = $1 AND admission_id = $2`, [auth.website.id, admId]);
            let merit = 1;
            for (const cand of selectedRes.rows) {
                await txQuery(`
          INSERT INTO website_admission_results (
            website_id, admission_id, applicant_id, roll_no, applicant_name,
            merit_position, score, selection_status, remarks, is_published,
            published_by_admin_id, published_at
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
                    adminId
                ]);
                merit++;
            }
            await txQuery(`
        UPDATE website_admissions
        SET is_result_published = TRUE,
            result_published_at = CURRENT_TIMESTAMP,
            updated_at = CURRENT_TIMESTAMP
        WHERE id = $1 AND website_id = $2
      `, [admId, auth.website.id]);
        });

        let smsNotified = 0;
        let emailNotified = 0;
        if (notify_applicants) {
            let meritRank = 1;
            for (const cand of selectedRes.rows) {
                if (cand.phone || cand.email) {
                    const msg = `Congratulations ${cand.applicant_name}! Results for ${circular.title} are published. You are selected (Merit Rank #${meritRank}, App #${cand.application_no}). Visit the Applicant Portal for admission instructions.`;
                    const notifyRes = await notifyRecipientWithSmsFallback({
                        websiteId: auth.website.id,
                        websiteName: auth.website.name || 'Campus Admissions',
                        phone: cand.phone,
                        email: cand.email,
                        recipientName: cand.applicant_name,
                        recipientType: 'applicant',
                        recipientId: cand.id,
                        purpose: 'admission_result',
                        smsMessage: msg,
                        emailSubject: `${circular.title} — Admission Result Published`,
                        emailParagraphs: [msg],
                    }).catch(() => ({ channel: 'none' }));
                    if (notifyRes.channel === 'sms') smsNotified++;
                    else if (notifyRes.channel === 'email') emailNotified++;
                }
                meritRank++;
            }
        }

        await invalidateAdmissionsCache(auth.website.id).catch(() => {});
        return NextResponse.json({
            success: true,
            message: `Results published for ${selectedRes.rows.length} selected candidates. You can now admit a chosen number of students from Admission Enrollment.`,
            published_count: selectedRes.rows.length,
            enrolled_count: 0,
            notified: { sms: smsNotified, email: emailNotified },
            circular
        });
    }
    catch (error: any) {
        console.error('Error in POST /admin/panel/admissions/results/publish:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdmissionAdminAccess(request, context, 'view');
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
             sem.name AS semester_name,
             img.photo_url
      FROM website_admission_results r
      JOIN website_admission_applicants a ON a.id = r.applicant_id
      JOIN website_admissions adm ON adm.id = r.admission_id
      LEFT JOIN website_departments d ON d.id = adm.department_id
      LEFT JOIN website_classes c ON c.id = adm.class_id
      LEFT JOIN website_sessions ses ON ses.id = adm.session_id
      LEFT JOIN website_semesters sem ON sem.id = adm.semester_id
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
        console.error('Error in GET /admin/panel/admissions/results/publish:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
