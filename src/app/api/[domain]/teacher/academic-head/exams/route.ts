import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';
import {
  requireAcademicHeadScope,
  resolveAuthorizedScopeIds,
  resolveAuthorizedWriteScopeId,
} from 'src/lib/academic/academicHeadScope';
import {
  autoAttachAcademicSubjectsTx,
  bulkRegisterEligibleStudentsForExam,
  dispatchExamNotification,
  loadExamScopesMap,
  normalizeExamType,
  parseIdArray,
  parseOptionalPositiveInt,
  registerStudentForExamTx,
  syncExamScopesTx,
} from 'src/lib/exams/examEngine';

function examMatchesScopeIds(exam: any, scopes: any[], scopeCol: string, authorizedIds: number[]): boolean {
  const directId = Number(exam?.[scopeCol] || 0);
  if (directId > 0 && authorizedIds.includes(directId)) return true;
  if (Array.isArray(scopes)) {
    return scopes.some((s: any) => authorizedIds.includes(Number(s?.[scopeCol] || 0)));
  }
  return false;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const { searchParams } = new URL(request.url);
    const reqScopeId = searchParams.get(scope.scopeColumn) || searchParams.get('scope_id');
    const resolved = resolveAuthorizedScopeIds(scope, reqScopeId);
    if (!resolved.ok) {
      return NextResponse.json({ success: false, error: resolved.error }, { status: resolved.status });
    }

    const scopeCol = scope.scopeColumn;
    const examId = parseOptionalPositiveInt(searchParams.get('exam_id'));
    const search = (searchParams.get('search') || '').trim();

    if (examId) {
      const examRes = await queryDb(
        `SELECT we.*,
                dept.name AS department_name,
                ses.name AS session_name,
                cls.name AS class_name,
                sec.name AS section_name,
                sem.name AS semester_name
         FROM website_exams we
         LEFT JOIN website_departments dept ON dept.id = we.department_id AND dept.website_id = we.website_id
         LEFT JOIN website_sessions ses ON ses.id = we.session_id AND ses.website_id = we.website_id
         LEFT JOIN website_classes cls ON cls.id = we.class_id AND cls.website_id = we.website_id
         LEFT JOIN website_sections sec ON sec.id = we.section_id AND sec.website_id = we.website_id
         LEFT JOIN website_semesters sem ON sem.id = we.semester_id AND sem.website_id = we.website_id
         WHERE we.id = $1 AND we.website_id = $2
         LIMIT 1`,
        [examId, website.id]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      const scopesMap = await loadExamScopesMap(website.id, [examId]);
      const examScopes = scopesMap[String(examId)] || [];
      if (!examMatchesScopeIds(exam, examScopes, scopeCol, scope.primaryScopeIds)) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Exam belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      const [subjectsRes, routinesRes, candidatesRes, academicSubjectsRes, teachersRes, eligibleStudentsRes] =
        await Promise.all([
          queryDb(
            `SELECT wes.id, wes.academic_subject_id, wes.subject_id, wes.full_marks, wes.pass_marks, wes.is_optional,
                    subj.name AS subject_name, subj.code AS subject_code
             FROM website_exam_subjects wes
             JOIN website_subjects subj ON subj.id = wes.subject_id AND subj.website_id = wes.website_id
             WHERE wes.website_id = $1 AND wes.exam_id = $2
             ORDER BY subj.name ASC`,
            [website.id, examId]
          ).catch(() => ({ rows: [] })),
          queryDb(
            `SELECT wer.*,
                    subj.name AS subject_name, subj.code AS subject_code,
                    COALESCE(wt.name, wer.invigilator_name) AS resolved_invigilator_name
             FROM website_exam_routines wer
             JOIN website_subjects subj ON subj.id = wer.subject_id AND subj.website_id = wer.website_id
             LEFT JOIN website_teachers wt ON wt.id = wer.invigilator_teacher_id AND wt.website_id = wer.website_id
             WHERE wer.website_id = $1 AND wer.exam_id = $2
             ORDER BY wer.exam_date ASC, wer.start_time ASC`,
            [website.id, examId]
          ).catch(() => ({ rows: [] })),
          queryDb(
            `SELECT cand.*,
                    COALESCE(info.name, info.data->>'name', s.registration_no) AS student_name,
                    COALESCE(info.email, info.data->>'email') AS student_email,
                    COALESCE(info.phone, info.number, info.data->>'phone') AS student_phone,
                    COALESCE(pay.amount, 0)::numeric AS total_fee,
                    COALESCE(pay.paid_amount, 0)::numeric AS total_paid,
                    COALESCE(pay.payment_status, 'pending') AS payment_status,
                    pay.invoice_no
             FROM website_exam_candidates cand
             JOIN website_students s ON s.id = cand.student_id AND s.website_id = cand.website_id
             LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = cand.website_id
             LEFT JOIN LATERAL (
               SELECT amount, paid_amount, payment_status, invoice_no
               FROM website_exam_fee_payments
               WHERE website_id = cand.website_id AND candidate_id = cand.id
               ORDER BY id DESC LIMIT 1
             ) pay ON TRUE
             WHERE cand.website_id = $1 AND cand.exam_id = $2
             ORDER BY cand.id DESC`,
            [website.id, examId]
          ).catch(() => ({ rows: [] })),
          queryDb(
            `SELECT was.id, was.subject_id, was.department_id, was.session_id, was.semester_id, was.class_id, was.section_id,
                    subj.name AS subject_name, subj.code AS subject_code
             FROM website_academic_subject was
             JOIN website_subjects subj ON subj.id = was.subject_id AND subj.website_id = was.website_id
             WHERE was.website_id = $1
               AND (was.${scopeCol} IS NULL OR was.${scopeCol} = ANY($2::bigint[]))
             ORDER BY subj.name ASC`,
            [website.id, scope.primaryScopeIds]
          ).catch(() => ({ rows: [] })),
          queryDb(
            `SELECT id, name, email FROM website_teachers WHERE website_id = $1 AND is_active = TRUE ORDER BY name ASC`,
            [website.id]
          ).catch(() => ({ rows: [] })),
          queryDb(
            `SELECT s.id, s.roll_no, s.registration_no, s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
                    COALESCE(s.student_type, 'regular') AS student_type,
                    COALESCE(info.name, info.data->>'name', s.registration_no) AS name
             FROM website_students s
             LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = s.website_id
             WHERE s.website_id = $1
               AND COALESCE(s.is_active, TRUE) = TRUE
               AND (s.${scopeCol} = ANY($2::bigint[]) OR $3 = TRUE)
             ORDER BY s.roll_no ASC NULLS LAST, s.id ASC
             LIMIT 300`,
            [website.id, scope.primaryScopeIds, Boolean(exam.allow_irregular || exam.exam_type !== 'regular')]
          ).catch(() => ({ rows: [] })),
        ]);

      return NextResponse.json({
        success: true,
        scope,
        exam: { ...exam, scopes: examScopes },
        subjects: subjectsRes.rows || [],
        routines: (routinesRes.rows || []).map((r: any) => ({
          ...r,
          invigilator_name: r.resolved_invigilator_name || r.invigilator_name || null,
        })),
        candidates: candidatesRes.rows || [],
        academic_subjects: academicSubjectsRes.rows || [],
        teachers: teachersRes.rows || [],
        eligible_students: eligibleStudentsRes.rows || [],
      });
    }

    const params: any[] = [website.id, resolved.scopeIds];
    let sql = `
      SELECT we.*,
             dept.name AS department_name,
             ses.name AS session_name,
             cls.name AS class_name,
             sec.name AS section_name,
             sem.name AS semester_name,
             (SELECT COUNT(*)::int FROM website_exam_subjects wes WHERE wes.exam_id = we.id AND wes.website_id = we.website_id) AS subjects_count,
             (SELECT COUNT(*)::int FROM website_exam_routines wer WHERE wer.exam_id = we.id AND wer.website_id = we.website_id) AS routines_count,
             (SELECT COUNT(*)::int FROM website_exam_candidates wec WHERE wec.exam_id = we.id AND wec.website_id = we.website_id) AS candidates_count
      FROM website_exams we
      LEFT JOIN website_departments dept ON dept.id = we.department_id AND dept.website_id = we.website_id
      LEFT JOIN website_sessions ses ON ses.id = we.session_id AND ses.website_id = we.website_id
      LEFT JOIN website_classes cls ON cls.id = we.class_id AND cls.website_id = we.website_id
      LEFT JOIN website_sections sec ON sec.id = we.section_id AND sec.website_id = we.website_id
      LEFT JOIN website_semesters sem ON sem.id = we.semester_id AND sem.website_id = we.website_id
      WHERE we.website_id = $1
        AND (
          we.${scopeCol} = ANY($2::bigint[])
          OR EXISTS (
            SELECT 1 FROM website_exam_scopes sc
            WHERE sc.exam_id = we.id AND sc.website_id = we.website_id AND sc.${scopeCol} = ANY($2::bigint[])
          )
        )
    `;
    if (search) {
      params.push(`%${search}%`);
      sql += ` AND (we.name ILIKE $${params.length} OR we.term ILIKE $${params.length})`;
    }
    sql += ` ORDER BY we.start_date DESC, we.id DESC`;

    const [examsRes, deptRes, sesRes, semRes, clsRes, secRes] = await Promise.all([
      queryDb(sql, params),
      queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
      queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [website.id]),
      queryDb(`SELECT id, name FROM website_semesters WHERE website_id = $1 ORDER BY id DESC`, [website.id]),
      queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
      queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
    ]);
    const rows = examsRes.rows || [];
    const scopesMap = await loadExamScopesMap(
      website.id,
      rows.map((r: any) => r.id)
    );

    return NextResponse.json({
      success: true,
      scope,
      exams: rows.map((r: any) => ({ ...r, scopes: scopesMap[String(r.id)] || [] })),
      options: {
        departments: deptRes.rows || [],
        sessions: sesRes.rows || [],
        semesters: semRes.rows || [],
        classes: clsRes.rows || [],
        sections: secRes.rows || [],
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load Academic Head exams.' },
      { status: 500 }
    );
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, scope, teacherId } = auth;
    const scopeCol = scope.scopeColumn;
    const academicConfig = scope.academicConfig;
    const body = await request.json().catch(() => ({}));
    const action = String(body.action || 'create_exam');

    if (action === 'save_routine') {
      const examId = parseOptionalPositiveInt(body.exam_id);
      const academicSubjectId = parseOptionalPositiveInt(body.academic_subject_id);
      let subjectId = parseOptionalPositiveInt(body.subject_id);
      if (!examId || !body.exam_date || !body.start_time || !body.end_time) {
        return NextResponse.json(
          { success: false, error: 'Exam ID, date, start time, and end time are required.' },
          { status: 400 }
        );
      }

      const examRes = await queryDb(
        `SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [examId, website.id]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      const scopesMap = await loadExamScopesMap(website.id, [examId]);
      if (!examMatchesScopeIds(exam, scopesMap[String(examId)] || [], scopeCol, scope.primaryScopeIds)) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Exam belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      let resolvedExamSubjectId = parseOptionalPositiveInt(body.exam_subject_id);
      let fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Number(body.full_marks) : 100;
      let passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Number(body.pass_marks) : 33;

      if (academicSubjectId) {
        const wasRes = await queryDb(
          `SELECT id, subject_id, full_marks, pass_marks, is_optional
           FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [academicSubjectId, website.id]
        );
        if (wasRes.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Academic subject not found.' }, { status: 404 });
        }
        const was = wasRes.rows[0];
        subjectId = Number(was.subject_id);
        if (body.full_marks === undefined || body.full_marks === '') fullMarks = Number(was.full_marks || 100);
        if (body.pass_marks === undefined || body.pass_marks === '') passMarks = Number(was.pass_marks || 33);
        const wesRes = await queryDb(
          `INSERT INTO website_exam_subjects (website_id, exam_id, academic_subject_id, subject_id, full_marks, pass_marks, is_optional)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (website_id, exam_id, academic_subject_id) DO UPDATE SET updated_at = CURRENT_TIMESTAMP
           RETURNING id`,
          [website.id, examId, academicSubjectId, subjectId, fullMarks, passMarks, Boolean(was.is_optional)]
        );
        resolvedExamSubjectId = wesRes.rows[0].id;
      }

      if (!subjectId) {
        return NextResponse.json({ success: false, error: 'Please select a valid subject.' }, { status: 400 });
      }
      if (passMarks > fullMarks) {
        return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
      }

      const invigilatorTeacherId = parseOptionalPositiveInt(body.invigilator_teacher_id);
      let invigilatorName = body.invigilator_name ? String(body.invigilator_name).trim() : null;
      if (invigilatorTeacherId && !invigilatorName) {
        const tRes = await queryDb(
          `SELECT name FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [invigilatorTeacherId, website.id]
        );
        invigilatorName = tRes.rows[0]?.name || null;
      }

      const conflictClause = academicSubjectId
        ? `ON CONFLICT (website_id, exam_id, academic_subject_id) WHERE academic_subject_id IS NOT NULL DO UPDATE`
        : `ON CONFLICT (website_id, exam_id, subject_id) WHERE academic_subject_id IS NULL DO UPDATE`;

      const saveRes = await queryDb(
        `INSERT INTO website_exam_routines (
           website_id, exam_id, exam_subject_id, academic_subject_id, subject_id,
           exam_date, start_time, end_time, room_number,
           invigilator_teacher_id, invigilator_name, full_marks, pass_marks, instructions
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ${conflictClause}
           SET exam_subject_id = COALESCE(EXCLUDED.exam_subject_id, website_exam_routines.exam_subject_id),
               subject_id = EXCLUDED.subject_id,
               exam_date = EXCLUDED.exam_date,
               start_time = EXCLUDED.start_time,
               end_time = EXCLUDED.end_time,
               room_number = EXCLUDED.room_number,
               invigilator_teacher_id = COALESCE(EXCLUDED.invigilator_teacher_id, website_exam_routines.invigilator_teacher_id),
               invigilator_name = COALESCE(EXCLUDED.invigilator_name, website_exam_routines.invigilator_name),
               full_marks = EXCLUDED.full_marks,
               pass_marks = EXCLUDED.pass_marks,
               instructions = EXCLUDED.instructions,
               updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          examId,
          resolvedExamSubjectId,
          academicSubjectId,
          subjectId,
          body.exam_date,
          String(body.start_time).trim(),
          String(body.end_time).trim(),
          body.room_number?.trim() || null,
          invigilatorTeacherId,
          invigilatorName,
          fullMarks,
          passMarks,
          body.instructions?.trim() || null,
        ]
      );

      await invalidateExamsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Exam routine saved successfully.',
        routine: saveRes.rows[0],
      });
    }

    if (action === 'register_candidates') {
      const examId = parseOptionalPositiveInt(body.exam_id);
      if (!examId) {
        return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
      }
      const examRes = await queryDb(
        `SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [examId, website.id]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      const scopesMap = await loadExamScopesMap(website.id, [examId]);
      const examScopes = scopesMap[String(examId)] || [];
      if (!examMatchesScopeIds(exam, examScopes, scopeCol, scope.primaryScopeIds)) {
        return NextResponse.json(
          { success: false, error: `Forbidden: Exam belongs to another ${scope.primaryLabel}.` },
          { status: 403 }
        );
      }

      const mode = String(body.mode || 'single');
      const requestedSubjectIds =
        parseIdArray(body.academic_subject_ids).length > 0
          ? parseIdArray(body.academic_subject_ids)
          : parseIdArray(body.subject_ids);
      const candidateStatus = (['pending', 'approved', 'admit_issued'].includes(String(body.candidate_status))
        ? body.candidate_status
        : 'approved') as 'pending' | 'approved' | 'admit_issued';

      if (mode === 'bulk_eligible' || mode === 'selected' || Array.isArray(body.student_ids)) {
        const parsedStudentIds = mode === 'bulk_eligible' ? [] : parseIdArray(body.student_ids);
        if (mode !== 'bulk_eligible' && parsedStudentIds.length === 0) {
          return NextResponse.json({ success: false, error: 'Select at least one student.' }, { status: 400 });
        }
        const bulkRes = await bulkRegisterEligibleStudentsForExam({
          website,
          examId,
          academicConfig,
          studentIds: parsedStudentIds,
          requestedSubjectIds,
          candidateStatus,
          approverAdminId: null,
          remarks: body.remarks || `Registered by Academic Head #${teacherId}`,
          notifyStudents: body.notify_students !== false,
        });
        await invalidateExamsCache(website.id);
        return NextResponse.json({
          success: true,
          message: `Registered ${bulkRes.registered_count} student(s) (${bulkRes.skipped_count} already registered).`,
          ...bulkRes,
        });
      }

      const studentId = parseOptionalPositiveInt(body.student_id);
      if (!studentId) {
        return NextResponse.json({ success: false, error: 'Student ID is required.' }, { status: 400 });
      }
      const stuRes = await queryDb(
        `SELECT s.id, s.website_id, s.class_id, s.section_id, s.department_id, s.session_id, s.semester_id,
                s.roll_no, s.registration_no, COALESCE(s.student_type, 'regular') AS student_type,
                COALESCE(info.name, info.data->>'name', s.registration_no) AS name,
                COALESCE(info.email, info.data->>'email') AS email,
                COALESCE(info.phone, info.number, info.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = s.website_id
         WHERE s.id = $1 AND s.website_id = $2
         LIMIT 1`,
        [studentId, website.id]
      );
      if (stuRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
      }
      const student = stuRes.rows[0];
      const reg = await withTransaction((tx) =>
        registerStudentForExamTx(tx, {
          website,
          exam,
          student,
          scopes: examScopes,
          academicConfig,
          requestedSubjectIds,
          candidateStatus,
          approverAdminId: null,
          remarks: body.remarks || `Registered by Academic Head #${teacherId}`,
        })
      );
      if (reg.alreadyRegistered) {
        return NextResponse.json(
          { success: false, error: 'Student is already registered for this exam.' },
          { status: 409 }
        );
      }
      if (body.notify_students !== false) {
        await dispatchExamNotification({
          website,
          student,
          exam,
          breakdown: reg.breakdown,
          invoiceNo: reg.payment?.invoice_no || null,
        });
      }
      await invalidateExamsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Student registered and fee invoice generated.',
        candidate: reg.candidate,
        payment: reg.payment,
        breakdown: reg.breakdown,
      });
    }

    if (action === 'add_subject') {
      const examId = parseOptionalPositiveInt(body.exam_id);
      const academicSubjectId = parseOptionalPositiveInt(body.academic_subject_id);
      if (!examId || !academicSubjectId) {
        return NextResponse.json({ success: false, error: 'Exam ID and Academic Subject ID are required.' }, { status: 400 });
      }
      const examRes = await queryDb(`SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [examId, website.id]);
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
      }
      const scopesMap = await loadExamScopesMap(website.id, [examId]);
      if (!examMatchesScopeIds(examRes.rows[0], scopesMap[String(examId)] || [], scopeCol, scope.primaryScopeIds)) {
        return NextResponse.json({ success: false, error: 'Forbidden: Exam outside your Academic Head scope.' }, { status: 403 });
      }
      const attached = await withTransaction((tx) =>
        autoAttachAcademicSubjectsTx(
          tx,
          website.id,
          examId,
          examRes.rows[0],
          scopesMap[String(examId)] || [],
          academicConfig,
          [academicSubjectId]
        )
      );
      await invalidateExamsCache(website.id);
      return NextResponse.json({ success: true, message: 'Subject attached to exam.', subjects: attached });
    }

    // Default: create_exam
    const writeScope = resolveAuthorizedWriteScopeId(scope, body);
    const primaryScopeId = writeScope.ok ? writeScope.scopeId : scope.primaryScopeIds[0];

    const name = String(body.name || '').trim();
    const term = String(body.term || '').trim();
    const startDate = body.start_date;
    const endDate = body.end_date;
    if (!name || !term || !startDate || !endDate) {
      return NextResponse.json(
        { success: false, error: 'Exam name, term, start date, and end date are required.' },
        { status: 400 }
      );
    }
    if (new Date(endDate) < new Date(startDate)) {
      return NextResponse.json({ success: false, error: 'End date cannot be before start date.' }, { status: 400 });
    }

    const reqPrimaryIds = parseIdArray(body[`${scope.primaryCol}_ids`]);
    const unauthorizedMulti = reqPrimaryIds.find((id) => !scope.primaryScopeIds.includes(id));
    if (unauthorizedMulti) {
      return NextResponse.json(
        { success: false, error: `Forbidden: Cannot include ${scope.primaryLabel} #${unauthorizedMulti} outside your assignment.` },
        { status: 403 }
      );
    }

    const payloadCopy = {
      ...body,
      [scopeCol]: body[scopeCol] || primaryScopeId,
      [`${scope.primaryCol}_ids`]: reqPrimaryIds.length > 0 ? reqPrimaryIds : [primaryScopeId],
    };

    const normalizedType = normalizeExamType(body.exam_type);
    const safeBaseFee = Math.max(0, Number(body.base_fee || 0));
    const safePerSubjFee = Math.max(0, Number(body.per_subject_fee || 0));
    const safeRegMode = ['manual', 'auto', 'both'].includes(String(body.registration_mode || '').toLowerCase())
      ? String(body.registration_mode).toLowerCase()
      : 'both';
    const isPublished = body.is_published !== undefined ? Boolean(body.is_published) : true;
    const effectiveAllowIrregular = Boolean(body.allow_irregular) || normalizedType !== 'regular';

    const created = await withTransaction(async (tx) => {
      const insertRes = await tx(
        `INSERT INTO website_exams (
           website_id, department_id, session_id, semester_id, class_id, section_id,
           name, term, exam_category, exam_type, allow_irregular,
           start_date, end_date, application_start_date, application_end_date,
           status, is_published, base_fee, per_subject_fee, registration_mode,
           created_by_role, created_by_id, description
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           $7, $8, $9, $10, $11,
           $12, $13, $14, $15,
           $16, $17, $18, $19, $20,
           'academic_head', $21, $22
         ) RETURNING *`,
        [
          website.id,
          academicConfig.use_department ? parseOptionalPositiveInt(payloadCopy.department_id) : null,
          academicConfig.use_session ? parseOptionalPositiveInt(payloadCopy.session_id) : null,
          academicConfig.use_semester ? parseOptionalPositiveInt(payloadCopy.semester_id) : null,
          academicConfig.use_class ? parseOptionalPositiveInt(payloadCopy.class_id) : null,
          academicConfig.use_section ? parseOptionalPositiveInt(payloadCopy.section_id) : null,
          name,
          term,
          body.exam_category === 'online' ? 'online' : 'offline',
          normalizedType,
          effectiveAllowIrregular,
          startDate,
          endDate,
          body.application_start_date || null,
          body.application_end_date || null,
          body.status || 'upcoming',
          isPublished,
          safeBaseFee,
          safePerSubjFee,
          safeRegMode,
          teacherId,
          body.description?.trim() || null,
        ]
      );
      const exam = insertRes.rows[0];
      const scopes = [
        {
          department_id: academicConfig.use_department ? parseOptionalPositiveInt(payloadCopy.department_id) : null,
          session_id: academicConfig.use_session ? parseOptionalPositiveInt(payloadCopy.session_id) : null,
          semester_id: academicConfig.use_semester ? parseOptionalPositiveInt(payloadCopy.semester_id) : null,
          class_id: academicConfig.use_class ? parseOptionalPositiveInt(payloadCopy.class_id) : null,
          section_id: academicConfig.use_section ? parseOptionalPositiveInt(payloadCopy.section_id) : null,
        },
      ];
      await syncExamScopesTx(tx, website.id, exam.id, scopes);
      const attachedSubjects =
        body.auto_attach_subjects === false
          ? []
          : await autoAttachAcademicSubjectsTx(
              tx,
              website.id,
              exam.id,
              exam,
              scopes,
              academicConfig,
              parseIdArray(body.academic_subject_ids)
            );
      return { exam, scopes, attachedSubjects };
    });

    if (body.notify_students && created.exam?.is_published) {
      const stuRes = await queryDb(
        `SELECT s.id, COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info info_unused ON FALSE
         LEFT JOIN website_student_info i ON i.student_id = s.id AND i.website_id = s.website_id
         WHERE s.website_id = $1 AND s.${scopeCol} = ANY($2::bigint[]) AND COALESCE(i.is_active, TRUE) = TRUE
         LIMIT 300`,
        [website.id, [primaryScopeId]]
      );
      for (const stu of stuRes.rows || []) {
        if (!stu.email && !stu.phone) continue;
        await dispatchCommunicationByPurpose({
          websiteId: Number(website.id),
          purpose: 'exam',
          recipientType: 'student',
          recipientId: Number(stu.id),
          recipientName: stu.name || 'Student',
          email: stu.email || null,
          phone: stu.phone || null,
          subject: `New Examination Scheduled: ${created.exam.name}`,
          message: `${created.exam.name} (${created.exam.term}, ${created.exam.exam_type}) has been scheduled. Check your Student Portal to register.`,
          manualTrigger: true,
        }).catch(() => {});
      }
    }

    await invalidateExamsCache(website.id);
    return NextResponse.json({
      success: true,
      message: 'Examination created successfully with auto-attached subjects.',
      exam: {
        ...created.exam,
        scopes: created.scopes,
        exam_subjects: created.attachedSubjects,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to save examination action.' },
      { status: error?.status || 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, scope } = auth;
    const scopeCol = scope.scopeColumn;
    const body = await request.json().catch(() => ({}));
    const id = parseOptionalPositiveInt(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(`SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [
      id,
      website.id,
    ]);
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
    }
    const scopesMap = await loadExamScopesMap(website.id, [id]);
    if (!examMatchesScopeIds(existingRes.rows[0], scopesMap[String(id)] || [], scopeCol, scope.primaryScopeIds)) {
      return NextResponse.json(
        { success: false, error: `Forbidden: Exam belongs to another ${scope.primaryLabel}.` },
        { status: 403 }
      );
    }

    if (body.action === 'update_candidate_status') {
      const candidateId = parseOptionalPositiveInt(body.candidate_id);
      if (!candidateId) {
        return NextResponse.json({ success: false, error: 'Candidate ID is required.' }, { status: 400 });
      }
      const nextStatus = body.candidate_status || 'approved';
      const admitNo =
        nextStatus === 'admit_issued'
          ? `ADM-${id}-${candidateId}-${Date.now().toString().slice(-4)}`
          : null;
      const updCand = await queryDb(
        `UPDATE website_exam_candidates
         SET candidate_status = $3,
             admit_card_number = COALESCE(admit_card_number, $4),
             approved_at = CASE WHEN $3 IN ('approved', 'admit_issued') THEN COALESCE(approved_at, CURRENT_TIMESTAMP) ELSE approved_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2 AND exam_id = $5
         RETURNING *`,
        [candidateId, website.id, nextStatus, admitNo, id]
      );
      if (updCand.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Candidate not found.' }, { status: 404 });
      }
      return NextResponse.json({ success: true, message: 'Candidate status updated.', candidate: updCand.rows[0] });
    }

    const upd = await queryDb(
      `UPDATE website_exams
       SET name = COALESCE($3, name),
           term = COALESCE($4, term),
           exam_category = COALESCE($5, exam_category),
           exam_type = COALESCE($6, exam_type),
           start_date = COALESCE($7, start_date),
           end_date = COALESCE($8, end_date),
           application_start_date = COALESCE($9, application_start_date),
           application_end_date = COALESCE($10, application_end_date),
           status = COALESCE($11, status),
           is_published = COALESCE($12, is_published),
           base_fee = COALESCE($13, base_fee),
           per_subject_fee = COALESCE($14, per_subject_fee),
           registration_mode = COALESCE($15, registration_mode),
           description = COALESCE($16, description),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        id,
        website.id,
        body.name?.trim() || null,
        body.term?.trim() || null,
        body.exam_category ? (body.exam_category === 'online' ? 'online' : 'offline') : null,
        body.exam_type ? normalizeExamType(body.exam_type) : null,
        body.start_date || null,
        body.end_date || null,
        body.application_start_date || null,
        body.application_end_date || null,
        body.status || null,
        body.is_published !== undefined ? Boolean(body.is_published) : null,
        body.base_fee !== undefined && body.base_fee !== '' ? Math.max(0, Number(body.base_fee)) : null,
        body.per_subject_fee !== undefined && body.per_subject_fee !== '' ? Math.max(0, Number(body.per_subject_fee)) : null,
        body.registration_mode || null,
        body.description !== undefined ? body.description?.trim() || null : null,
      ]
    );

    await invalidateExamsCache(website.id);
    return NextResponse.json({
      success: true,
      message: 'Exam updated successfully.',
      exam: upd.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to update exam.' },
      { status: 500 }
    );
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, scope } = auth;
    const scopeCol = scope.scopeColumn;
    const { searchParams } = new URL(request.url);
    const examId = parseOptionalPositiveInt(searchParams.get('exam_id') || searchParams.get('id'));
    const routineId = parseOptionalPositiveInt(searchParams.get('routine_id'));
    const examSubjectId = parseOptionalPositiveInt(searchParams.get('exam_subject_id'));

    const targetExamId = examId ||
      (routineId
        ? Number((await queryDb(`SELECT exam_id FROM website_exam_routines WHERE id = $1 AND website_id = $2`, [routineId, website.id])).rows[0]?.exam_id || 0)
        : examSubjectId
          ? Number((await queryDb(`SELECT exam_id FROM website_exam_subjects WHERE id = $1 AND website_id = $2`, [examSubjectId, website.id])).rows[0]?.exam_id || 0)
          : 0);

    if (!targetExamId) {
      return NextResponse.json({ success: false, error: 'Target ID is required.' }, { status: 400 });
    }

    const examRes = await queryDb(`SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [targetExamId, website.id]);
    if (examRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Exam not found.' }, { status: 404 });
    }
    const scopesMap = await loadExamScopesMap(website.id, [targetExamId]);
    if (!examMatchesScopeIds(examRes.rows[0], scopesMap[String(targetExamId)] || [], scopeCol, scope.primaryScopeIds)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Exam belongs to another scope.' }, { status: 403 });
    }

    if (routineId) {
      await queryDb(`DELETE FROM website_exam_routines WHERE id = $1 AND website_id = $2`, [routineId, website.id]);
    } else if (examSubjectId) {
      await queryDb(`DELETE FROM website_exam_subjects WHERE id = $1 AND website_id = $2`, [examSubjectId, website.id]);
    } else {
      await queryDb(`DELETE FROM website_exams WHERE id = $1 AND website_id = $2`, [targetExamId, website.id]);
    }

    await invalidateExamsCache(website.id);
    return NextResponse.json({ success: true, message: 'Removed successfully.' });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error?.message || 'Delete failed.' }, { status: 500 });
  }
}
