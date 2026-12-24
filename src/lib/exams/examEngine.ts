import { queryDb, TxQueryFn, withTransaction } from 'src/lib/database/db';
import { dispatchCommunicationByPurpose } from 'src/lib/communications/purposeDispatcher';

export const VALID_EXAM_TYPES = ['regular', 'improvement', 'retake', 'supplementary'] as const;
export type ExamTypeValue = (typeof VALID_EXAM_TYPES)[number];

export interface ExamScopeInput {
  department_id?: number | null;
  session_id?: number | null;
  semester_id?: number | null;
  class_id?: number | null;
  section_id?: number | null;
}

export interface ExamFeeBreakdown {
  base_fee_amount: number;
  per_subject_fee_amount: number;
  subject_count: number;
  total_amount: number;
  currency: string;
  rules: Array<{
    fee_id: number | null;
    fee_title: string;
    fee_kind: string;
    base_amount: number;
    per_subject_amount: number;
    subject_count: number;
    total: number;
  }>;
}

export function normalizeExamType(raw: any): ExamTypeValue {
  const val = String(raw || '').trim().toLowerCase();
  return (VALID_EXAM_TYPES as readonly string[]).includes(val) ? (val as ExamTypeValue) : 'regular';
}

export function parseOptionalPositiveInt(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
    return null;
  }
  const n = Number(val);
  return Number.isFinite(n) && n > 0 ? Math.trunc(n) : null;
}

