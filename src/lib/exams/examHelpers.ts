import { queryDb } from 'src/lib/database/db';

export interface AcademicConfigShape {
  use_department?: boolean;
  use_session?: boolean;
  use_semester?: boolean;
  use_class?: boolean;
  use_section?: boolean;
}

export interface EvaluatedQuestionDetail {
  question_id: number;
  question_type: string;
  max_marks: number;
  negative_marks: number;
  awarded_marks: number;
  is_correct: boolean | null;
  needs_manual_grading: boolean;
  student_answer: any;
  correct_option_ids?: number[];
}

export function isStudentMatchingAcademicScope(
  scope: {
    department_id?: any;
    session_id?: any;
    semester_id?: any;
    class_id?: any;
    section_id?: any;
  },
  student: {
    department_id?: any;
    session_id?: any;
    semester_id?: any;
    class_id?: any;
    section_id?: any;
  },
  academicConfig: AcademicConfigShape
): boolean {
  if (academicConfig.use_department && scope.department_id) {
    if (String(scope.department_id) !== String(student.department_id || '')) return false;
  }
  if (academicConfig.use_session && scope.session_id) {
    if (String(scope.session_id) !== String(student.session_id || '')) return false;
  }
  if (academicConfig.use_semester && scope.semester_id) {
    if (String(scope.semester_id) !== String(student.semester_id || '')) return false;
  }
  if (academicConfig.use_class && scope.class_id) {
    if (String(scope.class_id) !== String(student.class_id || '')) return false;
  }
  if (academicConfig.use_section && scope.section_id) {
    if (String(scope.section_id) !== String(student.section_id || '')) return false;
  }
  return true;
}

export function buildStudentScopeSql(
  alias: string,
  student: {
    department_id?: any;
    session_id?: any;
    semester_id?: any;
    class_id?: any;
    section_id?: any;
  },
  academicConfig: AcademicConfigShape,
  params: any[]
): string {
  const clauses: string[] = [];
  if (academicConfig.use_department) {
    params.push(student.department_id || null);
    clauses.push(`(${alias}.department_id IS NULL OR ${alias}.department_id = $${params.length})`);
  }
  if (academicConfig.use_session) {
    params.push(student.session_id || null);
    clauses.push(`(${alias}.session_id IS NULL OR ${alias}.session_id = $${params.length})`);
  }
  if (academicConfig.use_semester) {
    params.push(student.semester_id || null);
    clauses.push(`(${alias}.semester_id IS NULL OR ${alias}.semester_id = $${params.length})`);
  }
  if (academicConfig.use_class) {
    params.push(student.class_id || null);
    clauses.push(`(${alias}.class_id IS NULL OR ${alias}.class_id = $${params.length})`);
  }
  if (academicConfig.use_section) {
    params.push(student.section_id || null);
    clauses.push(`(${alias}.section_id IS NULL OR ${alias}.section_id = $${params.length})`);
  }
  return clauses.length > 0 ? ` AND ${clauses.join(' AND ')}` : '';
}

export async function loadWebsiteGrades(websiteId: number | string) {
  const res = await queryDb(
    `SELECT id, grade_name, point_numeric, mark_from, mark_to, comment
     FROM website_exam_grades
     WHERE website_id = $1 AND status = 'active'
     ORDER BY mark_from DESC, point_numeric DESC, id ASC`,
    [websiteId]
  );
  return res.rows || [];
}

function findFailingGrade(grades: any[]): { grade_name: string; grade_point: number } {
  if (Array.isArray(grades) && grades.length > 0) {
    const zeroBand = grades.find((g: any) => parseFloat(g.point_numeric) <= 0);
    if (zeroBand) {
      return { grade_name: zeroBand.grade_name, grade_point: parseFloat(zeroBand.point_numeric) || 0 };
    }
    const lowest = [...grades].sort((a, b) => (parseFloat(a.point_numeric) || 0) - (parseFloat(b.point_numeric) || 0))[0];
    if (lowest && parseFloat(lowest.mark_from) <= 0) {
      return { grade_name: lowest.grade_name, grade_point: parseFloat(lowest.point_numeric) || 0 };
    }
  }
  return { grade_name: 'F', grade_point: 0 };
}

