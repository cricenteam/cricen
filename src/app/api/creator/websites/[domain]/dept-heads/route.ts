import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import {
    fetchAcademicHeadsCache,
    invalidateAcademicHeadsCache,
    invalidateTeachersCache,
} from 'src/lib/redis/redisClient';

const HEAD_MODULES = [
    'department-head',
    'academic-heads',
    'departments',
    'classes',
    'sections',
    'class-setup',
    'routine',
    'teachers',
    'teacher-list',
];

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
           ah.session_id,
           ah.class_id,
           ah.section_id,
           ah.role,
           ah.remarks,
           ah.is_active,
           ah.assigned_by_staff_id,
           ah.created_at,
           ah.updated_at,
           t.name,
           t.name AS teacher_name,
           t.email,
           t.email AS teacher_email,
           COALESCE(t.phone, t.number) AS phone,
           t.photo_url AS image,
           t.photo_url,
           t.joining_date,
           t.designation_id,
           t.is_active AS teacher_is_active,
           t.is_registered AS teacher_is_registered,
           COALESCE(des.title, 'Faculty Member') AS designation,
           COALESCE(des.title, 'Faculty Member') AS designation_title,
           COALESCE(split_part(t.email, '@', 1), t.id::text) AS username,
           d.name AS department_name,
           d.slug AS department_slug,
           d.code AS department_code,
           s.name AS session_name,
           c.name AS class_name,
           c.code AS class_code,
           sec.name AS section_name
    FROM website_academic_head ah
    JOIN website_teachers t ON t.id = ah.teacher_id AND t.website_id = ah.website_id
    LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
    LEFT JOIN website_departments d ON d.id = ah.department_id AND d.website_id = ah.website_id
    LEFT JOIN website_sessions s ON s.id = ah.session_id AND s.website_id = ah.website_id
    LEFT JOIN website_classes c ON c.id = ah.class_id AND c.website_id = ah.website_id
    LEFT JOIN website_sections sec ON sec.id = ah.section_id AND sec.website_id = ah.website_id
