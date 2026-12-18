import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchEducationalExpensesCache } from 'src/lib/redis/redisClient';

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

    const { searchParams } = new URL(request.url);
    const departmentId = parseOptionalPositiveId(searchParams.get('department_id'));
    const classId = parseOptionalPositiveId(searchParams.get('class_id'));
    const sectionId = parseOptionalPositiveId(searchParams.get('section_id'));
    const sessionId = parseOptionalPositiveId(searchParams.get('session_id'));
    const semesterId = parseOptionalPositiveId(searchParams.get('semester_id'));
    const expenseType = (searchParams.get('expense_type') || '').trim().toLowerCase();

    const cacheKey = `public:${departmentId || 0}:${classId || 0}:${sectionId || 0}:${sessionId || 0}:${semesterId || 0}:${expenseType || 'all'}`;

    const data = await fetchEducationalExpensesCache(website.id, cacheKey, async () => {
      const conditions: string[] = ['e.website_id = $1', `e.status = 'active'`];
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
      if (expenseType && expenseType !== 'all') {
        params.push(expenseType);
        conditions.push(`LOWER(e.expense_type) = $${params.length}`);
      }

      const [expensesRes, academicConfig] = await Promise.all([
        queryDb(
          `SELECT e.id, e.website_id, e.department_id, e.class_id, e.section_id, e.session_id, e.semester_id,
                  e.title, e.expense_type, e.frequency, e.amount, e.currency, e.description,
                  e.display_order, e.is_featured, e.status,
                  d.name AS department_name, d.code AS department_code,
                  c.name AS class_name, c.code AS class_code,
                  sec.name AS section_name,
                  ses.name AS session_name,
                  sem.name AS semester_name, sem.code AS semester_code
           FROM website_educational_expenses e
           LEFT JOIN website_departments d ON d.id = e.department_id AND d.website_id = e.website_id
           LEFT JOIN website_classes c ON c.id = e.class_id AND c.website_id = e.website_id
           LEFT JOIN website_sections sec ON sec.id = e.section_id AND sec.website_id = e.website_id
           LEFT JOIN website_sessions ses ON ses.id = e.session_id AND ses.website_id = e.website_id
           LEFT JOIN website_semesters sem ON sem.id = e.semester_id AND sem.website_id = e.website_id
           WHERE ${conditions.join(' AND ')}
           ORDER BY e.is_featured DESC, e.display_order ASC, e.id ASC`,
          params
        ),
        getWebsiteAcademicConfig(website.id),
      ]);

      return {
        expenses: expensesRes.rows,
        academicConfig,
        enabledDimensions: getEnabledAcademicDimensions(academicConfig),
      };
    });

    return NextResponse.json({
      success: true,
      ...data,
      payload: {
        expenses: data.expenses,
      },
    });
  } catch (error: any) {
    console.error('GET /api/[domain]/educational-expenses error:', error);
    return NextResponse.json({ success: false, error: 'Failed to load educational expenses.' }, { status: 500 });
  }
}
