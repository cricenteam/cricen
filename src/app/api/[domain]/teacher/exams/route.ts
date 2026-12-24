import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { syncAttemptScoreToMarks } from 'src/lib/exams/examHelpers';

async function loadPaperWithQuestions(websiteId: number | string, paperId: number | string) {
  const paperRes = await queryDb(
    `SELECT ep.*,
            e.name AS exam_name, e.term AS exam_term,
            t.name AS teacher_name,
            d.name AS department_name, ses.name AS session_name,
            c.name AS class_name, sec.name AS section_name,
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
  if (paperRes.rows.length === 0) return null;
  const qRes = await queryDb(
    `SELECT * FROM website_questions WHERE website_id = $1 AND paper_id = $2 ORDER BY order_no ASC, id ASC`,
    [websiteId, paperId]
  );
  const questions = qRes.rows || [];
  let optsByQ = new Map<number, any[]>();
  if (questions.length > 0) {
    const qIds = questions.map((q: any) => q.id);
    const optRes = await queryDb(
      `SELECT * FROM website_question_options WHERE website_id = $1 AND question_id = ANY($2::bigint[]) ORDER BY order_no ASC, id ASC`,
      [websiteId, qIds]
    );
    for (const opt of optRes.rows || []) {
      const qid = Number(opt.question_id);
      if (!optsByQ.has(qid)) optsByQ.set(qid, []);
      optsByQ.get(qid)!.push(opt);
    }
  }
  const attemptsRes = await queryDb(
    `SELECT ea.*, COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
            s.roll_no, s.registration_no
     FROM website_exam_attempts ea
     JOIN website_students s ON s.id = ea.student_id AND s.website_id = ea.website_id
     LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = ea.website_id
     WHERE ea.website_id = $1 AND ea.paper_id = $2
     ORDER BY ea.submitted_at DESC NULLS LAST, ea.id DESC`,
    [websiteId, paperId]
  );

  return {
    paper: paperRes.rows[0],
    questions: questions.map((q: any) => ({ ...q, options: optsByQ.get(Number(q.id)) || [] })),
    attempts: attemptsRes.rows || [],
  };
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    const websiteId = website.id;
    const academicConfig = await getWebsiteAcademicConfig(website);
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('paper_id');

    if (paperId) {
      const detail = await loadPaperWithQuestions(websiteId, paperId);
      if (!detail) {
        return NextResponse.json({ success: false, error: 'Exam paper not found.' }, { status: 404 });
      }
      const paperTeacherId = detail.paper?.teacher_id ? Number(detail.paper.teacher_id) : null;
      if (paperTeacherId && paperTeacherId !== Number(session.id)) {
        return NextResponse.json({ success: false, error: 'Forbidden: You do not own this exam paper.' }, { status: 403 });
      }
      return NextResponse.json({
        success: true,
        academic_config: academicConfig,
        ...detail,
      });
    }

    const [
      assignmentsRes,
      examsRes,
      routinesRes,
      papersRes,
      departmentsRes,
      sessionsRes,
      classesRes,
      sectionsRes,
      subjectsRes,
    ] = await Promise.all([
      queryDb(
        `SELECT academic_subject_id, department_id, session_id, class_id, section_id, subject_id
         FROM website_teacher_academics
         WHERE website_id = $1 AND teacher_id = $2`,
        [websiteId, session.id]
      ),
      queryDb(
        `SELECT e.*,
                d.name AS department_name,
                ses.name AS session_name,
                c.name AS class_name,
                sec.name AS section_name
         FROM website_exams e
         LEFT JOIN website_departments d ON d.id = e.department_id
         LEFT JOIN website_sessions ses ON ses.id = e.session_id
         LEFT JOIN website_classes c ON c.id = e.class_id
         LEFT JOIN website_sections sec ON sec.id = e.section_id
         WHERE e.website_id = $1
         ORDER BY e.start_date DESC, e.id DESC`,
        [websiteId]
      ),
      queryDb(
        `SELECT r.*,
                e.name AS exam_name, e.term AS exam_term, e.exam_category, e.exam_type,
                sub.name AS subject_name, sub.code AS subject_code,
                c.name AS class_name, d.name AS department_name,
                ses.name AS session_name, sec.name AS section_name,
                sem.name AS semester_name,
                COALESCE(wt_inv.name, r.invigilator_name) AS resolved_invigilator_name
         FROM website_exam_routines r
         JOIN website_exams e ON e.id = r.exam_id
         JOIN website_subjects sub ON sub.id = r.subject_id
         LEFT JOIN website_teachers wt_inv ON wt_inv.id = r.invigilator_teacher_id AND wt_inv.website_id = r.website_id
         LEFT JOIN website_classes c ON c.id = e.class_id
         LEFT JOIN website_departments d ON d.id = e.department_id
         LEFT JOIN website_sessions ses ON ses.id = e.session_id
         LEFT JOIN website_sections sec ON sec.id = e.section_id
         LEFT JOIN website_semesters sem ON sem.id = e.semester_id
         WHERE r.website_id = $1 AND COALESCE(e.is_published, TRUE) = TRUE
         ORDER BY r.exam_date ASC, r.start_time ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT ep.*,
                e.name AS exam_name, e.term AS exam_term,
                t.name AS teacher_name,
                d.name AS department_name, ses.name AS session_name,
                c.name AS class_name, sec.name AS section_name,
                sub.name AS subject_name, sub.code AS subject_code,
                (SELECT COUNT(*)::int FROM website_questions q WHERE q.paper_id = ep.id) AS question_count,
                (SELECT COUNT(*)::int FROM website_exam_attempts ea WHERE ea.paper_id = ep.id) AS attempt_count
         FROM website_exam_papers ep
         LEFT JOIN website_exams e ON e.id = ep.exam_id
         LEFT JOIN website_teachers t ON t.id = ep.teacher_id
         LEFT JOIN website_departments d ON d.id = ep.department_id
         LEFT JOIN website_sessions ses ON ses.id = ep.session_id
         LEFT JOIN website_classes c ON c.id = ep.class_id
         LEFT JOIN website_sections sec ON sec.id = ep.section_id
         LEFT JOIN website_subjects sub ON sub.id = ep.subject_id
         WHERE ep.website_id = $1 AND (ep.teacher_id = $2 OR ep.teacher_id IS NULL)
         ORDER BY ep.created_at DESC, ep.id DESC`,
        [websiteId, session.id]
      ),
      queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name, code FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
    ]);

    const assignments = assignmentsRes.rows || [];
    const assignedClassIds = new Set(assignments.map((a: any) => a.class_id).filter(Boolean).map(String));
    const assignedDeptIds = new Set(assignments.map((a: any) => a.department_id).filter(Boolean).map(String));
    const assignedSubjectIds = new Set(assignments.map((a: any) => a.subject_id).filter(Boolean).map(String));
    const assignedAcadSubjIds = new Set(assignments.map((a: any) => a.academic_subject_id).filter(Boolean).map(String));

    const exams = assignedClassIds.size > 0 || assignedDeptIds.size > 0
      ? examsRes.rows.filter((e: any) =>
          (!e.class_id && !e.department_id) ||
          (e.class_id && assignedClassIds.has(String(e.class_id))) ||
          (e.department_id && assignedDeptIds.has(String(e.department_id)))
        )
      : examsRes.rows;
    const examIdSet = new Set(exams.map((e: any) => String(e.id)));
    const schedules = (routinesRes.rows || [])
      .filter(
        (r: any) =>
          Number(r.invigilator_teacher_id || 0) === Number(session.id) ||
          examIdSet.has(String(r.exam_id)) ||
          assignedSubjectIds.has(String(r.subject_id)) ||
          (r.academic_subject_id && assignedAcadSubjIds.has(String(r.academic_subject_id)))
      )
      .map((r: any) => ({
        ...r,
        invigilator_name: r.resolved_invigilator_name || r.invigilator_name || null,
        is_invigilator: Number(r.invigilator_teacher_id || 0) === Number(session.id),
      }));

    const payload = {
      academic_config: academicConfig,
      exams,
      schedules,
      routines: schedules,
      papers: papersRes.rows || [],
      departments: departmentsRes.rows || [],
      sessions: sessionsRes.rows || [],
      classes: classesRes.rows || [],
      sections: sectionsRes.rows || [],
      subjects: subjectsRes.rows || [],
    };

    return NextResponse.json({
      success: true,
      ...payload,
      payload,
      paylod: payload,
    });
  } catch (error: any) {
    console.error('Error in GET /teacher/exams:', error);
    return NextResponse.json({ success: false, error: 'Failed to load teacher exams & papers.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    const websiteId = website.id;
    const academicConfig = await getWebsiteAcademicConfig(website);
    const body = await request.json();
    const { action = 'create_paper' } = body;

    if (action === 'create_paper') {
      const {
        title,
        description,
        instructions,
        exam_id,
        department_id,
        session_id,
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
        status = 'published',
        questions = [],
      } = body;

      if (!title?.trim()) {
        return NextResponse.json({ success: false, error: 'Exam paper title is required.' }, { status: 400 });
      }
      const normVisibility = visibility === 'public' ? 'public' : 'private';
      const normCategory = exam_category === 'online' ? 'online' : 'offline';

      const paperRes = await queryDb(
        `INSERT INTO website_exam_papers (
           website_id, title, description, instructions,
           exam_id, teacher_id, department_id, session_id, class_id, section_id, subject_id,
           exam_category, visibility, duration_minutes, total_marks, pass_marks,
           randomize_questions, randomize_options, proctoring_enabled, start_time, end_time, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22)
         RETURNING *`,
        [
          websiteId,
          title.trim(),
          description?.trim() || null,
          instructions?.trim() || null,
          exam_id ? Number(exam_id) : null,
          session.id,
          academicConfig.use_department && department_id ? Number(department_id) : null,
          academicConfig.use_session && session_id ? Number(session_id) : null,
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
          status || 'published',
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

      return NextResponse.json({ success: true, message: 'Exam paper created.', paper });
    }

    if (action === 'create_question') {
      const { paper_id, question_text, latex_formula, question_type = 'mcq', marks = 1, negative_marks = 0, explanation, difficulty = 'medium', options = [] } = body;
      if (!paper_id || !question_text?.trim()) {
        return NextResponse.json({ success: false, error: 'Paper ID and question text are required.' }, { status: 400 });
      }
      const ownCheck = await queryDb(
        `SELECT id, teacher_id, subject_id, class_id FROM website_exam_papers WHERE id = $1 AND website_id = $2`,
        [paper_id, websiteId]
      );
      const paperRow = ownCheck.rows[0];
      if (!paperRow || (paperRow.teacher_id && Number(paperRow.teacher_id) !== Number(session.id))) {
        return NextResponse.json({ success: false, error: 'Paper not found or unauthorized.' }, { status: 403 });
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
          nextOrderRes.rows[0]?.next_order ?? 1,
        ]
      );
      const question = qRes.rows[0];
      if (Array.isArray(options)) {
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
      return NextResponse.json({ success: true, message: 'Question added.', question });
    }

    return NextResponse.json({ success: false, error: 'Invalid action.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in POST /teacher/exams:', error);
    return NextResponse.json({ success: false, error: 'Failed to save exam paper.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    const websiteId = website.id;
    const academicConfig = await getWebsiteAcademicConfig(website);
    const body = await request.json();
    const { action = 'update_paper' } = body;

    if (action === 'evaluate_attempt') {
      const { attempt_id, manual_scores = {} } = body;
      if (!attempt_id) {
        return NextResponse.json({ success: false, error: 'Attempt ID is required.' }, { status: 400 });
      }
      const attRes = await queryDb(
        `SELECT ea.*, ep.teacher_id
         FROM website_exam_attempts ea
         JOIN website_exam_papers ep ON ep.id = ea.paper_id
         WHERE ea.id = $1 AND ea.website_id = $2`,
        [attempt_id, websiteId]
      );
      if (attRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Attempt not found.' }, { status: 404 });
      }
      const attempt = attRes.rows[0];
      if (attempt.teacher_id && Number(attempt.teacher_id) !== Number(session.id)) {
        return NextResponse.json({ success: false, error: 'Forbidden: Only the owning teacher can evaluate this attempt.' }, { status: 403 });
      }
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
      return NextResponse.json({ success: true, message: 'Attempt graded and marks synced.', attempt: updRes.rows[0] });
    }

    const {
      id,
      title,
      description,
      instructions,
      exam_id,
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
       SET title = COALESCE($4, title),
           description = $5,
           instructions = $6,
           exam_id = $7,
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
       WHERE id = $1 AND website_id = $2 AND (teacher_id = $3 OR (teacher_id IS NULL AND EXISTS (
         SELECT 1 FROM website_teacher_academics wta
         WHERE wta.website_id = $2 AND wta.teacher_id = $3 AND (subject_id IS NULL OR wta.subject_id = website_exam_papers.subject_id)
       )))
       RETURNING *`,
      [
        id,
        websiteId,
        session.id,
        title?.trim() || null,
        description !== undefined ? description?.trim() || null : null,
        instructions !== undefined ? instructions?.trim() || null : null,
        exam_id ? Number(exam_id) : null,
        academicConfig.use_department && department_id ? Number(department_id) : null,
        academicConfig.use_session && session_id ? Number(session_id) : null,
        academicConfig.use_class && class_id ? Number(class_id) : null,
        academicConfig.use_section && section_id ? Number(section_id) : null,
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
      return NextResponse.json({ success: false, error: 'Exam paper not found or unauthorized.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Exam paper updated.', paper: updRes.rows[0] });
  } catch (error: any) {
    console.error('Error in PUT /teacher/exams:', error);
    return NextResponse.json({ success: false, error: 'Failed to update exam paper.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get('paper_id');
    const questionId = searchParams.get('question_id');
    if (questionId) {
      await queryDb(
        `DELETE FROM website_questions q
         USING website_exam_papers ep
         WHERE q.id = $1 AND q.paper_id = ep.id AND q.website_id = $2 AND ep.teacher_id = $3`,
        [questionId, website.id, session.id]
      );
      return NextResponse.json({ success: true, message: 'Question deleted.' });
    }
    if (paperId) {
      await queryDb(
        `DELETE FROM website_exam_papers WHERE id = $1 AND website_id = $2 AND teacher_id = $3`,
        [paperId, website.id, session.id]
      );
      return NextResponse.json({ success: true, message: 'Exam paper deleted.' });
    }
    return NextResponse.json({ success: false, error: 'Target ID required.' }, { status: 400 });
  } catch (error: any) {
    console.error('Error in DELETE /teacher/exams:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete target.' }, { status: 500 });
  }
}
