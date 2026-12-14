import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { fetchAlumniCache, invalidateAlumniCache } from 'src/lib/redis/redisClient';

const PROGRESSION_MODULES = [
    'alumni',
    'alumni-list',
    'alumni-create',
    'academic-progression',
    'students',
    'academics',
];

function parsePositiveInt(val: any): number | null {
    const parsed = Number.parseInt(String(val ?? ''), 10);
    return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, PROGRESSION_MODULES, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;

        const data = await fetchAlumniCache(websiteId, 'staff:academic_progression', async () => {
            const [promotionsRes, alumniRes] = await Promise.all([
                queryDb(
                    `SELECT p.*, COALESCE(i.name, i.data->>'name') as student_name
                     FROM website_student_promotions p
                     JOIN website_students s ON s.id = p.student_id
                     LEFT JOIN website_student_info i ON i.student_id = s.id
                     WHERE p.website_id = $1
                     ORDER BY p.created_at DESC
                     LIMIT 50`,
                    [websiteId]
                ),
                queryDb(
                    `SELECT * FROM website_alumni_records WHERE website_id = $1 ORDER BY graduation_year DESC, name ASC`,
                    [websiteId]
                ),
            ]);
            return {
                promotions: promotionsRes.rows || [],
                alumni: alumniRes.rows || [],
            };
        });

        return NextResponse.json({
            success: true,
            promotions: data.promotions,
            alumni: data.alumni,
        });
    } catch (error: any) {
        console.error('Error in academic-progression GET:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, PROGRESSION_MODULES, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { action } = body;
        const websiteId = auth.website.id;

        if (action === 'record_promotion') {
            const { student_id, from_department_id, to_department_id, from_session_id, to_session_id, from_semester_id, to_semester_id, from_class_id, to_class_id, from_section_id, to_section_id, new_roll, previous_roll, promotion_type, remarks } = body;
            const parsedStudentId = parsePositiveInt(student_id);
            if (!parsedStudentId) {
                return NextResponse.json({ success: false, error: 'Valid student ID required' }, { status: 400 });
            }
            const stuRes = await queryDb(
                `SELECT id, department_id, session_id, semester_id, class_id, section_id, roll_no FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`,
                [parsedStudentId, websiteId]
            );
            if (stuRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Student not found in this institution' }, { status: 404 });
            }
            const cur = stuRes.rows[0];
            const res = await queryDb(
                `INSERT INTO website_student_promotions (
                    website_id, student_id,
                    from_department_id, to_department_id,
                    from_session_id, to_session_id,
                    from_semester_id, to_semester_id,
                    from_class_id, to_class_id,
                    from_section_id, to_section_id,
                    previous_roll, new_roll, promotion_type, remarks
                 )
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
                 RETURNING *`,
                [
                    websiteId,
                    parsedStudentId,
                    parsePositiveInt(from_department_id) ?? cur.department_id ?? null,
                    parsePositiveInt(to_department_id) ?? cur.department_id ?? null,
                    parsePositiveInt(from_session_id) ?? cur.session_id ?? null,
                    parsePositiveInt(to_session_id) ?? cur.session_id ?? null,
                    parsePositiveInt(from_semester_id) ?? cur.semester_id ?? null,
                    parsePositiveInt(to_semester_id) ?? cur.semester_id ?? null,
                    parsePositiveInt(from_class_id) ?? cur.class_id ?? null,
                    parsePositiveInt(to_class_id) ?? cur.class_id ?? null,
                    parsePositiveInt(from_section_id) ?? cur.section_id ?? null,
                    parsePositiveInt(to_section_id) ?? cur.section_id ?? null,
                    previous_roll ? String(previous_roll).trim() : (cur.roll_no || null),
                    new_roll ? String(new_roll).trim() : (cur.roll_no || null),
                    promotion_type === 'merit' || promotion_type === 'manual' ? promotion_type : 'general',
                    remarks ? String(remarks).trim() : null,
                ]
            );
            await invalidateAlumniCache(websiteId);
            return NextResponse.json({ success: true, message: 'Student promotion logged', promotion: res.rows[0] });
        }

        if (action === 'add_alumni') {
            const { name, graduation_year, passing_class, email, phone, current_profession, company_name } = body;
            const parsedYear = parsePositiveInt(graduation_year);
            if (!name || !String(name).trim() || !parsedYear) {
                return NextResponse.json({ success: false, error: 'Valid name and numeric graduation year are required' }, { status: 400 });
            }
            const res = await queryDb(
                `INSERT INTO website_alumni_records (website_id, name, graduation_year, passing_class, email, phone, current_profession, company_name)
                 VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
                 RETURNING *`,
                [
                    websiteId,
                    String(name).trim(),
                    parsedYear,
                    passing_class ? String(passing_class).trim() : null,
                    email ? String(email).trim() : null,
                    phone ? String(phone).trim() : null,
                    current_profession ? String(current_profession).trim() : null,
                    company_name ? String(company_name).trim() : null,
                ]
            );
            await invalidateAlumniCache(websiteId);
            return NextResponse.json({ success: true, message: 'Alumni profile saved', alumni: res.rows[0] });
        }

        return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
    } catch (error: any) {
        console.error('Error in academic-progression POST:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, PROGRESSION_MODULES, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const alumniId = parsePositiveInt(searchParams.get('alumni_id'));
        const websiteId = auth.website.id;

        if (!alumniId) {
            return NextResponse.json({ success: false, error: 'Valid alumni_id is required' }, { status: 400 });
        }

        const delRes = await queryDb(
            `DELETE FROM website_alumni_records WHERE id = $1 AND website_id = $2 RETURNING id`,
            [alumniId, websiteId]
        );
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Alumni record not found' }, { status: 404 });
        }

        await invalidateAlumniCache(websiteId);
        return NextResponse.json({ success: true, message: 'Alumni record removed' });
    } catch (error: any) {
        console.error('Error in academic-progression DELETE:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
