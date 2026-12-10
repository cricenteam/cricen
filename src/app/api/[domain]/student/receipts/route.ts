import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no, s.department_id, s.class_id, s.section_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.number, i.phone, i.data->>'number') AS number,
              d.name AS department_name,
              c.name AS class_name, sec.name AS section_name
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_departments d ON d.id = s.department_id AND d.website_id = s.website_id
       LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [session.id, website.id]);
        if (studentRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        const student = studentRes.rows[0];
        let receipts: any[] = [];
        try {
            const [eduRes, examRes, hallRes] = await Promise.all([
                queryDb(`SELECT p.id,
                    p.invoice_no AS receipt_no,
                    COALESCE(p.title, p.fee_type, 'Tuition Fee') AS title,
                    COALESCE(p.fee_type, 'education_fees') AS fee_type,
                    p.month_name AS fee_month,
                    p.amount AS total_amount,
                    p.paid_amount,
                    GREATEST(COALESCE(p.amount, 0) + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0), 0) AS due_balance,
                    p.payment_status AS status,
                    p.payment_method,
                    p.transaction_id,
                    COALESCE(p.paid_date, p.created_at) AS payment_date,
                    p.created_at
                 FROM website_education_fee_payments p
                 WHERE p.student_id = $1 AND p.website_id = $2 AND (LOWER(p.payment_status) = 'paid' OR p.paid_amount > 0)
                 ORDER BY p.id DESC`, [student.id, website.id]).catch(() => ({ rows: [] })),
                queryDb(`SELECT p.id,
                    p.invoice_no AS receipt_no,
                    COALESCE(e.name, 'Examination Fee') AS title,
                    'exam_fees' AS fee_type,
                    e.term AS fee_month,
                    p.amount AS total_amount,
                    p.paid_amount,
                    GREATEST(COALESCE(p.amount, 0) + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0), 0) AS due_balance,
                    p.payment_status AS status,
                    p.payment_method,
                    p.transaction_id,
                    COALESCE(p.paid_date, p.created_at) AS payment_date,
                    p.created_at
                 FROM website_exam_fee_payments p
                 LEFT JOIN website_exams e ON e.id = p.exam_id
                 WHERE p.student_id = $1 AND p.website_id = $2 AND (LOWER(p.payment_status) = 'paid' OR p.paid_amount > 0)
                 ORDER BY p.id DESC`, [student.id, website.id]).catch(() => ({ rows: [] })),
                queryDb(`SELECT p.id,
                    p.invoice_no AS receipt_no,
                    COALESCE(p.title, 'Residential Hall Fee') AS title,
                    'residential_fees' AS fee_type,
                    p.month_name AS fee_month,
                    p.amount AS total_amount,
                    p.paid_amount,
                    GREATEST(COALESCE(p.amount, 0) + COALESCE(p.fine_amount, 0) - COALESCE(p.paid_amount, 0), 0) AS due_balance,
                    p.payment_status AS status,
                    p.payment_method,
                    p.transaction_id,
                    COALESCE(p.paid_date, p.created_at) AS payment_date,
                    p.created_at
                 FROM website_hall_fee_payments p
                 WHERE p.student_id = $1 AND p.website_id = $2 AND (LOWER(p.payment_status) = 'paid' OR p.paid_amount > 0)
                 ORDER BY p.id DESC`, [student.id, website.id]).catch(() => ({ rows: [] })),
            ]);
            receipts = [...eduRes.rows, ...examRes.rows, ...hallRes.rows].sort(
                (a: any, b: any) => new Date(b.payment_date || b.created_at).getTime() - new Date(a.payment_date || a.created_at).getTime()
            );
        }
        catch (e: any) {
            console.warn('Error fetching student fee receipts:', e);
        }
        let template = null;
        try {
            const tplRes = await queryDb(`SELECT wt.id, wt.name,
                COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                wt.custom_puck_data, wt.custom_puck_back_data,
                COALESCE(wt.custom_html, st.html_content) AS html_content,
                COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                COALESCE(wt.custom_css, st.css_content) AS css_content,
                COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
         FROM website_payment_receipt_templates wt
         LEFT JOIN system_payment_receipt_templates st ON wt.system_template_id = st.id
         WHERE wt.website_id = $1 AND wt.is_default = TRUE
         LIMIT 1`, [website.id]);
            if (tplRes.rows.length > 0) {
                template = tplRes.rows[0];
            }
            if (!template) {
                const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                  dimension_width, dimension_height, dimension_unit
           FROM system_payment_receipt_templates
           WHERE is_active = TRUE
           ORDER BY is_system_default DESC, id ASC
           LIMIT 1`);
                if (sysTplRes.rows.length > 0) {
                    template = sysTplRes.rows[0];
                }
            }
        }
        catch (e: any) {
            console.warn('Error fetching payment receipt template:', e);
        }
        return NextResponse.json({
            success: true,
            student,
            receipts,
            template,
            institution: {
                name: website.name || 'Campus Academic Portal',
                slug: website.slug,
                address: website.address || 'Academic Campus',
                logo_url: website.logo_url || website.logo,
                phone: website.phone,
                email: website.email,
                domain: website.domain,
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching student receipts:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
