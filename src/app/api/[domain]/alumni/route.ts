import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { fetchAlumniCache } from 'src/lib/redis/redisClient';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const limitParam = searchParams.get('limit');
        const yearParam = searchParams.get('year')?.trim() || '';
        const parsedLimit = limitParam ? parseInt(limitParam, 10) : NaN;
        const clampedLimit = !isNaN(parsedLimit) && parsedLimit > 0 ? Math.min(100, parsedLimit) : 0;
        const academicConfig = await getWebsiteAcademicConfig(website);

        const data = await fetchAlumniCache(website.id, `public:${yearParam}:${clampedLimit}`, async () => {
            const gradConditions = ['wg.website_id = $1'];
            const gradParams: any[] = [website.id];
            if (yearParam && yearParam !== 'all' && !isNaN(parseInt(yearParam, 10))) {
                gradParams.push(parseInt(yearParam, 10));
                gradConditions.push(`wg.graduation_year = $${gradParams.length}`);
            }

            const gradRes = await queryDb(
                `SELECT
                   wg.id,
                   wg.student_id,
                   COALESCE(i.name, i.data->>'name', 'Graduate') AS name,
                   wg.graduation_year,
                   wg.graduation_date,
                   wg.remarks,
                   d.name AS department_name,
                   c.name AS class_name,
                   ses.name AS session_name,
                   sem.name AS semester_name,
                   pic.image_url AS photo_url
                 FROM website_graduated_students wg
                 JOIN website_students s ON s.id = wg.student_id
                 LEFT JOIN website_student_info i ON i.student_id = s.id
                 LEFT JOIN website_departments d ON d.id = COALESCE(wg.department_id, s.department_id)
                 LEFT JOIN website_classes c ON c.id = COALESCE(wg.class_id, s.class_id)
                 LEFT JOIN website_sessions ses ON ses.id = COALESCE(wg.session_id, s.session_id)
                 LEFT JOIN website_semesters sem ON sem.id = COALESCE(wg.semester_id, s.semester_id)
                 LEFT JOIN LATERAL (
                   SELECT image_url FROM website_student_pictures
                   WHERE student_id = s.id AND is_primary = TRUE
                   ORDER BY id DESC LIMIT 1
                 ) pic ON true
                 WHERE ${gradConditions.join(' AND ')}
                 ORDER BY wg.graduation_year DESC, wg.graduation_date DESC, wg.id DESC`,
                gradParams
            );

            const recConditions = ['website_id = $1'];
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

            const combined = [...gradItems, ...manualItems];
            const finalRows = clampedLimit > 0 ? combined.slice(0, clampedLimit) : combined;
            return { alumni: finalRows, total: finalRows.length };
        }, 120);

        return NextResponse.json({
            success: true,
            alumni: data.alumni,
            payload: { alumni: data.alumni, academicConfig },
            academicConfig,
            total: data.total,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}
