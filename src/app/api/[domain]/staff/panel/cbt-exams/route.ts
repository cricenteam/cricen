import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { syncAttemptScoreToMarks } from 'src/lib/exams/examHelpers';

async function loadPaperQuestions(websiteId: number | string, paperId: number | string) {
  const qRes = await queryDb(
    `SELECT * FROM website_questions
     WHERE website_id = $1 AND paper_id = $2
     ORDER BY order_no ASC, id ASC`,
    [websiteId, paperId]
  );
  const questions = qRes.rows || [];
  if (questions.length === 0) return [];
  const qIds = questions.map((q: any) => q.id);
  const optRes = await queryDb(
    `SELECT * FROM website_question_options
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
    const auth = await verifyExamAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('paper_id');

    if (paperId) {
      const paperRes = await queryDb(
        `SELECT ep.*,
                e.name AS exam_name, e.term AS exam_term,
                t.name AS teacher_name,
                d.name AS department_name,
                ses.name AS session_name,
                c.name AS class_name,
                sec.name AS section_name,
                sub.name AS subject_name, sub.code AS subject_code
         FROM website_exam_papers ep
         LEFT JOIN website_exams e ON e.id = ep.exam_id
         LEFT JOIN website_teachers t ON t.id = ep.teacher_id
         LEFT JOIN website_departments d ON d.id = ep.department_id
         LEFT JOIN website_sessions ses ON ses.id = ep.session_id
         LEFT JOIN website_classes c ON c.id = ep.class_id
         LEFT JOIN website_sections sec ON sec.id = ep.section_id
         LEFT JOIN website_subjects sub ON sub.id = ep.subject_id
         WHERE ep.id = $1 AND ep.website_id = $2
         LIMIT 1`,
        [paperId, websiteId]
      );
      if (paperRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
      }
      const [questions, attemptsRes] = await Promise.all([
        loadPaperQuestions(websiteId, paperId),
        queryDb(
          `SELECT ea.*, COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                  s.roll_no, s.registration_no
           FROM website_exam_attempts ea
           JOIN website_students s ON s.id = ea.student_id AND s.website_id = ea.website_id
           LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = ea.website_id
           WHERE ea.website_id = $1 AND ea.paper_id = $2
           ORDER BY ea.submitted_at DESC NULLS LAST, ea.id DESC`,
          [websiteId, paperId]
        ),
      ]);
      return NextResponse.json({
        success: true,
        academic_config: academicConfig,
        paper: paperRes.rows[0],
        questions,
        attempts: attemptsRes.rows || [],
      });
    }

    const [
      papersRes,
      attemptsRes,
      logsRes,
      examsRes,
      departmentsRes,
      sessionsRes,
      semestersRes,
      classesRes,
      sectionsRes,
      subjectsRes,
      teachersRes,
    ] = await Promise.all([
      queryDb(
        `SELECT ep.*,
                e.name AS exam_name, e.term AS exam_term,
                t.name AS teacher_name,
                d.name AS department_name,
                ses.name AS session_name,
                sem.name AS semester_name,
                c.name AS class_name,
                sec.name AS section_name,
                sub.name AS subject_name, sub.code AS subject_code,
                (SELECT COUNT(*)::int FROM website_questions q WHERE q.paper_id = ep.id) AS question_count,
                (SELECT COUNT(*)::int FROM website_exam_attempts ea WHERE ea.paper_id = ep.id) AS attempt_count
         FROM website_exam_papers ep
         LEFT JOIN website_exams e ON e.id = ep.exam_id
         LEFT JOIN website_teachers t ON t.id = ep.teacher_id
         LEFT JOIN website_departments d ON d.id = ep.department_id
         LEFT JOIN website_sessions ses ON ses.id = ep.session_id
         LEFT JOIN website_semesters sem ON sem.id = ep.semester_id
         LEFT JOIN website_classes c ON c.id = ep.class_id
         LEFT JOIN website_sections sec ON sec.id = ep.section_id
         LEFT JOIN website_subjects sub ON sub.id = ep.subject_id
         WHERE ep.website_id = $1
         ORDER BY ep.created_at DESC, ep.id DESC`,
        [websiteId]
      ),
      queryDb(
        `SELECT ea.*, ep.title AS paper_title, ep.total_marks, ep.pass_marks, ep.visibility,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                s.roll_no, s.registration_no
         FROM website_exam_attempts ea
         JOIN website_exam_papers ep ON ep.id = ea.paper_id
         JOIN website_students s ON s.id = ea.student_id
         LEFT JOIN website_student_info info ON info.student_id = s.id
         WHERE ea.website_id = $1
         ORDER BY ea.submitted_at DESC NULLS LAST, ea.id DESC
         LIMIT 50`,
        [websiteId]
      ),
      queryDb(
        `SELECT pl.*, ea.student_id, ep.title AS paper_title
         FROM website_exam_proctor_logs pl
         JOIN website_exam_attempts ea ON ea.id = pl.attempt_id
         JOIN website_exam_papers ep ON ep.id = ea.paper_id
         WHERE pl.website_id = $1
         ORDER BY pl.logged_at DESC
         LIMIT 50`,
        [websiteId]
      ),
      queryDb(`SELECT id, name, term, exam_category, department_id, session_id, semester_id, class_id, section_id FROM website_exams WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_semesters WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name, code FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name, email FROM website_teachers WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
    ]);

    return NextResponse.json({
      success: true,
      academic_config: academicConfig,
      exam_papers: papersRes.rows || [],
      attempts: attemptsRes.rows || [],
      proctor_logs: logsRes.rows || [],
      exams: examsRes.rows || [],
      departments: departmentsRes.rows || [],
      sessions: sessionsRes.rows || [],
      semesters: semestersRes.rows || [],
      classes: classesRes.rows || [],
      sections: sectionsRes.rows || [],
      subjects: subjectsRes.rows || [],
      teachers: teachersRes.rows || [],
    });
  } catch (error: any) {
    console.error('Error in cbt-exams GET:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const body = await request.json();
    const { action } = body;

    if (action === 'create_paper') {
      const {
        title,
        description,
        instructions,
        exam_id,
        teacher_id,
        department_id,
        session_id,
        semester_id,
        class_id,
        section_id,
        subject_id,
        exam_category = 'offline',
        visibility = 'private',
        duration_minutes = 60,
        total_marks = 100,
        pass_marks = 40,
        randomize_questions = true,
        randomize_options = true,
        proctoring_enabled = false,
        start_time,
        end_time,
        status = 'draft',
        questions = [],
      } = body;

      if (!title?.trim()) {
        return NextResponse.json({ success: false, error: 'Paper title is required.' }, { status: 400 });
      }

      const normVisibility = visibility === 'public' ? 'public' : 'private';
      const normCategory = normVisibility === 'public' && exam_category === 'online'
        ? 'online'
        : exam_category === 'online'
          ? 'online'
          : 'offline';

      const paperRes = await queryDb(
        `INSERT INTO website_exam_papers (
           website_id, title, description, instructions,
           exam_id, teacher_id, department_id, session_id, semester_id, class_id, section_id, subject_id,
           exam_category, visibility, duration_minutes, total_marks, pass_marks,
           randomize_questions, randomize_options, proctoring_enabled, start_time, end_time, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23)
         RETURNING *`,
        [
          websiteId,
          title.trim(),
          description?.trim() || null,
          instructions?.trim() || null,
          exam_id ? Number(exam_id) : null,
          teacher_id ? Number(teacher_id) : null,
          academicConfig.use_department && department_id ? Number(department_id) : null,
          academicConfig.use_session && session_id ? Number(session_id) : null,
          academicConfig.use_semester && semester_id ? Number(semester_id) : null,
          academicConfig.use_class && class_id ? Number(class_id) : null,
          academicConfig.use_section && section_id ? Number(section_id) : null,
          subject_id ? Number(subject_id) : null,
          normCategory,
          normVisibility,
          parseInt(duration_minutes || 60, 10),
          parseFloat(total_marks || 100),
          parseFloat(pass_marks || 40),
          randomize_questions !== false,
          randomize_options !== false,
          Boolean(proctoring_enabled),
          start_time || null,
          end_time || null,
          status || 'draft',
        ]
      );
      const paper = paperRes.rows[0];

      if (Array.isArray(questions) && questions.length > 0) {
        for (let idx = 0; idx < questions.length; idx++) {
          const q = questions[idx];
          if (!q?.question_text?.trim()) continue;
          const qRes = await queryDb(
            `INSERT INTO website_questions (
               website_id, paper_id, question_text, latex_formula, question_type,
               marks, negative_marks, explanation, difficulty, order_no
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
             RETURNING *`,
            [
              websiteId,
              paper.id,
              q.question_text.trim(),
              q.latex_formula || null,
              q.question_type || 'mcq',
              parseFloat(q.marks ?? 1),
              parseFloat(q.negative_marks ?? 0),
              q.explanation || null,
              q.difficulty || 'medium',
              q.order_no ?? idx + 1,
            ]
          );
          const qId = qRes.rows[0].id;
          if (Array.isArray(q.options)) {
            for (let oi = 0; oi < q.options.length; oi++) {
              const opt = q.options[oi];
              const optText = opt.option_text ?? opt.text ?? '';
              if (!String(optText).trim()) continue;
              await queryDb(
                `INSERT INTO website_question_options (website_id, question_id, option_text, latex_formula, is_correct, order_no)
                 VALUES ($1, $2, $3, $4, $5, $6)`,
                [websiteId, qId, String(optText).trim(), opt.latex_formula || opt.latex || null, Boolean(opt.is_correct), oi + 1]
              );
            }
          }
        }
      }

      return NextResponse.json({
        success: true,
        message: 'Exam paper created successfully.',
        paper,
      });
    }

    if (action === 'create_question') {
      const {
        paper_id,
        question_text,
        latex_formula,
        question_type = 'mcq',
        marks = 1,
        negative_marks = 0,
        explanation,
        difficulty = 'medium',
        order_no,
        options = [],
      } = body;
      if (!paper_id || !question_text?.trim()) {
        return NextResponse.json({ success: false, error: 'Paper ID and question text are required.' }, { status: 400 });
      }
      const paperCheck = await queryDb(
        `SELECT id FROM website_exam_papers WHERE id = $1 AND website_id = $2`,
        [paper_id, websiteId]
      );
      if (paperCheck.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
      }
      const nextOrderRes = await queryDb(
        `SELECT COALESCE(MAX(order_no), 0)::int + 1 AS next_order FROM website_questions WHERE paper_id = $1`,
        [paper_id]
      );
      const qRes = await queryDb(
        `INSERT INTO website_questions (
           website_id, paper_id, question_text, latex_formula, question_type,
           marks, negative_marks, explanation, difficulty, order_no
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [
          websiteId,
          Number(paper_id),
          question_text.trim(),
          latex_formula || null,
          question_type,
          parseFloat(marks || 1),
          parseFloat(negative_marks || 0),
          explanation || null,
          difficulty,
          order_no ?? nextOrderRes.rows[0]?.next_order ?? 1,
        ]
      );
      const question = qRes.rows[0];
      if (Array.isArray(options) && options.length > 0) {
        for (let i = 0; i < options.length; i++) {
          const opt = options[i];
          const text = opt.option_text ?? opt.text ?? '';
          if (!String(text).trim()) continue;
          await queryDb(
            `INSERT INTO website_question_options (website_id, question_id, option_text, latex_formula, is_correct, order_no)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [websiteId, question.id, String(text).trim(), opt.latex_formula || opt.latex || null, Boolean(opt.is_correct), i + 1]
          );
        }
      }
      return NextResponse.json({ success: true, message: 'Question added to exam paper.', question });
    }

    return NextResponse.json({ success: false, error: 'Invalid action specified.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in cbt-exams POST:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'edit');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(auth.website);
    const body = await request.json();
    const { action = 'update_paper' } = body;

    if (action === 'evaluate_attempt') {
      const { attempt_id, manual_scores = {} } = body;
      if (!attempt_id) {
        return NextResponse.json({ success: false, error: 'Attempt ID is required.' }, { status: 400 });
      }
      const attRes = await queryDb(
        `SELECT * FROM website_exam_attempts WHERE id = $1 AND website_id = $2`,
        [attempt_id, websiteId]
      );
      if (attRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Attempt not found.' }, { status: 404 });
      }
      const attempt = attRes.rows[0];
      const details = { ...(attempt.evaluation_details || {}) };
      let totalScore = 0;
      for (const qKey of Object.keys(details)) {
        const entry = { ...(details[qKey] || {}) };
        if (manual_scores[qKey] !== undefined) {
          const awarded = Math.min(entry.max_marks ?? 100, Math.max(0, parseFloat(manual_scores[qKey]) || 0));
          entry.awarded_marks = awarded;
          entry.needs_manual_grading = false;
          entry.is_correct = awarded > 0;
        }
        details[qKey] = entry;
        totalScore += parseFloat(entry.awarded_marks) || 0;
      }
      const finalScore = Math.max(0, Number(totalScore.toFixed(2)));
      const updRes = await queryDb(
        `UPDATE website_exam_attempts
         SET score_obtained = $3,
             evaluation_details = $4::jsonb,
             is_evaluated = TRUE,
             status = 'evaluated',
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2
         RETURNING *`,
        [attempt_id, websiteId, finalScore, JSON.stringify(details)]
      );
      await syncAttemptScoreToMarks(websiteId, attempt_id);
      return NextResponse.json({
        success: true,
        message: 'Attempt evaluated and marks synced.',
        attempt: updRes.rows[0],
      });
    }

    if (action === 'update_question') {
      const { id, question_text, latex_formula, question_type, marks, negative_marks, explanation, difficulty, options } = body;
      if (!id) {
        return NextResponse.json({ success: false, error: 'Question ID is required.' }, { status: 400 });
      }
      const qRes = await queryDb(
        `UPDATE website_questions
         SET question_text = COALESCE($3, question_text),
             latex_formula = $4,
             question_type = COALESCE($5, question_type),
             marks = COALESCE($6, marks),
             negative_marks = COALESCE($7, negative_marks),
             explanation = $8,
             difficulty = COALESCE($9, difficulty),
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2
         RETURNING *`,
        [
          id,
          websiteId,
          question_text?.trim() || null,
          latex_formula || null,
          question_type || null,
          marks !== undefined ? parseFloat(marks) : null,
          negative_marks !== undefined ? parseFloat(negative_marks) : null,
          explanation || null,
          difficulty || null,
        ]
      );
      if (qRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Question not found.' }, { status: 404 });
      }
      if (Array.isArray(options)) {
        await queryDb(`DELETE FROM website_question_options WHERE question_id = $1 AND website_id = $2`, [id, websiteId]);
        for (let i = 0; i < options.length; i++) {
          const opt = options[i];
          const text = opt.option_text ?? opt.text ?? '';
          if (!String(text).trim()) continue;
          await queryDb(
            `INSERT INTO website_question_options (website_id, question_id, option_text, latex_formula, is_correct, order_no)
             VALUES ($1, $2, $3, $4, $5, $6)`,
            [websiteId, id, String(text).trim(), opt.latex_formula || opt.latex || null, Boolean(opt.is_correct), i + 1]
          );
        }
      }
      return NextResponse.json({ success: true, message: 'Question updated.', question: qRes.rows[0] });
    }

    // Default: update_paper
    const {
      id,
      title,
      description,
      instructions,
      exam_id,
      teacher_id,
      department_id,
      session_id,
      class_id,
      section_id,
      subject_id,
      exam_category,
      visibility,
      duration_minutes,
      total_marks,
      pass_marks,
      randomize_questions,
      randomize_options,
      proctoring_enabled,
      start_time,
      end_time,
      status,
    } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Paper ID is required.' }, { status: 400 });
    }
    const updRes = await queryDb(
      `UPDATE website_exam_papers
       SET title = COALESCE($3, title),
           description = $4,
           instructions = $5,
           exam_id = $6,
           teacher_id = $7,
           department_id = $8,
           session_id = $9,
           class_id = $10,
           section_id = $11,
           subject_id = $12,
           exam_category = COALESCE($13, exam_category),
           visibility = COALESCE($14, visibility),
           duration_minutes = COALESCE($15, duration_minutes),
           total_marks = COALESCE($16, total_marks),
           pass_marks = COALESCE($17, pass_marks),
           randomize_questions = COALESCE($18, randomize_questions),
           randomize_options = COALESCE($19, randomize_options),
           proctoring_enabled = COALESCE($20, proctoring_enabled),
           start_time = $21,
           end_time = $22,
           status = COALESCE($23, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $1 AND website_id = $2
       RETURNING *`,
      [
        id,
        websiteId,
        title?.trim() || null,
        description !== undefined ? description?.trim() || null : null,
        instructions !== undefined ? instructions?.trim() || null : null,
        exam_id ? Number(exam_id) : null,
        teacher_id ? Number(teacher_id) : null,
        academicConfig.department_enabled && department_id ? Number(department_id) : null,
        academicConfig.session_enabled && session_id ? Number(session_id) : null,
        academicConfig.class_enabled && class_id ? Number(class_id) : null,
        academicConfig.section_enabled && section_id ? Number(section_id) : null,
        subject_id ? Number(subject_id) : null,
        exam_category === 'online' ? 'online' : exam_category === 'offline' ? 'offline' : null,
        visibility === 'public' ? 'public' : visibility === 'private' ? 'private' : null,
        duration_minutes !== undefined ? parseInt(duration_minutes, 10) : null,
        total_marks !== undefined ? parseFloat(total_marks) : null,
        pass_marks !== undefined ? parseFloat(pass_marks) : null,
        randomize_questions !== undefined ? Boolean(randomize_questions) : null,
        randomize_options !== undefined ? Boolean(randomize_options) : null,
        proctoring_enabled !== undefined ? Boolean(proctoring_enabled) : null,
        start_time || null,
        end_time || null,
        status || null,
      ]
    );
    if (updRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Exam paper updated.', paper: updRes.rows[0] });
  } catch (error: any) {
    console.error('Error in cbt-exams PUT:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('paper_id');
    const questionId = searchParams.get('question_id');
    const websiteId = auth.website.id;
    if (questionId) {
      await queryDb(`DELETE FROM website_questions WHERE id = $1 AND website_id = $2`, [questionId, websiteId]);
      return NextResponse.json({ success: true, message: 'Question deleted.' });
    }
    if (paperId) {
      await queryDb(`DELETE FROM website_exam_papers WHERE id = $1 AND website_id = $2`, [paperId, websiteId]);
      return NextResponse.json({ success: true, message: 'Exam paper deleted.' });
    }
    return NextResponse.json({ success: false, error: 'Target ID not provided.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in cbt-exams DELETE:', error);
    return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
  }
}
