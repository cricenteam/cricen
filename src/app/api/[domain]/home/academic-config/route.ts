import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }

        const academicConfig = await getWebsiteAcademicConfig(website);
        const primaryCol = academicConfig.primary_col || 'class';

        const [deptRes, classRes, sessionRes, semesterRes, sectionRes] = await Promise.all([
            academicConfig.use_department || primaryCol === 'department'
                ? queryDb(
                    `SELECT d.id,
                            d.name,
                            COALESCE(d.slug, LOWER(REGEXP_REPLACE(REGEXP_REPLACE(TRIM(d.name), '[^a-zA-Z0-9\\s-]', '', 'g'), '\\s+', '-', 'g'))) AS slug,
                            d.code,
                            d.description,
                            di.motto,
                            di.summary,
                            COALESCE((SELECT COUNT(DISTINCT was.class_id) FROM website_academic_subject was WHERE was.website_id = d.website_id AND was.department_id = d.id AND was.class_id IS NOT NULL), 0)::int AS class_count
                     FROM website_departments d
                     LEFT JOIN website_department_information di ON di.department_id = d.id AND di.website_id = d.website_id
                     WHERE d.website_id = $1 AND d.is_active = TRUE
                     ORDER BY d.order_no ASC, d.name ASC, d.id ASC`,
                    [website.id]
                ).catch(async () =>
                    queryDb(
                        `SELECT id, name, slug, code, description FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, name ASC, id ASC`,
                        [website.id]
                    )
                )
                : Promise.resolve({ rows: [] }),

            academicConfig.use_class || primaryCol === 'class'
                ? queryDb(
                    `SELECT c.id,
                            c.name,
                            c.code,
                            c.max_seats,
                            c.description,
                            ci.motto,
                            ci.summary,
                            COALESCE((SELECT COUNT(*) FROM website_academic_subject was WHERE was.class_id = c.id AND was.website_id = c.website_id), 0)::int AS subject_count
                     FROM website_classes c
                     LEFT JOIN website_class_information ci ON ci.class_id = c.id AND ci.website_id = c.website_id
                     WHERE c.website_id = $1
                     ORDER BY c.name ASC, c.id ASC`,
                    [website.id]
                ).catch(async () =>
                    queryDb(
                        `SELECT id, name, code, max_seats, description FROM website_classes WHERE website_id = $1 ORDER BY name ASC, id ASC`,
                        [website.id]
                    )
                )
                : Promise.resolve({ rows: [] }),

            academicConfig.use_session || primaryCol === 'session'
                ? queryDb(
                    `SELECT id, name, status, created_at
                     FROM website_sessions
                     WHERE website_id = $1 AND status IN ('active', 'upcoming')
                     ORDER BY (status = 'active') DESC, name DESC, id DESC`,
                    [website.id]
                ).catch(() => ({ rows: [] }))
                : Promise.resolve({ rows: [] }),

            academicConfig.use_semester || primaryCol === 'semester'
                ? queryDb(
                    `SELECT id, name, code, order_no, description, status, created_at
                     FROM website_semesters
                     WHERE website_id = $1 AND status IN ('active', 'upcoming')
                     ORDER BY (status = 'active') DESC, order_no ASC, name ASC, id DESC`,
                    [website.id]
                ).catch(() => ({ rows: [] }))
                : Promise.resolve({ rows: [] }),

            academicConfig.use_section || primaryCol === 'section'
                ? queryDb(
                    `SELECT id, name, capacity, room_number
                     FROM website_sections
                     WHERE website_id = $1
                     ORDER BY name ASC, id ASC`,
                    [website.id]
                ).catch(() => ({ rows: [] }))
                : Promise.resolve({ rows: [] }),
        ]);

        const departments = deptRes.rows || [];
        const classes = classRes.rows || [];
        const sessions = sessionRes.rows || [];
        const semesters = semesterRes.rows || [];
        const sections = sectionRes.rows || [];

        const primaryItems =
            primaryCol === 'department'
                ? departments
                : primaryCol === 'session'
                    ? sessions
                    : primaryCol === 'semester'
                        ? semesters
                        : primaryCol === 'section'
                            ? sections
                            : classes;

        const payload = {
            academic_config: academicConfig,
            primary_col: primaryCol,
            primary_label: academicConfig.labels?.[primaryCol] || 'Academic',
            primary_items: primaryItems,
            departments,
            classes,
            sessions,
            semesters,
            sections,
        };

        return NextResponse.json({
            success: true,
            data: primaryItems,
            meta: {
                total: primaryItems.length,
                limit: primaryItems.length || 1,
                offset: 0,
                hasMore: false,
            },
            ...payload,
            payload,
        });
    } catch (error: any) {
        console.error('Error fetching public academic config:', error);
        return NextResponse.json({ success: false, error: 'Failed to load academic config.' }, { status: 500 });
    }
}
