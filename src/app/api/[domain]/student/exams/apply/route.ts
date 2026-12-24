import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { invalidateExamsCache } from 'src/lib/redis/redisClient';
import {
  dispatchExamNotification,
  isStudentEligibleForExam,
  loadExamScopesMap,
  parseIdArray,
  parseOptionalPositiveInt,
  registerStudentForExamTx,
} from 'src/lib/exams/examEngine';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Active verified student session required.' },
        { status: 401 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const examId = parseOptionalPositiveInt(body.exam_id);
    if (!examId) {
      return NextResponse.json({ success: false, error: 'Examination ID is required.' }, { status: 400 });
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    const [studentRes, examRes] = await Promise.all([
      queryDb(
        `SELECT s.id, s.website_id, s.registration_no, s.roll_no,
                s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
                COALESCE(s.student_type, 'regular') AS student_type,
                COALESCE(i.name, i.data->>'name', s.registration_no) AS name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'phone') AS phone
         FROM website_students s
         LEFT JOIN website_student_info i ON i.student_id = s.id AND i.website_id = s.website_id
         WHERE s.id = $1 AND s.website_id = $2
         LIMIT 1`,
        [session.id, website.id]
      ),
      queryDb(
        `SELECT e.*, c.name AS class_name
         FROM website_exams e
         LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
         WHERE e.id = $1 AND e.website_id = $2
         LIMIT 1`,
        [examId, website.id]
      ),
    ]);

    if (studentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
    }
    if (examRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
    }

    const student = studentRes.rows[0];
    const exam = examRes.rows[0];
    if (!exam.is_published) {
      return NextResponse.json({ success: false, error: 'This examination is not open for applications yet.' }, { status: 403 });
    }
    if (exam.status === 'cancelled' || exam.status === 'completed') {
      return NextResponse.json({ success: false, error: `This examination is ${exam.status}.` }, { status: 400 });
    }
    if (exam.registration_mode === 'auto') {
      return NextResponse.json(
        { success: false, error: 'Self-registration is closed for this exam; candidates are registered automatically by administration.' },
        { status: 403 }
      );
    }

    const scopesMap = await loadExamScopesMap(website.id, [exam.id]);
    const scopes = scopesMap[String(exam.id)] || [];
    if (!isStudentEligibleForExam(exam, scopes, student, academicConfig)) {
      return NextResponse.json(
        { success: false, error: 'You are not eligible for this examination scope.' },
        { status: 403 }
      );
    }

    const today = new Date().toISOString().slice(0, 10);
    const appStartStr = exam.application_start_date ? String(exam.application_start_date).slice(0, 10) : null;
    const appEndStr = exam.application_end_date ? String(exam.application_end_date).slice(0, 10) : null;
    if (appStartStr && today < appStartStr) {
      return NextResponse.json(
        { success: false, error: `Application window opens on ${appStartStr}.` },
        { status: 400 }
      );
    }
    if (appEndStr && today > appEndStr) {
      return NextResponse.json(
        { success: false, error: 'The application deadline for this examination has passed.' },
        { status: 400 }
      );
    }

    const requestedSubjectIds =
      parseIdArray(body.academic_subject_ids).length > 0
        ? parseIdArray(body.academic_subject_ids)
        : parseIdArray(body.subject_ids);

    const reg = await withTransaction((tx) =>
      registerStudentForExamTx(tx, {
        website,
        exam,
        student,
        scopes,
        academicConfig,
        requestedSubjectIds,
        candidateStatus: 'pending',
        requireAtLeastOneSubjectWhenMapped: true,
      })
    );

    if (reg.alreadyRegistered) {
      return NextResponse.json(
        {
          success: false,
          error: `You have already applied for this exam. Application status: ${reg.candidate.candidate_status}.`,
        },
        { status: 409 }
      );
    }

    await Promise.all([
      dispatchExamNotification({
        website,
        student,
        exam,
        breakdown: reg.breakdown,
        invoiceNo: reg.payment?.invoice_no || null,
        titlePrefix: 'Exam Application Submitted',
      }),
      notifyAdminAllowed({
        websiteId: website.id,
        moduleSlugs: ['exam-attendance-list', 'exams', 'exam-admit-cards'],
        type: 'exam_application',
        title: `New Exam Application: ${exam.name}`,
        message: `${student.name || session.name || 'Student'} applied for "${exam.name}" (${reg.subjects.length} subject(s)).`,
        link: '/admin-panel/exam-admit-cards',
        referenceType: 'exam_candidate',
        referenceId: reg.candidate?.id,
      }).catch(() => {}),
      invalidateExamsCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Exam application submitted successfully!',
      candidate: reg.candidate,
      payment: reg.payment,
      payments: reg.payment ? [reg.payment] : [],
      breakdown: reg.breakdown,
      subjects: reg.subjects,
    });
  } catch (error: any) {
    console.error('Error applying for exam:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to submit exam application.' },
      { status: error?.status || 500 }
    );
  }
}
