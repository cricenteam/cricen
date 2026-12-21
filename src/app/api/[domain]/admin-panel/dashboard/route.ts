import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getAdminSession } from 'src/lib/middleware/admin';
export const dynamic = 'force-dynamic';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const adminSession = await getAdminSession(request);
        if (!adminSession) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Admin authentication required.' }, { status: 401 });
        }
        const websiteId = website.id;
        const [studentsRes, teachersRes, adminRes, classesRes, admissionsRes, recentAdmRes, logsRes, incomeRes, withdrawRes, salaryRes, purchaseRes] = await Promise.allSettled([
            queryDb('SELECT COUNT(*) AS total FROM website_students WHERE website_id = $1', [websiteId]),
            queryDb('SELECT COUNT(*) AS total FROM website_teachers WHERE website_id = $1', [websiteId]),
            queryDb('SELECT COUNT(*) AS total FROM website_admins WHERE website_id = $1', [websiteId]),
            queryDb('SELECT COUNT(*) AS total FROM website_classes WHERE website_id = $1', [websiteId]),
            queryDb(`
        SELECT 
          COUNT(*) AS total,
          COUNT(*) FILTER (WHERE status IN ('unpaid', 'paid', 'pending', 'completed')) AS pending,
          COUNT(*) FILTER (WHERE status IN ('selected', 'enrolled', 'approved', 'admitted')) AS approved
        FROM website_admission_applicants 
        WHERE website_id = $1
      `, [websiteId]),
            queryDb(`
        SELECT id, applicant_name AS student_name, phone AS guardian_phone, status, created_at
        FROM website_admission_applicants
        WHERE website_id = $1
        ORDER BY created_at DESC
        LIMIT 5
      `, [websiteId]),
            queryDb(`
        SELECT l.id, COALESCE(s.email, s.name, 'Admin') AS user_email, 'admin' AS user_type,
               l.ip_address, l.created_at AS login_time, l.status
        FROM website_admin_login_activities l
        LEFT JOIN website_admins s ON s.id = l.admin_id
        WHERE l.website_id = $1
        ORDER BY l.created_at DESC
        LIMIT 5
      `, [websiteId]),
            queryDb(`
        SELECT COALESCE(SUM(COALESCE(gross_amount, amount)), 0)::numeric(14,2) AS total_income
        FROM website_payment_transactions
        WHERE website_id = $1 AND status IN ('completed', 'successful')
      `, [websiteId]),
            queryDb(`
        SELECT COALESCE(SUM(amount), 0)::numeric(14,2) AS total_withdrawn
        FROM website_balance_withdraws
        WHERE website_id = $1 AND status = 'processed'
      `, [websiteId]),
            queryDb(`
        SELECT (
          COALESCE((SELECT SUM(amount_paid) FROM website_teacher_salary_payments WHERE website_id = $1 AND payment_status = 'paid'), 0) +
          COALESCE((SELECT SUM(amount_paid) FROM website_officer_salary_payments WHERE website_id = $1 AND payment_status = 'paid'), 0)
        )::numeric(14,2) AS total_salaries
      `, [websiteId]),
            queryDb(`
        SELECT COALESCE(SUM(paid_amount), 0)::numeric(14,2) AS total_purchases
        FROM website_purchase_expenses
        WHERE website_id = $1
      `, [websiteId]),
        ]);
        const totalStudents = studentsRes.status === 'fulfilled' ? parseInt(studentsRes.value.rows[0]?.total || 0, 10) : 0;
        const totalTeachers = teachersRes.status === 'fulfilled' ? parseInt(teachersRes.value.rows[0]?.total || 0, 10) : 0;
        const totalAdmin = adminRes.status === 'fulfilled' ? parseInt(adminRes.value.rows[0]?.total || 0, 10) : 0;
        const totalClasses = classesRes.status === 'fulfilled' ? parseInt(classesRes.value.rows[0]?.total || 0, 10) : 0;
        const admData = admissionsRes.status === 'fulfilled' ? admissionsRes.value.rows[0] : null;
        const admissions = {
            total: parseInt(admData?.total || 0, 10),
            pending: parseInt(admData?.pending || 0, 10),
            approved: parseInt(admData?.approved || 0, 10),
        };
        const recentAdmissions = recentAdmRes.status === 'fulfilled' ? recentAdmRes.value.rows : [];
        const loginLogs = logsRes.status === 'fulfilled' ? logsRes.value.rows : [];
        const totalIncome = incomeRes.status === 'fulfilled' ? Number(incomeRes.value.rows[0]?.total_income || 0) : 0;
        const totalWithdrawn = withdrawRes.status === 'fulfilled' ? Number(withdrawRes.value.rows[0]?.total_withdrawn || 0) : 0;
        const totalSalaries = salaryRes.status === 'fulfilled' ? Number(salaryRes.value.rows[0]?.total_salaries || 0) : 0;
        const totalPurchases = purchaseRes.status === 'fulfilled' ? Number(purchaseRes.value.rows[0]?.total_purchases || 0) : 0;
        const totalExpenses = Number((totalWithdrawn + totalSalaries + totalPurchases).toFixed(2));
        const netBalance = Number((totalIncome - totalExpenses).toFixed(2));
        const stats = {
            totalStudents,
            totalTeachers,
            totalAdmin,
            totalClasses,
            admissions,
            finance: {
                totalIncome,
                totalExpenses,
                netBalance,
            },
            recentAdmissions,
            loginLogs,
        };
        return NextResponse.json({
            success: true,
            stats,
            payload: { stats },
            paylod: { stats },
        });
    }
    catch (error: any) {
        console.error('Error fetching admin dashboard statistics:', error);
        return NextResponse.json({ success: false, error: 'Internal server error fetching dashboard.' }, { status: 500 });
    }
}
