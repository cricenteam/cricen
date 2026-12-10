import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffClassroomAccess } from 'src/lib/middleware/classroom_auth';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import { fetchClassroomsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStaffClassroomAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const websiteId = auth.website.id;
    const academicConfig = await getWebsiteAcademicConfig(websiteId);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);

    const meta = await fetchClassroomsCache(websiteId, 'meta', async () => {
      const [deptRes, sessRes, semRes, clsRes, secRes, subjRes, acadSubjRes] = await Promise.all([
        queryDb(
          `SELECT id, name, code FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY display_order ASC, name ASC`,
          [websiteId]
        ),
        queryDb(
          `SELECT id, name, is_current FROM website_sessions WHERE website_id = $1 ORDER BY is_current DESC, id DESC`,
          [websiteId]
        ),
        queryDb(
          `SELECT id, name, code, order_no FROM website_semesters WHERE website_id = $1 AND status = 'active' ORDER BY order_no ASC, name ASC`,
          [websiteId]
        ),
        queryDb(
          `SELECT id, name, code, department_id FROM website_classes WHERE website_id = $1 AND is_active = TRUE ORDER BY display_order ASC, name ASC`,
          [websiteId]
        ),
        queryDb(
          `SELECT id, name, class_id, department_id FROM website_sections WHERE website_id = $1 ORDER BY name ASC`,
          [websiteId]
        ),
        queryDb(
          `SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`,
          [websiteId]
        ),
        queryDb(
          `SELECT was.id,
                  was.subject_id,
                  was.department_id,
                  was.session_id,
                  was.semester_id,
                  was.class_id,
                  was.section_id,
                  ws.name AS subject_name,
                  ws.code AS subject_code,
                  wd.name AS department_name,
                  wses.name AS session_name,
                  wsem.name AS semester_name,
                  wc.name AS class_name,
                  wsec.name AS section_name,
                  EXISTS (
                    SELECT 1 FROM website_classrooms cr
                    WHERE cr.website_id = was.website_id AND cr.academic_subject_id = was.id
                  ) AS has_classroom,
                  (
                    SELECT cr.id FROM website_classrooms cr
                    WHERE cr.website_id = was.website_id AND cr.academic_subject_id = was.id
                    LIMIT 1
                  ) AS classroom_id,
                  (
                    SELECT wt.name
                    FROM website_teacher_academics wta
                    JOIN website_teachers wt ON wt.id = wta.teacher_id
                    WHERE wta.website_id = was.website_id
                      AND (
                        wta.academic_subject_id = was.id
                        OR (
                          wta.academic_subject_id IS NULL
                          AND wta.subject_id = was.subject_id
                          AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                          AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                          AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                          AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                          AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                        )
                      )
                    ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                    LIMIT 1
                  ) AS teacher_name
           FROM website_academic_subject was
           JOIN website_subjects ws ON ws.id = was.subject_id
           LEFT JOIN website_departments wd ON wd.id = was.department_id
           LEFT JOIN website_sessions wses ON wses.id = was.session_id
           LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
           LEFT JOIN website_classes wc ON wc.id = was.class_id
           LEFT JOIN website_sections wsec ON wsec.id = was.section_id
           WHERE was.website_id = $1
           ORDER BY ws.name ASC, wd.name ASC NULLS LAST, wc.name ASC NULLS LAST, wses.name DESC NULLS LAST`,
          [websiteId]
        ),
      ]);

      return {
        departments: deptRes.rows,
        sessions: sessRes.rows,
        semesters: semRes.rows,
        classes: clsRes.rows,
        sections: secRes.rows,
        subjects: subjRes.rows,
        academicSubjects: acadSubjRes.rows,
      };
    });

    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      ...meta,
    });
  } catch (error: any) {
    console.error('Error fetching classroom metadata:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
