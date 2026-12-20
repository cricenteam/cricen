import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { loadWebsiteGrades, computeGradeFromScale, computeOverallResultFromGrades } from 'src/lib/exams/examHelpers';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';

async function notifyPublishedExamResults(website: any, examId: number | string, examName: string) {
  const res = await queryDb(
    `SELECT ms.student_id, ms.total_obtained_marks, ms.total_full_marks, ms.total_grade, ms.total_gpa, ms.result_status,
            COALESCE(i.name, i.data->>'name', s.registration_no) AS student_name,
            COALESCE(i.email, i.data->>'email') AS email,
            COALESCE(i.phone, i.number, i.data->>'phone') AS phone
     FROM website_exam_mark_sheet ms
     JOIN website_students s ON s.id = ms.student_id
     LEFT JOIN website_student_info i ON i.student_id = s.id
     WHERE ms.website_id = $1 AND ms.exam_id = $2 AND ms.is_published = TRUE`,
    [website.id, examId]
  );
  const instName = website.name || 'Institution Portal';
  for (const r of res.rows || []) {
    if (!r.phone && !r.email) continue;
    await notifyRecipientWithSmsFallback({
      websiteId: website.id,
      websiteName: instName,
      phone: r.phone || null,
      email: r.email || null,
      recipientName: r.student_name || 'Student',
      smsMessage: `${instName}: Result published for ${examName}. Grade: ${r.total_grade} (GPA ${Number(r.total_gpa || 0).toFixed(2)}, Status: ${String(r.result_status || '').toUpperCase()}). Check portal for marksheet.`,
      emailSubject: `Exam Result Published: ${examName} - ${instName}`,
      emailParagraphs: [
        `The official result for ${examName} has been published.`,
        `Marks: ${r.total_obtained_marks} / ${r.total_full_marks} • Grade: ${r.total_grade} • GPA: ${Number(r.total_gpa || 0).toFixed(2)} • Status: ${String(r.result_status || '').toUpperCase()}`,
        'Log in to your Student Portal to download your certified marksheet.',
      ],
      recipientType: 'student',
      recipientId: r.student_id,
      purpose: 'exam_result',
    }).catch(() => {});
  }
}

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
    return null;
  }
  const parsed = parseInt(String(val), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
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
    const mode = searchParams.get('mode') || 'roster';
    const examId = parseNullableId(searchParams.get('exam_id'));
    const academicSubjectId = parseNullableId(searchParams.get('academic_subject_id'));
    let subjectId = parseNullableId(searchParams.get('subject_id'));
    const departmentId = parseNullableId(searchParams.get('department_id'));
    const sessionId = parseNullableId(searchParams.get('session_id'));
    const semesterId = parseNullableId(searchParams.get('semester_id'));
    const classId = parseNullableId(searchParams.get('class_id'));
    const sectionId = parseNullableId(searchParams.get('section_id'));
    const studentId = parseNullableId(searchParams.get('student_id'));

    if (mode === 'results' || mode === 'mark_sheets') {
      const qParams: any[] = [websiteId];
      let sheetWhere = 'WHERE ms.website_id = $1';
      if (examId) {
        qParams.push(examId);
        sheetWhere += ` AND ms.exam_id = $${qParams.length}`;
      }
      if (studentId) {
        qParams.push(studentId);
        sheetWhere += ` AND ms.student_id = $${qParams.length}`;
      }
      if (departmentId) {
        qParams.push(departmentId);
        sheetWhere += ` AND COALESCE(ms.department_id, s.department_id) = $${qParams.length}`;
      }
      if (sessionId) {
        qParams.push(sessionId);
        sheetWhere += ` AND COALESCE(ms.session_id, s.session_id) = $${qParams.length}`;
      }
      if (semesterId) {
        qParams.push(semesterId);
        sheetWhere += ` AND COALESCE(ms.semester_id, s.semester_id) = $${qParams.length}`;
      }
      if (classId) {
        qParams.push(classId);
        sheetWhere += ` AND COALESCE(ms.class_id, s.class_id) = $${qParams.length}`;
      }
      if (sectionId) {
        qParams.push(sectionId);
        sheetWhere += ` AND COALESCE(ms.section_id, s.section_id) = $${qParams.length}`;
      }

      const sheetQuery = `
        SELECT ms.*,
               ms.total_full_marks AS total_marks,
               ms.total_obtained_marks AS obtained_marks,
               ms.total_gpa AS gpa,
               ms.total_grade AS grade_name,
               ms.position AS merit_rank,
               e.name AS exam_name, e.term AS exam_term, e.exam_category, e.exam_type,
               COALESCE(info.name, info.data->>'name') AS student_name,
               s.roll_no, s.registration_no,
               COALESCE(g.data->>'father_name', '') AS father_name,
               COALESCE(g.data->>'mother_name', '') AS mother_name,
               d.name AS department_name, ses.name AS session_name, sem.name AS semester_name,
               c.name AS class_name, sec.name AS section_name
        FROM website_exam_mark_sheet ms
        JOIN website_exams e ON e.id = ms.exam_id AND e.website_id = ms.website_id
        JOIN website_students s ON s.id = ms.student_id AND s.website_id = ms.website_id
        LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = ms.website_id
        LEFT JOIN website_student_guardians g ON g.student_id = s.id AND g.website_id = ms.website_id
        LEFT JOIN website_departments d ON d.id = COALESCE(ms.department_id, s.department_id)
        LEFT JOIN website_sessions ses ON ses.id = COALESCE(ms.session_id, s.session_id)
        LEFT JOIN website_semesters sem ON sem.id = COALESCE(ms.semester_id, s.semester_id)
        LEFT JOIN website_classes c ON c.id = COALESCE(ms.class_id, s.class_id)
        LEFT JOIN website_sections sec ON sec.id = COALESCE(ms.section_id, s.section_id)
        ${sheetWhere}
        ORDER BY ms.exam_id DESC, ms.position ASC NULLS LAST, ms.total_obtained_marks DESC
      `;

      const [sheetRes, grades] = await Promise.all([
        queryDb(sheetQuery, qParams),
        loadWebsiteGrades(websiteId),
      ]);
      const rows = sheetRes.rows || [];
      const flattenedMarks: any[] = [];
      for (const r of rows) {
        if (Array.isArray(r.subjects_marks)) {
          for (const sm of r.subjects_marks) {
            flattenedMarks.push({ ...sm, exam_id: r.exam_id, student_id: r.student_id });
          }
        }
      }

      return NextResponse.json({
        success: true,
        academic_config: academicConfig,
        grades,
        mark_sheets: rows,
        results: rows,
        marks: flattenedMarks,
      });
    }

    if (!examId) {
      return NextResponse.json({ success: true, academic_config: academicConfig, students: [], marks: [] });
    }

    let resolvedAcadSubjDefaults: { full_marks?: number; pass_marks?: number } = {};
    if (academicSubjectId) {
      const wesRes = await queryDb(
        `SELECT wes.subject_id, wes.full_marks, wes.pass_marks, was.department_id, was.session_id, was.class_id, was.section_id
         FROM website_exam_subjects wes
         JOIN website_academic_subject was ON was.id = wes.academic_subject_id
         WHERE wes.website_id = $1 AND wes.exam_id = $2 AND wes.academic_subject_id = $3
         LIMIT 1`,
        [websiteId, examId, academicSubjectId]
      );
      if (wesRes.rows.length > 0) {
        subjectId = wesRes.rows[0].subject_id;
        resolvedAcadSubjDefaults = {
          full_marks: Number(wesRes.rows[0].full_marks),
          pass_marks: Number(wesRes.rows[0].pass_marks),
        };
      } else {
        const wasRes = await queryDb(
          `SELECT subject_id, full_marks, pass_marks FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [academicSubjectId, websiteId]
        );
        if (wasRes.rows.length > 0) {
          subjectId = wasRes.rows[0].subject_id;
          resolvedAcadSubjDefaults = {
            full_marks: Number(wasRes.rows[0].full_marks),
            pass_marks: Number(wasRes.rows[0].pass_marks),
          };
        }
      }
    }

    const examRes = await queryDb(
      `SELECT id, name, term, exam_category, exam_type, allow_irregular, department_id, session_id, semester_id, class_id, section_id
       FROM website_exams
       WHERE id = $1 AND website_id = $2
       LIMIT 1`,
      [examId, websiteId]
    );
    if (examRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
    }
    const exam = examRes.rows[0];

    const effDept = departmentId ? Number(departmentId) : exam.department_id;
    const effSes = sessionId ? Number(sessionId) : exam.session_id;
    const effSem = semesterId ? Number(semesterId) : exam.semester_id;
    const effCls = classId ? Number(classId) : exam.class_id;
    const effSec = sectionId ? Number(sectionId) : exam.section_id;

    let stuWhere = `WHERE s.website_id = $1 AND COALESCE(info.is_active, TRUE) = TRUE AND COALESCE(info.verification_status, 'verified') <> 'rejected'`;
    const stuParams: any[] = [websiteId];

    if (academicConfig.use_department && effDept) {
      stuParams.push(effDept);
      stuWhere += ` AND s.department_id = $${stuParams.length}`;
    }
    if (academicConfig.use_session && effSes) {
      stuParams.push(effSes);
      stuWhere += ` AND s.session_id = $${stuParams.length}`;
    }
    if (academicConfig.use_semester && effSem) {
      stuParams.push(effSem);
      stuWhere += ` AND s.semester_id = $${stuParams.length}`;
    }
    if (academicConfig.use_class && effCls) {
      stuParams.push(effCls);
      stuWhere += ` AND s.class_id = $${stuParams.length}`;
    }
    if (academicConfig.use_section && effSec) {
      stuParams.push(effSec);
      stuWhere += ` AND s.section_id = $${stuParams.length}`;
    }

    stuParams.push(examId);
    const examParamIdx = stuParams.length;
    let subjectParamIdx: number | null = null;
    if (subjectId) {
      stuParams.push(subjectId);
      subjectParamIdx = stuParams.length;
    }

    const rosterRes = await queryDb(
      `SELECT s.id AS student_id, s.roll_no, s.registration_no,
              s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
              COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
              d.name AS department_name, ses.name AS session_name, sem.name AS semester_name,
              c.name AS class_name, sec.name AS section_name,
              cand.candidate_status, cand.admit_card_number,
              m.id AS mark_id, m.marks_obtained, m.full_marks, m.pass_marks,
              m.grade_name, m.grade_point, m.is_absent, m.exam_category AS mark_source, m.remarks
       FROM website_students s
       LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = s.website_id
       LEFT JOIN website_departments d ON d.id = s.department_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id
       LEFT JOIN website_semesters sem ON sem.id = s.semester_id
       LEFT JOIN website_classes c ON c.id = s.class_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id
       LEFT JOIN website_exam_candidates cand ON cand.student_id = s.id AND cand.exam_id = $${examParamIdx} AND cand.website_id = s.website_id
       LEFT JOIN website_student_exam_marks m ON m.student_id = s.id AND m.exam_id = $${examParamIdx} AND m.website_id = s.website_id
         ${subjectParamIdx ? `AND m.subject_id = $${subjectParamIdx}` : ''}
       ${stuWhere}
       ORDER BY s.roll_no ASC NULLS LAST, s.id ASC`,
      stuParams
    );

    return NextResponse.json({
      success: true,
      academic_config: academicConfig,
      exam,
      subject_defaults: resolvedAcadSubjDefaults,
      students: rosterRes.rows,
    });
  } catch (error: any) {
    console.error('Error in GET /exams/marks:', error);
    return NextResponse.json({ success: false, error: 'Failed to load examination marks.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyExamAccess(request, context, 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = auth.website.id;
    const body = await request.json();
    const { action = 'save_marks', exam_id } = body;

    if (action === 'process_results') {
      if (!exam_id) {
        return NextResponse.json({ success: false, error: 'Exam ID is required to process mark sheets.' }, { status: 400 });
      }
      const examRes = await queryDb(
        `SELECT id, name, department_id, session_id, semester_id, class_id, section_id FROM website_exams WHERE id = $1 AND website_id = $2`,
        [exam_id, websiteId]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      const marksRes = await queryDb(
        `SELECT m.*,
                sub.name AS subject_name,
                sub.code AS subject_code,
                COALESCE(wes.is_optional, was.is_optional, FALSE) AS is_optional,
                s.department_id AS stu_dept_id, s.session_id AS stu_ses_id, s.semester_id AS stu_sem_id,
                s.class_id AS stu_cls_id, s.section_id AS stu_sec_id
         FROM website_student_exam_marks m
         JOIN website_subjects sub ON sub.id = m.subject_id AND sub.website_id = m.website_id
         JOIN website_students s ON s.id = m.student_id AND s.website_id = m.website_id
         LEFT JOIN website_exam_subjects wes
           ON wes.website_id = m.website_id
          AND wes.exam_id = m.exam_id
          AND (wes.academic_subject_id = m.academic_subject_id OR wes.subject_id = m.subject_id)
         LEFT JOIN website_academic_subject was
           ON was.id = COALESCE(m.academic_subject_id, wes.academic_subject_id)
          AND was.website_id = m.website_id
         WHERE m.website_id = $1 AND m.exam_id = $2
         ORDER BY sub.name ASC, m.id ASC`,
        [websiteId, exam_id]
      );
      if (marksRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'No subject marks entered for this exam yet.' }, { status: 400 });
      }
      const grades = await loadWebsiteGrades(websiteId);
      const staffId = auth.actor?.type === 'staff' ? auth.actor.id : null;
      const publishNow = Boolean(body.publish_immediately);

      const byStudent = new Map<number, any>();
      for (const row of marksRes.rows) {
        const sid = Number(row.student_id);
        if (!byStudent.has(sid)) {
          byStudent.set(sid, {
            student_id: sid,
            department_id: row.department_id || row.stu_dept_id || exam.department_id || null,
            session_id: row.session_id || row.stu_ses_id || exam.session_id || null,
            semester_id: row.semester_id || row.stu_sem_id || exam.semester_id || null,
            class_id: row.class_id || row.stu_cls_id || exam.class_id || null,
            section_id: row.section_id || row.stu_sec_id || exam.section_id || null,
            subjects: [],
          });
        }
        byStudent.get(sid).subjects.push(row);
      }

      const computed: any[] = [];
      for (const entry of byStudent.values()) {
        let totalMarks = 0;
        let obtainedMarks = 0;
        let totalPoints = 0;
        let gradedSubjectsCount = 0;
        let hasFailedMandatory = false;
        const subjectsMarksJson: any[] = [];

        for (const m of entry.subjects) {
          const full = parseFloat(m.full_marks) || 100;
          const pass = parseFloat(m.pass_marks) || 33;
          const got = parseFloat(m.marks_obtained) || 0;
          const isOptional = Boolean(m.is_optional);
          totalMarks += full;
          obtainedMarks += got;
          const gradeObj = computeGradeFromScale(grades, got, full, pass, Boolean(m.is_absent));
          if (!gradeObj.passed && !isOptional) {
            hasFailedMandatory = true;
          }
          totalPoints += gradeObj.grade_point;
          gradedSubjectsCount++;
          subjectsMarksJson.push({
            academic_subject_id: m.academic_subject_id ? Number(m.academic_subject_id) : null,
            subject_id: Number(m.subject_id),
            subject_name: m.subject_name,
            subject_code: m.subject_code,
            is_optional: isOptional,
            marks_obtained: Number(got.toFixed(2)),
            full_marks: Number(full.toFixed(2)),
            total_marks: Number(full.toFixed(2)),
            pass_marks: Number(pass.toFixed(2)),
            grade_name: gradeObj.grade_name,
            letter_grade: gradeObj.grade_name,
            grade: gradeObj.grade_name,
            grade_point: gradeObj.grade_point,
            is_absent: Boolean(m.is_absent),
            exam_category: m.exam_category || 'offline',
            remarks: m.remarks || null,
          });
        }

        const avgMarks = gradedSubjectsCount > 0 ? Number((obtainedMarks / gradedSubjectsCount).toFixed(2)) : 0;
        const avgGpa = gradedSubjectsCount > 0 ? Number((totalPoints / gradedSubjectsCount).toFixed(2)) : 0;
        const pct = totalMarks > 0 ? Number(((obtainedMarks / totalMarks) * 100).toFixed(2)) : 0;
        const overall = computeOverallResultFromGrades(grades, pct, avgGpa, hasFailedMandatory);

        computed.push({
          ...entry,
          subjects_marks: subjectsMarksJson,
          total_subjects: subjectsMarksJson.length,
          total_marks: Number(totalMarks.toFixed(2)),
          obtained_marks: Number(obtainedMarks.toFixed(2)),
          average_marks: avgMarks,
          percentage: pct,
          gpa: overall.gpa,
          grade_name: overall.grade_name,
          result_status: overall.result_status,
        });
      }

      computed.sort((a, b) => {
        if (a.result_status !== b.result_status) return a.result_status === 'passed' ? -1 : 1;
        if (b.obtained_marks !== a.obtained_marks) return b.obtained_marks - a.obtained_marks;
        return b.gpa - a.gpa;
      });

      const savedSheets: any[] = [];
      let currentRank = 1;
      for (let i = 0; i < computed.length; i++) {
        const c = computed[i];
        if (i > 0) {
          const prev = computed[i - 1];
          if (c.obtained_marks !== prev.obtained_marks || c.gpa !== prev.gpa) {
            currentRank = i + 1;
          }
        }
        const position = c.result_status === 'passed' ? currentRank : null;

        const sheetRes = await queryDb(
          `INSERT INTO website_exam_mark_sheet (
             website_id, exam_id, student_id,
             department_id, session_id, semester_id, class_id, section_id,
             subjects_marks, total_subjects, total_full_marks, total_obtained_marks,
             percentage, total_gpa, total_grade, position,
             result_status, is_published, processed_by, processed_at,
             published_by, published_at
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9::jsonb, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, CURRENT_TIMESTAMP, $20, CASE WHEN $18 THEN CURRENT_TIMESTAMP ELSE NULL END)
           ON CONFLICT (website_id, exam_id, student_id) DO UPDATE
             SET department_id = EXCLUDED.department_id,
                 session_id = EXCLUDED.session_id,
                 semester_id = EXCLUDED.semester_id,
                 class_id = EXCLUDED.class_id,
                 section_id = EXCLUDED.section_id,
                 subjects_marks = EXCLUDED.subjects_marks,
                 total_subjects = EXCLUDED.total_subjects,
                 total_full_marks = EXCLUDED.total_full_marks,
                 total_obtained_marks = EXCLUDED.total_obtained_marks,
                 percentage = EXCLUDED.percentage,
                 total_gpa = EXCLUDED.total_gpa,
                 total_grade = EXCLUDED.total_grade,
                 position = EXCLUDED.position,
                 result_status = EXCLUDED.result_status,
                 is_published = CASE WHEN $18 THEN TRUE ELSE website_exam_mark_sheet.is_published END,
                 processed_by = EXCLUDED.processed_by,
                 processed_at = CURRENT_TIMESTAMP,
                 published_by = CASE WHEN $18 THEN $20 ELSE website_exam_mark_sheet.published_by END,
                 published_at = CASE WHEN $18 THEN CURRENT_TIMESTAMP ELSE website_exam_mark_sheet.published_at END,
                 updated_at = CURRENT_TIMESTAMP
           RETURNING *`,
          [
            websiteId,
            exam_id,
            c.student_id,
            c.department_id,
            c.session_id,
            c.semester_id,
            c.class_id,
            c.section_id,
            JSON.stringify(c.subjects_marks),
            c.total_subjects,
            c.total_marks,
            c.obtained_marks,
            c.percentage,
            c.gpa,
            c.grade_name,
            position,
            c.result_status,
            publishNow,
            staffId,
            publishNow ? staffId : null,
          ]
        );
        savedSheets.push(sheetRes.rows[0]);

        await queryDb(
          `INSERT INTO website_student_exam_results (
             website_id, exam_id, student_id,
             department_id, session_id, semester_id, class_id, section_id,
             total_subjects, total_marks, obtained_marks, average_marks, percentage, gpa, grade_name, merit_rank,
             result_status, is_published
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
           ON CONFLICT (website_id, exam_id, student_id) DO UPDATE
             SET department_id = EXCLUDED.department_id,
                 session_id = EXCLUDED.session_id,
                 semester_id = EXCLUDED.semester_id,
                 class_id = EXCLUDED.class_id,
                 section_id = EXCLUDED.section_id,
                 total_subjects = EXCLUDED.total_subjects,
                 total_marks = EXCLUDED.total_marks,
                 obtained_marks = EXCLUDED.obtained_marks,
                 average_marks = EXCLUDED.average_marks,
                 percentage = EXCLUDED.percentage,
                 gpa = EXCLUDED.gpa,
                 grade_name = EXCLUDED.grade_name,
                 merit_rank = EXCLUDED.merit_rank,
                 result_status = EXCLUDED.result_status,
                 is_published = CASE WHEN $18 THEN TRUE ELSE website_student_exam_results.is_published END,
                 updated_at = CURRENT_TIMESTAMP`,
          [
            websiteId,
            exam_id,
            c.student_id,
            c.department_id,
            c.session_id,
            c.semester_id,
            c.class_id,
            c.section_id,
            c.total_subjects,
            c.total_marks,
            c.obtained_marks,
            c.average_marks,
            c.percentage,
            c.gpa,
            c.grade_name,
            position,
            c.result_status,
            publishNow,
          ]
        );
      }

      if (publishNow) {
        await queryDb(
          `UPDATE website_exams SET is_published = TRUE, status = 'published', updated_at = CURRENT_TIMESTAMP WHERE website_id = $1 AND id = $2`,
          [websiteId, exam_id]
        );
        await notifyPublishedExamResults(auth.website, exam_id, exam.name || 'Examination').catch(() => {});
      }
      await invalidateExamsCache(websiteId);

      return NextResponse.json({
        success: true,
        message: publishNow
          ? `Processed & published marksheets for ${savedSheets.length} students.`
          : `Processed consolidated marksheets and positions for ${savedSheets.length} students.`,
        mark_sheets: savedSheets,
        results: savedSheets,
      });
    }

    if (action === 'publish_results') {
      if (!exam_id) {
        return NextResponse.json({ success: false, error: 'Exam ID is required.' }, { status: 400 });
      }
      const isPublished = body.is_published !== false;
      const staffId = auth.actor?.type === 'staff' ? auth.actor.id : null;
      const msUpd = await queryDb(
        `UPDATE website_exam_mark_sheet
         SET is_published = $3,
             published_by = CASE WHEN $3 THEN COALESCE($4, published_by) ELSE published_by END,
             published_at = CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE published_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND exam_id = $2
         RETURNING id`,
        [websiteId, exam_id, isPublished, staffId]
      );
      if (msUpd.rows.length === 0) {
        return NextResponse.json(
          { success: false, error: 'Please process the marksheets first before publishing.' },
          { status: 400 }
        );
      }
      await queryDb(
        `UPDATE website_student_exam_results
         SET is_published = $3,
             published_at = CASE WHEN $3 THEN CURRENT_TIMESTAMP ELSE published_at END,
             updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND exam_id = $2`,
        [websiteId, exam_id, isPublished]
      );
      const examUpdate = await queryDb(
        `UPDATE website_exams
         SET is_published = $3,
             status = CASE WHEN $3 THEN 'published' ELSE status END,
             updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND id = $2
         RETURNING name`,
        [websiteId, exam_id, isPublished]
      );
      if (isPublished) {
        await notifyPublishedExamResults(auth.website, exam_id, examUpdate.rows[0]?.name || 'Examination').catch(() => {});
      }
      await invalidateExamsCache(websiteId);
      return NextResponse.json({
        success: true,
        message: isPublished
          ? `Published ${msUpd.rows.length} marksheet(s) to student & public portals.`
          : `Unpublished ${msUpd.rows.length} marksheet(s).`,
      });
    }

    // Default: save_marks
    const academicSubjectId = parseNullableId(body.academic_subject_id);
    let resolvedSubjectId = parseNullableId(body.subject_id);
    const { marks } = body;

    if (academicSubjectId && !resolvedSubjectId) {
      const wasRes = await queryDb(
        `SELECT subject_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [academicSubjectId, websiteId]
      );
      resolvedSubjectId = wasRes.rows[0]?.subject_id || null;
    }

    if (!exam_id || !resolvedSubjectId || !Array.isArray(marks) || marks.length === 0) {
      return NextResponse.json(
        { success: false, error: 'Exam ID, Academic Subject / Subject ID, and marks array are required.' },
        { status: 400 }
      );
    }

    const examRes = await queryDb(
      `SELECT id, exam_category, department_id, session_id, semester_id, class_id, section_id FROM website_exams WHERE id = $1 AND website_id = $2`,
      [exam_id, websiteId]
    );
    if (examRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
    }
    const exam = examRes.rows[0];
    const grades = await loadWebsiteGrades(websiteId);
    const saved: any[] = [];

    for (const item of marks) {
      const stuId = Number(item.student_id);
      if (!stuId) continue;
      const isAbsent = Boolean(item.is_absent);
      const fullMarks = Math.max(1, parseFloat(item.full_marks ?? body.full_marks ?? 100) || 100);
      const passMarks = Math.max(0, Math.min(fullMarks, parseFloat(item.pass_marks ?? body.pass_marks ?? 33) || 33));
      const obtained = isAbsent ? 0 : Math.max(0, Math.min(fullMarks, parseFloat(item.marks_obtained ?? 0) || 0));
      const { grade_name, grade_point } = computeGradeFromScale(grades, obtained, fullMarks, passMarks, isAbsent);

      const stuRes = await queryDb(
        `SELECT department_id, session_id, semester_id, class_id, section_id FROM website_students WHERE id = $1 AND website_id = $2`,
        [stuId, websiteId]
      );
      const stu = stuRes.rows[0] || {};

      const upRes = await queryDb(
        `INSERT INTO website_student_exam_marks (
           website_id, exam_id, student_id, academic_subject_id, subject_id,
           department_id, session_id, semester_id, class_id, section_id,
           marks_obtained, full_marks, pass_marks,
           grade_name, grade_point, is_absent, exam_category, remarks
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18)
         ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
           SET academic_subject_id = COALESCE(EXCLUDED.academic_subject_id, website_student_exam_marks.academic_subject_id),
               marks_obtained = EXCLUDED.marks_obtained,
               full_marks = EXCLUDED.full_marks,
               pass_marks = EXCLUDED.pass_marks,
               grade_name = EXCLUDED.grade_name,
               grade_point = EXCLUDED.grade_point,
               is_absent = EXCLUDED.is_absent,
               remarks = EXCLUDED.remarks,
               updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          websiteId,
          exam_id,
          stuId,
          academicSubjectId,
          resolvedSubjectId,
          stu.department_id || exam.department_id || null,
          stu.session_id || exam.session_id || null,
          stu.semester_id || exam.semester_id || null,
          stu.class_id || exam.class_id || null,
          stu.section_id || exam.section_id || null,
          obtained,
          fullMarks,
          passMarks,
          grade_name,
          grade_point,
          isAbsent,
          exam.exam_category || 'offline',
          item.remarks?.trim() || null,
        ]
      );
      saved.push(upRes.rows[0]);
    }

    await invalidateExamsCache(websiteId);

    return NextResponse.json({
      success: true,
      message: `Saved marks for ${saved.length} student(s).`,
      saved_count: saved.length,
    });
  } catch (error: any) {
    console.error('Error in POST /exams/marks:', error);
    return NextResponse.json({ success: false, error: 'Failed to save examination marks.' }, { status: 500 });
  }
}
