import { NextResponse } from 'next/server';
import { queryDb, withTransaction } from 'src/lib/database/db';
import { debitWebsiteFundTx, listWebsiteFunds } from 'src/lib/database/funds';
import { getAdminModuleActionPermissions, verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchWithCache, invalidatePrefix } from 'src/lib/redis/redisClient';

const EXPENSE_MODULES = ['academic-expenses', 'educational-expenses', 'class-setup', 'routine'];
const VALID_FREQUENCIES = ['monthly', 'semester', 'term', 'quarterly', 'yearly', 'one_time'] as const;
const VALID_STATUSES = ['active', 'inactive'] as const;

function parseOptionalPositiveId(val: any): number | null {
  if (val === null || val === undefined || val === '' || val === 'all') return null;
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
}

async function verifyDimensionOwnership(
  websiteId: number,
  dims: {
    department_id: number | null;
    class_id: number | null;
    section_id: number | null;
    session_id: number | null;
    semester_id: number | null;
  }
): Promise<string | null> {
  const checks: Array<{ id: number | null; table: string; label: string }> = [
    { id: dims.department_id, table: 'website_departments', label: 'Department' },
    { id: dims.class_id, table: 'website_classes', label: 'Class' },
    { id: dims.section_id, table: 'website_sections', label: 'Section' },
    { id: dims.session_id, table: 'website_sessions', label: 'Session' },
    { id: dims.semester_id, table: 'website_semesters', label: 'Semester' },
  ];

  for (const check of checks) {
    if (!check.id) continue;
    const res = await queryDb(
      `SELECT id FROM ${check.table} WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [check.id, websiteId]
    );
    if (res.rows.length === 0) {
      return `Selected ${check.label} does not belong to this institution.`;
    }
  }
  return null;
}

const EXPENSE_SELECT_SQL = `
  SELECT e.*,
         f.name AS fund_name,
         f.code AS fund_code,
         d.name AS department_name,
         d.code AS department_code,
         c.name AS class_name,
         c.code AS class_code,
         sec.name AS section_name,
         ses.name AS session_name,
         sem.name AS semester_name,
         sem.code AS semester_code
  FROM website_academic_expenses e
  LEFT JOIN website_funds f ON f.id = e.fund_id AND f.website_id = e.website_id
  LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
  LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
  LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
  LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
  LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
`;

async function fetchHydratedExpenseById(websiteId: number, expenseId: number) {
  const res = await queryDb(
    `${EXPENSE_SELECT_SQL} WHERE e.id = $1 AND e.website_id = $2 LIMIT 1`,
    [expenseId, websiteId]
  );
  return res.rows[0] || null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, EXPENSE_MODULES, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);

    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || 'all').trim().toLowerCase();
    const expenseType = (searchParams.get('expense_type') || 'all').trim().toLowerCase();
    const departmentId = parseOptionalPositiveId(searchParams.get('department_id'));
    const classId = parseOptionalPositiveId(searchParams.get('class_id'));
    const sectionId = parseOptionalPositiveId(searchParams.get('section_id'));
    const sessionId = parseOptionalPositiveId(searchParams.get('session_id'));
    const semesterId = parseOptionalPositiveId(searchParams.get('semester_id'));

    const cacheKey = `website:${website.id}:academic_expenses:admin:${status}:${expenseType}:${departmentId || 0}:${classId || 0}:${sectionId || 0}:${sessionId || 0}:${semesterId || 0}:${search.toLowerCase()}`;

    const data = await fetchWithCache(cacheKey, async () => {
      const conditions: string[] = ['e.website_id = $1'];
      const params: any[] = [website.id];

      if (departmentId) {
        params.push(departmentId);
        conditions.push(`e.department_id = $${params.length}`);
      }
      if (classId) {
        params.push(classId);
        conditions.push(`e.class_id = $${params.length}`);
      }
      if (sectionId) {
        params.push(sectionId);
        conditions.push(`e.section_id = $${params.length}`);
      }
      if (sessionId) {
        params.push(sessionId);
        conditions.push(`e.session_id = $${params.length}`);
      }
      if (semesterId) {
        params.push(semesterId);
        conditions.push(`e.semester_id = $${params.length}`);
      }
      if (status && status !== 'all' && VALID_STATUSES.includes(status as any)) {
        params.push(status);
        conditions.push(`e.status = $${params.length}`);
      }
      if (expenseType && expenseType !== 'all') {
        params.push(expenseType);
        conditions.push(`LOWER(e.expense_type) = $${params.length}`);
      }
      if (search) {
        params.push(`%${search}%`);
        const pIdx = `$${params.length}`;
        conditions.push(
          `(e.title ILIKE ${pIdx} OR COALESCE(e.description, '') ILIKE ${pIdx} OR COALESCE(d.name, '') ILIKE ${pIdx} OR COALESCE(c.name, '') ILIKE ${pIdx} OR COALESCE(sec.name, '') ILIKE ${pIdx} OR COALESCE(ses.name, '') ILIKE ${pIdx} OR COALESCE(sem.name, '') ILIKE ${pIdx})`
        );
      }

      const [
        expensesRes,
        academicConfig,
        departmentsRes,
        classesRes,
        sectionsRes,
        sessionsRes,
        semestersRes,
      ] = await Promise.all([
        queryDb(
          `${EXPENSE_SELECT_SQL}
           WHERE ${conditions.join(' AND ')}
           ORDER BY e.is_featured DESC, e.display_order ASC, e.id DESC`,
          params
        ),
        getWebsiteAcademicConfig(website.id),
        queryDb(
          `SELECT id, name, code FROM website_departments
           WHERE website_id = $1 AND (is_active IS NULL OR is_active = TRUE)
           ORDER BY order_no ASC NULLS LAST, name ASC`,
          [website.id]
        ),
        queryDb(
          `SELECT id, name, code FROM website_classes
           WHERE website_id = $1
           ORDER BY name ASC`,
          [website.id]
        ),
        queryDb(
          `SELECT id, name, capacity, room_number FROM website_sections
           WHERE website_id = $1
           ORDER BY name ASC`,
          [website.id]
        ),
        queryDb(
          `SELECT id, name, status FROM website_sessions
           WHERE website_id = $1
           ORDER BY (status = 'active') DESC, name DESC`,
          [website.id]
        ),
        queryDb(
          `SELECT id, name, code, order_no, status FROM website_semesters
           WHERE website_id = $1
           ORDER BY (status = 'active') DESC, order_no ASC, name ASC`,
          [website.id]
        ),
      ]);

      return {
        expenses: expensesRes.rows,
        academicConfig,
        enabledDimensions: getEnabledAcademicDimensions(academicConfig),
        departments: departmentsRes.rows,
        classes: classesRes.rows,
        sections: sectionsRes.rows,
        sessions: sessionsRes.rows,
        semesters: semestersRes.rows,
      };
    }, 120);

    const funds = await listWebsiteFunds(website.id, true).catch(() => []);

    return NextResponse.json({
      success: true,
      ...data,
      funds,
      permissions: getAdminModuleActionPermissions(auth, EXPENSE_MODULES),
    });
  } catch (error: any) {
    console.error('GET /admin-panel/academic-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load academic expenses.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, EXPENSE_MODULES, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));

    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ success: false, error: 'Expense title is required.' }, { status: 400 });
    }

    const amountNum = Number(body.amount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      return NextResponse.json({ success: false, error: 'Expense amount must be zero or greater.' }, { status: 400 });
    }

    const dims = {
      department_id: parseOptionalPositiveId(body.department_id),
      class_id: parseOptionalPositiveId(body.class_id),
      section_id: parseOptionalPositiveId(body.section_id),
      session_id: parseOptionalPositiveId(body.session_id),
      semester_id: parseOptionalPositiveId(body.semester_id),
    };

    const dimErr = await verifyDimensionOwnership(website.id, dims);
    if (dimErr) {
      return NextResponse.json({ success: false, error: dimErr }, { status: 400 });
    }

    const expenseType = String(body.expense_type || 'tuition').trim().slice(0, 100) || 'tuition';
    const rawFreq = String(body.frequency || 'monthly').trim().toLowerCase();
    const frequency = VALID_FREQUENCIES.includes(rawFreq as any) ? rawFreq : 'monthly';
    const currency = String(body.currency || website.default_currency || 'BDT').trim().toUpperCase().slice(0, 10) || 'BDT';
    const description = body.description ? String(body.description).trim() : null;
    const displayOrder = Number.isFinite(Number(body.display_order)) ? parseInt(String(body.display_order), 10) : 0;
    const isFeatured = Boolean(body.is_featured);
    const rawStatus = String(body.status || 'active').trim().toLowerCase();
    const status = VALID_STATUSES.includes(rawStatus as any) ? rawStatus : 'active';
    const fundId = parseOptionalPositiveId(body.fund_id);
    const vendorOrPayee = body.vendor_or_payee ? String(body.vendor_or_payee).trim().slice(0, 180) : null;
    const referenceNo = body.reference_no ? String(body.reference_no).trim().slice(0, 150) : null;
    const expenseDate = body.expense_date ? String(body.expense_date).trim() : null;
    const disburseNow = Boolean(body.disburse_now);
    const adminId = auth.admin?.id || null;
    const adminName = auth.admin?.name || 'Authorized Admin';

    if (disburseNow && !fundId) {
      return NextResponse.json({ success: false, error: 'Select a fund to disburse this expense.' }, { status: 400 });
    }

    const createdId = await withTransaction(async (txQuery) => {
      const insertRes = await txQuery(
        `INSERT INTO website_academic_expenses (
           website_id, department_id, class_id, section_id, session_id, semester_id,
           title, expense_type, frequency, amount, currency, description,
           display_order, is_featured, status, fund_id, vendor_or_payee, reference_no,
           expense_date, created_by_admin_id
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, COALESCE($19::date, CURRENT_DATE), $20)
         RETURNING id`,
        [
          website.id,
          dims.department_id,
          dims.class_id,
          dims.section_id,
          dims.session_id,
          dims.semester_id,
          title.slice(0, 255),
          expenseType,
          frequency,
          amountNum.toFixed(2),
          currency,
          description,
          displayOrder,
          isFeatured,
          status,
          fundId,
          vendorOrPayee,
          referenceNo,
          expenseDate,
          adminId,
        ]
      );
      const newId = Number(insertRes.rows[0].id);

      if (disburseNow && fundId && amountNum > 0) {
        await debitWebsiteFundTx(txQuery, {
          websiteId: website.id,
          fundId,
          amount: amountNum,
          category: 'institutional_expense',
          idempotencyKey: `acad_exp:${newId}`,
          title: `Academic Expense — ${title}`,
          vendorOrPayer: vendorOrPayee,
          referenceNo: referenceNo || `ACAD-EXP-${newId}`,
          notes: description,
          transactionDate: expenseDate,
          createdByAdminId: adminId,
          createdByName: adminName,
          metadata: { academic_expense_id: newId, expense_type: expenseType },
        });
      }

      return newId;
    });

    await invalidatePrefix(`website:${website.id}:academic_expenses`).catch(() => {});
    const expense = await fetchHydratedExpenseById(website.id, createdId);

    return NextResponse.json({
      success: true,
      expense,
      message: disburseNow
        ? 'Academic expense created and deducted from institutional fund.'
        : 'Academic expense created successfully.',
    });
  } catch (error: any) {
    console.error('POST /admin-panel/academic-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to create academic expense.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, EXPENSE_MODULES, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));

    const id = parseOptionalPositiveId(body.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Expense ID is required.' }, { status: 400 });
    }

    const title = String(body.title || '').trim();
    if (!title) {
      return NextResponse.json({ success: false, error: 'Expense title is required.' }, { status: 400 });
    }

    const amountNum = Number(body.amount);
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      return NextResponse.json({ success: false, error: 'Expense amount must be zero or greater.' }, { status: 400 });
    }

    const dims = {
      department_id: parseOptionalPositiveId(body.department_id),
      class_id: parseOptionalPositiveId(body.class_id),
      section_id: parseOptionalPositiveId(body.section_id),
      session_id: parseOptionalPositiveId(body.session_id),
      semester_id: parseOptionalPositiveId(body.semester_id),
    };

    const dimErr = await verifyDimensionOwnership(website.id, dims);
    if (dimErr) {
      return NextResponse.json({ success: false, error: dimErr }, { status: 400 });
    }

    const expenseType = String(body.expense_type || 'tuition').trim().slice(0, 100) || 'tuition';
    const rawFreq = String(body.frequency || 'monthly').trim().toLowerCase();
    const frequency = VALID_FREQUENCIES.includes(rawFreq as any) ? rawFreq : 'monthly';
    const currency = String(body.currency || website.default_currency || 'BDT').trim().toUpperCase().slice(0, 10) || 'BDT';
    const description = body.description ? String(body.description).trim() : null;
    const displayOrder = Number.isFinite(Number(body.display_order)) ? parseInt(String(body.display_order), 10) : 0;
    const isFeatured = Boolean(body.is_featured);
    const rawStatus = String(body.status || 'active').trim().toLowerCase();
    const status = VALID_STATUSES.includes(rawStatus as any) ? rawStatus : 'active';
    const fundId = parseOptionalPositiveId(body.fund_id);
    const vendorOrPayee = body.vendor_or_payee ? String(body.vendor_or_payee).trim().slice(0, 180) : null;
    const referenceNo = body.reference_no ? String(body.reference_no).trim().slice(0, 150) : null;
    const expenseDate = body.expense_date ? String(body.expense_date).trim() : null;

    const updateRes = await queryDb(
      `UPDATE website_academic_expenses
       SET department_id = $1,
           class_id = $2,
           section_id = $3,
           session_id = $4,
           semester_id = $5,
           title = $6,
           expense_type = $7,
           frequency = $8,
           amount = $9,
           currency = $10,
           description = $11,
           display_order = $12,
           is_featured = $13,
           status = $14,
           fund_id = $15,
           vendor_or_payee = $16,
           reference_no = $17,
           expense_date = COALESCE($18::date, expense_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $19 AND website_id = $20
       RETURNING id`,
      [
        dims.department_id,
        dims.class_id,
        dims.section_id,
        dims.session_id,
        dims.semester_id,
        title.slice(0, 255),
        expenseType,
        frequency,
        amountNum.toFixed(2),
        currency,
        description,
        displayOrder,
        isFeatured,
        status,
        fundId,
        vendorOrPayee,
        referenceNo,
        expenseDate,
        id,
        website.id,
      ]
    );

    if (updateRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Academic expense not found.' }, { status: 404 });
    }

    await invalidatePrefix(`website:${website.id}:academic_expenses`).catch(() => {});
    const expense = await fetchHydratedExpenseById(website.id, id);

    return NextResponse.json({
      success: true,
      expense,
      message: 'Academic expense updated successfully.',
    });
  } catch (error: any) {
    console.error('PUT /admin-panel/academic-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to update academic expense.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, EXPENSE_MODULES, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const body = await request.json().catch(() => ({}));
    const id = parseOptionalPositiveId(searchParams.get('id') ?? body?.id);

    if (!id) {
      return NextResponse.json({ success: false, error: 'Expense ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_academic_expenses WHERE id = $1 AND website_id = $2 RETURNING id, title`,
      [id, website.id]
    );

    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Academic expense not found.' }, { status: 404 });
    }

    await invalidatePrefix(`website:${website.id}:academic_expenses`).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Academic expense "${delRes.rows[0].title}" deleted successfully.`,
    });
  } catch (error: any) {
    console.error('DELETE /admin-panel/academic-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete academic expense.' }, { status: 500 });
  }
}
