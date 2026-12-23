import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/student';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { isStudentMatchingAcademicScope } from 'src/lib/exams/examHelpers';
import { fetchNoticesCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution not found.' }, { status: 404 });
    }

    const hasAllowance = await hasTenantModuleAllowance(website, 'notices');
    if (!hasAllowance) {
      return NextResponse.json({ success: false, error: 'Notices module is not enabled.' }, { status: 403 });
    }

    const session = await getStudentSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please sign in.' }, { status: 401 });
    }
    const stuWebsiteId = session.website_id || session.websiteId || session.student?.website_id;
    if (stuWebsiteId && String(stuWebsiteId) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const studentId = session.id || session.studentId || session.student?.id;
    const stuRes = await queryDb(
      `SELECT id, department_id, session_id, semester_id, class_id, section_id
       FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [studentId, website.id]
    );
    if (stuRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student profile not found.' }, { status: 404 });
    }
    const student = stuRes.rows[0];
    const academicConfig = await getWebsiteAcademicConfig(website.id);

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    const cacheKey = `student:d=${student.department_id || 0}:s=${student.session_id || 0}:sem=${student.semester_id || 0}:c=${student.class_id || 0}:sec=${student.section_id || 0}:q=${search.toLowerCase()}`;
    const notices = await fetchNoticesCache(website.id, cacheKey, async () => {
      const params: any[] = [website.id];
      let sql = `
        SELECT n.*,
               COALESCE(n.pdf_url, n.drive_url) AS file_url,
               wd.name AS department_name,
               wses.name AS session_name,
               wc.name AS class_name,
               wsec.name AS section_name
        FROM website_notices n
        LEFT JOIN website_departments wd ON wd.id = n.department_id
        LEFT JOIN website_sessions wses ON wses.id = n.session_id
        LEFT JOIN website_classes wc ON wc.id = n.class_id
        LEFT JOIN website_sections wsec ON wsec.id = n.section_id
        WHERE n.website_id = $1
          AND n.is_active = TRUE
          AND (n.expiry_date IS NULL OR n.expiry_date >= CURRENT_DATE)
          AND LOWER(COALESCE(n.target_audience, 'all')) IN ('all', 'public', 'students', 'student', 'parents')
      `;
      if (search) {
        params.push(`%${search}%`);
        sql += ` AND (n.title ILIKE $${params.length} OR COALESCE(n.description, '') ILIKE $${params.length})`;
      }
      sql += ` ORDER BY n.is_pinned DESC, n.published_date DESC, n.id DESC`;

      const res = await queryDb(sql, params);
      return res.rows.filter((row: any) =>
        isStudentMatchingAcademicScope(
          {
            department_id: row.department_id,
            session_id: row.session_id,
            semester_id: row.semester_id,
            class_id: row.class_id,
            section_id: row.section_id,
          },
          student,
          academicConfig
        )
      );
    });

    return NextResponse.json({
      success: true,
      notices,
      academicConfig,
      total: notices.length,
    });
  } catch (error: any) {
    console.error('Error fetching student notices:', error);
    return NextResponse.json({ success: false, error: 'Failed to load notices.' }, { status: 500 });
  }
}
