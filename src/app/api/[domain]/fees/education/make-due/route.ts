import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyEducationFeeAccess } from 'src/lib/middleware/education_fee_auth';
import {
  applyEducationFeeRuleToStudents,
  findStudentsByAcademicScope,
  getBillingCycleLabel,
  parseNullableScopeId,
  syncAutoEducationFees,
  toIsoDateOnly,
} from 'src/lib/fees/educationFeeEngine';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);

    const departmentId = parseNullableScopeId(searchParams.get('department_id'));
    const classId = parseNullableScopeId(searchParams.get('class_id'));
    const sectionId = parseNullableScopeId(searchParams.get('section_id'));
    const sessionId = parseNullableScopeId(searchParams.get('session_id'));
    const semesterId = parseNullableScopeId(searchParams.get('semester_id'));
    const feeId = parseNullableScopeId(searchParams.get('education_fee_id'));
    const monthName = (searchParams.get('month_name') || '').trim();

    const matchedStudents = await findStudentsByAcademicScope(website.id, {
      department_id: departmentId,
      class_id: classId,
      section_id: sectionId,
      session_id: sessionId,
      semester_id: semesterId,
    });

    const totalStudents = matchedStudents.length;
    let existingDuesCount = 0;

    if (feeId && monthName && totalStudents > 0) {
      const studentIds = matchedStudents.map((s: any) => s.id);
      const existingCheck = await queryDb(
        `SELECT COUNT(*)::int AS count
         FROM website_education_fee_payments
         WHERE website_id = $1
           AND education_fee_id = $2
           AND month_name = $3
           AND student_id = ANY($4::bigint[])`,
        [website.id, feeId, monthName, studentIds]
      );
      existingDuesCount = existingCheck.rows[0]?.count || 0;
    }

    return NextResponse.json({
      success: true,
      totalStudents,
      existingDuesCount,
      eligibleStudentsCount: Math.max(0, totalStudents - existingDuesCount),
      sampleStudents: matchedStudents.slice(0, 12),
    });
  } catch (error: any) {
    console.error('Error previewing fee dues:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to preview student fee dues.' },
      { status: 500 }
    );
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, actor } = auth;
    const body = await request.json().catch(() => ({}));

    if (body.action === 'run_auto_apply') {
      const syncResult = await syncAutoEducationFees(website.id, {
        force: true,
        actorName: actor?.name || 'Staff Manual Sync',
      });
      return NextResponse.json({
        success: true,
        message: `Processed ${syncResult.rulesProcessed} automatic fee rule(s): created ${syncResult.createdCount} invoice(s), skipped ${syncResult.skippedCount} existing.`,
        ...syncResult,
      });
    }

    const {
      education_fee_id,
      department_id,
      class_id,
      section_id,
      session_id,
      semester_id,
      month_name,
      apply_from,
      last_day,
      due_date,
      custom_amount,
      fine_amount = 0,
      notes = '',
    } = body;

    if (!education_fee_id) {
      return NextResponse.json({ success: false, error: 'Configured education fee structure is required.' }, { status: 400 });
    }

    const feeRes = await queryDb(
      `SELECT f.*, ft.code AS fee_type_code, s.name AS session_name, sem.name AS semester_name
       FROM website_education_fees f
       LEFT JOIN website_education_fee_types ft ON ft.id = f.fee_type_id AND ft.website_id = f.website_id
       LEFT JOIN website_sessions s ON s.id = f.session_id AND s.website_id = f.website_id
       LEFT JOIN website_semesters sem ON sem.id = f.semester_id AND sem.website_id = f.website_id
       WHERE f.id = $1 AND f.website_id = $2`,
      [education_fee_id, website.id]
    );
    if (feeRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Education fee structure not found.' }, { status: 404 });
    }
    const feeConfig = feeRes.rows[0];

    const overrideScope = {
      department_id: department_id !== undefined ? parseNullableScopeId(department_id) : undefined,
      class_id: class_id !== undefined ? parseNullableScopeId(class_id) : undefined,
      section_id: section_id !== undefined ? parseNullableScopeId(section_id) : undefined,
      session_id: session_id !== undefined ? parseNullableScopeId(session_id) : undefined,
      semester_id: semester_id !== undefined ? parseNullableScopeId(semester_id) : undefined,
    };

    const effectiveCycle = month_name && String(month_name).trim()
      ? String(month_name).trim()
      : getBillingCycleLabel(feeConfig);

    const effectiveApplyFrom = toIsoDateOnly(apply_from) || toIsoDateOnly(feeConfig.apply_from);
    const effectiveLastDay = toIsoDateOnly(last_day) || toIsoDateOnly(due_date) || toIsoDateOnly(feeConfig.last_day);

    if (effectiveApplyFrom && effectiveLastDay && effectiveLastDay < effectiveApplyFrom) {
      return NextResponse.json(
        { success: false, error: 'Last Day cannot be earlier than Apply From date.' },
        { status: 400 }
      );
    }

    const result = await applyEducationFeeRuleToStudents({
      websiteId: website.id,
      rule: feeConfig,
      monthName: effectiveCycle,
      applyFrom: effectiveApplyFrom,
      lastDay: effectiveLastDay,
      customAmount: custom_amount,
      fineAmount: fine_amount,
      notes,
      actorName: actor?.name || 'Staff',
      overrideScope,
    });

    if (result.totalStudents === 0) {
      return NextResponse.json(
        { success: false, error: 'No students matched the selected academic scope.' },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Generated ${result.createdCount} student fee due(s) for "${result.cycleLabel}" (${result.skippedCount} already existed and were skipped).`,
      createdCount: result.createdCount,
      skippedCount: result.skippedCount,
      totalProcessed: result.totalStudents,
      cycleLabel: result.cycleLabel,
    });
  } catch (error: any) {
    console.error('Error batch generating fee dues:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to generate fee dues.' },
      { status: 500 }
    );
  }
}
