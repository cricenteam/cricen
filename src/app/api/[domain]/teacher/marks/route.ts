import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
  loadWebsiteGrades,
  computeGradeFromScale,
  verifyTeacherAcademicPermission,
} from 'src/lib/exams/examHelpers';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';

function parseNullableId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
    return null;
  }
  const parsed = parseInt(String(val), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }
    const websiteId = website.id;
    const academicConfig = await getWebsiteAcademicConfig(website);
    const { searchParams } = new URL(request.url);
    const examId = parseNullableId(searchParams.get('exam_id'));
    const academicSubjectIdParam = parseNullableId(searchParams.get('academic_subject_id'));
    const subjectIdParam = parseNullableId(searchParams.get('subject_id'));
    const departmentId = parseNullableId(searchParams.get('department_id'));
    const sessionId = parseNullableId(searchParams.get('session_id'));
    const semesterId = parseNullableId(searchParams.get('semester_id'));
    const classId = parseNullableId(searchParams.get('class_id'));
    const sectionId = parseNullableId(searchParams.get('section_id'));

    if (examId && (academicSubjectIdParam || subjectIdParam)) {
      const examRes = await queryDb(
        `SELECT id, name, term, exam_category, exam_type, department_id, session_id, semester_id, class_id, section_id
         FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [examId, websiteId]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];

      let resolvedAcademicSubjectId = academicSubjectIdParam;
      let resolvedSubjectId = subjectIdParam;
      let scopeDept = departmentId || exam.department_id;
      let scopeSes = sessionId || exam.session_id;
      let scopeSem = semesterId || exam.semester_id;
      let scopeCls = classId || exam.class_id;
      let scopeSec = sectionId || exam.section_id;
      let subjectDefaults = { full_marks: 100, pass_marks: 33 };

      if (resolvedAcademicSubjectId) {
        const wasRes = await queryDb(
          `SELECT was.id, was.subject_id, was.department_id, was.session_id, was.semester_id, was.class_id, was.section_id,
                  COALESCE(wes.full_marks, was.full_marks, 100) AS full_marks,
                  COALESCE(wes.pass_marks, was.pass_marks, 33) AS pass_marks
           FROM website_academic_subject was
           LEFT JOIN website_exam_subjects wes
             ON wes.academic_subject_id = was.id AND wes.exam_id = $2 AND wes.website_id = was.website_id
           WHERE was.id = $1 AND was.website_id = $3
           LIMIT 1`,
          [resolvedAcademicSubjectId, examId, websiteId]
        );
        if (wasRes.rows.length > 0) {
          const wasRow = wasRes.rows[0];
          resolvedSubjectId = Number(wasRow.subject_id);
          scopeDept = departmentId || wasRow.department_id || exam.department_id;
          scopeSes = sessionId || wasRow.session_id || exam.session_id;
          scopeSem = semesterId || wasRow.semester_id || exam.semester_id;
          scopeCls = classId || wasRow.class_id || exam.class_id;
          scopeSec = sectionId || wasRow.section_id || exam.section_id;
          subjectDefaults = {
            full_marks: Number(wasRow.full_marks || 100),
            pass_marks: Number(wasRow.pass_marks || 33),
          };
        }
      } else if (resolvedSubjectId) {
        const wesRes = await queryDb(
          `SELECT wes.academic_subject_id, wes.full_marks, wes.pass_marks,
                  was.department_id, was.session_id, was.class_id, was.section_id
           FROM website_exam_subjects wes
           JOIN website_academic_subject was ON was.id = wes.academic_subject_id
           WHERE wes.website_id = $1 AND wes.exam_id = $2 AND wes.subject_id = $3
           LIMIT 1`,
          [websiteId, examId, resolvedSubjectId]
        );
        if (wesRes.rows.length > 0) {
          resolvedAcademicSubjectId = Number(wesRes.rows[0].academic_subject_id);
          subjectDefaults = {
            full_marks: Number(wesRes.rows[0].full_marks || 100),
            pass_marks: Number(wesRes.rows[0].pass_marks || 33),
          };
        }
      }

      const isAllowed = await verifyTeacherAcademicPermission(websiteId, session.id, {
        academic_subject_id: resolvedAcademicSubjectId,
        subject_id: resolvedSubjectId,
        department_id: scopeDept,
        session_id: scopeSes,
        semester_id: scopeSem,
        class_id: scopeCls,
        section_id: scopeSec,
      });

      if (!isAllowed) {
        return NextResponse.json(
          { success: false, error: 'You are not assigned to this academic subject in teacher academics.' },
          { status: 403 }
        );
      }

      let stuWhere = `WHERE s.website_id = $1 AND COALESCE(info.is_active, TRUE) = TRUE AND COALESCE(info.verification_status, 'verified') <> 'rejected'`;
      const stuParams: any[] = [websiteId];
      if (academicConfig.use_department && scopeDept) {
        stuParams.push(scopeDept);
        stuWhere += ` AND s.department_id = $${stuParams.length}`;
      }
      if (academicConfig.use_session && scopeSes) {
        stuParams.push(scopeSes);
        stuWhere += ` AND s.session_id = $${stuParams.length}`;
      }
      if (academicConfig.use_semester && scopeSem) {
        stuParams.push(scopeSem);
        stuWhere += ` AND s.semester_id = $${stuParams.length}`;
      }
      if (academicConfig.use_class && scopeCls) {
        stuParams.push(scopeCls);
        stuWhere += ` AND s.class_id = $${stuParams.length}`;
      }
      if (academicConfig.use_section && scopeSec) {
        stuParams.push(scopeSec);
        stuWhere += ` AND s.section_id = $${stuParams.length}`;
      }

      stuParams.push(examId, Number(resolvedSubjectId));
      const exIdx = stuParams.length - 1;
      const subIdx = stuParams.length;

      const rosterRes = await queryDb(
        `SELECT s.id AS student_id, s.roll_no, s.registration_no, s.registration_no AS registration_number,
                COALESCE(info.name, info.data->>'name', 'Student') AS name,
                m.id AS mark_id, m.marks_obtained,
                COALESCE(m.full_marks, $${subIdx + 1}::numeric) AS full_marks,
                COALESCE(m.full_marks, $${subIdx + 1}::numeric) AS total_marks,
                COALESCE(m.pass_marks, $${subIdx + 2}::numeric) AS pass_marks,
                m.grade_name, m.is_absent, m.exam_category AS mark_source, m.remarks
         FROM website_students s
         LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = s.website_id
         LEFT JOIN website_student_exam_marks m
           ON m.student_id = s.id AND m.website_id = s.website_id
          AND m.exam_id = $${exIdx} AND m.subject_id = $${subIdx}
         ${stuWhere}
         ORDER BY s.roll_no ASC NULLS LAST, s.id ASC`,
        [...stuParams, subjectDefaults.full_marks, subjectDefaults.pass_marks]
      );

      return NextResponse.json({
        success: true,
        academic_config: academicConfig,
        subject_defaults: subjectDefaults,
        academic_subject_id: resolvedAcademicSubjectId,
        subject_id: resolvedSubjectId,
        students: rosterRes.rows || [],
        payload: { students: rosterRes.rows || [], academic_config: academicConfig, subject_defaults: subjectDefaults },
        paylod: { students: rosterRes.rows || [] },
      });
    }

    const [examsRes, departmentsRes, sessionsRes, classesRes, sectionsRes, assignedAcadSubjsRes, assignedExamSubjsRes] = await Promise.all([
      queryDb(
        `SELECT e.id, e.name, e.term, e.exam_category, e.department_id, e.session_id, e.class_id, e.section_id, e.status,
                d.name AS department_name, ses.name AS session_name, c.name AS class_name, sec.name AS section_name
         FROM website_exams e
         LEFT JOIN website_departments d ON d.id = e.department_id
         LEFT JOIN website_sessions ses ON ses.id = e.session_id
         LEFT JOIN website_classes c ON c.id = e.class_id
         LEFT JOIN website_sections sec ON sec.id = e.section_id
         WHERE e.website_id = $1
         ORDER BY e.start_date DESC, e.id DESC`,
        [websiteId]
      ),
      academicConfig.use_department
        ? queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_session
        ? queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, id DESC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_class
        ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      academicConfig.use_section
        ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
        : Promise.resolve({ rows: [] }),
      queryDb(
        `SELECT DISTINCT
                was.id AS academic_subject_id,
                was.subject_id,
                was.department_id,
                was.session_id,
                was.class_id,
                was.section_id,
                was.full_marks,
                was.pass_marks,
                ws.id,
                ws.name,
                ws.name AS subject_name,
                ws.code,
                ws.code AS subject_code,
                wd.name AS department_name,
                wses.name AS session_name,
                wc.name AS class_name,
                wsec.name AS section_name
         FROM website_academic_subject was
         JOIN website_subjects ws ON ws.id = was.subject_id AND ws.website_id = was.website_id
         LEFT JOIN website_departments wd ON wd.id = was.department_id
         LEFT JOIN website_sessions wses ON wses.id = was.session_id
         LEFT JOIN website_classes wc ON wc.id = was.class_id
         LEFT JOIN website_sections wsec ON wsec.id = was.section_id
         JOIN website_teacher_academics wta
           ON wta.website_id = was.website_id
          AND wta.teacher_id = $2
          AND (
            wta.academic_subject_id = was.id
            OR (
              wta.academic_subject_id IS NULL
              AND wta.subject_id = was.subject_id
              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
            )
          )
         WHERE was.website_id = $1
         ORDER BY wc.name ASC NULLS FIRST, ws.name ASC`,
        [websiteId, session.id]
      ),
      queryDb(
        `SELECT DISTINCT
                wes.id,
                wes.exam_id,
                wes.academic_subject_id,
                wes.subject_id,
                wes.full_marks,
                wes.pass_marks,
                wes.is_optional,
                ws.name AS subject_name,
                ws.code AS subject_code,
                was.department_id,
                was.session_id,
                was.class_id,
                was.section_id,
                wd.name AS department_name,
                wses.name AS session_name,
                wc.name AS class_name,
                wsec.name AS section_name
         FROM website_exam_subjects wes
         JOIN website_academic_subject was ON was.id = wes.academic_subject_id AND was.website_id = wes.website_id
         JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
         LEFT JOIN website_departments wd ON wd.id = was.department_id
         LEFT JOIN website_sessions wses ON wses.id = was.session_id
         LEFT JOIN website_classes wc ON wc.id = was.class_id
         LEFT JOIN website_sections wsec ON wsec.id = was.section_id
         JOIN website_teacher_academics wta
           ON wta.website_id = wes.website_id
          AND wta.teacher_id = $2
          AND (
            wta.academic_subject_id = wes.academic_subject_id
            OR (
              wta.academic_subject_id IS NULL
              AND wta.subject_id = wes.subject_id
              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
            )
          )
         WHERE wes.website_id = $1
         ORDER BY wes.exam_id DESC, ws.name ASC`,
        [websiteId, session.id]
      ),
    ]);

    const payload = {
      academic_config: academicConfig,
      exams: examsRes.rows || [],
      departments: departmentsRes.rows || [],
      sessions: sessionsRes.rows || [],
      classes: classesRes.rows || [],
      sections: sectionsRes.rows || [],
      academic_subjects: assignedAcadSubjsRes.rows || [],
      exam_subjects: assignedExamSubjsRes.rows || [],
      subjects: assignedAcadSubjsRes.rows || [],
    };
    return NextResponse.json({ success: true, ...payload, payload, paylod: payload });
  } catch (error: any) {
    console.error('Error in GET /teacher/marks:', error);
    return NextResponse.json({ success: false, error: 'Failed to load teacher marks metadata.' }, { status: 500 });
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
    const body = await request.json();
    const grades = await loadWebsiteGrades(websiteId);

    // Mode 1: Excel/CSV bulk upload records
    if (Array.isArray(body.records)) {
      let successCount = 0;
      let warningCount = 0;
      const warnings: string[] = [];

      for (let i = 0; i < body.records.length; i++) {
        const rec = body.records[i];
        const regNo = String(rec.registration_number || rec.registration_no || '').trim();
        const subCode = String(rec.subject_code || '').trim();
        const examId = parseNullableId(rec.exam_id || body.exam_id);
        const markNum = parseFloat(rec.mark ?? rec.marks_obtained);
        if (!regNo || !subCode || !examId || Number.isNaN(markNum)) {
          warningCount++;
          warnings.push(`Row ${i + 2}: Invalid or incomplete data.`);
          continue;
        }

        const [stuRes, subRes, examRes] = await Promise.all([
          queryDb(
            `SELECT id, department_id, session_id, class_id, section_id FROM website_students
             WHERE website_id = $1 AND (registration_no = $2 OR roll_no = $2) LIMIT 1`,
            [websiteId, regNo]
          ),
          queryDb(
            `SELECT id FROM website_subjects WHERE website_id = $1 AND (UPPER(code) = UPPER($2) OR UPPER(name) = UPPER($2)) LIMIT 1`,
            [websiteId, subCode]
          ),
          queryDb(`SELECT id, exam_category, department_id, session_id, class_id, section_id FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [examId, websiteId]),
        ]);
        if (stuRes.rows.length === 0 || subRes.rows.length === 0 || examRes.rows.length === 0) {
          warningCount++;
          warnings.push(`Row ${i + 2}: Student (${regNo}), subject (${subCode}), or exam (#${examId}) not found.`);
          continue;
        }
        const stu = stuRes.rows[0];
        const subId = subRes.rows[0].id;
        const ex = examRes.rows[0];

        const wesRes = await queryDb(
          `SELECT academic_subject_id, full_marks, pass_marks
           FROM website_exam_subjects
           WHERE website_id = $1 AND exam_id = $2 AND subject_id = $3
           LIMIT 1`,
          [websiteId, examId, subId]
        );
        const acadSubjId = wesRes.rows[0]?.academic_subject_id || parseNullableId(rec.academic_subject_id || body.academic_subject_id);

        const isAllowed = await verifyTeacherAcademicPermission(websiteId, session.id, {
          academic_subject_id: acadSubjId,
          subject_id: subId,
          department_id: stu.department_id || ex.department_id,
          session_id: stu.session_id || ex.session_id,
          class_id: stu.class_id || ex.class_id,
          section_id: stu.section_id || ex.section_id,
        });
        if (!isAllowed) {
          warningCount++;
          warnings.push(`Row ${i + 2}: Forbidden - you are not assigned to subject "${subCode}" in teacher academics.`);
          continue;
        }

        const fullMarks = Math.max(1, parseFloat(rec.total_marks || rec.full_marks || wesRes.rows[0]?.full_marks || 100) || 100);
        const passMarks = Math.max(0, Math.min(fullMarks, parseFloat(rec.pass_marks || wesRes.rows[0]?.pass_marks || 33) || 33));
        const clampedMark = Math.max(0, Math.min(fullMarks, markNum));
        const { grade_name, grade_point } = computeGradeFromScale(grades, clampedMark, fullMarks, passMarks, false);

        await queryDb(
          `INSERT INTO website_student_exam_marks (
             website_id, exam_id, student_id, academic_subject_id, subject_id,
             department_id, session_id, class_id, section_id,
             marks_obtained, full_marks, pass_marks, grade_name, grade_point,
             is_absent, exam_category, created_by_teacher_id, remarks
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, FALSE, $15, $16, $17)
           ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
             SET academic_subject_id = COALESCE(EXCLUDED.academic_subject_id, website_student_exam_marks.academic_subject_id),
                 marks_obtained = EXCLUDED.marks_obtained,
                 full_marks = EXCLUDED.full_marks,
                 pass_marks = EXCLUDED.pass_marks,
                 grade_name = EXCLUDED.grade_name,
                 grade_point = EXCLUDED.grade_point,
                 created_by_teacher_id = EXCLUDED.created_by_teacher_id,
                 updated_at = CURRENT_TIMESTAMP`,
          [
            websiteId,
            examId,
            stu.id,
            acadSubjId,
            subId,
            stu.department_id || null,
            stu.session_id || null,
            stu.class_id || null,
            stu.section_id || null,
            clampedMark,
            fullMarks,
            passMarks,
            grade_name,
            grade_point,
            ex.exam_category || 'offline',
            session.id,
            rec.remarks || null,
          ]
        );
        successCount++;
      }

      if (successCount > 0) await invalidateExamsCache(websiteId);
      const payload = { successCount, warningCount, warnings };
      return NextResponse.json({
        success: true,
        message: `Uploaded ${successCount} mark entries.`,
        payload,
        paylod: payload,
      });
    }

    // Mode 2: Manual save array
    const marksList = Array.isArray(body.marks) ? body.marks : [];
    if (marksList.length === 0) {
      return NextResponse.json({ success: false, error: 'Marks array is required.' }, { status: 400 });
    }

    const defaultExamId = parseNullableId(body.exam_id);
    let defaultAcadSubjId = parseNullableId(body.academic_subject_id);
    let defaultSubjId = parseNullableId(body.subject_id);

    if (defaultAcadSubjId && !defaultSubjId) {
      const wasRes = await queryDb(
        `SELECT subject_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [defaultAcadSubjId, websiteId]
      );
      defaultSubjId = wasRes.rows[0]?.subject_id || null;
    }

    let saved = 0;
    for (const item of marksList) {
      const stuId = parseNullableId(item.student_id);
      const examId = parseNullableId(item.exam_id) || defaultExamId;
      let acadSubjId = parseNullableId(item.academic_subject_id) || defaultAcadSubjId;
      let subjectId = parseNullableId(item.subject_id) || defaultSubjId;
      if (!stuId || !examId || (!subjectId && !acadSubjId)) continue;

      if (acadSubjId && !subjectId) {
        const wasRes = await queryDb(
          `SELECT subject_id FROM website_academic_subject WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [acadSubjId, websiteId]
        );
        subjectId = wasRes.rows[0]?.subject_id || null;
      }
      if (!subjectId) continue;

      const [stuRes, examRes, wesRes] = await Promise.all([
        queryDb(`SELECT department_id, session_id, semester_id, class_id, section_id FROM website_students WHERE id = $1 AND website_id = $2`, [stuId, websiteId]),
        queryDb(`SELECT exam_category, department_id, session_id, semester_id, class_id, section_id FROM website_exams WHERE id = $1 AND website_id = $2`, [examId, websiteId]),
        queryDb(`SELECT academic_subject_id, full_marks, pass_marks FROM website_exam_subjects WHERE website_id = $1 AND exam_id = $2 AND subject_id = $3 LIMIT 1`, [websiteId, examId, subjectId]),
      ]);
      const stu = stuRes.rows[0] || {};
      const ex = examRes.rows[0] || {};
      acadSubjId = acadSubjId || wesRes.rows[0]?.academic_subject_id || null;

      const isAllowed = await verifyTeacherAcademicPermission(websiteId, session.id, {
        academic_subject_id: acadSubjId,
        subject_id: subjectId,
        department_id: stu.department_id || ex.department_id,
        session_id: stu.session_id || ex.session_id,
        semester_id: stu.semester_id || ex.semester_id,
        class_id: stu.class_id || ex.class_id,
        section_id: stu.section_id || ex.section_id,
      });
      if (!isAllowed) {
        return NextResponse.json(
          { success: false, error: 'Forbidden: You are not assigned to enter marks for this subject/scope in teacher academics.' },
          { status: 403 }
        );
      }

      const isAbsent = Boolean(item.is_absent);
      const fullMarks = Math.max(1, parseFloat(item.total_marks ?? item.full_marks ?? wesRes.rows[0]?.full_marks ?? 100) || 100);
      const passMarks = Math.max(0, Math.min(fullMarks, parseFloat(item.pass_marks ?? wesRes.rows[0]?.pass_marks ?? 33) || 33));
      const obtained = isAbsent ? 0 : Math.max(0, Math.min(fullMarks, parseFloat(item.marks_obtained ?? 0) || 0));
      const { grade_name, grade_point } = computeGradeFromScale(grades, obtained, fullMarks, passMarks, isAbsent);

      await queryDb(
        `INSERT INTO website_student_exam_marks (
           website_id, exam_id, student_id, academic_subject_id, subject_id,
           department_id, session_id, semester_id, class_id, section_id,
           marks_obtained, full_marks, pass_marks, grade_name, grade_point,
           is_absent, exam_category, created_by_teacher_id, remarks
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19)
         ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
           SET academic_subject_id = COALESCE(EXCLUDED.academic_subject_id, website_student_exam_marks.academic_subject_id),
               marks_obtained = EXCLUDED.marks_obtained,
               full_marks = EXCLUDED.full_marks,
               pass_marks = EXCLUDED.pass_marks,
               grade_name = EXCLUDED.grade_name,
               grade_point = EXCLUDED.grade_point,
               is_absent = EXCLUDED.is_absent,
               remarks = EXCLUDED.remarks,
               created_by_teacher_id = EXCLUDED.created_by_teacher_id,
               updated_at = CURRENT_TIMESTAMP`,
        [
          websiteId,
          examId,
          stuId,
          acadSubjId,
          subjectId,
          stu.department_id || null,
          stu.session_id || null,
          stu.semester_id || ex.semester_id || null,
          stu.class_id || null,
          stu.section_id || null,
          obtained,
          fullMarks,
          passMarks,
          grade_name,
          grade_point,
          isAbsent,
          ex.exam_category || 'offline',
          session.id,
          item.remarks || null,
        ]
      );
      saved++;
    }

    if (saved > 0) await invalidateExamsCache(websiteId);
    return NextResponse.json({ success: true, message: `Saved marks for ${saved} students.`, saved_count: saved });
  } catch (error: any) {
    console.error('Error in POST /teacher/marks:', error);
    return NextResponse.json({ success: false, error: 'Failed to save marks.' }, { status: 500 });
  }
}
