import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
  isStudentMatchingAcademicScope,
  evaluatePaperSubmission,
  syncAttemptScoreToMarks,
} from 'src/lib/exams/examHelpers';

async function fetchPaperQuestionsWithOptions(websiteId: number | string, paperId: number | string) {
  const qRes = await queryDb(
    `SELECT id, question_text, latex_formula, question_type, marks, negative_marks, explanation, difficulty, order_no
     FROM website_questions
     WHERE website_id = $1 AND paper_id = $2
     ORDER BY order_no ASC, id ASC`,
    [websiteId, paperId]
  );
  const questions = qRes.rows || [];
  if (questions.length === 0) return [];
  const qIds = questions.map((q: any) => q.id);
  const optRes = await queryDb(
    `SELECT id, question_id, option_text, latex_formula, order_no
     FROM website_question_options
     WHERE website_id = $1 AND question_id = ANY($2::bigint[])
     ORDER BY order_no ASC, id ASC`,
    [websiteId, qIds]
  );
  const optsByQ = new Map<number, any[]>();
  for (const opt of optRes.rows || []) {
    const qid = Number(opt.question_id);
    if (!optsByQ.has(qid)) optsByQ.set(qid, []);
    optsByQ.get(qid)!.push(opt);
  }
  return questions.map((q: any) => ({
    ...q,
    options: optsByQ.get(Number(q.id)) || [],
  }));
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized student session.' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('paper_id');
    if (!paperId) {
      return NextResponse.json({ success: false, error: 'Paper ID is required.' }, { status: 400 });
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    const [studentRes, paperRes] = await Promise.all([
      queryDb(
        `SELECT id, department_id, session_id, semester_id, class_id, section_id, roll_no, registration_no
         FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [session.id, website.id]
      ),
      queryDb(
        `SELECT ep.*, e.name AS exam_name, e.term AS exam_term,
                sub.name AS subject_name, sub.code AS subject_code,
                t.name AS teacher_name
         FROM website_exam_papers ep
         LEFT JOIN website_exams e ON e.id = ep.exam_id
         LEFT JOIN website_subjects sub ON sub.id = ep.subject_id
         LEFT JOIN website_teachers t ON t.id = ep.teacher_id
         WHERE ep.id = $1 AND ep.website_id = $2
         LIMIT 1`,
        [paperId, website.id]
      ),
    ]);

    if (studentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
    }
    if (paperRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
    }

    const student = studentRes.rows[0];
    const paper = paperRes.rows[0];

    if (paper.visibility !== 'public' || paper.exam_category !== 'online') {
      return NextResponse.json(
        { success: false, error: 'This exam paper is private or offline-only and cannot be taken online.' },
        { status: 403 }
      );
    }
    if (!isStudentMatchingAcademicScope(paper, student, academicConfig)) {
      return NextResponse.json(
        { success: false, error: 'You are not enrolled in the academic scope for this exam paper.' },
        { status: 403 }
      );
    }

    const attemptRes = await queryDb(
      `SELECT * FROM website_exam_attempts
       WHERE website_id = $1 AND paper_id = $2 AND student_id = $3
       ORDER BY id DESC LIMIT 1`,
      [website.id, paper.id, student.id]
    );
    let attempt = attemptRes.rows[0] || null;
    const rawQuestions = await fetchPaperQuestionsWithOptions(website.id, paper.id);

    const isFinished =
      attempt && (attempt.status === 'submitted' || attempt.status === 'evaluated' || attempt.status === 'terminated');

    if (!attempt) {
      if (!['published', 'scheduled', 'ongoing'].includes(paper.status)) {
        return NextResponse.json({ success: false, error: 'This online exam is not open for taking.' }, { status: 403 });
      }
      const insRes = await queryDb(
        `INSERT INTO website_exam_attempts (
           website_id, exam_id, paper_id, student_id, status, answers
         ) VALUES ($1, $2, $3, $4, 'in_progress', '{}'::jsonb)
         RETURNING *`,
        [website.id, paper.exam_id || null, paper.id, student.id]
      );
      attempt = insRes.rows[0];
    }

    // Never reveal is_correct / explanation while the student is still taking the exam
    const sanitizedQuestions = rawQuestions.map((q: any) => ({
      id: q.id,
      question_text: q.question_text,
      latex_formula: q.latex_formula,
      question_type: q.question_type,
      marks: q.marks,
      negative_marks: q.negative_marks,
      difficulty: q.difficulty,
      order_no: q.order_no,
      explanation: isFinished ? q.explanation : null,
      options: (q.options || []).map((o: any) => ({
        id: o.id,
        option_text: o.option_text,
        latex_formula: o.latex_formula,
        order_no: o.order_no,
        ...(isFinished ? { is_correct: o.is_correct } : {}),
      })),
    }));

    return NextResponse.json({
      success: true,
      paper,
      attempt,
      questions: sanitizedQuestions,
      is_finished: Boolean(isFinished),
    });
  } catch (error: any) {
    console.error('Error in GET /student/exams/attempt:', error);
    return NextResponse.json({ success: false, error: 'Failed to load online exam paper.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized student session.' }, { status: 401 });
    }
    const body = await request.json();
    const { action = 'submit', paper_id, answers = {}, violation_type, details = {} } = body;

    if (!paper_id) {
      return NextResponse.json({ success: false, error: 'Paper ID is required.' }, { status: 400 });
    }

    const paperRes = await queryDb(
      `SELECT * FROM website_exam_papers WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [paper_id, website.id]
    );
    if (paperRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
    }
    const paper = paperRes.rows[0];
    if (paper.visibility !== 'public' || paper.exam_category !== 'online') {
      return NextResponse.json({ success: false, error: 'Only public online papers accept submissions.' }, { status: 403 });
    }

    let attemptRes = await queryDb(
      `SELECT * FROM website_exam_attempts
       WHERE website_id = $1 AND paper_id = $2 AND student_id = $3
       ORDER BY id DESC LIMIT 1`,
      [website.id, paper.id, session.id]
    );
    if (attemptRes.rows.length === 0) {
      attemptRes = await queryDb(
        `INSERT INTO website_exam_attempts (website_id, exam_id, paper_id, student_id, status, answers)
         VALUES ($1, $2, $3, $4, 'in_progress', '{}'::jsonb)
         RETURNING *`,
        [website.id, paper.exam_id || null, paper.id, session.id]
      );
    }
    const attempt = attemptRes.rows[0];

    if (action === 'log_proctor') {
      if (violation_type) {
        await queryDb(
          `INSERT INTO website_exam_proctor_logs (website_id, attempt_id, violation_type, severity, details)
           VALUES ($1, $2, $3, $4, $5::jsonb)`,
          [website.id, attempt.id, violation_type, body.severity || 'medium', JSON.stringify(details || {})]
        );
      }
      return NextResponse.json({ success: true });
    }

    if (attempt.status === 'submitted' || attempt.status === 'evaluated') {
      return NextResponse.json(
        { success: false, error: 'You have already submitted this online exam.', attempt },
        { status: 409 }
      );
    }

    if (action === 'save_progress') {
      const updRes = await queryDb(
        `UPDATE website_exam_attempts
         SET answers = $3::jsonb, updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2
         RETURNING *`,
        [attempt.id, website.id, JSON.stringify(answers || {})]
      );
      return NextResponse.json({ success: true, attempt: updRes.rows[0] });
    }

    // Submit & Evaluate
    const questions = await fetchPaperQuestionsWithOptions(website.id, paper.id);
    const evalResult = evaluatePaperSubmission(questions, answers || {});

    const finalizedRes = await queryDb(
      `UPDATE website_exam_attempts
       SET submitted_at = CURRENT_TIMESTAMP,
           score_obtained = $3,
           total_correct = $4,
           total_wrong = $5,
           total_unanswered = $6,
           is_evaluated = $7,
           status = $8,
           answers = $9::jsonb,
           evaluation_details = $10::jsonb,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        attempt.id,
        website.id,
        evalResult.scoreObtained,
        evalResult.totalCorrect,
        evalResult.totalWrong,
        evalResult.totalUnanswered,
        evalResult.isEvaluated,
        evalResult.status,
        JSON.stringify(answers || {}),
        JSON.stringify(evalResult.details || {}),
      ]
    );

    const syncedMark = await syncAttemptScoreToMarks(website.id, attempt.id);

    return NextResponse.json({
      success: true,
      message: evalResult.isEvaluated
        ? `Exam submitted! Score: ${evalResult.scoreObtained} / ${paper.total_marks}`
        : 'Exam submitted! Objective questions scored; written answers await teacher evaluation.',
      attempt: finalizedRes.rows[0],
      synced_mark: syncedMark,
    });
  } catch (error: any) {
    console.error('Error in POST /student/exams/attempt:', error);
    return NextResponse.json({ success: false, error: 'Failed to submit online exam.' }, { status: 500 });
  }
}
