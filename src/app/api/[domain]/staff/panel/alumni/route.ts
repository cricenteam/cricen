import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStaffModuleAccess, getStaffModuleActionPermissions } from 'src/lib/middleware/staff';
import { fetchAlumniCache, invalidateAlumniCache } from 'src/lib/redis/redisClient';

const ALUMNI_MODULES = ['alumni', 'alumni-list', 'alumni-create', 'sis', 'student-exits'];

function parsePositiveInt(val: any): number | null {
    const n = Number(val);
    return Number.isInteger(n) && n > 0 ? n : null;
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, ALUMNI_MODULES, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const permissions = getStaffModuleActionPermissions(auth, ALUMNI_MODULES);
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search')?.trim() || '';
        const graduationYear = searchParams.get('graduation_year')?.trim() || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '25', 10) || 25));
        const offset = (page - 1) * limit;

        const data = await fetchAlumniCache(website.id, `staff:list:${graduationYear}:${search}:${page}:${limit}`, async () => {
            const conditions = ['a.website_id = $1'];
            const params: any[] = [website.id];
            if (graduationYear && graduationYear !== 'all') {
                const yr = parseInt(graduationYear, 10);
                if (!isNaN(yr)) {
                    params.push(yr);
                    conditions.push(`a.graduation_year = $${params.length}`);
                }
            }
            if (search) {
                params.push(`%${search}%`);
                conditions.push(
                    `(a.name ILIKE $${params.length} OR COALESCE(a.email,'') ILIKE $${params.length} OR COALESCE(a.phone,'') ILIKE $${params.length} OR COALESCE(a.current_profession,'') ILIKE $${params.length} OR COALESCE(a.company_name,'') ILIKE $${params.length} OR COALESCE(a.passing_class,'') ILIKE $${params.length})`
                );
            }
            const whereClause = `WHERE ${conditions.join(' AND ')}`;
            const [countRes, listRes, yearsRes] = await Promise.all([
                queryDb(`SELECT COUNT(*)::int AS total FROM website_alumni_records a ${whereClause}`, params),
                queryDb(
                    `SELECT a.*, s.registration_no
                     FROM website_alumni_records a
                     LEFT JOIN website_students s ON s.id = a.student_id
                     ${whereClause}
                     ORDER BY a.graduation_year DESC NULLS LAST, a.id DESC
                     LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
                    [...params, limit, offset]
                ),
                queryDb(
                    `SELECT DISTINCT graduation_year FROM website_alumni_records WHERE website_id = $1 AND graduation_year IS NOT NULL ORDER BY graduation_year DESC`,
                    [website.id]
                ),
            ]);
            const total = countRes.rows[0]?.total || 0;
            return {
                alumni: listRes.rows,
                years: yearsRes.rows.map((r: any) => r.graduation_year),
                pagination: { page, limit, total, totalPages: Math.ceil(total / limit) || 1 },
            };
        }, 90);

        return NextResponse.json({
            success: true,
            permissions,
            ...data,
        });
    } catch (error: any) {
        console.error('Error fetching alumni records:', error);
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, ALUMNI_MODULES, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const name = String(body.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Alumni full name is required.' }, { status: 400 });
        }
        const studentId = body.student_id ? parsePositiveInt(body.student_id) : null;
        if (body.student_id && !studentId) {
            return NextResponse.json({ success: false, error: 'Invalid numeric student_id.' }, { status: 400 });
        }
        if (studentId) {
            const stuCheck = await queryDb(`SELECT id FROM website_students WHERE id = $1 AND website_id = $2 LIMIT 1`, [studentId, website.id]);
            if (stuCheck.rowCount === 0) {
                return NextResponse.json({ success: false, error: 'Referenced student not found.' }, { status: 404 });
            }
        }
        const gradYearRaw = body.graduation_year;
        const gradYear = gradYearRaw !== undefined && gradYearRaw !== null && String(gradYearRaw).trim() !== ''
            ? parseInt(String(gradYearRaw), 10)
            : null;
        if (gradYear !== null && isNaN(gradYear)) {
            return NextResponse.json({ success: false, error: 'Invalid graduation year.' }, { status: 400 });
        }

        const res = await queryDb(
            `INSERT INTO website_alumni_records (
                website_id, student_id, name, graduation_year, passing_class,
                email, phone, current_profession, company_name, higher_study_institute,
                achievements, photo_url
            ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)
            RETURNING *`,
            [
                website.id,
                studentId,
                name,
                gradYear,
                body.passing_class ? String(body.passing_class).trim() : null,
                body.email ? String(body.email).trim() : null,
                body.phone ? String(body.phone).trim() : null,
                body.current_profession ? String(body.current_profession).trim() : null,
                body.company_name ? String(body.company_name).trim() : null,
                body.higher_study_institute ? String(body.higher_study_institute).trim() : null,
                body.achievements ? String(body.achievements).trim() : null,
                body.photo_url ? String(body.photo_url).trim() : null,
            ]
        );
        await invalidateAlumniCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Alumni profile added successfully.',
            alumni: res.rows[0],
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error creating alumni record:', error);
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, ALUMNI_MODULES, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Alumni record ID is required.' }, { status: 400 });
        }
        const existing = await queryDb(`SELECT * FROM website_alumni_records WHERE id = $1 AND website_id = $2 LIMIT 1`, [parsedId, website.id]);
        if (existing.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Alumni record not found.' }, { status: 404 });
        }
        const cur = existing.rows[0];
        const name = body.name !== undefined ? String(body.name).trim() : cur.name;
        if (!name) {
            return NextResponse.json({ success: false, error: 'Alumni full name cannot be empty.' }, { status: 400 });
        }
        let gradYear = cur.graduation_year;
        if (body.graduation_year !== undefined) {
            if (body.graduation_year === null || String(body.graduation_year).trim() === '') {
                gradYear = null;
            } else {
                const parsedYr = parseInt(String(body.graduation_year), 10);
                if (isNaN(parsedYr)) {
                    return NextResponse.json({ success: false, error: 'Invalid graduation year.' }, { status: 400 });
                }
                gradYear = parsedYr;
            }
        }
        const res = await queryDb(
            `UPDATE website_alumni_records
             SET name = $1,
                 graduation_year = $2,
                 passing_class = $3,
                 email = $4,
                 phone = $5,
                 current_profession = $6,
                 company_name = $7,
                 higher_study_institute = $8,
                 achievements = $9,
                 photo_url = $10,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $11 AND website_id = $12
             RETURNING *`,
            [
                name,
                gradYear,
                body.passing_class !== undefined ? (String(body.passing_class).trim() || null) : cur.passing_class,
                body.email !== undefined ? (String(body.email).trim() || null) : cur.email,
                body.phone !== undefined ? (String(body.phone).trim() || null) : cur.phone,
                body.current_profession !== undefined ? (String(body.current_profession).trim() || null) : cur.current_profession,
                body.company_name !== undefined ? (String(body.company_name).trim() || null) : cur.company_name,
                body.higher_study_institute !== undefined ? (String(body.higher_study_institute).trim() || null) : cur.higher_study_institute,
                body.achievements !== undefined ? (String(body.achievements).trim() || null) : cur.achievements,
                body.photo_url !== undefined ? (String(body.photo_url).trim() || null) : cur.photo_url,
                parsedId,
                website.id,
            ]
        );
        await invalidateAlumniCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Alumni profile updated cleanly.',
            alumni: res.rows[0],
        });
    } catch (error: any) {
        console.error('Error updating alumni record:', error);
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffModuleAccess(request, context, ALUMNI_MODULES, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const body = await request.json().catch(() => ({}));
        const parsedId = parsePositiveInt(searchParams.get('id') || body.id);
        if (!parsedId) {
            return NextResponse.json({ success: false, error: 'Valid numeric Alumni ID required for deletion.' }, { status: 400 });
        }
        const delRes = await queryDb(
            `DELETE FROM website_alumni_records WHERE id = $1 AND website_id = $2 RETURNING id`,
            [parsedId, website.id]
        );
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Alumni record not found.' }, { status: 404 });
        }
        await invalidateAlumniCache(website.id);
        return NextResponse.json({ success: true, message: 'Alumni record deleted cleanly.' });
    } catch (error: any) {
        console.error('Error deleting alumni record:', error);
        return NextResponse.json({ success: false, error: error.message || 'Server error' }, { status: 500 });
    }
}