export function computeGradeFromScale(
  grades: any[],
  marksObtained: number,
  fullMarks: number,
  passMarks: number,
  isAbsent = false
): { grade_name: string; grade_point: number; passed: boolean } {
  if (isAbsent) {
    const fail = findFailingGrade(grades);
    return { ...fail, passed: false };
  }
  const safeFull = fullMarks > 0 ? fullMarks : 100;
  const pct = Math.max(0, Math.min(100, (marksObtained / safeFull) * 100));
  const passed = marksObtained >= passMarks;
  if (!passed) {
    const fail = findFailingGrade(grades);
    return { ...fail, passed: false };
  }
  if (Array.isArray(grades) && grades.length > 0) {
    const sorted = [...grades].sort((a, b) => (parseFloat(b.mark_from) || 0) - (parseFloat(a.mark_from) || 0));
    for (let i = 0; i < sorted.length; i++) {
      const g = sorted[i];
      const from = parseFloat(g.mark_from);
      const to = parseFloat(g.mark_to);
      const upperBound = i === 0 ? Math.max(100, to) : parseFloat(sorted[i - 1].mark_from);
      if (pct >= from && (pct <= to || pct < upperBound)) {
        const pt = parseFloat(g.point_numeric) || 0;
        return {
          grade_name: g.grade_name,
          grade_point: pt,
          passed: pt > 0,
        };
      }
    }
  }
  if (pct >= 80) return { grade_name: 'A+', grade_point: 5.0, passed: true };
  if (pct >= 70) return { grade_name: 'A', grade_point: 4.0, passed: true };
  if (pct >= 60) return { grade_name: 'A-', grade_point: 3.5, passed: true };
  if (pct >= 50) return { grade_name: 'B', grade_point: 3.0, passed: true };
  if (pct >= 40) return { grade_name: 'C', grade_point: 2.0, passed: true };
  if (pct >= 33) return { grade_name: 'D', grade_point: 1.0, passed: true };
  return { grade_name: 'F', grade_point: 0.0, passed: false };
}

export function computeOverallResultFromGrades(
  grades: any[],
  averagePercentage: number,
  averageGpa: number,
  hasFailedMandatory: boolean
): { grade_name: string; gpa: number; result_status: 'passed' | 'failed' } {
  if (hasFailedMandatory) {
    const fail = findFailingGrade(grades);
    return { grade_name: fail.grade_name, gpa: 0, result_status: 'failed' };
  }
  // Determine average grade directly from the grading system scale using average mark % (or GPA bands when active)
  const scaled = computeGradeFromScale(grades, averagePercentage, 100, 0, false);
  const gpaMatched = Array.isArray(grades) && grades.length > 0
    ? [...grades]
        .filter((g: any) => (parseFloat(g.point_numeric) || 0) > 0 && (parseFloat(g.point_numeric) || 0) <= averageGpa + 0.001)
        .sort((a, b) => (parseFloat(b.point_numeric) || 0) - (parseFloat(a.point_numeric) || 0))[0]
    : null;

  return {
    grade_name: gpaMatched?.grade_name || scaled.grade_name,
    gpa: Number(averageGpa.toFixed(2)),
    result_status: 'passed',
  };
}

export async function verifyTeacherAcademicPermission(
  websiteId: number | string,
  teacherId: number | string,
  target: {
    academic_subject_id?: number | string | null;
    subject_id?: number | string | null;
    department_id?: number | string | null;
    session_id?: number | string | null;
    semester_id?: number | string | null;
    class_id?: number | string | null;
    section_id?: number | string | null;
  }
): Promise<boolean> {
  const acadSubjId = target.academic_subject_id ? Number(target.academic_subject_id) : null;
  const subjId = target.subject_id ? Number(target.subject_id) : null;
  if (!acadSubjId && !subjId) return false;

  const res = await queryDb(
    `SELECT wta.id
     FROM website_teacher_academics wta
     WHERE wta.website_id = $1
       AND wta.teacher_id = $2
       AND (
         ($3::bigint IS NOT NULL AND wta.academic_subject_id = $3)
         OR (
           wta.academic_subject_id IS NULL
           AND $4::bigint IS NOT NULL
           AND wta.subject_id = $4
           AND (wta.department_id IS NULL OR $5::bigint IS NULL OR wta.department_id = $5)
           AND (wta.session_id IS NULL OR $6::bigint IS NULL OR wta.session_id = $6)
           AND (wta.semester_id IS NULL OR $7::bigint IS NULL OR wta.semester_id = $7)
           AND (wta.class_id IS NULL OR $8::bigint IS NULL OR wta.class_id = $8)
           AND (wta.section_id IS NULL OR $9::bigint IS NULL OR wta.section_id = $9)
         )
       )
     LIMIT 1`,
    [
      websiteId,
      teacherId,
      acadSubjId,
      subjId,
      target.department_id ? Number(target.department_id) : null,
      target.session_id ? Number(target.session_id) : null,
      target.semester_id ? Number(target.semester_id) : null,
      target.class_id ? Number(target.class_id) : null,
      target.section_id ? Number(target.section_id) : null,
    ]
  );
  return res.rows.length > 0;
}

