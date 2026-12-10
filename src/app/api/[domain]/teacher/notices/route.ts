import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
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

    const session = await getTeacherSession(request);
    if (!session) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Please sign in.' }, { status: 401 });
    }
    const teaWebsiteId = session.website_id || session.websiteId || session.teacher?.website_id;
    if (teaWebsiteId && String(teaWebsiteId) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const teacherId = session.id || session.teacherId || session.teacher?.id;
    const teaRes = await queryDb(
      `SELECT id, department_id, is_active FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`,
      [teacherId, website.id]
    );
    if (teaRes.rows.length === 0 || !teaRes.rows[0].is_active) {
      return NextResponse.json({ success: false, error: 'Active teacher profile not found.' }, { status: 403 });
    }

    const teacher = teaRes.rows[0];
    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();

    const cacheKey = `teacher:${teacher.id}:q=${search.toLowerCase()}`;
    const notices = await fetchNoticesCache(website.id, cacheKey, async () => {
      const assignRes = await queryDb(
        `SELECT department_id, session_id, class_id, section_id
         FROM website_teacher_academics
         WHERE website_id = $1 AND teacher_id = $2`,
        [website.id, teacher.id]
      );
      const assignments = assignRes.rows || [];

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
          AND LOWER(COALESCE(n.target_audience, 'all')) IN ('all', 'public', 'teachers', 'teacher', 'staff')
      `;
      if (search) {
        params.push(`%${search}%`);
        sql += ` AND (n.title ILIKE $${params.length} OR COALESCE(n.description, '') ILIKE $${params.length})`;
      }
      sql += ` ORDER BY n.is_pinned DESC, n.published_date DESC, n.id DESC`;

      const res = await queryDb(sql, params);
      return res.rows.filter((n: any) => {
        const hasAnyScope = n.department_id || n.session_id || n.class_id || n.section_id;
        if (!hasAnyScope) return true;
        if (n.department_id && teacher.department_id && String(n.department_id) === String(teacher.department_id) && !n.class_id && !n.session_id) {
          return true;
        }
        return assignments.some((a: any) => {
          if (academicConfig.use_department && n.department_id && a.department_id && String(n.department_id) !== String(a.department_id)) return false;
          if (academicConfig.use_session && n.session_id && a.session_id && String(n.session_id) !== String(a.session_id)) return false;
          if (academicConfig.use_class && n.class_id && a.class_id && String(n.class_id) !== String(a.class_id)) return false;
          if (academicConfig.use_section && n.section_id && a.section_id && String(n.section_id) !== String(a.section_id)) return false;
          return true;
        });
      });
    });

    return NextResponse.json({
      success: true,
      notices,
      academicConfig,
      total: notices.length,
    });
  } catch (error: any) {
    console.error('Error fetching teacher notices:', error);
    return NextResponse.json({ success: false, error: 'Failed to load notices.' }, { status: 500 });
  }
}
