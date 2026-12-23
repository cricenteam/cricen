import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAlumniCache } from 'src/lib/redis/redisClient';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { buildHomeListResponse, parseHomeFilters, sanitizeRowMediaUrls } from 'src/lib/themes/homeApiUtils';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const parsed = parseHomeFilters(request, {
            defaultLimit: 50,
            defaultSort: 'desc',
            allowedOrderBy: { graduation_year: 'graduation_year', name: 'name', id: 'id' },
            defaultOrderByKey: 'graduation_year',
        });
        if (!parsed.ok) {
            return NextResponse.json({ success: false, error: parsed.error }, { status: 400 });
        }
        const filters = parsed.data;
        const { searchParams } = new URL(request.url);
        const yearParam = searchParams.get('year')?.trim() || '';
        const academicConfig = await getWebsiteAcademicConfig(website);

        const data = await fetchAlumniCache(website.id, `public:${yearParam}:${filters.cacheKeySuffix}`, async () => {
            const gradConditions = [`e.website_id = $1`, `e.exit_type = 'graduated'`];
            const gradParams: any[] = [website.id];
            if (yearParam && yearParam !== 'all' && !isNaN(parseInt(yearParam, 10))) {
                gradParams.push(parseInt(yearParam, 10));
                gradConditions.push(`COALESCE(e.graduation_year, EXTRACT(YEAR FROM e.exit_date)::int) = $${gradParams.length}`);
            }

            const gradRes = await queryDb(
                `SELECT
                   e.id,
                   e.student_id,
                   COALESCE(i.name, i.data->>'name', 'Graduate') AS name,
                   COALESCE(e.graduation_year, EXTRACT(YEAR FROM e.exit_date)::int) AS graduation_year,
                   e.exit_date AS graduation_date,
                   COALESCE(e.remarks, e.reason) AS remarks,
                   d.name AS department_name,
                   c.name AS class_name,
                   ses.name AS session_name,
                   sem.name AS semester_name,
                   pic.image_url AS photo_url
                 FROM website_student_exits e
                 JOIN website_students s ON s.id = e.student_id
                 LEFT JOIN website_student_info i ON i.student_id = s.id
                 LEFT JOIN website_departments d ON d.id = COALESCE(e.last_department_id, s.department_id)
                 LEFT JOIN website_classes c ON c.id = COALESCE(e.last_class_id, s.class_id)
                 LEFT JOIN website_sessions ses ON ses.id = COALESCE(e.last_session_id, s.session_id)
                 LEFT JOIN website_semesters sem ON sem.id = COALESCE(e.last_semester_id, s.semester_id)
                 LEFT JOIN LATERAL (
                   SELECT image_url FROM website_student_pictures
                   WHERE student_id = s.id AND is_primary = TRUE
                   ORDER BY id DESC LIMIT 1
                 ) pic ON true
                 WHERE ${gradConditions.join(' AND ')}
                 ORDER BY COALESCE(e.graduation_year, EXTRACT(YEAR FROM e.exit_date)::int) DESC, e.exit_date DESC, e.id DESC`,
                gradParams
            );

            const recConditions = [
                'website_id = $1',
                `NOT EXISTS (SELECT 1 FROM website_student_exits e WHERE e.website_id = website_alumni_records.website_id AND e.student_id = website_alumni_records.student_id AND e.exit_type <> 'graduated')`,
            ];
            const recParams: any[] = [website.id];
            if (yearParam && yearParam !== 'all' && !isNaN(parseInt(yearParam, 10))) {
                recParams.push(parseInt(yearParam, 10));
                recConditions.push(`graduation_year = $${recParams.length}`);
            }
            const recRes = await queryDb(
                `SELECT id, student_id, name, graduation_year, passing_class,
                        current_profession, company_name, higher_study_institute, achievements, photo_url
                 FROM website_alumni_records
                 WHERE ${recConditions.join(' AND ')}
                 ORDER BY graduation_year DESC NULLS LAST, id DESC`,
                recParams
            ).catch(() => ({ rows: [] as any[] }));

            const deptLabel = academicConfig.labels?.department || 'Department';
            const classLabel = academicConfig.labels?.class || 'Class';
            const sessionLabel = academicConfig.labels?.session || 'Session';
            const semesterLabel = academicConfig.labels?.semester || 'Semester';

            const gradItems = gradRes.rows.map((r: any) => {
                const departmentName = academicConfig.use_department ? (r.department_name || null) : null;
                const className = academicConfig.use_class ? (r.class_name || null) : null;
                const sessionName = academicConfig.use_session ? (r.session_name || null) : null;
                const semesterName = academicConfig.use_semester ? (r.semester_name || null) : null;
                const cohortParts = [
                    departmentName ? `${deptLabel}: ${departmentName}` : null,
                    className ? `${classLabel}: ${className}` : null,
                    sessionName ? `${sessionLabel}: ${sessionName}` : null,
                    semesterName ? `${semesterLabel}: ${semesterName}` : null,
                ].filter(Boolean);

                return {
                    id: `grad-${r.id}`,
                    student_id: r.student_id,
                    name: r.name,
                    graduation_year: r.graduation_year,
                    graduation_date: r.graduation_date,
                    department_name: departmentName,
                    class_name: className,
                    session_name: sessionName,
                    semester_name: semesterName,
                    passing_class: cohortParts.join(' • ') || `Batch ${r.graduation_year}`,
                    current_profession: cohortParts.join(' • ') || `Graduated ${r.graduation_year}`,
                    achievements: r.remarks || '',
                    photo_url: r.photo_url || '',
                };
            });

            const existingStudentIds = new Set(gradItems.map((g: any) => Number(g.student_id)).filter(Boolean));
            const manualItems = (recRes.rows || [])
                .filter((r: any) => !r.student_id || !existingStudentIds.has(Number(r.student_id)))
                .map((r: any) => ({
                    id: r.id,
                    student_id: r.student_id || null,
                    name: r.name,
                    graduation_year: r.graduation_year,
                    passing_class: r.passing_class || '',
                    department_name: null,
                    class_name: r.passing_class || null,
                    session_name: null,
                    semester_name: null,
                    current_profession: r.current_profession || r.passing_class || '',
                    company_name: r.company_name || '',
                    higher_study_institute: r.higher_study_institute || '',
                    achievements: r.achievements || '',
                    photo_url: r.photo_url || '',
                }));

            let combined = [...gradItems, ...manualItems].map((row: any) =>
                sanitizeRowMediaUrls(row, ['photo_url'])
            );
            if (filters.id) {
                combined = combined.filter((r: any) => String(r.student_id) === String(filters.id) || String(r.id) === String(filters.id));
            }
            if (filters.search) {
                const q = filters.search.toLowerCase();
                combined = combined.filter((r: any) =>
                    String(r.name || '').toLowerCase().includes(q) ||
                    String(r.department_name || '').toLowerCase().includes(q) ||
                    String(r.class_name || '').toLowerCase().includes(q) ||
                    String(r.current_profession || '').toLowerCase().includes(q)
                );
            }
            if (filters.orderDir === 'ASC') {
                combined.reverse();
            }
            const total = combined.length;
            const finalRows = combined.slice(filters.offset, filters.offset + filters.limit);
            return { alumni: finalRows, total };
        }, 120);

        const rows = Array.isArray(data.alumni) ? data.alumni : [];
        const total = Number(data.total ?? rows.length);
        return NextResponse.json(
            buildHomeListResponse(rows, total, filters, {
                alumni: rows,
                payload: { alumni: rows, academicConfig },
                academicConfig,
                total,
            })
        );
    } catch (error: any) {
        return NextResponse.json({ success: false, error: 'Failed to load alumni.' }, { status: 500 });
    }
}
