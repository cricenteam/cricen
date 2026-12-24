import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import {
    bulkRegisterEligibleStudentsForExam,
    dispatchExamNotification,
    loadExamScopesMap,
    parseIdArray,
    registerStudentForExamTx,
} from 'src/lib/exams/examEngine';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search') || '';
        const examId = searchParams.get('exam_id');
        const classId = searchParams.get('class_id');
        const candidateStatus = searchParams.get('candidate_status');
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '10', 10)));
        const offset = (page - 1) * limit;
        let whereClause = 'WHERE cand.website_id = $1';
        const params = [auth.website.id];
        if (search) {
            params.push(`%${search}%`);
            whereClause += ` AND (COALESCE(info.name, info.data->>'name', '') ILIKE $${params.length} OR cand.roll_no ILIKE $${params.length} OR cand.registration_no ILIKE $${params.length} OR cand.admit_card_number ILIKE $${params.length} OR e.name ILIKE $${params.length})`;
        }
        if (examId && examId !== 'all') {
            params.push(examId);
            whereClause += ` AND cand.exam_id = $${params.length}`;
        }
        if (classId && classId !== 'all') {
            params.push(classId);
            whereClause += ` AND COALESCE(e.class_id, s.class_id) = $${params.length}`;
        }
        if (candidateStatus && candidateStatus !== 'all') {
            params.push(candidateStatus);
            whereClause += ` AND cand.candidate_status = $${params.length}`;
        }
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total 
       FROM website_exam_candidates cand
       LEFT JOIN website_students s ON s.id = cand.student_id AND s.website_id = cand.website_id
       LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = cand.website_id
       LEFT JOIN website_exams e ON e.id = cand.exam_id AND e.website_id = cand.website_id
       ${whereClause}`, params);
        const total = countRes.rows[0]?.total || 0;
        const dataQuery = `
      SELECT cand.*,
             e.name AS exam_name,
             e.term AS exam_term,
             e.start_date AS exam_start_date,
             e.end_date AS exam_end_date,
             COALESCE(info.name, info.data->>'name') AS student_name,
             COALESCE(info.email, info.data->>'email') AS student_email,
             COALESCE(info.number, info.phone, info.data->>'number') AS student_phone,
             c.name AS class_name,
             c.code AS class_code,
             ses.name AS session_name,
             st.name AS approver_name,
             COALESCE(pay.total_fee, 0)::numeric AS total_fee,
             COALESCE(pay.total_paid, 0)::numeric AS total_paid,
             COALESCE(pay.payment_status, 'unpaid') AS payment_status
      FROM website_exam_candidates cand
      LEFT JOIN website_exams e ON e.id = cand.exam_id AND e.website_id = cand.website_id
      LEFT JOIN website_students s ON s.id = cand.student_id AND s.website_id = cand.website_id
      LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = cand.website_id
      LEFT JOIN website_classes c ON c.id = COALESCE(s.class_id, e.class_id) AND c.website_id = cand.website_id
      LEFT JOIN website_sessions ses ON ses.id = COALESCE(s.session_id, e.session_id) AND ses.website_id = cand.website_id
      LEFT JOIN website_admins st ON st.id = cand.approved_by AND st.website_id = cand.website_id
      LEFT JOIN (
        SELECT candidate_id,
               SUM(amount)::numeric AS total_fee,
               SUM(paid_amount)::numeric AS total_paid,
               CASE
                 WHEN BOOL_AND(payment_status = 'paid') THEN 'paid'
                 WHEN BOOL_OR(payment_status IN ('paid', 'partially_paid')) THEN 'partially_paid'
                 ELSE 'pending'
               END AS payment_status
        FROM website_exam_fee_payments
        WHERE website_id = $1 AND candidate_id IS NOT NULL
        GROUP BY candidate_id
      ) pay ON pay.candidate_id = cand.id
      ${whereClause}
      ORDER BY cand.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
        const dataRes = await queryDb(dataQuery, [...params, limit, offset]);
        const candidates = dataRes.rows || [];
        const candIds = candidates.map((c: any) => c.id);
        const subjByCand: Record<string, any[]> = {};
        if (candIds.length > 0) {
            const subjRes = await queryDb(
                `SELECT cs.candidate_id, cs.academic_subject_id, cs.subject_id, cs.subject_fee,
                        ws.name AS subject_name, ws.code AS subject_code
                 FROM website_exam_candidate_subjects cs
                 JOIN website_subjects ws ON ws.id = cs.subject_id AND ws.website_id = cs.website_id
                 WHERE cs.website_id = $1 AND cs.candidate_id = ANY($2::bigint[])
                 ORDER BY ws.name ASC`,
                [auth.website.id, candIds]
            );
            for (const row of subjRes.rows || []) {
                const k = String(row.candidate_id);
                if (!subjByCand[k]) subjByCand[k] = [];
                subjByCand[k].push(row);
            }
        }
        return NextResponse.json({
            success: true,
            candidates: candidates.map((c: any) => ({
                ...c,
                registered_subjects: subjByCand[String(c.id)] || [],
            })),
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching exam candidates:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch exam candidates.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'create');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json();
        const {
            exam_id,
            student_id,
            student_ids,
            mode = 'single',
            academic_subject_ids,
            subject_ids,
            candidate_status = 'approved',
            remarks = '',
            notify_students = true,
        } = body;
        if (!exam_id) {
            return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
        }

        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const requestedSubjectIds =
            parseIdArray(academic_subject_ids).length > 0
                ? parseIdArray(academic_subject_ids)
                : parseIdArray(subject_ids);
        const approverAdminId = auth.actor?.type === 'admin' ? Number(auth.actor.id) || null : null;
        const safeStatus = (['pending', 'approved', 'admit_issued'].includes(String(candidate_status))
            ? candidate_status
            : 'approved') as 'pending' | 'approved' | 'admit_issued';

        if (mode === 'bulk_eligible' || mode === 'selected' || Array.isArray(student_ids)) {
            const parsedStudentIds = mode === 'bulk_eligible' ? [] : parseIdArray(student_ids);
            if (mode !== 'bulk_eligible' && parsedStudentIds.length === 0) {
                return NextResponse.json(
                    { success: false, error: 'Select at least one student or choose Register All Eligible Students.' },
                    { status: 400 }
                );
            }
            const bulkRes = await bulkRegisterEligibleStudentsForExam({
                website: auth.website,
                examId: Number(exam_id),
                academicConfig,
                studentIds: parsedStudentIds,
                requestedSubjectIds,
                candidateStatus: safeStatus,
                approverAdminId,
                remarks: remarks || null,
                notifyStudents: notify_students !== false,
            });
            await invalidateExamsCache(auth.website.id);
            return NextResponse.json({
                success: true,
                message: `Registered ${bulkRes.registered_count} student(s) (${bulkRes.skipped_count} already registered).`,
                ...bulkRes,
            });
        }

        if (!student_id) {
            return NextResponse.json({ success: false, error: 'Exam ID and Student ID are required.' }, { status: 400 });
        }

        const [examRes, studentRes] = await Promise.all([
            queryDb(`SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [exam_id, auth.website.id]),
            queryDb(
                `SELECT s.id, s.website_id, s.class_id, s.section_id, s.department_id, s.session_id, s.semester_id,
                        s.roll_no, s.registration_no, COALESCE(s.student_type, 'regular') AS student_type,
                        COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                        COALESCE(i.email, i.data->>'email') AS email,
                        COALESCE(i.phone, i.number, i.data->>'phone') AS phone
                 FROM website_students s
                 LEFT JOIN website_student_info i ON i.student_id = s.id AND i.website_id = s.website_id
                 WHERE s.id = $1 AND s.website_id = $2
                 LIMIT 1`,
                [student_id, auth.website.id]
            ),
        ]);
        if (examRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
        }
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
        }

        const exam = examRes.rows[0];
        const student = studentRes.rows[0];
        const scopesMap = await loadExamScopesMap(auth.website.id, [exam.id]);
        const scopes = scopesMap[String(exam.id)] || [];

        const regResult = await withTransaction((tx) =>
            registerStudentForExamTx(tx, {
                website: auth.website,
                exam,
                student,
                scopes,
                academicConfig,
                requestedSubjectIds,
                candidateStatus: safeStatus,
                approverAdminId,
                remarks: remarks || null,
            })
        );

        if (regResult.alreadyRegistered) {
            return NextResponse.json(
                { success: false, error: 'Student is already registered as candidate for this exam.' },
                { status: 409 }
            );
        }

        if (notify_students !== false) {
            await dispatchExamNotification({
                website: auth.website,
                student,
                exam,
                breakdown: regResult.breakdown,
                invoiceNo: regResult.payment?.invoice_no || null,
                titlePrefix: 'Exam Registration & Fee Invoice',
            });
        }
        await invalidateExamsCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Exam candidate registered successfully with calculated fee invoice.',
            candidate: regResult.candidate,
            payment: regResult.payment,
            breakdown: regResult.breakdown,
            subjects: regResult.subjects,
        });
    }
    catch (error: any) {
        console.error('Error creating exam candidate:', error);
        return NextResponse.json({ success: false, error: 'Failed to create exam candidate.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json();
        const { id, candidate_status, admit_card_number, remarks, auto_generate_admit } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Candidate ID is required.' }, { status: 400 });
        }
        let finalAdmitCard = admit_card_number;
        if (auto_generate_admit || candidate_status === 'admit_issued') {
            if (!finalAdmitCard) {
                finalAdmitCard = `ADM-${Date.now().toString().slice(-6)}-${id}`;
            }
        }
        const approverAdminId = auth.actor?.type === 'admin' ? auth.actor.id : null;
        const updateRes = await queryDb(`UPDATE website_exam_candidates
       SET candidate_status = COALESCE($3, candidate_status),
           admit_card_number = CASE 
             WHEN $4 IS NOT NULL THEN $4 
             WHEN $3 = 'admit_issued' AND admit_card_number IS NULL THEN CONCAT('ADM-', id, '-', EXTRACT(EPOCH FROM CURRENT_TIMESTAMP)::bigint % 100000)
             ELSE admit_card_number 
           END,
           remarks = COALESCE($5, remarks),
           approved_by = CASE WHEN $3 IN ('approved', 'admit_issued') THEN COALESCE(approved_by, $6) ELSE approved_by END,
           approved_at = CASE WHEN $3 IN ('approved', 'admit_issued') THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`, [
            id,
            auth.website.id,
            candidate_status || null,
            finalAdmitCard || null,
            remarks !== undefined ? remarks?.trim() : null,
            approverAdminId
        ]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Candidate not found or forbidden.' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            message: 'Candidate record updated successfully.',
            candidate: updateRes.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error updating candidate:', error);
        return NextResponse.json({ success: false, error: 'Failed to update candidate record.' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'delete');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id');
        if (!id) {
            try {
                const body = await request.json();
                id = body?.id;
            }
            catch { }
        }
        if (!id) {
            return NextResponse.json({ success: false, error: 'Candidate ID is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_exam_candidates WHERE id = $1 AND website_id = $2 RETURNING id`, [id, auth.website.id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Candidate not found or already deleted.' }, { status: 404 });
        }
        return NextResponse.json({
            success: true,
            message: 'Candidate registration deleted successfully.'
        });
    }
    catch (error: any) {
        console.error('Error deleting candidate:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete candidate registration.' }, { status: 500 });
    }
}
