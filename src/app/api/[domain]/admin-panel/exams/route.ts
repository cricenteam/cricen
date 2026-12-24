import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';
import {
    autoAttachAcademicSubjectsTx,
    buildNormalizedExamScopes,
    loadExamScopesMap,
    normalizeExamType,
    syncExamScopesTx,
} from 'src/lib/exams/examEngine';

async function notifyExamStudents(website: any, exam: any, academicConfig: any, titlePrefix: string) {
    const conds = ['s.website_id = $1', "COALESCE(i.is_active, TRUE) = TRUE"];
    const p: any[] = [website.id];
    if (academicConfig?.use_department && exam.department_id) {
        p.push(exam.department_id);
        conds.push(`s.department_id = $${p.length}`);
    }
    if (!exam.allow_irregular && exam.exam_type !== 'improvement' && exam.exam_type !== 'retake' && exam.exam_type !== 'supplementary') {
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
        await dispatchCommunicationByPurpose({
            websiteId: Number(website.id),
            purpose: 'exam',
            recipientType: 'student',
            recipientId: Number(stu.id),
            recipientName: stu.name || 'Student',
            phone: stu.phone || null,
            email: stu.email || null,
            subject: `${titlePrefix}: ${exam.name} - ${instName}`,
            message: `${titlePrefix}: ${exam.name} (${exam.term || ''}, Type: ${exam.exam_type || 'regular'}). Schedule: ${dateRange || 'Check Student Portal'}. Log in to your Student Portal to register and attend.`,
            variables: {
                exam_name: exam.name || '',
                exam_type: exam.exam_type || 'regular',
                schedule: dateRange || 'See Student Portal',
            },
            manualTrigger: true,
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
            whereClause += ` AND (e.department_id = $${params.length} OR EXISTS (SELECT 1 FROM website_exam_scopes sc WHERE sc.exam_id = e.id AND sc.department_id = $${params.length}))`;
        }
        if (classId && classId !== 'all') {
            params.push(classId);
            whereClause += ` AND (e.class_id = $${params.length} OR EXISTS (SELECT 1 FROM website_exam_scopes sc WHERE sc.exam_id = e.id AND sc.class_id = $${params.length}))`;
        }
        if (sessionId && sessionId !== 'all') {
            params.push(sessionId);
            whereClause += ` AND (e.session_id = $${params.length} OR EXISTS (SELECT 1 FROM website_exam_scopes sc WHERE sc.exam_id = e.id AND sc.session_id = $${params.length}))`;
        }
        if (semesterId && semesterId !== 'all') {
            params.push(semesterId);
            whereClause += ` AND (e.semester_id = $${params.length} OR EXISTS (SELECT 1 FROM website_exam_scopes sc WHERE sc.exam_id = e.id AND sc.semester_id = $${params.length}))`;
        }
        if (sectionId && sectionId !== 'all') {
            params.push(sectionId);
            whereClause += ` AND (e.section_id = $${params.length} OR EXISTS (SELECT 1 FROM website_exam_scopes sc WHERE sc.exam_id = e.id AND sc.section_id = $${params.length}))`;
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
        const examRows = dataRes.rows || [];
        const examIds = examRows.map((r: any) => r.id);
        const scopesMap = await loadExamScopesMap(auth.website.id, examIds);
        const subjectsMap: Record<string, any[]> = {};
        if (examIds.length > 0) {
            const subRes = await queryDb(
                `SELECT wes.*, ws.name AS subject_name, ws.code AS subject_code
                 FROM website_exam_subjects wes
                 JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
                 WHERE wes.website_id = $1 AND wes.exam_id = ANY($2::bigint[])
                 ORDER BY ws.name ASC`,
                [auth.website.id, examIds]
            );
            for (const row of subRes.rows || []) {
                const k = String(row.exam_id);
                if (!subjectsMap[k]) subjectsMap[k] = [];
                subjectsMap[k].push(row);
            }
        }
        const examsWithScopes = examRows.map((row: any) => ({
            ...row,
            scopes: scopesMap[String(row.id)] || [],
            exam_subjects: subjectsMap[String(row.id)] || [],
        }));
        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            exams: examsWithScopes,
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
            base_fee = 0,
            per_subject_fee = 0,
            registration_mode = 'both',
            academic_subject_ids,
            auto_attach_subjects = true,
            description = ''
        } = body;
        if (!name?.trim() || !term?.trim() || !start_date || !end_date) {
            return NextResponse.json({ success: false, error: 'Exam name, term, start date, and end date are required.' }, { status: 400 });
        }
        if (new Date(end_date) < new Date(start_date)) {
            return NextResponse.json({ success: false, error: 'End date cannot be earlier than start date.' }, { status: 400 });
        }
        const safeBaseFee = Math.max(0, Number(base_fee || 0));
        const safePerSubjFee = Math.max(0, Number(per_subject_fee || 0));
        const safeRegMode = ['manual', 'auto', 'both'].includes(String(registration_mode || '').toLowerCase())
            ? String(registration_mode).toLowerCase()
            : 'both';
        const normalizedScopes = buildNormalizedExamScopes(body, academicConfig);
        const firstScope = normalizedScopes[0] || {};
        const resolvedDeptId = academicConfig.use_department ? (firstScope.department_id || (department_id ? Number(department_id) : null)) : null;
        const resolvedSessionId = academicConfig.use_session ? (firstScope.session_id || (session_id ? Number(session_id) : null)) : null;
        const resolvedSemesterId = academicConfig.use_semester ? (firstScope.semester_id || (semester_id ? Number(semester_id) : null)) : null;
        const resolvedClassId = academicConfig.use_class ? (firstScope.class_id || (class_id ? Number(class_id) : null)) : null;
        const resolvedSectionId = academicConfig.use_section ? (firstScope.section_id || (section_id ? Number(section_id) : null)) : null;
        const normalizedCategory = exam_category === 'online' ? 'online' : 'offline';
        const normalizedType = normalizeExamType(exam_type);
        const effectiveAllowIrregular = Boolean(allow_irregular) || normalizedType !== 'regular';
        const createdBundle = await withTransaction(async (tx) => {
            const insertRes = await tx(`INSERT INTO website_exams (
                website_id, department_id, session_id, semester_id, class_id, section_id,
                name, term, exam_category, exam_type, allow_irregular,
                target_session_id, target_class_id, target_semester_id,
                start_date, end_date, application_start_date, application_end_date,
                status, is_published, base_fee, per_subject_fee, registration_mode,
                created_by_role, created_by_id, description
              ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24, $25, $26)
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
                safeBaseFee,
                safePerSubjFee,
                safeRegMode,
                auth.actor?.type || 'admin',
                auth.actor?.id || null,
                description?.trim() || null
            ]);
            const exam = insertRes.rows[0];
            if (normalizedScopes.length > 0) {
                await syncExamScopesTx(tx, auth.website.id, exam.id, normalizedScopes);
            }
            let attachedSubjects: any[] = [];
            if (auto_attach_subjects !== false) {
                const explicitSubjIds = Array.isArray(academic_subject_ids)
                    ? academic_subject_ids.map((n: any) => Number(n)).filter(Boolean)
                    : undefined;
                attachedSubjects = await autoAttachAcademicSubjectsTx(
                    tx,
                    auth.website.id,
                    exam.id,
                    exam,
                    normalizedScopes,
                    academicConfig,
                    explicitSubjIds
                );
            }
            return { exam, attachedSubjects };
        });
        const createdExam = createdBundle.exam;
        if (notify_students && createdExam?.is_published) {
            await notifyExamStudents(auth.website, createdExam, academicConfig, 'New Examination Scheduled').catch(() => {});
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Examination created successfully.',
            exam: {
                ...createdExam,
                scopes: normalizedScopes,
                exam_subjects: createdBundle.attachedSubjects,
            }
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
            base_fee,
            per_subject_fee,
            registration_mode,
            sync_scopes = false,
            reattach_subjects = false,
            description
        } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
        }
        if (start_date && end_date && new Date(end_date) < new Date(start_date)) {
            return NextResponse.json({ success: false, error: 'End date cannot be earlier than start date.' }, { status: 400 });
        }
        const normalizedScopes = buildNormalizedExamScopes(body, academicConfig);
        const firstScope = normalizedScopes[0] || {};
        const resolvedDeptId = academicConfig.use_department ? (firstScope.department_id || (department_id ? Number(department_id) : null)) : null;
        const resolvedSessionId = academicConfig.use_session ? (firstScope.session_id || (session_id ? Number(session_id) : null)) : null;
        const resolvedSemesterId = academicConfig.use_semester ? (firstScope.semester_id || (semester_id ? Number(semester_id) : null)) : null;
        const resolvedClassId = academicConfig.use_class ? (firstScope.class_id || (class_id ? Number(class_id) : null)) : null;
        const resolvedSectionId = academicConfig.use_section ? (firstScope.section_id || (section_id ? Number(section_id) : null)) : null;
        const normalizedCategory = exam_category === 'online' ? 'online' : (exam_category === 'offline' ? 'offline' : null);
        const normalizedType = exam_type ? normalizeExamType(exam_type) : null;
        const safeBaseFee = base_fee !== undefined && base_fee !== '' ? Math.max(0, Number(base_fee)) : null;
        const safePerSubjFee = per_subject_fee !== undefined && per_subject_fee !== '' ? Math.max(0, Number(per_subject_fee)) : null;
        const safeRegMode = registration_mode && ['manual', 'auto', 'both'].includes(String(registration_mode).toLowerCase())
            ? String(registration_mode).toLowerCase()
            : null;
        const updatedBundle = await withTransaction(async (tx) => {
            const updateRes = await tx(`UPDATE website_exams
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
               base_fee = COALESCE($22, base_fee),
               per_subject_fee = COALESCE($23, per_subject_fee),
               registration_mode = COALESCE($24, registration_mode),
               description = $25,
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
                safeBaseFee,
                safePerSubjFee,
                safeRegMode,
                description !== undefined ? description?.trim() || null : null
            ]);
            if (updateRes.rows.length === 0) return null;
            const exam = updateRes.rows[0];
            if (sync_scopes || Array.isArray(body?.scopes) || Array.isArray(body?.department_ids) || Array.isArray(body?.class_ids) || Array.isArray(body?.session_ids) || Array.isArray(body?.semester_ids) || Array.isArray(body?.section_ids)) {
                await syncExamScopesTx(tx, auth.website.id, exam.id, normalizedScopes);
            }
            if (reattach_subjects) {
                await autoAttachAcademicSubjectsTx(tx, auth.website.id, exam.id, exam, normalizedScopes, academicConfig);
            }
            return exam;
        });
        if (!updatedBundle) {
            return NextResponse.json({ success: false, error: 'Exam not found or forbidden.' }, { status: 404 });
        }
        if (notify_students && updatedBundle?.is_published) {
            await notifyExamStudents(auth.website, updatedBundle, academicConfig, 'Examination Notice & Schedule').catch(() => {});
        }
        await invalidateExamsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Examination updated successfully.',
            exam: updatedBundle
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