export function parseIdArray(raw: any): number[] {
  if (!Array.isArray(raw)) return [];
  const out: number[] = [];
  const seen = new Set<number>();
  for (const item of raw) {
    const n = parseOptionalPositiveInt(item);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}

/**
 * Expands multi-select scope fields (`department_ids`, `session_ids`, `semester_ids`,
 * `class_ids`, `section_ids` or explicit `scopes[]`) gated strictly by `academicConfig`.
 */
export function buildNormalizedExamScopes(body: any, academicConfig: any): ExamScopeInput[] {
  const gate = (dim: 'department' | 'session' | 'semester' | 'class' | 'section', val: number | null): number | null => {
    const flagMap = {
      department: Boolean(academicConfig?.use_department),
      session: Boolean(academicConfig?.use_session),
      semester: Boolean(academicConfig?.use_semester),
      class: Boolean(academicConfig?.use_class),
      section: Boolean(academicConfig?.use_section),
    };
    return flagMap[dim] ? val : null;
  };

  if (Array.isArray(body?.scopes) && body.scopes.length > 0) {
    const dedup = new Map<string, ExamScopeInput>();
    for (const s of body.scopes) {
      const tuple: ExamScopeInput = {
        department_id: gate('department', parseOptionalPositiveInt(s?.department_id)),
        session_id: gate('session', parseOptionalPositiveInt(s?.session_id)),
        semester_id: gate('semester', parseOptionalPositiveInt(s?.semester_id)),
        class_id: gate('class', parseOptionalPositiveInt(s?.class_id)),
        section_id: gate('section', parseOptionalPositiveInt(s?.section_id)),
      };
      if (
        tuple.department_id ||
        tuple.session_id ||
        tuple.semester_id ||
        tuple.class_id ||
        tuple.section_id
      ) {
        const key = `${tuple.department_id || 0}:${tuple.session_id || 0}:${tuple.semester_id || 0}:${tuple.class_id || 0}:${tuple.section_id || 0}`;
        dedup.set(key, tuple);
      }
    }
    if (dedup.size > 0) return Array.from(dedup.values());
  }

  const deptIds = gate('department', 1)
    ? parseIdArray(body?.department_ids)
    : [];
  const sesIds = gate('session', 1)
    ? parseIdArray(body?.session_ids)
    : [];
  const semIds = gate('semester', 1)
    ? parseIdArray(body?.semester_ids)
    : [];
  const clsIds = gate('class', 1)
    ? parseIdArray(body?.class_ids)
    : [];
  const secIds = gate('section', 1)
    ? parseIdArray(body?.section_ids)
    : [];

  const primaryDept = gate('department', parseOptionalPositiveInt(body?.department_id));
  const primarySes = gate('session', parseOptionalPositiveInt(body?.session_id));
  const primarySem = gate('semester', parseOptionalPositiveInt(body?.semester_id));
  const primaryCls = gate('class', parseOptionalPositiveInt(body?.class_id));
  const primarySec = gate('section', parseOptionalPositiveInt(body?.section_id));

  const dList: Array<number | null> = deptIds.length > 0 ? deptIds : [primaryDept];
  const sList: Array<number | null> = sesIds.length > 0 ? sesIds : [primarySes];
  const smList: Array<number | null> = semIds.length > 0 ? semIds : [primarySem];
  const cList: Array<number | null> = clsIds.length > 0 ? clsIds : [primaryCls];
  const scList: Array<number | null> = secIds.length > 0 ? secIds : [primarySec];

  const tuples: ExamScopeInput[] = [];
  const seen = new Set<string>();
  for (const d of dList) {
    for (const ses of sList) {
      for (const sm of smList) {
        for (const c of cList) {
          for (const sc of scList) {
            if (!d && !ses && !sm && !c && !sc) continue;
            const key = `${d || 0}:${ses || 0}:${sm || 0}:${c || 0}:${sc || 0}`;
            if (seen.has(key)) continue;
            seen.add(key);
            tuples.push({
              department_id: d,
              session_id: ses,
              semester_id: sm,
              class_id: c,
              section_id: sc,
            });
          }
        }
      }
    }
  }
  return tuples;
}

export async function syncExamScopesTx(
  tx: TxQueryFn,
  websiteId: number | string,
  examId: number | string,
  scopes: ExamScopeInput[]
): Promise<ExamScopeInput[]> {
  await tx(`DELETE FROM website_exam_scopes WHERE website_id = $1 AND exam_id = $2`, [websiteId, examId]);
  const inserted: ExamScopeInput[] = [];
  for (const sc of scopes) {
    await tx(
      `INSERT INTO website_exam_scopes (
         website_id, exam_id, department_id, session_id, semester_id, class_id, section_id
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT DO NOTHING`,
      [
        websiteId,
        examId,
        sc.department_id || null,
        sc.session_id || null,
        sc.semester_id || null,
        sc.class_id || null,
        sc.section_id || null,
      ]
    );
    inserted.push(sc);
  }
  return inserted;
}

export async function loadExamScopesMap(
  websiteId: number | string,
  examIds: Array<number | string>
): Promise<Record<string, any[]>> {
  if (!examIds || examIds.length === 0) return {};
  const res = await queryDb(
    `SELECT wes.*,
            d.name AS department_name,
            ses.name AS session_name,
            sem.name AS semester_name,
            c.name AS class_name,
            sec.name AS section_name
     FROM website_exam_scopes wes
     LEFT JOIN website_departments d ON d.id = wes.department_id AND d.website_id = wes.website_id
     LEFT JOIN website_sessions ses ON ses.id = wes.session_id AND ses.website_id = wes.website_id
     LEFT JOIN website_semesters sem ON sem.id = wes.semester_id AND sem.website_id = wes.website_id
     LEFT JOIN website_classes c ON c.id = wes.class_id AND c.website_id = wes.website_id
     LEFT JOIN website_sections sec ON sec.id = wes.section_id AND sec.website_id = wes.website_id
     WHERE wes.website_id = $1 AND wes.exam_id = ANY($2::bigint[])
     ORDER BY wes.id ASC`,
    [websiteId, examIds]
  );
  const map: Record<string, any[]> = {};
  for (const row of res.rows || []) {
    const k = String(row.exam_id);
    if (!map[k]) map[k] = [];
    map[k].push(row);
  }
  return map;
}

/**
 * Loads matching subjects from `website_academic_subject` for all exam scopes and
 * auto-attaches them into `website_exam_subjects` (`ON CONFLICT DO NOTHING`).
 */
export async function autoAttachAcademicSubjectsTx(
  tx: TxQueryFn,
  websiteId: number | string,
  examId: number | string,
  examRow: any,
  scopes: ExamScopeInput[],
  academicConfig: any,
  explicitAcademicSubjectIds?: number[]
): Promise<any[]> {
  if (Array.isArray(explicitAcademicSubjectIds) && explicitAcademicSubjectIds.length > 0) {
    const wasRes = await tx(
      `SELECT id, subject_id, full_marks, pass_marks, is_optional
       FROM website_academic_subject
       WHERE website_id = $1 AND id = ANY($2::bigint[])`,
      [websiteId, explicitAcademicSubjectIds]
    );
    for (const was of wasRes.rows || []) {
      await tx(
        `INSERT INTO website_exam_subjects (
           website_id, exam_id, academic_subject_id, subject_id, full_marks, pass_marks, is_optional
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (website_id, exam_id, academic_subject_id) DO NOTHING`,
        [
          websiteId,
          examId,
          was.id,
          was.subject_id,
          Number(was.full_marks ?? 100),
          Number(was.pass_marks ?? 33),
          Boolean(was.is_optional),
        ]
      );
    }
  } else {
    const effectiveScopes: ExamScopeInput[] =
      scopes && scopes.length > 0
        ? scopes
        : [
            {
              department_id: examRow?.department_id || null,
              session_id: examRow?.session_id || null,
              semester_id: examRow?.semester_id || null,
              class_id: examRow?.class_id || null,
              section_id: examRow?.section_id || null,
            },
          ];

    const scopeClauses: string[] = [];
    const params: any[] = [websiteId];

    for (const sc of effectiveScopes) {
      const subConds: string[] = [];
      if (academicConfig?.use_department && sc.department_id) {
        params.push(sc.department_id);
        subConds.push(`(was.department_id IS NULL OR was.department_id = $${params.length})`);
      }
      if (academicConfig?.use_session && sc.session_id) {
        params.push(sc.session_id);
        subConds.push(`(was.session_id IS NULL OR was.session_id = $${params.length})`);
      }
      if (academicConfig?.use_semester && sc.semester_id) {
        params.push(sc.semester_id);
        subConds.push(`(was.semester_id IS NULL OR was.semester_id = $${params.length})`);
      }
      if (academicConfig?.use_class && sc.class_id) {
        params.push(sc.class_id);
        subConds.push(`(was.class_id IS NULL OR was.class_id = $${params.length})`);
      }
      if (academicConfig?.use_section && sc.section_id) {
        params.push(sc.section_id);
        subConds.push(`(was.section_id IS NULL OR was.section_id = $${params.length})`);
      }
      scopeClauses.push(subConds.length > 0 ? `(${subConds.join(' AND ')})` : 'TRUE');
    }

    const matchWhere = scopeClauses.length > 0 ? `AND (${scopeClauses.join(' OR ')})` : '';
    const wasRes = await tx(
      `SELECT DISTINCT was.id, was.subject_id, was.full_marks, was.pass_marks, was.is_optional
       FROM website_academic_subject was
       WHERE was.website_id = $1 ${matchWhere}`,
      params
    );

    for (const was of wasRes.rows || []) {
      await tx(
        `INSERT INTO website_exam_subjects (
           website_id, exam_id, academic_subject_id, subject_id, full_marks, pass_marks, is_optional
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (website_id, exam_id, academic_subject_id) DO NOTHING`,
        [
          websiteId,
          examId,
          was.id,
          was.subject_id,
          Number(was.full_marks ?? 100),
          Number(was.pass_marks ?? 33),
          Boolean(was.is_optional),
        ]
      );
    }
  }

  const attachedRes = await tx(
    `SELECT wes.*, ws.name AS subject_name, ws.code AS subject_code
     FROM website_exam_subjects wes
     JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
     WHERE wes.website_id = $1 AND wes.exam_id = $2
     ORDER BY ws.name ASC`,
    [websiteId, examId]
  );
  return attachedRes.rows || [];
}

function matchesSingleScope(
  scope: ExamScopeInput,
  student: any,
  academicConfig: any
): boolean {
  if (academicConfig?.use_department && scope.department_id) {
    if (String(scope.department_id) !== String(student.department_id || '')) return false;
  }
  if (academicConfig?.use_session && scope.session_id) {
    if (String(scope.session_id) !== String(student.session_id || '')) return false;
  }
  if (academicConfig?.use_semester && scope.semester_id) {
    if (String(scope.semester_id) !== String(student.semester_id || '')) return false;
  }
  if (academicConfig?.use_class && scope.class_id) {
    if (String(scope.class_id) !== String(student.class_id || '')) return false;
  }
  if (academicConfig?.use_section && scope.section_id) {
    if (String(scope.section_id) !== String(student.section_id || '')) return false;
  }
  return true;
}

export function isStudentEligibleForExam(
  exam: any,
  scopes: ExamScopeInput[],
  student: any,
  academicConfig: any
): boolean {
  const effectiveScopes: ExamScopeInput[] =
    Array.isArray(scopes) && scopes.length > 0
      ? scopes
      : [
          {
            department_id: exam?.department_id || null,
            session_id: exam?.session_id || null,
            semester_id: exam?.semester_id || null,
            class_id: exam?.class_id || null,
            section_id: exam?.section_id || null,
          },
        ];

  const examType = normalizeExamType(exam?.exam_type);
  const isRetakeOrImprovement =
    Boolean(exam?.allow_irregular) ||
    examType === 'improvement' ||
    examType === 'retake' ||
    examType === 'supplementary';

  if (effectiveScopes.some((sc) => matchesSingleScope(sc, student, academicConfig))) {
    return true;
  }

  if (isRetakeOrImprovement) {
    if (!academicConfig?.use_department) return true;
    const allowedDepts = effectiveScopes
      .map((s) => s.department_id)
      .filter((v): v is number => Boolean(v));
    if (allowedDepts.length === 0) return true;
    return allowedDepts.some((did) => String(did) === String(student.department_id || ''));
  }

  return false;
}

export async function resolveWebsiteCurrencyCode(
  websiteId: number | string,
  tx?: TxQueryFn
): Promise<string> {
  const run = tx || queryDb;
  const res = await run(
    `SELECT code FROM website_currencies
     WHERE website_id = $1 AND is_active = TRUE
     ORDER BY is_base_currency DESC, id ASC
     LIMIT 1`,
    [websiteId]
  );
  return String(res.rows[0]?.code || 'BDT').toUpperCase();
}

export async function computeExamFeeBreakdown(
  websiteId: number | string,
  exam: any,
  subjectCount: number,
  tx?: TxQueryFn
): Promise<ExamFeeBreakdown> {
  const run = tx || queryDb;
  const count = Math.max(0, Math.trunc(subjectCount));
  const effectiveExamType = normalizeExamType(exam?.exam_type);

  const [feesRes, baseCurrency] = await Promise.all([
    run(
      `SELECT id, fee_title, amount, per_subject_amount, fee_kind, exam_type, currency
       FROM website_exam_fees
       WHERE website_id = $1 AND exam_id = $2 AND status = 'active'`,
      [websiteId, exam.id]
    ),
    resolveWebsiteCurrencyCode(websiteId, run),
  ]);

  const examBaseFee = Math.max(0, Number(exam?.base_fee || 0));
  const examPerSubjFee = Math.max(0, Number(exam?.per_subject_fee || 0));

  const rules: ExamFeeBreakdown['rules'] = [];
  let baseSum = examBaseFee;
  let perSubjectUnitSum = examPerSubjFee;
  let totalAmount = Number((examBaseFee + examPerSubjFee * count).toFixed(2));
  let currency = baseCurrency;

  if (examBaseFee > 0 || examPerSubjFee > 0) {
    rules.push({
      fee_id: null,
      fee_title: `${exam?.name || 'Exam'} Standard Fee`,
      fee_kind: examPerSubjFee > 0 ? 'combined' : 'base',
      base_amount: examBaseFee,
      per_subject_amount: examPerSubjFee,
      subject_count: count,
      total: Number((examBaseFee + examPerSubjFee * count).toFixed(2)),
    });
  }

  const allFeeRows = feesRes.rows || [];
  const typeMatched = allFeeRows.filter(
    (f: any) => !f.exam_type || f.exam_type === 'all' || f.exam_type === effectiveExamType
  );
  const activeFees = typeMatched.length > 0 ? typeMatched : allFeeRows;

  for (const fee of activeFees) {
    if (fee.currency) currency = String(fee.currency).trim().toUpperCase();
    const kind = String(fee.fee_kind || 'base').toLowerCase();
    const fBase = kind === 'per_subject' ? 0 : Math.max(0, Number(fee.amount || 0));
    const fPerSub =
      kind === 'per_subject'
        ? Math.max(0, Number(fee.per_subject_amount || fee.amount || 0))
        : kind === 'combined'
          ? Math.max(0, Number(fee.per_subject_amount || 0))
          : 0;
    const lineTotal = Number((fBase + fPerSub * count).toFixed(2));
    baseSum = Number((baseSum + fBase).toFixed(2));
    perSubjectUnitSum = Number((perSubjectUnitSum + fPerSub).toFixed(2));
    totalAmount = Number((totalAmount + lineTotal).toFixed(2));
    rules.push({
      fee_id: Number(fee.id),
      fee_title: String(fee.fee_title || 'Exam Fee'),
      fee_kind: kind,
      base_amount: fBase,
      per_subject_amount: fPerSub,
      subject_count: count,
      total: lineTotal,
    });
  }

  return {
    base_fee_amount: Number(baseSum.toFixed(2)),
    per_subject_fee_amount: Number(perSubjectUnitSum.toFixed(2)),
    subject_count: count,
    total_amount: Number(totalAmount.toFixed(2)),
    currency,
    rules,
  };
}

export async function registerStudentForExamTx(
  tx: TxQueryFn,
  params: {
    website: any;
    exam: any;
    student: any;
    scopes: ExamScopeInput[];
    academicConfig: any;
    requestedSubjectIds?: number[];
    candidateStatus?: 'pending' | 'approved' | 'admit_issued';
    approverAdminId?: number | null;
    remarks?: string | null;
    requireAtLeastOneSubjectWhenMapped?: boolean;
  }
) {
  const {
    website,
    exam,
    student,
    scopes,
    academicConfig,
    requestedSubjectIds = [],
    candidateStatus = 'pending',
    approverAdminId = null,
    remarks = null,
    requireAtLeastOneSubjectWhenMapped = false,
  } = params;

  const existingCand = await tx(
    `SELECT id, candidate_status FROM website_exam_candidates
     WHERE website_id = $1 AND exam_id = $2 AND student_id = $3
     FOR UPDATE`,
    [website.id, exam.id, student.id]
  );
  if (existingCand.rows.length > 0) {
    return {
      alreadyRegistered: true as const,
      candidate: existingCand.rows[0],
    };
  }

  let mappedRes = await tx(
    `SELECT id, academic_subject_id, subject_id
     FROM website_exam_subjects
     WHERE website_id = $1 AND exam_id = $2
     ORDER BY id ASC`,
    [website.id, exam.id]
  );

  let mappedSubjects = mappedRes.rows || [];
  if (mappedSubjects.length === 0) {
    mappedSubjects = await autoAttachAcademicSubjectsTx(
      tx,
      website.id,
      exam.id,
      exam,
      scopes,
      academicConfig
    );
  }

  let chosenSubjects = mappedSubjects;
  if (mappedSubjects.length > 0) {
    if (requestedSubjectIds.length > 0) {
      const reqSet = new Set(requestedSubjectIds.map((id) => Number(id)));
      chosenSubjects = mappedSubjects.filter(
        (m: any) =>
          reqSet.has(Number(m.academic_subject_id)) ||
          reqSet.has(Number(m.subject_id)) ||
          reqSet.has(Number(m.id))
      );
      if (chosenSubjects.length === 0) {
        throw Object.assign(new Error('No valid exam subjects matched the selection.'), { status: 400 });
      }
    } else if (requireAtLeastOneSubjectWhenMapped) {
      throw Object.assign(
        new Error('Please select at least one subject to register for this examination.'),
        { status: 400 }
      );
    }
  }

  const breakdown = await computeExamFeeBreakdown(website.id, exam, chosenSubjects.length, tx);
  const effectiveExamType = normalizeExamType(exam.exam_type);
  const resolvedAdmitCard =
    candidateStatus === 'admit_issued'
      ? `ADM-${exam.id}-${student.roll_no || student.id}-${Date.now().toString().slice(-4)}`
      : null;

  const candRes = await tx(
    `INSERT INTO website_exam_candidates (
       website_id, exam_id, student_id,
       roll_no, registration_no, exam_type, is_irregular,
       target_session_id, target_class_id, target_semester_id,
       candidate_status, admit_card_number, applied_date,
       approved_by, approved_at, fee_breakdown, remarks
     ) VALUES (
       $1, $2, $3,
       $4, $5, $6, $7,
       $8, $9, $10,
       $11, $12, CURRENT_TIMESTAMP,
       $13, CASE WHEN $11 IN ('approved', 'admit_issued') THEN CURRENT_TIMESTAMP ELSE NULL END,
       $14::jsonb, $15
     )
     RETURNING *`,
    [
      website.id,
      exam.id,
      student.id,
      student.roll_no || null,
      student.registration_no || null,
      effectiveExamType,
      Boolean(student.student_type === 'irregular' || effectiveExamType !== 'regular'),
      exam.session_id || student.session_id || null,
      exam.class_id || student.class_id || null,
      exam.semester_id || student.semester_id || null,
      candidateStatus,
      resolvedAdmitCard,
      approverAdminId,
      JSON.stringify(breakdown),
      remarks ? String(remarks).trim() : null,
    ]
  );
  const candidate = candRes.rows[0];

  for (const sub of chosenSubjects) {
    await tx(
      `INSERT INTO website_exam_candidate_subjects (
         website_id, exam_id, candidate_id, student_id, academic_subject_id, subject_id, subject_fee
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (candidate_id, subject_id) DO NOTHING`,
      [
        website.id,
        exam.id,
        candidate.id,
        student.id,
        sub.academic_subject_id || null,
        sub.subject_id,
        breakdown.per_subject_fee_amount,
      ]
    );
  }

  const existingPayRes = await tx(
    `SELECT * FROM website_exam_fee_payments
     WHERE website_id = $1 AND exam_id = $2 AND student_id = $3
     LIMIT 1 FOR UPDATE`,
    [website.id, exam.id, student.id]
  );

  let payment = existingPayRes.rows[0] || null;
  if (!payment) {
    const primaryFeeId = breakdown.rules.find((r) => r.fee_id !== null)?.fee_id || null;
    const payStatus = breakdown.total_amount <= 0 ? 'paid' : 'pending';
    const invoiceNo = `INV-EXM-${exam.id}-${student.id}-${Date.now().toString().slice(-4)}`;
    const notesText = `Base ${breakdown.currency} ${breakdown.base_fee_amount.toFixed(2)} + ${breakdown.subject_count} subject(s) × ${breakdown.currency} ${breakdown.per_subject_fee_amount.toFixed(2)}`;
    const payRes = await tx(
      `INSERT INTO website_exam_fee_payments (
         website_id, exam_id, fee_id, student_id, candidate_id,
         amount, paid_amount, base_fee_amount, per_subject_fee_amount, subject_count,
         fee_breakdown, currency, payment_status,
         paid_date, invoice_no, notes
       ) VALUES (
         $1, $2, $3, $4, $5,
         $6, 0.00, $7, $8, $9,
         $10::jsonb, $11, $12,
         CASE WHEN $12 = 'paid' THEN CURRENT_TIMESTAMP ELSE NULL END,
         $13, $14
       )
       RETURNING *`,
      [
        website.id,
        exam.id,
        primaryFeeId,
        student.id,
        candidate.id,
        breakdown.total_amount,
        breakdown.base_fee_amount,
        breakdown.per_subject_fee_amount,
        breakdown.subject_count,
        JSON.stringify(breakdown),
        breakdown.currency,
        payStatus,
        invoiceNo,
        notesText,
      ]
    );
    payment = payRes.rows[0];
  }

  return {
    alreadyRegistered: false as const,
    candidate,
    payment,
    subjects: chosenSubjects,
    breakdown,
  };
}

export async function dispatchExamNotification(params: {
  website: any;
  student: any;
  exam: any;
  breakdown?: ExamFeeBreakdown | null;
  invoiceNo?: string | null;
  titlePrefix?: string;
}) {
  const { website, student, exam, breakdown, invoiceNo, titlePrefix = 'Exam Registration & Fee Notice' } = params;
  const email = student.email || null;
  const phone = student.phone || student.number || null;
  if (!email && !phone) return;

  const instName = website?.name || 'Institution Portal';
  const feeText =
    breakdown && breakdown.total_amount > 0
      ? `Total Fee: ${breakdown.currency} ${breakdown.total_amount.toFixed(2)} (Base ${breakdown.base_fee_amount.toFixed(2)} + ${breakdown.subject_count}×${breakdown.per_subject_fee_amount.toFixed(2)}). Invoice: ${invoiceNo || 'Portal'}.`
      : 'Registration confirmed with zero fee.';

  await dispatchCommunicationByPurpose({
    websiteId: Number(website.id),
    purpose: 'exam',
    recipientType: 'student',
    recipientId: Number(student.id),
    recipientName: student.name || 'Student',
    phone,
    email,
    subject: `${titlePrefix}: ${exam.name} - ${instName}`,
    message: `${titlePrefix}: ${exam.name} (${exam.term || ''}, Type: ${exam.exam_type || 'regular'}). ${feeText} Check Student Portal for routine and payment.`,
    variables: {
      exam_name: exam.name || '',
      exam_type: exam.exam_type || 'regular',
      invoice_no: invoiceNo || '',
      amount: breakdown ? `${breakdown.currency} ${breakdown.total_amount.toFixed(2)}` : '0.00',
    },
    manualTrigger: true,
  }).catch(() => {});
}

export async function bulkRegisterEligibleStudentsForExam(params: {
  website: any;
  examId: number;
  academicConfig: any;
  studentIds?: number[];
  requestedSubjectIds?: number[];
  candidateStatus?: 'pending' | 'approved' | 'admit_issued';
  approverAdminId?: number | null;
  remarks?: string | null;
  notifyStudents?: boolean;
}) {
  const {
    website,
    examId,
    academicConfig,
    studentIds = [],
    requestedSubjectIds = [],
    candidateStatus = 'approved',
    approverAdminId = null,
    remarks = null,
    notifyStudents = true,
  } = params;

  const examRes = await queryDb(
    `SELECT * FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
    [examId, website.id]
  );
  if (examRes.rows.length === 0) {
    throw Object.assign(new Error('Examination not found.'), { status: 404 });
  }
  const exam = examRes.rows[0];
  const scopesMap = await loadExamScopesMap(website.id, [exam.id]);
  const scopes: ExamScopeInput[] = scopesMap[String(exam.id)] || [];

  const stuParams: any[] = [website.id];
  let stuSql = `
    SELECT s.id, s.website_id, s.roll_no, s.registration_no,
           s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
           COALESCE(s.student_type, 'regular') AS student_type,
           COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
           COALESCE(i.email, i.data->>'email') AS email,
           COALESCE(i.phone, i.number, i.data->>'phone') AS phone
    FROM website_students s
    LEFT JOIN website_student_info i ON i.student_id = s.id AND i.website_id = s.website_id
    WHERE s.website_id = $1
      AND COALESCE(s.is_active, TRUE) = TRUE
      AND COALESCE(i.is_active, TRUE) = TRUE
  `;
  if (Array.isArray(studentIds) && studentIds.length > 0) {
    stuParams.push(studentIds);
    stuSql += ` AND s.id = ANY($${stuParams.length}::bigint[])`;
  }
  stuSql += ` ORDER BY s.roll_no ASC NULLS LAST, s.id ASC LIMIT 1000`;

  const stuRes = await queryDb(stuSql, stuParams);
  const candidateStudents = (stuRes.rows || []).filter((stu: any) =>
    studentIds.length > 0 ? true : isStudentEligibleForExam(exam, scopes, stu, academicConfig)
  );

  const results: Array<{
    student: any;
    candidate: any;
    payment: any;
    breakdown: ExamFeeBreakdown;
  }> = [];
  const skipped: number[] = [];

  await withTransaction(async (tx) => {
    for (const stu of candidateStudents) {
      const reg = await registerStudentForExamTx(tx, {
        website,
        exam,
        student: stu,
        scopes,
        academicConfig,
        requestedSubjectIds,
        candidateStatus,
        approverAdminId,
        remarks,
      });
      if (reg.alreadyRegistered) {
        skipped.push(Number(stu.id));
      } else {
        results.push({
          student: stu,
          candidate: reg.candidate,
          payment: reg.payment,
          breakdown: reg.breakdown,
        });
      }
    }
  });

  if (notifyStudents && results.length > 0) {
    for (const item of results) {
      await dispatchExamNotification({
        website,
        student: item.student,
        exam,
        breakdown: item.breakdown,
        invoiceNo: item.payment?.invoice_no || null,
        titlePrefix: 'Exam Registration & Fee Invoice',
      });
    }
  }

  return {
    exam,
    registered_count: results.length,
    skipped_count: skipped.length,
    registered: results.map((r) => ({
      candidate: r.candidate,
      payment: r.payment,
      breakdown: r.breakdown,
    })),
  };
}
