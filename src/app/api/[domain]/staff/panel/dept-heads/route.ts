import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';

const HEAD_MODULES = ['department-head', 'departments', 'classes', 'sections', 'class-setup', 'routine'];
async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
    return verifyStaffModuleAccess(request, context, HEAD_MODULES, action);
}

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const n = parseInt(String(val), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
}

const ENRICHED_HEAD_SELECT = `
    SELECT ah.id,
           ah.website_id,
           ah.teacher_id,
           ah.department_id,
           ah.class_id,
           ah.section_id,
           ah.created_at,
           ah.updated_at,
           t.name,
           t.name AS teacher_name,
           t.email,
           t.email AS teacher_email,
           COALESCE(t.phone, t.number) AS phone,
           t.photo_url AS image,
           t.joining_date,
           COALESCE(des.title, 'Academic Head') AS designation,
           COALESCE(split_part(t.email, '@', 1), t.id::text) AS username,
           d.name AS department_name,
           d.slug AS department_slug,
           d.code AS department_code,
           c.name AS class_name,
           c.code AS class_code,
           sec.name AS section_name
    FROM website_academic_head ah
    JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
    LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
    LEFT JOIN website_departments d ON d.id = ah.department_id AND d.website_id = ah.website_id
    LEFT JOIN website_classes c ON c.id = ah.class_id AND c.website_id = ah.website_id
    LEFT JOIN website_sections sec ON sec.id = ah.section_id AND sec.website_id = ah.website_id
`;

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const config = await getWebsiteAcademicConfig(auth.website);
        const enabledDimensions = getEnabledAcademicDimensions(config).filter((d) => d !== 'session');
        const { searchParams } = new URL(request.url);

        const departmentId = parseNullableId(searchParams.get('department_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const teacherId = parseNullableId(searchParams.get('teacher_id'));
        const search = searchParams.get('search')?.trim();

        let query = `${ENRICHED_HEAD_SELECT} WHERE ah.website_id = $1`;
        const params: any[] = [websiteId];

        if (departmentId) {
            params.push(departmentId);
            query += ` AND ah.department_id = $${params.length}`;
        }
        if (classId) {
            params.push(classId);
            query += ` AND ah.class_id = $${params.length}`;
        }
        if (sectionId) {
            params.push(sectionId);
            query += ` AND ah.section_id = $${params.length}`;
        }
        if (teacherId) {
            params.push(teacherId);
            query += ` AND ah.teacher_id = $${params.length}`;
        }
        if (search) {
            params.push(`%${search}%`);
            query += ` AND (
                t.name ILIKE $${params.length} OR
                t.email ILIKE $${params.length} OR
                COALESCE(des.title, '') ILIKE $${params.length} OR
                COALESCE(d.name, '') ILIKE $${params.length} OR
                COALESCE(c.name, '') ILIKE $${params.length} OR
                COALESCE(sec.name, '') ILIKE $${params.length}
            )`;
        }

        query += ` ORDER BY d.name ASC NULLS LAST, c.name ASC NULLS LAST, sec.name ASC NULLS LAST, t.name ASC, ah.id DESC`;

        const [headsRes, departmentsRes, classesRes, sectionsRes, teachersRes] = await Promise.all([
            queryDb(query, params),
            config.use_department
                ? queryDb(`SELECT id, name, slug, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                : Promise.resolve({ rows: [] }),
            config.use_class
                ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                : Promise.resolve({ rows: [] }),
            config.use_section
                ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                : Promise.resolve({ rows: [] }),
            queryDb(
                `SELECT t.id, t.name, t.email, COALESCE(t.phone, t.number) AS phone, t.photo_url AS image, des.title AS designation
                 FROM website_teachers t
                 LEFT JOIN website_teacher_designation des ON des.id = t.designation_id
                 WHERE t.website_id = $1 AND t.is_active = TRUE
                 ORDER BY t.name ASC`,
                [websiteId]
            ),
        ]);

        const payload = {
            academicConfig: config,
            enabledDimensions,
            locked: enabledDimensions.length === 0,
            permissions: getStaffModuleActionPermissions(auth, HEAD_MODULES),
            academic_heads: headsRes.rows,
            dept_heads: headsRes.rows,
            department_heads: headsRes.rows,
            available_departments: departmentsRes.rows,
            available_classes: classesRes.rows,
            available_sections: sectionsRes.rows,
            available_teachers: teachersRes.rows,
            departments: departmentsRes.rows,
            classes: classesRes.rows,
            sections: sectionsRes.rows,
            teachers: teachersRes.rows,
            total: headsRes.rowCount,
        };

        return NextResponse.json({
            success: true,
            ...payload,
            payload,
            paylod: payload,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const config = await getWebsiteAcademicConfig(auth.website);
        const enabledDims = getEnabledAcademicDimensions(config).filter((d) => d !== 'session');
        if (enabledDims.length === 0) {
            return NextResponse.json({ success: false, locked: true, error: 'Academic head scopes are disabled in Education System settings.' }, { status: 403 });
        }
        const body = await request.json().catch(() => ({}));

        const teacherId = parseNullableId(body.teacher_id);
        const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
        const classId = config.use_class ? parseNullableId(body.class_id) : null;
        const sectionId = config.use_section ? parseNullableId(body.section_id) : null;

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Please select a teacher.' }, { status: 400 });
        }
        if (!departmentId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'Please select at least one enabled scope (Department, Class, or Section).' }, { status: 400 });
        }

        const [teacherCheck, deptCheck, classCheck, secCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);
        if (teacherCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected teacher not found.' }, { status: 404 });
        }
        if (deptCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected department not found.' }, { status: 404 });
        }
        if (classCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected class not found.' }, { status: 404 });
        }
        if (secCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected section not found.' }, { status: 404 });
        }

        const existingRes = await queryDb(
            `SELECT id FROM website_academic_head
             WHERE website_id = $1
               AND COALESCE(department_id, 0) = $2
               AND COALESCE(class_id, 0) = $3
               AND COALESCE(section_id, 0) = $4
             LIMIT 1`,
            [websiteId, departmentId || 0, classId || 0, sectionId || 0]
        );

        let savedId: number;
        if (existingRes.rows.length > 0) {
            savedId = existingRes.rows[0].id;
            await queryDb(
                `UPDATE website_academic_head
                 SET teacher_id = $1, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $2 AND website_id = $3`,
                [teacherId, savedId, websiteId]
            );
        } else {
            const insertRes = await queryDb(
                `INSERT INTO website_academic_head (website_id, teacher_id, department_id, class_id, section_id)
                 VALUES ($1, $2, $3, $4, $5)
                 RETURNING id`,
                [websiteId, teacherId, departmentId, classId, sectionId]
            );
            savedId = insertRes.rows[0].id;
        }

        const enriched = await queryDb(`${ENRICHED_HEAD_SELECT} WHERE ah.id = $1 AND ah.website_id = $2`, [savedId, websiteId]);
        const head = enriched.rows[0] || null;

        return NextResponse.json({
            success: true,
            message: 'Academic head assigned successfully.',
            academic_head: head,
            dept_head: head,
            payload: { academic_head: head, dept_head: head },
            paylod: { academic_head: head, dept_head: head },
        }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const config = await getWebsiteAcademicConfig(auth.website);
        const body = await request.json().catch(() => ({}));
        const id = parseNullableId(body.id);

        if (!id) {
            return NextResponse.json({ success: false, error: 'Academic Head ID is required.' }, { status: 400 });
        }

        const existingRes = await queryDb(`SELECT * FROM website_academic_head WHERE id = $1 AND website_id = $2 LIMIT 1`, [id, websiteId]);
        if (existingRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic head record not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];

        const teacherId = body.teacher_id !== undefined ? parseNullableId(body.teacher_id) : existing.teacher_id;
        const departmentId = config.use_department ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id) : null;
        const classId = config.use_class ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id) : null;
        const sectionId = config.use_section ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id) : null;

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Please select a valid teacher.' }, { status: 400 });
        }
        if (!departmentId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'At least one scope (Department, Class, or Section) must remain selected.' }, { status: 400 });
        }

        const [teacherCheck, deptCheck, classCheck, secCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);
        if (teacherCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected teacher not found.' }, { status: 404 });
        }
        if (deptCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected department not found.' }, { status: 404 });
        }
        if (classCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected class not found.' }, { status: 404 });
        }
        if (secCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected section not found.' }, { status: 404 });
        }

        await queryDb(
            `UPDATE website_academic_head
             SET teacher_id = $1,
                 department_id = $2,
                 class_id = $3,
                 section_id = $4,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $5 AND website_id = $6`,
            [teacherId, departmentId, classId, sectionId, id, websiteId]
        );

        const enriched = await queryDb(`${ENRICHED_HEAD_SELECT} WHERE ah.id = $1 AND ah.website_id = $2`, [id, websiteId]);
        const head = enriched.rows[0] || null;

        return NextResponse.json({
            success: true,
            message: 'Academic head updated successfully.',
            academic_head: head,
            dept_head: head,
            payload: { academic_head: head, dept_head: head },
            paylod: { academic_head: head, dept_head: head },
        });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'Another academic head is already assigned for that scope.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { searchParams } = new URL(request.url);
        let id = parseNullableId(searchParams.get('id'));
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = parseNullableId(body.id);
        }

        if (!id) {
            return NextResponse.json({ success: false, error: 'Academic Head ID is required.' }, { status: 400 });
        }

        const deleteRes = await queryDb(
            `DELETE FROM website_academic_head WHERE website_id = $1 AND id = $2 RETURNING id`,
            [auth.website.id, id]
        );
        if (deleteRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic head record not found.' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            message: 'Academic head removed successfully.',
            deleted_id: deleteRes.rows[0].id,
            id: deleteRes.rows[0].id,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
