import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchEducationalExpensesCache } from 'src/lib/redis/redisClient';
import { buildHomeListResponse, parseHomeFilters } from 'src/lib/themes/homeApiUtils';

function parseOptionalPositiveId(val: string | null): number | null {
  if (!val || val === 'all') return null;
  const num = Number(val);
  return Number.isInteger(num) && num > 0 ? num : null;
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Website not found' }, { status: 404 });
    }

    const parsed = parseHomeFilters(request, {
      defaultLimit: 50,
      defaultSort: 'asc',
      allowedOrderBy: {
        display_order: 'e.display_order',
        amount: 'e.amount',
        title: 'e.title',
        created_at: 'e.created_at',
        id: 'e.id',
      },
      defaultOrderByKey: 'display_order',
    });
    if (!parsed.ok) {
      return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
    }
    const f = parsed.data;

    const { searchParams } = new URL(request.url);
    const departmentId = parseOptionalPositiveId(searchParams.get('department_id'));
    const classId = parseOptionalPositiveId(searchParams.get('class_id'));
    const sectionId = parseOptionalPositiveId(searchParams.get('section_id'));
    const sessionId = parseOptionalPositiveId(searchParams.get('session_id'));
    const semesterId = parseOptionalPositiveId(searchParams.get('semester_id'));
    const expenseType = (searchParams.get('expense_type') || f.category || '').trim().toLowerCase();

    const cacheKey = `academic-expenses:${departmentId || 0}:${classId || 0}:${sectionId || 0}:${sessionId || 0}:${semesterId || 0}:${expenseType || 'all'}:${f.cacheKeySuffix}`;

    const cached = await fetchEducationalExpensesCache(website.id, cacheKey, async () => {
      const conditions: string[] = ['e.website_id = $1'];
      const params: any[] = [website.id];

      if (f.status && (f.status === 'active' || f.status === 'inactive')) {
        params.push(f.status);
        conditions.push(`e.status = $${params.length}`);
      } else {
        conditions.push(`e.status = 'active'`);
      }
      if (f.id) {
        params.push(f.id);
        conditions.push(`e.id = $${params.length}`);
      }
      if (f.isFeatured !== undefined) {
        params.push(f.isFeatured);
        conditions.push(`e.is_featured = $${params.length}`);
      }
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
      if (expenseType && expenseType !== 'all') {
        params.push(expenseType);
        conditions.push(`LOWER(e.expense_type) = $${params.length}`);
      }
      if (f.search) {
        params.push(`%${f.search}%`);
        conditions.push(`(e.title ILIKE $${params.length} OR COALESCE(e.description, '') ILIKE $${params.length} OR e.expense_type ILIKE $${params.length})`);
      }
      if (f.fromDate) {
        params.push(f.fromDate);
        conditions.push(`e.created_at >= $${params.length}::timestamptz`);
      }
      if (f.toDate) {
        params.push(f.toDate);
        conditions.push(`e.created_at <= $${params.length}::timestamptz`);
      }

      const runQuery = async (tableName: 'website_academic_expenses' | 'website_educational_expenses') => {
        const whereSql = `
          FROM ${tableName} e
          LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
          LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
          LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
          LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
          LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
          WHERE ${conditions.join(' AND ')}
        `;
        const countRes = await queryDb(`SELECT COUNT(*)::int AS total ${whereSql}`, params);
        const total = Number(countRes.rows[0]?.total || 0);
        if (total === 0) return { rows: [], total: 0 };
        const listParams = [...params, f.limit, f.offset];
        const res = await queryDb(
          `SELECT e.id, e.website_id, e.department_id, e.class_id, e.section_id, e.session_id, e.semester_id,
                  e.title, e.expense_type, e.frequency, e.amount, e.currency, e.description,
                  e.display_order, e.is_featured, e.status, e.created_at, e.updated_at,
                  d.name AS department_name, d.code AS department_code,
                  c.name AS class_name, c.code AS class_code,
                  sec.name AS section_name,
                  ses.name AS session_name,
                  sem.name AS semester_name, sem.code AS semester_code
           ${whereSql}
           ORDER BY e.is_featured DESC, ${f.orderColSql} ${f.orderDir}, e.id ${f.orderDir}
           LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
          listParams
        );
        return { rows: res.rows || [], total };
      };

      let primary = await runQuery('website_academic_expenses').catch(() => ({ rows: [], total: 0 }));
      if (primary.total === 0) {
        primary = await runQuery('website_educational_expenses').catch(() => ({ rows: [], total: 0 }));
      }
      const academicConfig = await getWebsiteAcademicConfig(website.id);

      return {
        expenses: primary.rows,
        total: primary.total,
        academicConfig,
        enabledDimensions: getEnabledAcademicDimensions(academicConfig),
      };
    });

    const rows = cached.expenses || [];
    const total = Number(cached.total ?? rows.length);
    return NextResponse.json(
      buildHomeListResponse(rows, total, f, {
        expenses: rows,
        academicConfig: cached.academicConfig,
        enabledDimensions: cached.enabledDimensions,
        payload: { expenses: rows },
      })
    );
  } catch (error: any) {
    console.error('GET /api/[domain]/home/academic-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load academic expenses.' }, { status: 500 });
  }
}