export function evaluatePaperSubmission(questions: any[], answersMap: Record<string, any>) {
  let scoreObtained = 0;
  let totalCorrect = 0;
  let totalWrong = 0;
  let totalUnanswered = 0;
  let needsManual = false;
  const details: Record<string, EvaluatedQuestionDetail> = {};

  for (const q of questions) {
    const qKey = String(q.id);
    const ans = answersMap?.[qKey];
    const maxMarks = parseFloat(q.marks) || 0;
    const negMarks = parseFloat(q.negative_marks) || 0;
    const options = Array.isArray(q.options) ? q.options : [];
    const correctOptionIds = options.filter((o: any) => o.is_correct).map((o: any) => Number(o.id));
    const qType = q.question_type || 'mcq';

    if (qType === 'short_answer' || qType === 'essay') {
      const textAnswer = typeof ans === 'string' ? ans.trim() : String(ans?.text_answer || '').trim();
      if (!textAnswer) {
        totalUnanswered++;
      }
      needsManual = true;
      details[qKey] = {
        question_id: Number(q.id),
        question_type: qType,
        max_marks: maxMarks,
        negative_marks: negMarks,
        awarded_marks: 0,
        is_correct: null,
        needs_manual_grading: true,
        student_answer: textAnswer,
      };
      continue;
    }

    if (qType === 'multiple_select') {
      const selectedRaw = Array.isArray(ans)
        ? ans
        : Array.isArray(ans?.option_ids)
          ? ans.option_ids
          : [];
      const selectedIds: number[] = Array.from(
        new Set<number>(selectedRaw.map((v: any) => Number(v)).filter((n: number) => !Number.isNaN(n)))
      ).sort((a, b) => a - b);
      const sortedCorrect = [...correctOptionIds].sort((a, b) => a - b);

      if (selectedIds.length === 0) {
        totalUnanswered++;
        details[qKey] = {
          question_id: Number(q.id),
          question_type: qType,
          max_marks: maxMarks,
          negative_marks: negMarks,
          awarded_marks: 0,
          is_correct: false,
          needs_manual_grading: false,
          student_answer: selectedIds,
          correct_option_ids: sortedCorrect,
        };
        continue;
      }

      const exactMatch =
        selectedIds.length === sortedCorrect.length &&
        selectedIds.every((val, idx) => val === sortedCorrect[idx]);
      if (exactMatch) {
        totalCorrect++;
        scoreObtained += maxMarks;
        details[qKey] = {
          question_id: Number(q.id),
          question_type: qType,
          max_marks: maxMarks,
          negative_marks: negMarks,
          awarded_marks: maxMarks,
          is_correct: true,
          needs_manual_grading: false,
          student_answer: selectedIds,
          correct_option_ids: sortedCorrect,
        };
      } else {
        totalWrong++;
        scoreObtained -= negMarks;
        details[qKey] = {
          question_id: Number(q.id),
          question_type: qType,
          max_marks: maxMarks,
          negative_marks: negMarks,
          awarded_marks: -negMarks,
          is_correct: false,
          needs_manual_grading: false,
          student_answer: selectedIds,
          correct_option_ids: sortedCorrect,
        };
      }
      continue;
    }

    // mcq or true_false
    const selectedId =
      ans && typeof ans === 'object'
        ? Number(ans.option_id)
        : ans !== undefined && ans !== null && ans !== ''
          ? Number(ans)
          : NaN;

    if (Number.isNaN(selectedId)) {
      totalUnanswered++;
      details[qKey] = {
        question_id: Number(q.id),
        question_type: qType,
        max_marks: maxMarks,
        negative_marks: negMarks,
        awarded_marks: 0,
        is_correct: false,
        needs_manual_grading: false,
        student_answer: null,
        correct_option_ids: correctOptionIds,
      };
      continue;
    }

    const isCorrect = correctOptionIds.includes(selectedId);
    if (isCorrect) {
      totalCorrect++;
      scoreObtained += maxMarks;
    } else {
      totalWrong++;
      scoreObtained -= negMarks;
    }
    details[qKey] = {
      question_id: Number(q.id),
      question_type: qType,
      max_marks: maxMarks,
      negative_marks: negMarks,
      awarded_marks: isCorrect ? maxMarks : -negMarks,
      is_correct: isCorrect,
      needs_manual_grading: false,
      student_answer: selectedId,
      correct_option_ids: correctOptionIds,
    };
  }

  return {
    scoreObtained: Math.max(0, Number(scoreObtained.toFixed(2))),
    totalCorrect,
    totalWrong,
    totalUnanswered,
    isEvaluated: !needsManual,
    status: needsManual ? 'submitted' : 'evaluated',
    details,
  };
}

