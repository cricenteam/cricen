import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { loadWebsiteGrades, computeGradeFromScale } from 'src/lib/exams/examHelpers';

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
    const examId = searchParams.get('exam_id');
    const subjectId = searchParams.get('subject_id');
    const departmentId = searchParams.get('department_id');
    const sessionId = searchParams.get('session_id');
    const classId = searchParams.get('class_id');
    const sectionId = searchParams.get('section_id');

    if (examId && subjectId) {
      const examRes = await queryDb(
        `SELECT id, name, term, exam_category, department_id, session_id, class_id, section_id
         FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [examId, websiteId]
      );
      if (examRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
      }
      const exam = examRes.rows[0];
      const effDept = departmentId && departmentId !== 'all' ? Number(departmentId) : exam.department_id;
      const effSes = sessionId && sessionId !== 'all' ? Number(sessionId) : exam.session_id;
      const effCls = classId && classId !== 'all' ? Number(classId) : exam.class_id;
      const effSec = sectionId && sectionId !== 'all' ? Number(sectionId) : exam.section_id;

      let stuWhere = `WHERE s.website_id = $1 AND s.status = 'active'`;
      const stuParams: any[] = [websiteId];
      if (academicConfig.use_department && effDept) {
        stuParams.push(effDept);
        stuWhere += ` AND s.department_id = $${stuParams.length}`;
      }
      if (academicConfig.use_session && effSes) {
        stuParams.push(effSes);
        stuWhere += ` AND s.session_id = $${stuParams.length}`;
      }
      if (academicConfig.use_class && effCls) {
        stuParams.push(effCls);
        stuWhere += ` AND s.class_id = $${stuParams.length}`;
      }
      if (academicConfig.use_section && effSec) {
        stuParams.push(effSec);
        stuWhere += ` AND s.section_id = $${stuParams.length}`;
      }

      stuParams.push(Number(examId), Number(subjectId));
      const exIdx = stuParams.length - 1;
      const subIdx = stuParams.length;

      const rosterRes = await queryDb(
        `SELECT s.id AS student_id, s.roll_no, s.registration_no, s.registration_no AS registration_number,
                COALESCE(info.name, info.data->>'name', 'Student') AS name,
                m.id AS mark_id, m.marks_obtained, m.full_marks, m.full_marks AS total_marks,
                m.pass_marks, m.grade_name, m.is_absent, m.exam_category AS mark_source, m.remarks
         FROM website_students s
         LEFT JOIN website_student_info info ON info.student_id = s.id AND info.website_id = s.website_id
         LEFT JOIN website_student_exam_marks m
           ON m.student_id = s.id AND m.website_id = s.website_id
          AND m.exam_id = $${exIdx} AND m.subject_id = $${subIdx}
         ${stuWhere}
         ORDER BY s.roll_no ASC NULLS LAST, s.id ASC`,
        stuParams
      );

      return NextResponse.json({
        success: true,
        academic_config: academicConfig,
        students: rosterRes.rows || [],
        payload: { students: rosterRes.rows || [], academic_config: academicConfig },
        paylod: { students: rosterRes.rows || [] },
      });
    }

    const [examsRes, departmentsRes, sessionsRes, classesRes, sectionsRes, teacherSubsRes, allSubsRes] = await Promise.all([
      queryDb(
        `SELECT e.id, e.name, e.term, e.exam_category, e.department_id, e.session_id, e.class_id, e.section_id, e.status
         FROM website_exams e WHERE e.website_id = $1 ORDER BY e.start_date DESC, e.id DESC`,
        [websiteId]
      ),
      queryDb(`SELECT id, name FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sessions WHERE website_id = $1 ORDER BY id DESC`, [websiteId]),
      queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
      queryDb(
        `SELECT wta.subject_id, wta.class_id, wta.department_id, wta.session_id, wta.section_id,
                ws.id, ws.name, ws.name AS subject_name, ws.code, ws.code AS subject_code
         FROM website_teacher_academics wta
         JOIN website_subjects ws ON ws.id = wta.subject_id
         WHERE wta.website_id = $1 AND wta.teacher_id = $2
         ORDER BY ws.name ASC`,
        [websiteId, session.id]
      ),
      queryDb(`SELECT id, id AS subject_id, name, name AS subject_name, code, code AS subject_code FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
    ]);

    const subjects = teacherSubsRes.rows.length > 0 ? teacherSubsRes.rows : allSubsRes.rows;

    const payload = {
      academic_config: academicConfig,
      exams: examsRes.rows || [],
      departments: departmentsRes.rows || [],
      sessions: sessionsRes.rows || [],
      classes: classesRes.rows || [],
      sections: sectionsRes.rows || [],
      subjects,
      all_subjects: allSubsRes.rows || [],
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
        const examId = Number(rec.exam_id || body.exam_id);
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
          queryDb(`SELECT id, exam_category FROM website_exams WHERE id = $1 AND website_id = $2 LIMIT 1`, [examId, websiteId]),
        ]);
        if (stuRes.rows.length === 0 || subRes.rows.length === 0 || examRes.rows.length === 0) {
          warningCount++;
          warnings.push(`Row ${i + 2}: Student (${regNo}), subject (${subCode}), or exam (#${examId}) not found.`);
          continue;
        }
        const stu = stuRes.rows[0];
        const subId = subRes.rows[0].id;
        const fullMarks = parseFloat(rec.total_marks || rec.full_marks || 100) || 100;
        const passMarks = parseFloat(rec.pass_marks || 33) || 33;
        const { grade_name, grade_point } = computeGradeFromScale(grades, markNum, fullMarks, passMarks, false);

        await queryDb(
          `INSERT INTO website_student_exam_marks (
             website_id, exam_id, student_id, subject_id,
             department_id, session_id, class_id, section_id,
             marks_obtained, full_marks, pass_marks, grade_name, grade_point,
             is_absent, exam_category, created_by_teacher_id, remarks
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, FALSE, $14, $15, $16)
           ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
             SET marks_obtained = EXCLUDED.marks_obtained,
                 full_marks = EXCLUDED.full_marks,
                 grade_name = EXCLUDED.grade_name,
                 grade_point = EXCLUDED.grade_point,
                 created_by_teacher_id = EXCLUDED.created_by_teacher_id,
                 updated_at = CURRENT_TIMESTAMP`,
          [
            websiteId,
            examId,
            stu.id,
            subId,
            stu.department_id || null,
            stu.session_id || null,
            stu.class_id || null,
            stu.section_id || null,
            markNum,
            fullMarks,
            passMarks,
            grade_name,
            grade_point,
            examRes.rows[0].exam_category || 'offline',
            session.id,
            rec.remarks || null,
          ]
        );
        successCount++;
      }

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

    let saved = 0;
    for (const item of marksList) {
      const stuId = Number(item.student_id);
      const examId = Number(item.exam_id || body.exam_id);
      const subjectId = Number(item.subject_id || body.subject_id);
      if (!stuId || !examId || !subjectId) continue;
      const isAbsent = Boolean(item.is_absent);
      const obtained = isAbsent ? 0 : Math.max(0, parseFloat(item.marks_obtained ?? 0) || 0);
      const fullMarks = Math.max(1, parseFloat(item.total_marks ?? item.full_marks ?? 100) || 100);
      const passMarks = Math.max(0, parseFloat(item.pass_marks ?? 33) || 33);
      const { grade_name, grade_point } = computeGradeFromScale(grades, obtained, fullMarks, passMarks, isAbsent);

      const [stuRes, examRes] = await Promise.all([
        queryDb(`SELECT department_id, session_id, class_id, section_id FROM website_students WHERE id = $1 AND website_id = $2`, [stuId, websiteId]),
        queryDb(`SELECT exam_category FROM website_exams WHERE id = $1 AND website_id = $2`, [examId, websiteId]),
      ]);
      const stu = stuRes.rows[0] || {};
      const exCat = examRes.rows[0]?.exam_category || 'offline';

      await queryDb(
        `INSERT INTO website_student_exam_marks (
           website_id, exam_id, student_id, subject_id,
           department_id, session_id, class_id, section_id,
           marks_obtained, full_marks, pass_marks, grade_name, grade_point,
           is_absent, exam_category, created_by_teacher_id, remarks
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17)
         ON CONFLICT (website_id, exam_id, student_id, subject_id) DO UPDATE
           SET marks_obtained = EXCLUDED.marks_obtained,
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
          subjectId,
          stu.department_id || null,
          stu.session_id || null,
          stu.class_id || null,
          stu.section_id || null,
          obtained,
          fullMarks,
          passMarks,
          grade_name,
          grade_point,
          isAbsent,
          exCat,
          session.id,
          item.remarks || null,
        ]
      );
      saved++;
    }

    return NextResponse.json({ success: true, message: `Saved marks for ${saved} students.`, saved_count: saved });
  } catch (error: any) {
    console.error('Error in POST /teacher/marks:', error);
    return NextResponse.json({ success: false, error: 'Failed to save marks.' }, { status: 500 });
  }
}
