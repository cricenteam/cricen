import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';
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
        const status = searchParams.get('status');
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '10', 10)));
        const offset = (page - 1) * limit;
        let whereClause = 'WHERE f.website_id = $1';
        const params = [auth.website.id];
        if (search) {
            params.push(`%${search}%`);
            whereClause += ` AND (f.fee_title ILIKE $${params.length} OR e.name ILIKE $${params.length})`;
        }
        if (examId && examId !== 'all') {
            params.push(examId);
            whereClause += ` AND f.exam_id = $${params.length}`;
        }
        if (classId && classId !== 'all') {
            params.push(classId);
            whereClause += ` AND e.class_id = $${params.length}`;
        }
        if (status && status !== 'all') {
            params.push(status);
            whereClause += ` AND f.status = $${params.length}`;
        }
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total 
       FROM website_exam_fees f
       LEFT JOIN website_exams e ON e.id = f.exam_id AND e.website_id = f.website_id
       ${whereClause}`, params);
        const total = countRes.rows[0]?.total || 0;
        const dataQuery = `
      SELECT f.*,
             e.name AS exam_name,
             e.term AS exam_term,
             e.exam_category,
             e.class_id,
             d.name AS department_name,
             ses.name AS session_name,
             c.name AS class_name,
             c.code AS class_code,
             sec.name AS section_name,
             COALESCE(p.paid_payments_count, 0)::int AS paid_payments_count,
             COALESCE(p.total_collected, 0)::numeric AS total_collected
      FROM website_exam_fees f
      LEFT JOIN website_exams e ON e.id = f.exam_id AND e.website_id = f.website_id
      LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
      LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
      LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
      LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
      LEFT JOIN (
        SELECT fee_id, 
               COUNT(*) FILTER (WHERE payment_status = 'paid')::int AS paid_payments_count,
               SUM(paid_amount)::numeric AS total_collected
        FROM website_exam_fee_payments
        WHERE website_id = $1
        GROUP BY fee_id
      ) p ON p.fee_id = f.id
      ${whereClause}
      ORDER BY f.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
        const dataRes = await queryDb(dataQuery, [...params, limit, offset]);
        return NextResponse.json({
            success: true,
            fees: dataRes.rows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching exam fees:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch exam fees.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'create');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json();
        const { exam_id, fee_title, amount, per_subject_amount = 0, fee_kind = 'base', exam_type = 'all', currency = 'BDT', late_fee = 0, due_date, description = '', status = 'active', notify_students = false } = body;
        if (!exam_id || !fee_title?.trim() || amount === undefined) {
            return NextResponse.json({ success: false, error: 'Exam ID, fee title, and fee amount are required.' }, { status: 400 });
        }
        if (parseFloat(amount) < 0 || parseFloat(per_subject_amount || 0) < 0 || parseFloat(late_fee || 0) < 0) {
            return NextResponse.json({ success: false, error: 'Fee amounts and late fee cannot be negative.' }, { status: 400 });
        }
        const examCheck = await queryDb(`SELECT id, name, term, start_date, end_date, department_id, session_id, semester_id, class_id, section_id, exam_type, allow_irregular FROM website_exams WHERE id = $1 AND website_id = $2`, [exam_id, auth.website.id]);
        if (examCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
        }
        const ex = examCheck.rows[0];
        const validKind = ['base', 'per_subject', 'combined'].includes(String(fee_kind).toLowerCase()) ? String(fee_kind).toLowerCase() : 'base';
        const validType = ['regular', 'improvement', 'retake', 'supplementary', 'all'].includes(String(exam_type).toLowerCase()) ? String(exam_type).toLowerCase() : 'all';
        const insertRes = await queryDb(`INSERT INTO website_exam_fees (
        website_id, exam_id, fee_title, amount, per_subject_amount, fee_kind, exam_type, currency, late_fee, due_date, description, status
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`, [
            auth.website.id,
            exam_id,
            fee_title.trim(),
            parseFloat(amount),
            parseFloat(per_subject_amount || 0),
            validKind,
            validType,
            String(currency || 'BDT').trim().toUpperCase(),
            parseFloat(late_fee || 0),
            due_date || null,
            description?.trim() || null,
            status
        ]);
        if (notify_students && status === 'active') {
            const academicConfig = await getWebsiteAcademicConfig(auth.website);
            const conds = ['s.website_id = $1', 'COALESCE(i.is_active, TRUE) = TRUE'];
            const sp: any[] = [auth.website.id];
            if (academicConfig.use_department && ex.department_id) { sp.push(ex.department_id); conds.push(`s.department_id = $${sp.length}`); }
            if (!ex.allow_irregular && ex.exam_type === 'regular') {
                if (academicConfig.use_session && ex.session_id) { sp.push(ex.session_id); conds.push(`s.session_id = $${sp.length}`); }
                if (academicConfig.use_semester && ex.semester_id) { sp.push(ex.semester_id); conds.push(`s.semester_id = $${sp.length}`); }
                if (academicConfig.use_class && ex.class_id) { sp.push(ex.class_id); conds.push(`s.class_id = $${sp.length}`); }
                if (academicConfig.use_section && ex.section_id) { sp.push(ex.section_id); conds.push(`s.section_id = $${sp.length}`); }
            }
            const stuRes = await queryDb(
                `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                        COALESCE(i.email, i.data->>'email') AS email,
                        COALESCE(i.phone, i.number, i.data->>'phone') AS phone
                 FROM website_students s
                 LEFT JOIN website_student_info i ON i.student_id = s.id
                 WHERE ${conds.join(' AND ')} LIMIT 500`,
                sp
            );
            const instName = auth.website.name || 'Institution Portal';
            const amtDesc = Number(per_subject_amount || 0) > 0
                ? `${currency} ${Number(amount).toFixed(2)} + ${currency} ${Number(per_subject_amount).toFixed(2)}/subject`
                : `${currency} ${Number(amount).toFixed(2)}`;
            for (const stu of stuRes.rows || []) {
                if (!stu.phone && !stu.email) continue;
                await dispatchCommunicationByPurpose({
                    websiteId: Number(auth.website.id),
                    purpose: 'exam',
                    recipientType: 'student',
                    recipientId: Number(stu.id),
                    recipientName: stu.name || 'Student',
                    phone: stu.phone || null,
                    email: stu.email || null,
                    subject: `Exam Fee & Schedule Notice: ${ex.name} - ${instName}`,
                    message: `${instName}: Exam Fee for ${ex.name} (${amtDesc}) is active. Due: ${due_date || 'Check portal'}. Please pay & attend.`,
                    variables: {
                        exam_name: ex.name || '',
                        amount: amtDesc,
                        due_date: due_date ? String(due_date).slice(0, 10) : 'See Student Portal',
                    },
                    manualTrigger: true,
                }).catch(() => {});
            }
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Exam fee created successfully.',
            fee: insertRes.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error creating exam fee:', error);
        return NextResponse.json({ success: false, error: 'Failed to create exam fee.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json();
        const { id, exam_id, fee_title, amount, per_subject_amount, fee_kind, exam_type, currency, late_fee, due_date, description, status } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Fee ID is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_exam_fees
       SET exam_id = COALESCE($3, exam_id),
           fee_title = COALESCE($4, fee_title),
           amount = COALESCE($5, amount),
           per_subject_amount = COALESCE($6, per_subject_amount),
           fee_kind = COALESCE($7, fee_kind),
           exam_type = COALESCE($8, exam_type),
           currency = COALESCE($9, currency),
           late_fee = COALESCE($10, late_fee),
           due_date = $11,
           description = $12,
           status = COALESCE($13, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`, [
            id,
            auth.website.id,
            exam_id || null,
            fee_title ? fee_title.trim() : null,
            amount !== undefined ? parseFloat(amount) : null,
            per_subject_amount !== undefined ? parseFloat(per_subject_amount) : null,
            fee_kind && ['base', 'per_subject', 'combined'].includes(String(fee_kind).toLowerCase()) ? String(fee_kind).toLowerCase() : null,
            exam_type && ['regular', 'improvement', 'retake', 'supplementary', 'all'].includes(String(exam_type).toLowerCase()) ? String(exam_type).toLowerCase() : null,
            currency ? String(currency).trim().toUpperCase() : null,
            late_fee !== undefined ? parseFloat(late_fee) : null,
            due_date || null,
            description !== undefined ? description?.trim() : null,
            status || null
        ]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Fee not found or forbidden.' }, { status: 404 });
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Exam fee updated successfully.',
            fee: updateRes.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error updating exam fee:', error);
        return NextResponse.json({ success: false, error: 'Failed to update exam fee.' }, { status: 500 });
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
            return NextResponse.json({ success: false, error: 'Fee ID is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_exam_fees WHERE id = $1 AND website_id = $2 RETURNING id`, [id, auth.website.id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Fee not found or already deleted.' }, { status: 404 });
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Exam fee deleted successfully.'
        });
    }
    catch (error: any) {
        console.error('Error deleting exam fee:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete exam fee.' }, { status: 500 });
    }
}
