import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getAdminSession, hasAdminModulePermission } from 'src/lib/middleware/admin';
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
        const adminWebsiteId = adminSession?.website_id || adminSession?.websiteId || adminSession?.admin?.website_id || adminSession?.admin?.websiteId;
        if (adminWebsiteId && String(adminWebsiteId) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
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
        const [eventsRes, examsRes, admissionsCalRes, noticesRes] = await Promise.allSettled([
            queryDb(
                `SELECT id, title, event_date, location FROM website_events WHERE website_id = $1 AND is_active = TRUE ORDER BY event_date DESC LIMIT 25`,
                [websiteId]
            ),
            queryDb(
                `SELECT id, name, term, start_date FROM website_exams WHERE website_id = $1 AND start_date IS NOT NULL ORDER BY start_date DESC LIMIT 20`,
                [websiteId]
            ),
            queryDb(
                `SELECT id, title, application_deadline, exam_date, result_date FROM website_admissions WHERE website_id = $1 ORDER BY id DESC LIMIT 12`,
                [websiteId]
            ),
            queryDb(
                `SELECT id, title, published_date FROM website_notices WHERE website_id = $1 AND is_active = TRUE ORDER BY published_date DESC LIMIT 15`,
                [websiteId]
            ),
        ]);

        const calendarEvents: any[] = [];
        if (eventsRes.status === 'fulfilled') {
            for (const ev of eventsRes.value.rows || []) {
                if (ev.event_date) {
                    calendarEvents.push({
                        id: `ev-${ev.id}`,
                        title: ev.title,
                        date: ev.event_date,
                        category: 'event',
                        badge: 'Event',
                        meta: ev.location || null,
                        href: '/admin-panel/events',
                    });
                }
            }
        }
        if (examsRes.status === 'fulfilled') {
            for (const ex of examsRes.value.rows || []) {
                if (ex.start_date) {
                    calendarEvents.push({
                        id: `ex-${ex.id}`,
                        title: ex.name,
                        date: ex.start_date,
                        category: 'exam',
                        badge: ex.term || 'Exam',
                        href: '/admin-panel/exams',
                    });
                }
            }
        }
        if (admissionsCalRes.status === 'fulfilled') {
            for (const adm of admissionsCalRes.value.rows || []) {
                if (adm.application_deadline) {
                    calendarEvents.push({
                        id: `adm-${adm.id}`,
                        title: `${adm.title} (Deadline)`,
                        date: adm.application_deadline,
                        category: 'admission',
                        badge: 'Admission',
                        href: '/admin-panel/admission-circulars',
                    });
                }
            }
        }
        if (noticesRes.status === 'fulfilled') {
            for (const n of noticesRes.value.rows || []) {
                if (n.published_date) {
                    calendarEvents.push({
                        id: `not-${n.id}`,
                        title: n.title,
                        date: n.published_date,
                        category: 'notice',
                        badge: 'Notice',
                        href: '/admin-panel/notices',
                    });
                }
            }
        }

        const instituteInfo = {
            name: website.name || 'Institution',
            domain: website.custom_domain || website.subdomain || website.slug || '',
            institution_type: website.institution_type || 'Educational Institution',
            eiin: website.eiin_number || null,
            email: website.contact_email || null,
            phone: website.contact_phone || null,
            address: website.address || null,
            currency: website.currency || 'BDT',
        };

        const canViewFinance = hasAdminModulePermission(adminSession, ['fees', 'transactions', 'accounting', 'finance-funds'], 'view');
        const canViewAdmissions = hasAdminModulePermission(adminSession, ['admissions', 'admission-applicants', 'admission-circulars'], 'view');
        const stats = {
            totalStudents,
            totalTeachers,
            totalAdmin,
            totalClasses,
            admissions: canViewAdmissions ? admissions : null,
            finance: canViewFinance ? {
                totalIncome,
                totalExpenses,
                netBalance,
            } : null,
            recentAdmissions: canViewAdmissions ? recentAdmissions : [],
            loginLogs,
            instituteInfo,
            calendarEvents,
        };
        return NextResponse.json({
            success: true,
            stats,
            instituteInfo,
            calendarEvents,
            payload: { stats, instituteInfo, calendarEvents },
            paylod: { stats, instituteInfo, calendarEvents },
        });
    }
    catch (error: any) {
        console.error('Error fetching admin dashboard statistics:', error);
        return NextResponse.json({ success: false, error: 'Internal server error fetching dashboard.' }, { status: 500 });
    }
}
