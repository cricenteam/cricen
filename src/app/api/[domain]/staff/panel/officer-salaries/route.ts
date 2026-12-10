import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyPayrollStaffAccess } from 'src/lib/middleware/payroll_auth';
import {
    fetchOfficerPayrollsCache,
    invalidateOfficerPayrollsCache,
    invalidateOfficersCache,
} from 'src/lib/redis/redisClient';

const VALID_SALARY_STATUSES = ['active', 'inactive', 'on_leave', 'suspended'];

function parsePositiveInt(val: any): number | null {
    const parsed = Number.parseInt(String(val ?? ''), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyPayrollStaffAccess(request, context, 'view', 'officer');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const status = searchParams.get('status') || 'all';
        const department = searchParams.get('department') || 'all';

        const officers = await fetchOfficerPayrollsCache(website.id, `salaries:${status}:${department}:${search}`, async () => {
            const whereConditions = [`wo.website_id = $1`];
            const params: any[] = [website.id];
            if (search) {
                params.push(`%${search}%`);
                whereConditions.push(
                    `(wo.name ILIKE $${params.length} OR wo.email ILIKE $${params.length} OR wo.phone ILIKE $${params.length} OR wo.designation ILIKE $${params.length})`
                );
            }
            if (department && department !== 'all') {
                params.push(department);
                whereConditions.push(`wo.department = $${params.length}`);
            }
            if (status === 'assigned') {
                whereConditions.push(`os.id IS NOT NULL`);
            } else if (status === 'unassigned') {
                whereConditions.push(`os.id IS NULL`);
            } else if (status === 'active') {
                whereConditions.push(`os.status = 'active'`);
            } else if (status === 'inactive') {
                whereConditions.push(`os.status = 'inactive'`);
            }

            const query = `
                SELECT
                    wo.id AS officer_id,
                    wo.name AS officer_name,
                    wo.email AS officer_email,
                    wo.phone AS officer_phone,
                    wo.department,
                    wo.designation,
                    wo.gender,
                    wo.photo_url,
                    wo.is_active AS officer_is_active,
                    os.id AS salary_id,
                    os.payroll_id,
                    os.effective_date,
                    os.status AS salary_status,
                    os.remarks,
                    os.created_at AS assigned_at,
                    op.title AS payroll_title,
                    op.grade_code,
                    op.basic_salary,
                    op.house_rent,
                    op.medical_allowance,
                    op.transport_allowance,
                    op.other_allowance,
                    (op.basic_salary + op.house_rent + op.medical_allowance + op.transport_allowance + op.other_allowance) AS gross_salary,
                    op.provident_fund,
                    op.tax_deduction,
                    op.other_deductions,
                    (op.provident_fund + op.tax_deduction + op.other_deductions) AS total_deductions,
                    ((op.basic_salary + op.house_rent + op.medical_allowance + op.transport_allowance + op.other_allowance) -
                     (op.provident_fund + op.tax_deduction + op.other_deductions)) AS net_salary
                FROM website_officers wo
                LEFT JOIN website_officer_salaries os ON os.officer_id = wo.id AND os.website_id = wo.website_id
                LEFT JOIN website_officer_payrolls op ON op.id = os.payroll_id AND op.website_id = wo.website_id
                WHERE ${whereConditions.join(' AND ')}
                ORDER BY wo.name ASC
            `;
            const result = await queryDb(query, params);
            return result.rows;
        });

        return NextResponse.json({
            success: true,
            officers,
        });
    } catch (error: any) {
        console.error('Error fetching officer salaries:', error);
        return NextResponse.json({ success: false, message: 'Failed to fetch officer salary records.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyPayrollStaffAccess(request, context, 'create', 'officer');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const officerId = parsePositiveInt(body.officer_id);
        const payrollId = parsePositiveInt(body.payroll_id);
        const effectiveDate = body.effective_date?.trim() || new Date().toISOString().split('T')[0];
        const status = body.status || 'active';
        const remarks = body.remarks?.trim() || null;

        if (!officerId || !payrollId) {
            return NextResponse.json({ success: false, message: 'Valid officer ID and payroll scale ID are required.' }, { status: 400 });
        }
        if (!VALID_SALARY_STATUSES.includes(status)) {
            return NextResponse.json({ success: false, message: `Invalid status "${status}".` }, { status: 400 });
        }

        const officerCheck = await queryDb(
            `SELECT id, name FROM website_officers WHERE id = $1 AND website_id = $2 LIMIT 1`,
            [officerId, website.id]
        );
        if (officerCheck.rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Officer not found.' }, { status: 404 });
        }

        const payrollCheck = await queryDb(
            `SELECT id, title, basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                    provident_fund, tax_deduction, other_deductions, is_active
             FROM website_officer_payrolls WHERE id = $1 AND website_id = $2 LIMIT 1`,
            [payrollId, website.id]
        );
        if (payrollCheck.rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Officer payroll scale not found.' }, { status: 404 });
        }
        if (!payrollCheck.rows[0].is_active) {
            return NextResponse.json({ success: false, message: 'Cannot assign an inactive officer payroll scale.' }, { status: 400 });
        }

        const p = payrollCheck.rows[0];
        const gross =
            Number(p.basic_salary) +
            Number(p.house_rent) +
            Number(p.medical_allowance) +
            Number(p.transport_allowance) +
            Number(p.other_allowance);
        const deductions = Number(p.provident_fund) + Number(p.tax_deduction) + Number(p.other_deductions);
        const netSalary = Math.max(0, gross - deductions);

        const upsertRes = await queryDb(
            `INSERT INTO website_officer_salaries (
                website_id, officer_id, payroll_id, effective_date, status, remarks
            ) VALUES ($1, $2, $3, $4::date, $5, $6)
            ON CONFLICT (website_id, officer_id) DO UPDATE SET
                payroll_id = EXCLUDED.payroll_id,
                effective_date = EXCLUDED.effective_date,
                status = EXCLUDED.status,
                remarks = EXCLUDED.remarks,
                updated_at = CURRENT_TIMESTAMP
            RETURNING *`,
            [website.id, officerId, payrollId, effectiveDate, status, remarks]
        );

        await queryDb(
            `UPDATE website_officers SET salary = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
            [status === 'active' ? netSalary : 0, officerId, website.id]
        );

        await Promise.all([invalidateOfficerPayrollsCache(website.id), invalidateOfficersCache(website.id)]);

        return NextResponse.json(
            {
                success: true,
                message: `Payroll scale assigned to ${officerCheck.rows[0].name} successfully.`,
                salary: upsertRes.rows[0],
            },
            { status: 201 }
        );
    } catch (error: any) {
        console.error('Error assigning officer salary:', error);
        return NextResponse.json({ success: false, message: 'Failed to assign officer salary.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyPayrollStaffAccess(request, context, 'edit', 'officer');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const officerId = parsePositiveInt(body.officer_id);
        const { payroll_id, status, effective_date, remarks } = body;

        if (!officerId) {
            return NextResponse.json({ success: false, message: 'Valid officer ID is required.' }, { status: 400 });
        }
        if (status !== undefined && !VALID_SALARY_STATUSES.includes(status)) {
            return NextResponse.json({ success: false, message: `Invalid status "${status}".` }, { status: 400 });
        }

        const existing = await queryDb(
            `SELECT id, payroll_id, status FROM website_officer_salaries WHERE website_id = $1 AND officer_id = $2 LIMIT 1`,
            [website.id, officerId]
        );
        if (existing.rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Salary assignment not found for this officer.' }, { status: 404 });
        }

        const targetPayrollId = payroll_id ? parsePositiveInt(payroll_id) : existing.rows[0].payroll_id;
        if (!targetPayrollId) {
            return NextResponse.json({ success: false, message: 'Invalid target payroll scale ID.' }, { status: 400 });
        }

        const payrollCheck = await queryDb(
            `SELECT basic_salary, house_rent, medical_allowance, transport_allowance, other_allowance,
                    provident_fund, tax_deduction, other_deductions, is_active
             FROM website_officer_payrolls WHERE id = $1 AND website_id = $2 LIMIT 1`,
            [targetPayrollId, website.id]
        );
        if (payrollCheck.rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Target payroll scale not found.' }, { status: 404 });
        }

        const p = payrollCheck.rows[0];
        const gross =
            Number(p.basic_salary) +
            Number(p.house_rent) +
            Number(p.medical_allowance) +
            Number(p.transport_allowance) +
            Number(p.other_allowance);
        const deductions = Number(p.provident_fund) + Number(p.tax_deduction) + Number(p.other_deductions);
        const netSalary = Math.max(0, gross - deductions);

        const cleanEffectiveDate = effective_date !== undefined ? (effective_date?.trim() || null) : null;
        const remarksProvided = remarks !== undefined;
        const remarksVal = remarksProvided ? remarks?.trim() || null : null;

        const updateRes = await queryDb(
            `UPDATE website_officer_salaries SET
                payroll_id = $1,
                status = COALESCE($2, status),
                effective_date = COALESCE($3::date, effective_date),
                remarks = CASE WHEN $4::boolean THEN $5 ELSE remarks END,
                updated_at = CURRENT_TIMESTAMP
             WHERE website_id = $6 AND officer_id = $7
             RETURNING *`,
            [targetPayrollId, status ?? null, cleanEffectiveDate, remarksProvided, remarksVal, website.id, officerId]
        );

        const nextStatus = status ?? existing.rows[0].status;
        await queryDb(
            `UPDATE website_officers SET salary = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2 AND website_id = $3`,
            [nextStatus === 'active' ? netSalary : 0, officerId, website.id]
        );

        await Promise.all([invalidateOfficerPayrollsCache(website.id), invalidateOfficersCache(website.id)]);

        return NextResponse.json({
            success: true,
            message: 'Officer salary assignment updated successfully.',
            salary: updateRes.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating officer salary:', error);
        return NextResponse.json({ success: false, message: 'Failed to update officer salary assignment.' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyPayrollStaffAccess(request, context, 'delete', 'officer');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, message: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const officerId = parsePositiveInt(searchParams.get('officer_id'));
        if (!officerId) {
            return NextResponse.json({ success: false, message: 'Valid officer ID is required.' }, { status: 400 });
        }

        const deleteRes = await queryDb(
            `DELETE FROM website_officer_salaries WHERE website_id = $1 AND officer_id = $2 RETURNING id`,
            [website.id, officerId]
        );
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, message: 'Salary assignment not found for this officer.' }, { status: 404 });
        }

        await queryDb(
            `UPDATE website_officers SET salary = 0.00, updated_at = CURRENT_TIMESTAMP WHERE id = $1 AND website_id = $2`,
            [officerId, website.id]
        );

        await Promise.all([invalidateOfficerPayrollsCache(website.id), invalidateOfficersCache(website.id)]);

        return NextResponse.json({
            success: true,
            message: 'Officer unassigned from payroll scale successfully.',
        });
    } catch (error: any) {
        console.error('Error deleting officer salary assignment:', error);
        return NextResponse.json({ success: false, message: 'Failed to unassign officer from payroll.' }, { status: 500 });
    }
}
