import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { isStudentMatchingAcademicScope } from 'src/lib/exams/examHelpers';
import { notifyAdminAllowed } from 'src/lib/notifications/service';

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
    const body = await request.json();
    const { exam_id, academic_subject_ids, subject_ids } = body;
    if (!exam_id) {
      return NextResponse.json({ success: false, error: 'Examination ID is required.' }, { status: 400 });
    }

    const academicConfig = await getWebsiteAcademicConfig(website);
    const studentRes = await queryDb(
      `SELECT s.id, s.website_id, s.registration_no, s.roll_no,
              s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
              COALESCE(s.student_type, 'regular') AS student_type
       FROM website_students s
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`,
      [session.id, website.id]
    );
    if (studentRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
    }
    const student = studentRes.rows[0];

    const examRes = await queryDb(
      `SELECT e.*, c.name AS class_name
       FROM website_exams e
       LEFT JOIN website_classes c ON c.id = e.class_id
       WHERE e.id = $1 AND e.website_id = $2
       LIMIT 1`,
      [exam_id, website.id]
    );
    if (examRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
    }
    const exam = examRes.rows[0];

    const isIrregularOrRetakeExam = Boolean(exam.allow_irregular) || ['improvement', 'retake'].includes(exam.exam_type || '');
    const deptMatches = !academicConfig.use_department || !exam.department_id || String(exam.department_id) === String(student.department_id || '');
    const scopeMatched = isStudentMatchingAcademicScope(exam, student, academicConfig) || (isIrregularOrRetakeExam && deptMatches);

    if (!scopeMatched) {
      return NextResponse.json(
        {
          success: false,
          error: `You cannot apply for this exam. It belongs to a different academic scope.`,
        },
        { status: 403 }
      );
    }
    if (exam.status === 'cancelled') {
      return NextResponse.json({ success: false, error: 'This examination has been cancelled.' }, { status: 400 });
    }
    const today = new Date().toISOString().split('T')[0];
    if (exam.application_end_date && today > exam.application_end_date.toISOString?.()?.split('T')[0]) {
      return NextResponse.json(
        { success: false, error: 'The application deadline for this examination has passed.' },
        { status: 400 }
      );
    }

    const existingCand = await queryDb(
      `SELECT id, candidate_status FROM website_exam_candidates
       WHERE website_id = $1 AND exam_id = $2 AND student_id = $3`,
      [website.id, exam.id, student.id]
    );
    if (existingCand.rows.length > 0) {
      return NextResponse.json(
        {
          success: false,
          error: `You have already applied for this exam. Application status: ${existingCand.rows[0].candidate_status}.`,
        },
        { status: 409 }
      );
    }

    const mappedSubjectsRes = await queryDb(
      `SELECT id, academic_subject_id, subject_id
       FROM website_exam_subjects
       WHERE website_id = $1 AND exam_id = $2`,
      [website.id, exam.id]
    );
    const mappedSubjects = mappedSubjectsRes.rows || [];
    const requestedIds = Array.isArray(academic_subject_ids)
      ? academic_subject_ids.map((n: any) => Number(n)).filter(Boolean)
      : Array.isArray(subject_ids)
        ? subject_ids.map((n: any) => Number(n)).filter(Boolean)
        : [];

    let chosenSubjects = mappedSubjects;
    if (mappedSubjects.length > 0) {
      if (requestedIds.length > 0) {
        chosenSubjects = mappedSubjects.filter(
          (m: any) => requestedIds.includes(Number(m.academic_subject_id)) || requestedIds.includes(Number(m.subject_id))
        );
      } else if (isIrregularOrRetakeExam) {
        return NextResponse.json(
          { success: false, error: 'Please select at least one subject for this improvement/retake examination.' },
          { status: 400 }
        );
      }
      if (chosenSubjects.length === 0) {
        return NextResponse.json(
          { success: false, error: 'No valid exam subjects were selected.' },
          { status: 400 }
        );
      }
    }

    const feesRes = await queryDb(
      `SELECT id, fee_title, amount, per_subject_amount, fee_kind, exam_type
       FROM website_exam_fees
       WHERE website_id = $1 AND exam_id = $2 AND status = 'active'`,
      [website.id, exam.id]
    );
    const effectiveExamType = exam.exam_type || 'regular';
    const typeMatchedFees = (feesRes.rows || []).filter(
      (f: any) => !f.exam_type || f.exam_type === 'all' || f.exam_type === effectiveExamType
    );
    const activeFees = typeMatchedFees.length > 0 ? typeMatchedFees : feesRes.rows || [];
    const subjectCount = chosenSubjects.length;

    let totalComputedFee = 0;
    const ruleBreakdowns = activeFees.map((fee: any) => {
      const kind = fee.fee_kind || 'base';
      const baseAmt = kind === 'per_subject' ? 0 : Number(fee.amount || 0);
      const perSubAmt =
        kind === 'per_subject'
          ? Number(fee.per_subject_amount || fee.amount || 0)
          : kind === 'combined'
            ? Number(fee.per_subject_amount || 0)
            : 0;
      const lineTotal = Number((baseAmt + perSubAmt * subjectCount).toFixed(2));
      totalComputedFee = Number((totalComputedFee + lineTotal).toFixed(2));
      return {
        fee_id: fee.id,
        fee_title: fee.fee_title,
        fee_kind: kind,
        base_amount: baseAmt,
        per_subject_amount: perSubAmt,
        subject_count: subjectCount,
        total: lineTotal,
      };
    });

    const candInsert = await queryDb(
      `INSERT INTO website_exam_candidates (
        website_id, exam_id, student_id,
        roll_no, registration_no, candidate_status, applied_date,
        exam_type, is_irregular, target_session_id, target_class_id, target_semester_id, fee_breakdown
      ) VALUES ($1, $2, $3, $4, $5, 'pending', CURRENT_TIMESTAMP, $6, $7, $8, $9, $10, $11)
      RETURNING *`,
      [
        website.id,
        exam.id,
        student.id,
        student.roll_no,
        student.registration_no,
        effectiveExamType,
        Boolean(student.student_type === 'irregular' || effectiveExamType !== 'regular'),
        exam.session_id || student.session_id || null,
        exam.class_id || student.class_id || null,
        exam.semester_id || student.semester_id || null,
        JSON.stringify({ rules: ruleBreakdowns, total_fee: totalComputedFee, subject_count: subjectCount }),
      ]
    );
    const candidate = candInsert.rows[0];

    const perSubjectFeeShare = subjectCount > 0
      ? Number((ruleBreakdowns.reduce((s: number, r: any) => s + Number(r.per_subject_amount || 0), 0)).toFixed(2))
      : 0;
    for (const sub of chosenSubjects) {
      await queryDb(
        `INSERT INTO website_exam_candidate_subjects (
          website_id, exam_id, candidate_id, student_id, academic_subject_id, subject_id, subject_fee
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)
        ON CONFLICT (website_id, candidate_id, academic_subject_id) DO NOTHING`,
        [website.id, exam.id, candidate.id, student.id, sub.academic_subject_id, sub.subject_id, perSubjectFeeShare]
      );
    }

    const createdPayments: any[] = [];
    if (ruleBreakdowns.length > 0) {
      for (const item of ruleBreakdowns) {
        const invoiceNo = `INV-EXM-${exam.id}-${student.id}-${item.fee_id}-${Date.now().toString().slice(-4)}`;
        const payStatus = item.total <= 0 ? 'paid' : 'pending';
        const payRes = await queryDb(
          `INSERT INTO website_exam_fee_payments (
            website_id, exam_id, fee_id, student_id, candidate_id,
            amount, paid_amount, payment_status, invoice_no, notes
          ) VALUES ($1, $2, $3, $4, $5, $6, 0.00, $7, $8, $9)
          RETURNING *`,
          [
            website.id,
            exam.id,
            item.fee_id,
            student.id,
            candidate.id,
            item.total,
            payStatus,
            invoiceNo,
            `${item.fee_title} (${item.fee_kind}${item.per_subject_amount > 0 ? `: Base ৳${item.base_amount} + ${item.subject_count}×৳${item.per_subject_amount}` : ''})`,
          ]
        );
        createdPayments.push(payRes.rows[0]);
      }
    } else {
      const invoiceNo = `INV-EXM-${exam.id}-${student.id}-${Date.now().toString().slice(-4)}`;
      const payRes = await queryDb(
        `INSERT INTO website_exam_fee_payments (
          website_id, exam_id, fee_id, student_id, candidate_id,
          amount, paid_amount, payment_status, invoice_no, notes
        ) VALUES ($1, $2, NULL, $3, $4, 0.00, 0.00, 'paid', $5, $6)
        RETURNING *`,
        [
          website.id,
          exam.id,
          student.id,
          candidate.id,
          invoiceNo,
          `Zero-fee Registration for ${exam.name}`,
        ]
      );
      createdPayments.push(payRes.rows[0]);
    }

    await notifyAdminAllowed({
      websiteId: website.id,
      moduleSlugs: ['exam-attendance-list', 'exams', 'exam-admit-cards'],
      type: 'exam_application',
      title: `New Exam Application: ${exam.name}`,
      message: `${session.name || 'Student'} applied for "${exam.name}".`,
      link: '/admin-panel/exam-admit-cards',
      referenceType: 'exam_candidate',
      referenceId: candidate?.id,
    });

    return NextResponse.json({
      success: true,
      message: 'Exam application submitted successfully!',
      candidate,
      payments: createdPayments,
    });
  } catch (error: any) {
    console.error('Error applying for exam:', error);
    return NextResponse.json({ success: false, error: 'Failed to submit exam application.' }, { status: 500 });
  }
}
