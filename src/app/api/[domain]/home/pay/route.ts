import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb, pool } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { fetchAssignedGatewaysForPurpose } from 'src/lib/database/paymentGateways';
import { checkRateLimit } from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

const PayLookupQuerySchema = z.object({
    identifier: z.string().trim().max(150).optional().default(''),
    type: z.enum(['all', 'admission', 'admission_fees', 'education', 'education_fees', 'exam', 'exam_fees', 'residential', 'residential_fees']).optional().default('all'),
});

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const ip =
            String(request.headers?.get?.('x-forwarded-for') || request.headers?.get?.('x-real-ip') || 'unknown')
                .split(',')[0]
                .trim() || 'unknown';
        const rl = await checkRateLimit(`website:${website.id}:rl:pay-lookup:${ip}`, 30, 300);
        if (!rl.allowed) {
            return NextResponse.json({ success: false, error: 'Too many fee lookup requests. Please wait a few minutes.' }, { status: 429 });
        }

        const { searchParams } = new URL(request.url);
        const parsedQuery = PayLookupQuerySchema.safeParse({
            identifier: (searchParams.get('identifier') || '').trim(),
            type: (searchParams.get('type') || 'all').toLowerCase(),
        });
        if (!parsedQuery.success) {
            return NextResponse.json({ success: false, error: 'Invalid query parameters.' }, { status: 400 });
        }
        const { identifier, type } = parsedQuery.data;
        const [eduGateways, examGateways, admGateways, resGateways] = await Promise.all([
            fetchAssignedGatewaysForPurpose(website.id, 'education_fees'),
            fetchAssignedGatewaysForPurpose(website.id, 'exam_fees'),
            fetchAssignedGatewaysForPurpose(website.id, 'admission_fees'),
            fetchAssignedGatewaysForPurpose(website.id, 'residential_fees')
        ]);
        const gatewaysByPurpose = {
            education_fees: eduGateways,
            exam_fees: examGateways,
            admission_fees: admGateways,
            residential_fees: resGateways
        };
        let sanitizedGateways;
        if (type === 'admission' || type === 'admission_fees') {
            sanitizedGateways = admGateways;
        }
        else if (type === 'education' || type === 'education_fees') {
            sanitizedGateways = eduGateways;
        }
        else if (type === 'exam' || type === 'exam_fees') {
            sanitizedGateways = examGateways;
        }
        else if (type === 'residential' || type === 'residential_fees') {
            sanitizedGateways = resGateways;
        }
        else {
            const seenCodes = new Set();
            sanitizedGateways = [];
            [...eduGateways, ...examGateways, ...admGateways, ...resGateways].forEach((gw: any) => {
                if (!seenCodes.has(gw.code)) {
                    seenCodes.add(gw.code);
                    sanitizedGateways.push(gw);
                }
            });
        }
        if (!identifier) {
            return NextResponse.json({
                success: true,
                message: 'Enter student roll, registration, or application tracking number to query dues.',
                available_gateways: sanitizedGateways,
                gateways_by_purpose: gatewaysByPurpose,
                portals: [
                    { name: 'Education Fees', path: '/pay/education-fees' },
                    { name: 'Examination Fees', path: '/pay/exam-fees' },
                    { name: 'Admission Fees', path: '/pay/admission-fees' },
                    { name: 'Residential Fees', path: '/pay/residential-fees' }
                ]
            });
        }
        const maskEmail = (email: any) => {
            if (!email || typeof email !== 'string')
                return null;
            const parts = email.split('@');
            if (parts.length !== 2)
                return '***@***';
            const name = parts[0];
            const host = parts[1];
            if (name.length <= 2)
                return `${name.charAt(0)}*@${host}`;
            return `${name.slice(0, 2)}****${name.slice(-1)}@${host}`;
        };
        const maskPhone = (phone: any) => {
            if (!phone || typeof phone !== 'string')
                return null;
            const clean = phone.trim();
            if (clean.length <= 4)
                return '****';
            return `${clean.slice(0, 3)}*****${clean.slice(-3)}`;
        };
        const studentRes = await queryDb(`
      SELECT s.id, s.registration_no, s.roll_no, i.student_unique_id,
             COALESCE(i.name, i.data->>'name', 'Student') AS name,
             COALESCE(i.email, i.data->>'email') AS raw_email,
             COALESCE(i.number, i.phone, i.data->>'phone', i.data->>'number') AS raw_phone,
             c.name AS class_name, c.id AS class_id
      FROM website_students s
      LEFT JOIN website_student_info i ON i.student_id = s.id
      LEFT JOIN website_classes c ON c.id = s.class_id
      WHERE s.website_id = $1
        AND (
          i.student_unique_id = $2 OR
          s.roll_no = $2 OR
          s.registration_no = $2 OR
          i.email = $2 OR
          i.data->>'email' = $2 OR
          i.number = $2 OR
          i.phone = $2 OR
          i.data->>'phone' = $2 OR
          i.data->>'number' = $2
        )
      LIMIT 1
    `, [website.id, identifier]);
        let student = null;
        if (studentRes.rows.length > 0) {
            const row = studentRes.rows[0];
            student = {
                id: row.id,
                name: row.name,
                student_unique_id: row.student_unique_id,
                roll_no: row.roll_no,
                registration_no: row.registration_no,
                class_name: row.class_name,
                masked_email: maskEmail(row.raw_email),
                masked_phone: maskPhone(row.raw_phone)
            };
        }
        let applicant = null;
        if (!student || type === 'admission' || type === 'all') {
            const appRes = await queryDb(`
        SELECT a.id, a.application_no, a.applicant_name, a.email, a.phone,
               a.status, a.admission_id, adm.title AS circular_title,
               COALESCE(af.amount, 0) AS fee_amount,
               COALESCE(af.currency, 'BDT') AS fee_currency
        FROM website_admission_applicants a
        LEFT JOIN website_admissions adm ON adm.id = a.admission_id
        LEFT JOIN website_admission_fees af ON af.admission_id = adm.id AND af.website_id = a.website_id AND af.status = 'active'
        WHERE a.website_id = $1
          AND (
            a.application_no = $2 OR
            a.phone = $2 OR
            a.email = $2 OR
            CAST(a.id AS TEXT) = $2
          )
        ORDER BY a.id DESC LIMIT 1
      `, [website.id, identifier]);
            if (appRes.rows.length > 0) {
                const row = appRes.rows[0];
                applicant = {
                    id: row.id,
                    application_no: row.application_no,
                    applicant_name: row.applicant_name,
                    circular_title: row.circular_title,
                    status: row.status,
                    masked_email: maskEmail(row.email),
                    masked_phone: maskPhone(row.phone)
                };
            }
        }
        if (!student && !applicant) {
            return NextResponse.json({
                success: false,
                error: `No student or admission applicant found matching "${identifier}".`,
                available_gateways: sanitizedGateways
            }, { status: 404 });
        }
        const dues: any = { education: [], exam: [], admission: [], residential: [] };
        if (student && (type === 'all' || type === 'education')) {
            const eduRes = await queryDb(`
        SELECT id, invoice_no, title, month_name, amount, fine_amount, paid_amount,
               currency, due_date, payment_status,
               (amount + fine_amount - paid_amount) AS net_due
        FROM website_education_fee_payments
        WHERE website_id = $1 AND student_id = $2
          AND payment_status IN ('unpaid', 'partially_paid')
        ORDER BY id ASC
      `, [website.id, student.id]);
            dues.education = eduRes.rows.map((r: any) => ({
                ...r,
                category: 'education_fees',
                category_label: 'Education & Tuition Fee',
                amount: parseFloat(r.amount),
                fine_amount: parseFloat(r.fine_amount || 0),
                paid_amount: parseFloat(r.paid_amount || 0),
                net_due: parseFloat(r.net_due),
                assigned_gateways: eduGateways
            }));
        }
        if (student && (type === 'all' || type === 'exam')) {
            const examRes = await queryDb(`
        SELECT p.id, p.invoice_no, COALESCE(f.fee_title, p.notes, 'Examination Fee') AS title, p.amount, p.currency, p.payment_status,
               e.name AS exam_name, p.amount AS net_due
        FROM website_exam_fee_payments p
        LEFT JOIN website_exams e ON e.id = p.exam_id
        LEFT JOIN website_exam_fees f ON f.id = p.fee_id
        WHERE p.website_id = $1 AND p.student_id = $2
          AND p.payment_status IN ('pending', 'unpaid')
        ORDER BY p.id ASC
      `, [website.id, student.id]);
            dues.exam = examRes.rows.map((r: any) => ({
                ...r,
                category: 'exam_fees',
                category_label: 'Examination Fee',
                amount: parseFloat(r.amount),
                net_due: parseFloat(r.net_due),
                assigned_gateways: examGateways
            }));
        }
        if (applicant && (type === 'all' || type === 'admission')) {
            const admFeeRes = await queryDb(`
        SELECT p.id, p.invoice_no, p.amount, p.currency, p.payment_status,
               a.application_no, a.applicant_name,
               COALESCE(c.title, 'Admission Application Fee') AS title,
               p.amount AS net_due
        FROM website_admission_fee_payments p
        JOIN website_admission_applicants a ON a.id = p.applicant_id
        LEFT JOIN website_admissions c ON c.id = p.admission_id
        WHERE p.website_id = $1 AND p.applicant_id = $2
          AND p.payment_status IN ('pending', 'unpaid')
        ORDER BY p.id ASC
      `, [website.id, applicant.id]);
            dues.admission = admFeeRes.rows.map((r: any) => ({
                ...r,
                category: 'admission_fees',
                category_label: 'Admission Application Fee',
                amount: parseFloat(r.amount),
                net_due: parseFloat(r.net_due),
                assigned_gateways: admGateways
            }));
        }
        if (student && (type === 'all' || type === 'residential')) {
            const resFeeRes = await queryDb(`
        SELECT p.id, p.invoice_no, p.title, p.month_name, p.amount, p.fine_amount,
               p.paid_amount, p.currency, p.due_date, p.payment_status,
               h.name AS hall_name, r.room_number, s.seat_number,
               (p.amount + p.fine_amount - p.paid_amount) AS net_due
        FROM website_hall_fee_payments p
        LEFT JOIN website_halls h ON h.id = p.hall_id
        LEFT JOIN website_hall_rooms r ON r.id = p.room_id
        LEFT JOIN website_hall_room_seats s ON s.id = p.seat_id
        WHERE p.website_id = $1 AND p.student_id = $2
          AND p.payment_status IN ('unpaid', 'partially_paid')
        ORDER BY p.id ASC
      `, [website.id, student.id]);
            let resDues = resFeeRes.rows.map((r: any) => ({
                ...r,
                category: 'residential_fees',
                category_label: 'Hall & Residential Fee',
                amount: parseFloat(r.amount),
                fine_amount: parseFloat(r.fine_amount || 0),
                paid_amount: parseFloat(r.paid_amount || 0),
                net_due: parseFloat(r.net_due),
                assigned_gateways: resGateways
            }));
            if (resDues.length === 0) {
                const allocRes = await queryDb(`
          SELECT a.id, a.fee_monthly, h.name AS hall_name, r.room_number, s.seat_number
          FROM website_hall_seat_allocations a
          JOIN website_halls h ON h.id = a.hall_id
          JOIN website_hall_rooms r ON r.id = a.room_id
          JOIN website_hall_room_seats s ON s.id = a.seat_id
          WHERE a.website_id = $1 AND a.student_id = $2 AND a.status = 'active'
          LIMIT 1
        `, [website.id, student.id]);
                if (allocRes.rows.length > 0) {
                    const alloc = allocRes.rows[0];
                    const rent = parseFloat(alloc.fee_monthly) || 0;
                    if (rent > 0) {
                        resDues.push({
                            id: `alloc-${alloc.id}`,
                            allocation_id: alloc.id,
                            category: 'residential_fees',
                            category_label: 'Hall Seat Monthly Rent',
                            invoice_no: `INV-HALL-${student.registration_no || student.id}-${Date.now().toString().slice(-4)}`,
                            title: `${alloc.hall_name} — Room ${alloc.room_number} (Seat ${alloc.seat_number})`,
                            amount: rent,
                            net_due: rent,
                            currency: 'BDT',
                            payment_status: 'unpaid',
                            assigned_gateways: resGateways
                        });
                    }
                }
            }
            dues.residential = resDues;
        }
        const allItems = [...dues.education, ...dues.exam, ...dues.admission, ...dues.residential];
        const totalDue = allItems.reduce((acc: any, curr: any) => acc + (curr.net_due || 0), 0);
        return NextResponse.json({
            success: true,
            student,
            applicant,
            dues,
            summary: {
                total_unpaid_items: allItems.length,
                total_due_amount: totalDue,
                currency: 'BDT'
            },
            available_gateways: sanitizedGateways,
            gateways_by_purpose: gatewaysByPurpose
        });
    }
    catch (error: any) {
        console.error('Error in GET /api/[domain]/pay:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