`;

function resolveDefaultHeadRole(config: any, scopes: { departmentId: number | null; sessionId: number | null; classId: number | null; sectionId: number | null }) {
    const labels = config?.labels || {};
    if (scopes.departmentId && !scopes.classId && !scopes.sectionId) {
        return `Head of ${labels.department || 'Department'}`;
    }
    if (scopes.classId && !scopes.departmentId && !scopes.sectionId) {
        return `${labels.class || 'Class'} Head`;
    }
    if (scopes.sectionId && !scopes.departmentId && !scopes.classId) {
        return `${labels.section || 'Section'} Head`;
    }
    return 'Academic Head';
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const config = await getWebsiteAcademicConfig(auth.website);
        const allEnabledDimensions = getEnabledAcademicDimensions(config);
        const enabledDimensions = allEnabledDimensions.filter((d) => d !== 'session');
        const { searchParams } = new URL(request.url);

        const departmentId = parseNullableId(searchParams.get('department_id'));
        const sessionId = parseNullableId(searchParams.get('session_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const teacherId = parseNullableId(searchParams.get('teacher_id'));
        const search = searchParams.get('search')?.trim() || '';

        const cacheKey = JSON.stringify({
            departmentId,
            sessionId,
            classId,
            sectionId,
            teacherId,
            search,
            primary_col: config.primary_col,
            use_department: config.use_department,
            use_session: config.use_session,
            use_class: config.use_class,
            use_section: config.use_section,
        });

        const baseData = await fetchAcademicHeadsCache(websiteId, cacheKey, async () => {
            let query = `${ENRICHED_HEAD_SELECT} WHERE ah.website_id = $1`;
            const params: any[] = [websiteId];

            if (departmentId) {
                params.push(departmentId);
                query += ` AND ah.department_id = $${params.length}`;
            }
            if (sessionId) {
                params.push(sessionId);
                query += ` AND ah.session_id = $${params.length}`;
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
                    COALESCE(ah.role, '') ILIKE $${params.length} OR
                    COALESCE(d.name, '') ILIKE $${params.length} OR
                    COALESCE(s.name, '') ILIKE $${params.length} OR
                    COALESCE(c.name, '') ILIKE $${params.length} OR
                    COALESCE(sec.name, '') ILIKE $${params.length}
                )`;
            }

            query += ` ORDER BY d.name ASC NULLS LAST, c.name ASC NULLS LAST, sec.name ASC NULLS LAST, t.name ASC, ah.id DESC`;

            const [headsRes, departmentsRes, sessionsRes, classesRes, sectionsRes, teachersRes] = await Promise.all([
                queryDb(query, params),
                config.use_department
                    ? queryDb(`SELECT id, name, slug, code, is_active FROM website_departments WHERE website_id = $1 ORDER BY is_active DESC, order_no ASC, name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_session
                    ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_class
                    ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_section
                    ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                queryDb(
                    `SELECT t.id,
                            t.name,
                            t.email,
                            COALESCE(t.phone, t.number) AS phone,
                            t.photo_url AS image,
                            t.photo_url,
                            t.designation_id,
                            t.is_active,
                            t.is_registered,
                            des.title AS designation,
                            des.title AS designation_title,
                            des.display_order AS designation_order
                     FROM website_teachers t
                     LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
                     WHERE t.website_id = $1
                     ORDER BY t.is_active DESC, des.display_order ASC NULLS LAST, t.name ASC`,
                    [websiteId]
                ),
            ]);

            return {
                academic_heads: headsRes.rows,
                dept_heads: headsRes.rows,
                department_heads: headsRes.rows,
                available_departments: departmentsRes.rows,
                available_sessions: sessionsRes.rows,
                available_classes: classesRes.rows,
                available_sections: sectionsRes.rows,
                available_teachers: teachersRes.rows,
                departments: departmentsRes.rows,
                sessions: sessionsRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
                teachers: teachersRes.rows,
                total: headsRes.rowCount,
            };
        });

        const payload = {
            academicConfig: config,
            enabledDimensions,
            allEnabledDimensions,
            locked: allEnabledDimensions.length === 0,
            permissions: getStaffModuleActionPermissions(auth, HEAD_MODULES),
            ...baseData,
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
        const allEnabledDims = getEnabledAcademicDimensions(config);
        if (allEnabledDims.length === 0) {
            return NextResponse.json({ success: false, locked: true, error: 'Academic head scopes are disabled in Education System settings.' }, { status: 403 });
        }
        const body = await request.json().catch(() => ({}));

        const teacherId = parseNullableId(body.teacher_id);
        const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
        const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
        const classId = config.use_class ? parseNullableId(body.class_id) : null;
        const sectionId = config.use_section ? parseNullableId(body.section_id) : null;
        const staffId = auth.isCreator
            ? null
            : (Number(auth.staff?.id || auth.staffSession?.staff_id || auth.staffSession?.id) || null);

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Please select a teacher.' }, { status: 400 });
        }
        if (!departmentId && !sessionId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'Please select at least one enabled academic scope.' }, { status: 400 });
        }

        const [teacherCheck, deptCheck, sessionCheck, classCheck, secCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);
        if (teacherCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected teacher not found in this institution.' }, { status: 404 });
        }
        if (deptCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected department not found.' }, { status: 404 });
        }
        if (sessionCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected session not found.' }, { status: 404 });
        }
        if (classCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected class not found.' }, { status: 404 });
        }
        if (secCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected section not found.' }, { status: 404 });
        }

        const role = body.role && String(body.role).trim()
            ? String(body.role).trim()
            : resolveDefaultHeadRole(config, { departmentId, sessionId, classId, sectionId });
        const remarks = body.remarks && String(body.remarks).trim() ? String(body.remarks).trim() : null;
        const isActive = body.is_active === undefined ? true : Boolean(body.is_active);

        const existingRes = await queryDb(
            `SELECT id FROM website_academic_head
             WHERE website_id = $1
               AND COALESCE(department_id, 0) = $2
               AND COALESCE(session_id, 0) = $3
               AND COALESCE(class_id, 0) = $4
               AND COALESCE(section_id, 0) = $5
             LIMIT 1`,
            [websiteId, departmentId || 0, sessionId || 0, classId || 0, sectionId || 0]
        );

        let savedId: number;
        if (existingRes.rows.length > 0) {
            savedId = existingRes.rows[0].id;
            await queryDb(
                `UPDATE website_academic_head
                 SET teacher_id = $1,
                     role = $2,
                     remarks = $3,
                     is_active = $4,
                     assigned_by_staff_id = $5,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $6 AND website_id = $7`,
                [teacherId, role, remarks, isActive, staffId, savedId, websiteId]
            );
        } else {
            const insertRes = await queryDb(
                `INSERT INTO website_academic_head (
                    website_id, teacher_id, department_id, session_id, class_id, section_id, role, remarks, is_active, assigned_by_staff_id
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                 RETURNING id`,
                [websiteId, teacherId, departmentId, sessionId, classId, sectionId, role, remarks, isActive, staffId]
            );
            savedId = insertRes.rows[0].id;
        }

        await Promise.all([
            invalidateAcademicHeadsCache(websiteId),
            invalidateTeachersCache(websiteId),
        ]);

        const enriched = await queryDb(`${ENRICHED_HEAD_SELECT} WHERE ah.id = $1 AND ah.website_id = $2`, [savedId, websiteId]);
        const head = enriched.rows[0] || null;

        return NextResponse.json({
            success: true,
            message: 'Head assignment saved successfully.',
            academic_head: head,
            dept_head: head,
            payload: { academic_head: head, dept_head: head },
            paylod: { academic_head: head, dept_head: head },
        }, { status: 201 });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'A head is already assigned for that exact scope.' }, { status: 409 });
        }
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
        const sessionId = config.use_session ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id) : null;
        const classId = config.use_class ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id) : null;
        const sectionId = config.use_section ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id) : null;

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Please select a valid teacher.' }, { status: 400 });
        }
        if (!departmentId && !sessionId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'At least one academic scope must remain selected.' }, { status: 400 });
        }

        const [teacherCheck, deptCheck, sessionCheck, classCheck, secCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);
        if (teacherCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected teacher not found.' }, { status: 404 });
        }
        if (deptCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected department not found.' }, { status: 404 });
        }
        if (sessionCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected session not found.' }, { status: 404 });
        }
        if (classCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected class not found.' }, { status: 404 });
        }
        if (secCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected section not found.' }, { status: 404 });
        }

        const role = body.role !== undefined
            ? (String(body.role).trim() || resolveDefaultHeadRole(config, { departmentId, sessionId, classId, sectionId }))
            : (existing.role || resolveDefaultHeadRole(config, { departmentId, sessionId, classId, sectionId }));
        const remarks = body.remarks !== undefined ? (body.remarks ? String(body.remarks).trim() : null) : existing.remarks;
        const isActive = body.is_active !== undefined ? Boolean(body.is_active) : Boolean(existing.is_active ?? true);

        await queryDb(
            `UPDATE website_academic_head
             SET teacher_id = $1,
                 department_id = $2,
                 session_id = $3,
                 class_id = $4,
                 section_id = $5,
                 role = $6,
                 remarks = $7,
                 is_active = $8,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $9 AND website_id = $10`,
            [teacherId, departmentId, sessionId, classId, sectionId, role, remarks, isActive, id, websiteId]
        );

        await Promise.all([
            invalidateAcademicHeadsCache(websiteId),
            invalidateTeachersCache(websiteId),
        ]);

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
            return NextResponse.json({ success: false, error: 'Another head is already assigned for that exact scope.' }, { status: 409 });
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

        await Promise.all([
            invalidateAcademicHeadsCache(auth.website.id),
            invalidateTeachersCache(auth.website.id),
        ]);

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
