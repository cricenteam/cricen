import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { syncAutoEducationFees } from 'src/lib/fees/educationFeeEngine';
import { generateHostelRecurringBills } from 'src/lib/hostels/hostelEngine';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        await Promise.all([
            syncAutoEducationFees(website.id).catch(() => {}),
            generateHostelRecurringBills({ websiteId: website.id }).catch(() => {}),
        ]);
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no,
              s.department_id, s.session_id, s.semester_id, s.class_id, s.section_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.number, i.phone, i.data->>'number') AS number,
              c.name AS class_name, sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [session.id, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        const [eduFeesRes, examPaymentsRes, hostelPaymentsRes] = await Promise.all([
            queryDb(`SELECT p.id,
              p.website_id,
              p.education_fee_id,
              p.student_id,
              p.class_id,
              p.section_id,
              p.invoice_no,
              p.title,
              p.fee_type,
              p.month_name,
              p.amount,
              p.fine_amount,
              p.paid_amount,
              p.due_date,
              p.apply_from,
              p.last_day,
              p.payment_status AS status,
              p.payment_method,
              p.transaction_id,
              p.paid_date,
              p.created_at,
              'Education Fee' AS type,
              c.name AS class_name
       FROM website_education_fee_payments p
       LEFT JOIN website_classes c ON c.id = p.class_id AND c.website_id = p.website_id
       WHERE p.student_id = $1 AND p.website_id = $2
       ORDER BY p.id DESC`, [student.id, website.id]),
            queryDb(`SELECT p.id,
              p.website_id,
              p.exam_id,
              p.fee_id,
              p.amount,
              p.paid_amount,
              p.fine_amount,
              p.payment_status AS status,
              p.payment_method,
              p.transaction_id,
              p.paid_date,
              p.invoice_no,
              p.created_at,
              COALESCE(f.due_date, e.start_date, p.created_at::date) AS due_date,
              CONCAT(e.name, ' - ', COALESCE(f.fee_title, 'Exam Registration Fee')) AS title,
              'exam' AS fee_type,
              e.name AS exam_name,
              e.term AS exam_term,
              'Exam Fee' AS type
       FROM website_exam_fee_payments p
       LEFT JOIN website_exams e ON e.id = p.exam_id AND e.website_id = p.website_id
       LEFT JOIN website_exam_fees f ON f.id = p.fee_id AND f.website_id = p.website_id
       WHERE p.student_id = $1 AND p.website_id = $2
       ORDER BY p.id DESC`, [student.id, website.id]),
            queryDb(`SELECT p.id,
              p.website_id,
              p.hostel_id,
              p.fee_category,
              p.billing_cycle,
              p.invoice_no,
              p.title,
              p.month_name,
              p.amount,
              p.fine_amount,
              p.paid_amount,
              p.due_date,
              p.apply_from,
              p.last_day,
              p.payment_status AS status,
              p.payment_method,
              p.transaction_id,
              p.paid_date,
              p.created_at,
              h.name AS hostel_name
       FROM website_hostel_fee_payments p
       LEFT JOIN website_hostels h ON h.id = p.hostel_id AND h.website_id = p.website_id
       WHERE p.student_id = $1 AND p.website_id = $2
       ORDER BY p.id DESC`, [student.id, website.id])
        ]);
        const allFees = [
            ...eduFeesRes.rows.map((item: any) => ({
                id: item.id,
                payment_id: item.id,
                title: item.title,
                fee_type: item.fee_type,
                month_name: item.month_name,
                amount: parseFloat(item.amount),
                fine_amount: parseFloat(item.fine_amount || 0),
                paid_amount: parseFloat(item.paid_amount || 0),
                status: item.status,
                due_date: item.due_date,
                invoice_no: item.invoice_no,
                transaction_id: item.transaction_id,
                payment_method: item.payment_method,
                paid_date: item.paid_date,
                created_at: item.created_at,
                class_name: item.class_name,
                type: 'Education Fee',
                can_pay_online: item.status === 'unpaid' || item.status === 'partially_paid' || item.status === 'failed',
            })),
            ...examPaymentsRes.rows.map((item: any) => ({
                id: `exam-${item.id}`,
                payment_id: item.id,
                title: item.title,
                fee_type: item.fee_type,
                month_name: item.exam_term,
                amount: parseFloat(item.amount),
                fine_amount: parseFloat(item.fine_amount || 0),
                paid_amount: parseFloat(item.paid_amount || 0),
                status: item.status,
                due_date: item.due_date,
                invoice_no: item.invoice_no,
                transaction_id: item.transaction_id,
                payment_method: item.payment_method,
                paid_date: item.paid_date,
                created_at: item.created_at,
                exam_name: item.exam_name,
                exam_term: item.exam_term,
                type: 'Exam Fee',
                can_pay_online: item.status === 'pending' || item.status === 'unpaid' || item.status === 'partially_paid' || item.status === 'failed',
            })),
            ...hostelPaymentsRes.rows.map((item: any) => ({
                id: `hostel-${item.id}`,
                payment_id: item.id,
                title: item.title,
                fee_type: 'hostel',
                fee_category: item.fee_category || 'recurring',
                month_name: item.month_name,
                amount: parseFloat(item.amount),
                fine_amount: parseFloat(item.fine_amount || 0),
                paid_amount: parseFloat(item.paid_amount || 0),
                status: item.status,
                due_date: item.due_date,
                invoice_no: item.invoice_no,
                transaction_id: item.transaction_id,
                payment_method: item.payment_method,
                paid_date: item.paid_date,
                created_at: item.created_at,
                hostel_id: item.hostel_id,
                hostel_name: item.hostel_name,
                type: item.fee_category === 'admission_fee' ? 'Hostel Admission Fee' : 'Hostel Fee',
                can_pay_online: item.status === 'unpaid' || item.status === 'partially_paid' || item.status === 'failed',
            })),
        ];
        const totalOutstanding = allFees
            .filter((f: any) => f.status !== 'paid' && f.status !== 'waived')
            .reduce((sum: any, f: any) => sum + (f.amount + f.fine_amount - f.paid_amount), 0);
        const totalPaid = allFees
            .reduce((sum: any, f: any) => sum + f.paid_amount, 0);
        const stats = {
            totalOutstanding,
            totalPaid,
            unpaidCount: allFees.filter((f: any) => f.status !== 'paid' && f.status !== 'waived').length,
            paidCount: allFees.filter((f: any) => f.status === 'paid').length,
        };
        let assignedGateways: any[] = [];
        let gatewaysByPurpose: Record<string, any[]> = {
            education_fees: [],
            exam_fees: [],
            hostel_fees: [],
            course_fees: [],
        };
        try {
            const scopeOpts = {
                isStudentPortal: true,
                departmentId: student.department_id || null,
                classId: student.class_id || null,
                sessionId: student.session_id || null,
                semesterId: student.semester_id || null,
                sectionId: student.section_id || null,
            };
            const [eduGw, examGw, hostelGw, crsGw] = await Promise.all([
                fetchAssignedGatewaysForPurpose(website.id, 'education_fees', scopeOpts),
                fetchAssignedGatewaysForPurpose(website.id, 'exam_fees', scopeOpts),
                fetchAssignedGatewaysForPurpose(website.id, 'hostel_fees', scopeOpts),
                fetchAssignedGatewaysForPurpose(website.id, 'course_fees', scopeOpts),
            ]);
            gatewaysByPurpose = {
                education_fees: eduGw,
                exam_fees: examGw,
                hostel_fees: hostelGw,
                course_fees: crsGw,
            };
            const merged = new Map<any, any>();
            for (const g of [...eduGw, ...examGw, ...hostelGw, ...crsGw]) {
                const key = g.gateway_account_id || g.id;
                if (key && !merged.has(key)) merged.set(key, g);
            }
            assignedGateways = Array.from(merged.values());
        }
        catch (gwErr: any) {
            console.warn('Error resolving assigned gateways for student fees:', gwErr?.message);
        }
        return NextResponse.json({
            success: true,
            currency: website.currency || 'BDT',
            assigned_gateways: assignedGateways,
            gateways_by_purpose: gatewaysByPurpose,
            paylod: {
                fees: allFees,
                fines: [],
                currency: website.currency || 'BDT',
                assigned_gateways: assignedGateways,
                gateways_by_purpose: gatewaysByPurpose,
                student: {
                    id: student.id,
                    name: student.name,
                    registration_no: student.registration_no,
                    roll_no: student.roll_no,
                    class_name: student.class_name,
                    section_name: student.section_name,
                },
                stats,
            },
            fees: allFees,
            fines: [],
            stats,
        });
    }
    catch (error: any) {
        console.error('Error fetching student fees:', error);
        return NextResponse.json({ success: false, error: 'Failed to fetch student fees.' }, { status: 500 });
    }
}
