import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';

async function notifyExamStudents(website: any, exam: any, academicConfig: any, titlePrefix: string) {
    const conds = ['s.website_id = $1', "COALESCE(i.is_active, TRUE) = TRUE"];
    const p: any[] = [website.id];
    if (academicConfig?.use_department && exam.department_id) {
        p.push(exam.department_id);
        conds.push(`s.department_id = $${p.length}`);
    }
    if (!exam.allow_irregular && exam.exam_type !== 'improvement' && exam.exam_type !== 'retake') {
        if (academicConfig?.use_session && exam.session_id) {
            p.push(exam.session_id);
            conds.push(`s.session_id = $${p.length}`);
        }
        if (academicConfig?.use_semester && exam.semester_id) {
            p.push(exam.semester_id);
            conds.push(`s.semester_id = $${p.length}`);
        }
        if (academicConfig?.use_class && exam.class_id) {
            p.push(exam.class_id);
            conds.push(`s.class_id = $${p.length}`);
        }
        if (academicConfig?.use_section && exam.section_id) {
            p.push(exam.section_id);
            conds.push(`s.section_id = $${p.length}`);
        }
    } else {
        conds.push(`COALESCE(s.student_type, 'regular') IN ('regular', 'irregular')`);
    }
    const stuRes = await queryDb(
        `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE ${conds.join(' AND ')}
         LIMIT 500`,
        p
    );
    const instName = website.name || 'Institution Portal';
    const dateRange = [exam.start_date, exam.end_date].filter(Boolean).map((d: any) => String(d).slice(0, 10)).join(' to ');
    for (const stu of stuRes.rows || []) {
        if (!stu.phone && !stu.email) continue;
        await notifyRecipientWithSmsFallback({
            websiteId: website.id,
            websiteName: instName,
            phone: stu.phone || null,
            email: stu.email || null,
            recipientName: stu.name || 'Student',
            smsMessage: `${instName}: ${titlePrefix} - ${exam.name} (${exam.exam_type || 'regular'}). Schedule: ${dateRange || 'Check Student Portal'}.`,
            emailSubject: `${titlePrefix}: ${exam.name} - ${instName}`,
            emailParagraphs: [
                `${titlePrefix}: ${exam.name} (${exam.term || ''}, Type: ${exam.exam_type || 'regular'})`,
                `Exam Schedule: ${dateRange || 'See Student Portal'}`,
                'Log in to your Student Portal to register, view fees, and attend.',
            ],
            recipientType: 'student',
            recipientId: stu.id,
            purpose: 'exam_schedule',
        }).catch(() => {});
    }
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search') || '';
        const departmentId = searchParams.get('department_id');
        const classId = searchParams.get('class_id');
        const sessionId = searchParams.get('session_id');
        const semesterId = searchParams.get('semester_id');
        const sectionId = searchParams.get('section_id');
        const examCategory = searchParams.get('exam_category');
        const examType = searchParams.get('exam_type');
        const status = searchParams.get('status');
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.max(1, Math.min(100, parseInt(searchParams.get('limit') || '10', 10)));
        const offset = (page - 1) * limit;
        let whereClause = 'WHERE e.website_id = $1';
        const params: any[] = [auth.website.id];
        if (search) {
            params.push(`%${search}%`);
            whereClause += ` AND (e.name ILIKE $${params.length} OR e.term ILIKE $${params.length})`;
        }
        if (departmentId && departmentId !== 'all') {
            params.push(departmentId);
            whereClause += ` AND e.department_id = $${params.length}`;
        }
        if (classId && classId !== 'all') {
            params.push(classId);
            whereClause += ` AND e.class_id = $${params.length}`;
        }
        if (sessionId && sessionId !== 'all') {
            params.push(sessionId);
            whereClause += ` AND e.session_id = $${params.length}`;
        }
        if (semesterId && semesterId !== 'all') {
            params.push(semesterId);
            whereClause += ` AND e.semester_id = $${params.length}`;
        }
        if (sectionId && sectionId !== 'all') {
            params.push(sectionId);
            whereClause += ` AND e.section_id = $${params.length}`;
        }
        if (examCategory && examCategory !== 'all') {
            params.push(examCategory);
            whereClause += ` AND e.exam_category = $${params.length}`;
        }
        if (examType && examType !== 'all') {
            params.push(examType);
            whereClause += ` AND e.exam_type = $${params.length}`;
        }
        if (status && status !== 'all') {
            params.push(status);
            whereClause += ` AND e.status = $${params.length}`;
        }
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total FROM website_exams e ${whereClause}`, params);
        const total = countRes.rows[0]?.total || 0;
        const dataQuery = `
      SELECT e.*,
             d.name AS department_name,
             c.name AS class_name,
             c.code AS class_code,
             s.name AS session_name,
             sem.name AS semester_name,
             sec.name AS section_name,
             COALESCE(cand.candidate_count, 0)::int AS candidate_count,
             COALESCE(fees.fee_count, 0)::int AS fee_count,
             COALESCE(fees.total_fees_amount, 0)::numeric AS total_fees_amount,
             COALESCE(rt.routine_count, 0)::int AS routine_count,
             COALESCE(es.exam_subject_count, 0)::int AS exam_subject_count,
             COALESCE(ep.paper_count, 0)::int AS paper_count
      FROM website_exams e
      LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
      LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
      LEFT JOIN website_sessions s ON s.id = e.session_id AND s.website_id = e.website_id
      LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
      LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
      LEFT JOIN (
        SELECT exam_id, COUNT(*)::int AS candidate_count
        FROM website_exam_candidates
        WHERE website_id = $1
        GROUP BY exam_id
      ) cand ON cand.exam_id = e.id
      LEFT JOIN (
        SELECT exam_id, COUNT(*)::int AS fee_count, SUM(amount)::numeric AS total_fees_amount
        FROM website_exam_fees
        WHERE website_id = $1
        GROUP BY exam_id
      ) fees ON fees.exam_id = e.id
      LEFT JOIN (
        SELECT exam_id, COUNT(*)::int AS routine_count
        FROM website_exam_routines
        WHERE website_id = $1
        GROUP BY exam_id
      ) rt ON rt.exam_id = e.id
      LEFT JOIN (
        SELECT exam_id, COUNT(*)::int AS exam_subject_count
        FROM website_exam_subjects
        WHERE website_id = $1
        GROUP BY exam_id
      ) es ON es.exam_id = e.id
      LEFT JOIN (
        SELECT exam_id, COUNT(*)::int AS paper_count
        FROM website_exam_papers
        WHERE website_id = $1 AND exam_id IS NOT NULL
        GROUP BY exam_id
      ) ep ON ep.exam_id = e.id
      ${whereClause}
      ORDER BY e.start_date DESC, e.id DESC
      LIMIT $${params.length + 1} OFFSET $${params.length + 2}
    `;
        const dataParams = [...params, limit, offset];
        const dataRes = await queryDb(dataQuery, dataParams);
        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            exams: dataRes.rows,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit)
            }
        });
    }
    catch (error: any) {
        console.error('Error fetching exams:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch examinations list.' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'create');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const body = await request.json();
        const {
            department_id,
            class_id,
            session_id,
            semester_id,
            section_id,
            name,
            term,
            exam_category = 'offline',
            exam_type = 'regular',
            allow_irregular = false,
            target_session_id,
            target_class_id,
            target_semester_id,
            start_date,
            end_date,
            application_start_date,
            application_end_date,
            status = 'upcoming',
            is_published = true,
            notify_students = false,
            description = ''
        } = body;
        if (!name?.trim() || !term?.trim() || !start_date || !end_date) {
            return NextResponse.json({ success: false, error: 'Exam name, term, start date, and end date are required.' }, { status: 400 });
        }
        if (new Date(end_date) < new Date(start_date)) {
            return NextResponse.json({ success: false, error: 'End date cannot be earlier than start date.' }, { status: 400 });
        }
        const resolvedDeptId = academicConfig.use_department && department_id ? Number(department_id) : null;
        const resolvedSessionId = academicConfig.use_session && session_id ? Number(session_id) : null;
        const resolvedSemesterId = academicConfig.use_semester && semester_id ? Number(semester_id) : null;
        const resolvedClassId = academicConfig.use_class && class_id ? Number(class_id) : null;
        const resolvedSectionId = academicConfig.use_section && section_id ? Number(section_id) : null;
        const normalizedCategory = exam_category === 'online' ? 'online' : 'offline';
        const normalizedType = ['regular', 'improvement', 'retake'].includes(String(exam_type || '').toLowerCase())
            ? String(exam_type).toLowerCase()
            : 'regular';
        const effectiveAllowIrregular = Boolean(allow_irregular) || normalizedType !== 'regular';
        const insertRes = await queryDb(`INSERT INTO website_exams (
        website_id, department_id, session_id, semester_id, class_id, section_id,
        name, term, exam_category, exam_type, allow_irregular,
        target_session_id, target_class_id, target_semester_id,
        start_date, end_date, application_start_date, application_end_date,
        status, is_published, description
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21)
      RETURNING *`, [
            auth.website.id,
            resolvedDeptId,
            resolvedSessionId,
            resolvedSemesterId,
            resolvedClassId,
            resolvedSectionId,
            name.trim(),
            term.trim(),
            normalizedCategory,
            normalizedType,
            effectiveAllowIrregular,
            target_session_id ? Number(target_session_id) : null,
            target_class_id ? Number(target_class_id) : null,
            target_semester_id ? Number(target_semester_id) : null,
            start_date,
            end_date,
            application_start_date || null,
            application_end_date || null,
            status,
            Boolean(is_published),
            description?.trim() || null
        ]);
        const createdExam = insertRes.rows[0];
        if (notify_students && createdExam?.is_published) {
            await notifyExamStudents(auth.website, createdExam, academicConfig, 'New Examination Scheduled').catch(() => {});
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Examination created successfully.',
            exam: createdExam
        });
    }
    catch (error: any) {
        console.error('Error creating exam:', error);
        return NextResponse.json({ success: false, error: 'Failed to create examination.' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const body = await request.json();
        const {
            id,
            department_id,
            class_id,
            session_id,
            semester_id,
            section_id,
            name,
            term,
            exam_category,
            exam_type,
            allow_irregular,
            target_session_id,
            target_class_id,
            target_semester_id,
            start_date,
            end_date,
            application_start_date,
            application_end_date,
            status,
            is_published,
            notify_students = false,
            description
        } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
        }
        if (start_date && end_date && new Date(end_date) < new Date(start_date)) {
            return NextResponse.json({ success: false, error: 'End date cannot be earlier than start date.' }, { status: 400 });
        }
        const resolvedDeptId = academicConfig.use_department ? (department_id ? Number(department_id) : null) : null;
        const resolvedSessionId = academicConfig.use_session ? (session_id ? Number(session_id) : null) : null;
        const resolvedSemesterId = academicConfig.use_semester ? (semester_id ? Number(semester_id) : null) : null;
        const resolvedClassId = academicConfig.use_class ? (class_id ? Number(class_id) : null) : null;
        const resolvedSectionId = academicConfig.use_section ? (section_id ? Number(section_id) : null) : null;
        const normalizedCategory = exam_category === 'online' ? 'online' : (exam_category === 'offline' ? 'offline' : null);
        const normalizedType = ['regular', 'improvement', 'retake'].includes(String(exam_type || '').toLowerCase())
            ? String(exam_type).toLowerCase()
            : null;
        const updateRes = await queryDb(`UPDATE website_exams
       SET department_id = $3,
           session_id = $4,
           semester_id = $5,
           class_id = $6,
           section_id = $7,
           name = COALESCE($8, name),
           term = COALESCE($9, term),
           exam_category = COALESCE($10, exam_category),
           exam_type = COALESCE($11, exam_type),
           allow_irregular = COALESCE($12, allow_irregular),
           target_session_id = $13,
           target_class_id = $14,
           target_semester_id = $15,
           start_date = COALESCE($16, start_date),
           end_date = COALESCE($17, end_date),
           application_start_date = $18,
           application_end_date = $19,
           status = COALESCE($20, status),
           is_published = COALESCE($21, is_published),
           description = $22,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`, [
            id,
            auth.website.id,
            resolvedDeptId,
            resolvedSessionId,
            resolvedSemesterId,
            resolvedClassId,
            resolvedSectionId,
            name?.trim() || null,
            term?.trim() || null,
            normalizedCategory,
            normalizedType,
            allow_irregular !== undefined ? Boolean(allow_irregular) : null,
            target_session_id ? Number(target_session_id) : null,
            target_class_id ? Number(target_class_id) : null,
            target_semester_id ? Number(target_semester_id) : null,
            start_date || null,
            end_date || null,
            application_start_date || null,
            application_end_date || null,
            status || null,
            is_published !== undefined ? Boolean(is_published) : null,
            description !== undefined ? description?.trim() || null : null
        ]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Exam not found or forbidden.' }, { status: 404 });
        }
        if (notify_students && updateRes.rows[0]?.is_published) {
            await notifyExamStudents(auth.website, updateRes.rows[0], academicConfig, 'Examination Notice & Schedule').catch(() => {});
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Examination updated successfully.',
            exam: updateRes.rows[0]
        });
    }
    catch (error: any) {
        console.error('Error updating exam:', error);
        return NextResponse.json({ success: false, error: 'Failed to update examination.' }, { status: 500 });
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
            return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_exams WHERE id = $1 AND website_id = $2 RETURNING id`, [id, auth.website.id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Exam not found or already deleted.' }, { status: 404 });
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Examination deleted successfully.'
        });
    }
    catch (error: any) {
        console.error('Error deleting exam:', error);
        return NextResponse.json({ success: false, error: 'Failed to delete examination.' }, { status: 500 });
    }
}
