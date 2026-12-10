import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyEducationFeeAccess } from 'src/lib/middleware/education_fee_auth';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import { ensureEducationFeeTypes, EDUCATION_FEE_FREQUENCIES } from 'src/lib/fees/educationFeeEngine';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyEducationFeeAccess(request, context, 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;

    const [
      academicConfig,
      departmentsRes,
      classesRes,
      sectionsRes,
      sessionsRes,
      semestersRes,
      feeTypeRows,
    ] = await Promise.all([
      getWebsiteAcademicConfig(website.id),
      queryDb(
        `SELECT id, name, name AS department_name, code
         FROM website_departments
         WHERE website_id = $1 AND (is_active IS NULL OR is_active = TRUE)
         ORDER BY display_order ASC NULLS LAST, name ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT id, name, name AS class_name, code, department_id
         FROM website_classes
         WHERE website_id = $1 AND (is_active IS NULL OR is_active = TRUE)
         ORDER BY display_order ASC NULLS LAST, name ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT id, class_id, department_id, name, name AS section_name
         FROM website_sections
         WHERE website_id = $1
         ORDER BY name ASC`,
        [website.id]
      ),
      queryDb(
        `SELECT id, name, name AS session_name, (status = 'active') AS is_current, status
         FROM website_sessions
         WHERE website_id = $1
         ORDER BY (status = 'active') DESC, name DESC`,
        [website.id]
      ),
      queryDb(
        `SELECT id, name, name AS semester_name, code, order_no, status
         FROM website_semesters
         WHERE website_id = $1
         ORDER BY (status = 'active') DESC, order_no ASC, name ASC`,
        [website.id]
      ),
      ensureEducationFeeTypes(website.id),
    ]);

    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);

    const feeTypes = feeTypeRows.map((ft: any) => ({
      id: ft.code,
      fee_type_id: ft.id,
      code: ft.code,
      name: ft.name,
      label: ft.name,
      description: ft.description || '',
      is_recurring: Boolean(ft.is_recurring),
      status: ft.status || 'active',
    }));

    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      departments: departmentsRes.rows,
      classes: classesRes.rows,
      sections: sectionsRes.rows,
      sessions: sessionsRes.rows,
      semesters: semestersRes.rows,
      feeTypes,
      feeTypeRecords: feeTypeRows,
      frequencies: EDUCATION_FEE_FREQUENCIES,
    });
  } catch (error: any) {
    console.error('Error fetching education fee meta:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load fee configuration metadata.' },
      { status: 500 }
    );
  }
}