export async function syncAttemptScoreToMarks(websiteId: number | string, attemptId: number | string) {
  const attemptRes = await queryDb(
    `SELECT ea.id, ea.exam_id, ea.paper_id, ea.student_id, ea.score_obtained, ea.is_evaluated,
            ep.exam_id AS paper_exam_id, ep.academic_subject_id, ep.subject_id, ep.total_marks, ep.pass_marks, ep.teacher_id,
            s.department_id, s.session_id, s.class_id, s.section_id
     FROM website_exam_attempts ea
     JOIN website_exam_papers ep ON ep.id = ea.paper_id AND ep.website_id = ea.website_id
     JOIN website_students s ON s.id = ea.student_id AND s.website_id = ea.website_id
     WHERE ea.id = $1 AND ea.website_id = $2
     LIMIT 1`,
    [attemptId, websiteId]
  );
  if (attemptRes.rows.length === 0) return null;
  const row = attemptRes.rows[0];
  const targetExamId = row.exam_id || row.paper_exam_id;
  if (!targetExamId || !row.subject_id) {
    return null;
  }

  let resolvedAcademicSubjectId = row.academic_subject_id || null;
  if (!resolvedAcademicSubjectId) {
    const wesRes = await queryDb(
      `SELECT academic_subject_id FROM website_exam_subjects
       WHERE website_id = $1 AND exam_id = $2 AND subject_id = $3
       LIMIT 1`,
      [websiteId, targetExamId, row.subject_id]
    );
    resolvedAcademicSubjectId = wesRes.rows[0]?.academic_subject_id || null;
  }

  const fullMarks = parseFloat(row.total_marks) || 100;
  const passMarks = parseFloat(row.pass_marks) || 40;
  const obtained = parseFloat(row.score_obtained) || 0;
  const grades = await loadWebsiteGrades(websiteId);
  const { grade_name, grade_point } = computeGradeFromScale(grades, obtained, fullMarks, passMarks, false);

  const upsertRes = await queryDb(
    `INSERT INTO website_student_exam_marks (
       website_id, exam_id, student_id, academic_subject_id, subject_id,
       department_id, session_id, class_id, section_id,
       marks_obtained, full_marks, pass_marks,
       grade_name, grade_point, is_absent, exam_category, attempt_id,
       created_by_teacher_id, remarks
     ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, FALSE, 'online', $15, $16, $17)
     ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
       SET academic_subject_id = COALESCE(EXCLUDED.academic_subject_id, website_student_exam_marks.academic_subject_id),
           marks_obtained = EXCLUDED.marks_obtained,
           full_marks = EXCLUDED.full_marks,
           pass_marks = EXCLUDED.pass_marks,
           grade_name = EXCLUDED.grade_name,
           grade_point = EXCLUDED.grade_point,
           is_absent = FALSE,
           exam_category = 'online',
           attempt_id = EXCLUDED.attempt_id,
           department_id = COALESCE(EXCLUDED.department_id, website_student_exam_marks.department_id),
           session_id = COALESCE(EXCLUDED.session_id, website_student_exam_marks.session_id),
           class_id = COALESCE(EXCLUDED.class_id, website_student_exam_marks.class_id),
           section_id = COALESCE(EXCLUDED.section_id, website_student_exam_marks.section_id),
           remarks = EXCLUDED.remarks,
           updated_at = CURRENT_TIMESTAMP
     RETURNING *`,
    [
      websiteId,
      targetExamId,
      row.student_id,
      resolvedAcademicSubjectId,
      row.subject_id,
      row.department_id || null,
      row.session_id || null,
      row.class_id || null,
      row.section_id || null,
      obtained,
      fullMarks,
      passMarks,
      grade_name,
      grade_point,
      row.id,
      row.teacher_id || null,
      row.is_evaluated ? 'Auto-synced from Online Exam' : 'Pending manual evaluation of written answers',
    ]
  );
  return upsertRes.rows[0] || null;
}
