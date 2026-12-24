import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { getResolvedPrimaryCol } from 'src/lib/modules/academicNavbarHelper';
import { fetchWithCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const academicConfig = await getWebsiteAcademicConfig(website);
    if (getResolvedPrimaryCol(academicConfig) !== 'class') {
      return NextResponse.json({ success: false, error: 'Classes are not the primary academic level for this institution.' }, { status: 404 });
    }
    const params = await context.params;
    const rawSlug = params?.slug ? decodeURIComponent(String(params.slug)).trim() : '';
    if (!rawSlug) {
      return NextResponse.json({ success: false, error: 'Class identifier is required.' }, { status: 400 });
    }
    const cleanSlug = rawSlug.toLowerCase();

    const fullClass = await fetchWithCache(
      `website:${website.id}:classes:detail:${cleanSlug}`,
      async () => {
        const classRes = await queryDb(
          `SELECT c.id,
                  c.website_id,
                  c.name,
                  COALESCE(NULLIF(c.slug, ''), NULLIF(c.short_name, ''), NULLIF(c.code, ''), c.id::text) AS slug,
                  COALESCE(NULLIF(c.short_name, ''), c.code) AS short_name,
                  c.code,
                  c.max_seats,
                  c.description,
                  c.created_at,
                  c.updated_at,
                  ci.motto AS motto,
                  ci.summary AS summary,
                  COALESCE(ci.description, c.description) AS detailed_description,
                  COALESCE(ci.expected_cost, 0.00) AS expected_cost
           FROM website_classes c
           LEFT JOIN website_class_information ci ON ci.class_id = c.id AND ci.website_id = c.website_id
           WHERE c.website_id = $1
             AND (
               LOWER(COALESCE(c.slug, '')) = $2
               OR LOWER(COALESCE(c.short_name, '')) = $2
               OR LOWER(COALESCE(c.code, '')) = $2
               OR LOWER(REGEXP_REPLACE(TRIM(c.name), '[^a-zA-Z0-9]+', '-', 'g')) = $2
               OR c.id::text = $2
             )
           LIMIT 1`,
          [website.id, cleanSlug]
        );
        if (classRes.rows.length === 0) return null;
        const classData = classRes.rows[0];

        const [sectionsRes, subjectsRes, teachersRes, headRes, expensesRes] = await Promise.all([
          queryDb(`SELECT id, name, capacity, room_number FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
          queryDb(
            `SELECT was.id AS assignment_id, s.id AS subject_id, s.name AS subject_name, s.code AS subject_code, s.description AS subject_description
             FROM website_academic_subject was
             JOIN website_subjects s ON s.id = was.subject_id AND s.website_id = was.website_id
             WHERE was.website_id = $1 AND was.class_id = $2
             ORDER BY s.name ASC`,
            [website.id, classData.id]
          ),
          queryDb(
            `SELECT t.id, t.name, t.email, t.number, t.gender, t.photo_url, t.photo_url AS image,
                    des.title AS designation_title, des.title AS designation,
                    COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username
             FROM website_teachers t
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
             WHERE t.website_id = $1 AND t.is_active = TRUE
             ORDER BY des.display_order ASC NULLS LAST, t.name ASC`,
            [website.id]
          ),
          queryDb(
            `SELECT ah.id, ah.teacher_id, ah.class_id, ah.section_id, t.name, t.photo_url AS image,
                    COALESCE(des.title, 'Faculty Member') AS designation,
                    COALESCE(ah.role, 'Class Head') AS role,
                    t.email, COALESCE(t.phone, t.number) AS phone,
                    COALESCE(NULLIF(t.username, ''), NULLIF(split_part(t.email, '@', 1), ''), t.id::text) AS username
             FROM website_academic_head ah
             JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
             LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
             WHERE ah.website_id = $1 AND ah.class_id = $2 AND ah.is_active = TRUE AND t.is_active = TRUE
             ORDER BY (ah.section_id IS NULL) DESC, ah.id ASC
             LIMIT 1`,
            [website.id, classData.id]
          ),
          queryDb(
            `SELECT id, title, expense_type, frequency, amount, currency, description, is_featured, display_order
             FROM website_academic_expenses
             WHERE website_id = $1 AND status = 'active' AND (class_id = $2 OR class_id IS NULL)
             ORDER BY is_featured DESC, display_order ASC, id ASC`,
            [website.id, classData.id]
          ).catch(() => ({ rows: [] })),
        ]);

        return {
          ...classData,
          class_head: headRes.rows[0] || null,
          sections: sectionsRes.rows || [],
          subjects: subjectsRes.rows || [],
          teachers: teachersRes.rows || [],
          academic_expenses: expensesRes.rows || [],
        };
      },
      120
    );

    if (!fullClass) {
      return NextResponse.json({ success: false, error: 'Class not found.' }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: [fullClass],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      class: fullClass,
      payload: {
        class: fullClass,
        subjects: fullClass.subjects,
        sections: fullClass.sections,
        teachers: fullClass.teachers,
      },
    });
  } catch (err) {
    console.error('GET /api/[domain]/home/classes/[slug] error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load class details.' }, { status: 500 });
  }
}
