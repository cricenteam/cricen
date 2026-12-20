import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const res = await queryDb(
      `SELECT p.id,
              p.month,
              p.payment_status AS status,
              p.payment_method,
              p.payment_date,
              p.transaction_id,
              p.amount_paid,
              COALESCE(pr.basic_salary, t.salary, 0)::numeric AS basic,
              (COALESCE(pr.house_rent, 0) + COALESCE(pr.medical_allowance, 0) + COALESCE(pr.transport_allowance, 0) + COALESCE(pr.other_allowance, 0))::numeric AS allowance,
              COALESCE(pr.provident_fund, 0)::numeric AS deductions
       FROM website_teacher_salary_payments p
       JOIN website_teachers t ON t.id = p.teacher_id AND t.website_id = p.website_id
       LEFT JOIN website_teacher_salaries s ON s.id = p.salary_id AND s.website_id = p.website_id
       LEFT JOIN website_teacher_payrolls pr ON pr.id = s.payroll_id AND pr.website_id = p.website_id
       WHERE p.website_id = $1 AND p.teacher_id = $2
       ORDER BY p.id DESC`,
      [website.id, session.id]
    );

    const salaries = res.rows || [];
    return NextResponse.json({
      success: true,
      salaries,
      paylod: { salaries },
      payload: { salaries },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/salary:', error);
    return NextResponse.json({ success: false, error: 'Failed to load salary ledger.' }, { status: 500 });
  }
}
