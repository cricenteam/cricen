import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';

const ACADEMIC_SUBJECT_MODULES = ['subjects', 'class-subject', 'class-routine', 'routine', 'class-setup'];
async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
    return verifyStaffModuleAccess(request, context, ACADEMIC_SUBJECT_MODULES, action);
}

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const parsed = parseInt(String(val), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const ENRICHED_ACADEMIC_SUBJECT_SELECT = `
    SELECT
        was.id,
        was.website_id,
        was.subject_id,
        was.department_id,
        was.session_id,
        was.class_id,
        was.section_id,
        was.full_marks,
        was.pass_marks,
        was.is_optional,
        was.created_at,
        was.updated_at,
        ws.name AS subject_name,
        ws.code AS subject_code,
        ws.type AS subject_type,
        wd.name AS department_name,
        wd.code AS department_code,
        wses.name AS session_name,
        wc.name AS class_name,
        wc.code AS class_code,
        wsec.name AS section_name,
        COALESCE((
            SELECT COUNT(DISTINCT wta.teacher_id)
            FROM website_teacher_academics wta
            WHERE wta.website_id = was.website_id
              AND wta.subject_id = was.subject_id
              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
        ), 0)::int AS teacher_count,
        COALESCE((SELECT COUNT(*) FROM website_routines wr WHERE wr.academic_subject_id = was.id AND wr.website_id = was.website_id), 0)::int AS routine_count,
        (
            SELECT wt.name
            FROM website_teacher_academics wta
            JOIN website_teachers wt ON wt.id = wta.teacher_id
            WHERE wta.website_id = was.website_id
              AND wta.subject_id = was.subject_id
              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
            ORDER BY wta.is_primary DESC, wta.id ASC
            LIMIT 1
        ) AS primary_teacher_name
    FROM website_academic_subjects was
    JOIN website_subjects ws ON ws.id = was.subject_id
    LEFT JOIN website_departments wd ON wd.id = was.department_id
    LEFT JOIN website_sessions wses ON wses.id = was.session_id
    LEFT JOIN website_classes wc ON wc.id = was.class_id
    LEFT JOIN website_sections wsec ON wsec.id = was.section_id
`;

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const config = await getWebsiteAcademicConfig(auth.website);
        const enabledDimensions = getEnabledAcademicDimensions(config);
        const { searchParams } = new URL(request.url);

        const departmentId = parseNullableId(searchParams.get('department_id'));
        const sessionId = parseNullableId(searchParams.get('session_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const subjectId = parseNullableId(searchParams.get('subject_id'));

        let queryText = `${ENRICHED_ACADEMIC_SUBJECT_SELECT} WHERE was.website_id = $1`;
        const params: any[] = [websiteId];

        if (departmentId) {
            params.push(departmentId);
            queryText += ` AND was.department_id = $${params.length}`;
        }
        if (sessionId) {
            params.push(sessionId);
            queryText += ` AND was.session_id = $${params.length}`;
        }
        if (classId) {
            params.push(classId);
            queryText += ` AND was.class_id = $${params.length}`;
        }
        if (sectionId) {
            params.push(sectionId);
            queryText += ` AND was.section_id = $${params.length}`;
        }
        if (subjectId) {
            params.push(subjectId);
            queryText += ` AND was.subject_id = $${params.length}`;
        }

        queryText += ` ORDER BY wd.name ASC NULLS FIRST, wses.name DESC NULLS FIRST, wc.name ASC NULLS FIRST, wsec.name ASC NULLS FIRST, ws.name ASC`;

        const [
            academicSubjectsRes,
            subjectsRes,
            departmentsRes,
            sessionsRes,
            classesRes,
            sectionsRes
        ] = await Promise.all([
            queryDb(queryText, params),
            queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
            config.use_department
                ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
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
        ]);

        const payload = {
            academicConfig: config,
            enabledDimensions,
            permissions: getStaffModuleActionPermissions(auth, ACADEMIC_SUBJECT_MODULES),
            academicSubjects: academicSubjectsRes.rows,
            subjects: subjectsRes.rows,
            departments: departmentsRes.rows,
            sessions: sessionsRes.rows,
            classes: classesRes.rows,
            sections: sectionsRes.rows,
        };

        return NextResponse.json({
            success: true,
            ...payload,
            payload,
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
        const body = await request.json().catch(() => ({}));

        const subjectId = parseNullableId(body.subject_id);
        if (!subjectId) {
            return NextResponse.json({ success: false, error: 'Subject selection is required.' }, { status: 400 });
        }

        const subjectCheck = await queryDb(`SELECT id, type FROM website_subjects WHERE id = $1 AND website_id = $2`, [subjectId, websiteId]);
        if (subjectCheck.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Selected subject was not found.' }, { status: 404 });
        }

        const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
        const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
        const classId = config.use_class ? parseNullableId(body.class_id) : null;
        const sectionId = config.use_section ? parseNullableId(body.section_id) : null;

        if (config.use_department && config.require_department && !departmentId) {
            return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
        }
        if (config.use_session && config.require_session && !sessionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
        }
        if (config.use_class && config.require_class && !classId) {
            return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
        }
        if (config.use_section && config.require_section && !sectionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
        }

        if (!departmentId && !sessionId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'Please select at least one academic scope (e.g. Department, Session, Class, or Section).' }, { status: 400 });
        }

        if (departmentId) {
            const check = await queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]);
            if (check.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid department.' }, { status: 400 });
        }
        if (sessionId) {
            const check = await queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]);
            if (check.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid session.' }, { status: 400 });
        }
        if (classId) {
            const check = await queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]);
            if (check.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid class.' }, { status: 400 });
        }
        if (sectionId) {
            const check = await queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]);
            if (check.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid section.' }, { status: 400 });
        }

        const fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Math.max(0, Number(body.full_marks) || 0) : 100;
        const passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Math.max(0, Number(body.pass_marks) || 0) : 33;
        const isOptional = body.is_optional !== undefined ? Boolean(body.is_optional) : subjectCheck.rows[0].type === 'Optional';

        const insertRes = await queryDb(
            `INSERT INTO website_academic_subjects (
                website_id, subject_id, department_id, session_id, class_id, section_id, full_marks, pass_marks, is_optional
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
            RETURNING id`,
            [websiteId, subjectId, departmentId, sessionId, classId, sectionId, fullMarks, passMarks, isOptional]
        );

        const enriched = await queryDb(`${ENRICHED_ACADEMIC_SUBJECT_SELECT} WHERE was.id = $1`, [insertRes.rows[0].id]);

        return NextResponse.json({
            success: true,
            academicSubject: enriched.rows[0],
            message: 'Subject assigned to academic scope successfully.',
        }, { status: 201 });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'This subject is already assigned to this exact academic combination.' }, { status: 409 });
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
            return NextResponse.json({ success: false, error: 'Assignment ID is required.' }, { status: 400 });
        }

        const existingRes = await queryDb(`SELECT * FROM website_academic_subjects WHERE id = $1 AND website_id = $2`, [id, websiteId]);
        if (existingRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];

        const subjectId = body.subject_id !== undefined ? parseNullableId(body.subject_id) : existing.subject_id;
        if (!subjectId) {
            return NextResponse.json({ success: false, error: 'Valid subject is required.' }, { status: 400 });
        }

        const departmentId = config.use_department
            ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id)
            : null;
        const sessionId = config.use_session
            ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id)
            : null;
        const classId = config.use_class
            ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id)
            : null;
        const sectionId = config.use_section
            ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id)
            : null;

        if (!departmentId && !sessionId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'At least one academic scope must remain selected.' }, { status: 400 });
        }
        if (config.use_department && config.require_department && !departmentId) {
            return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
        }
        if (config.use_session && config.require_session && !sessionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
        }
        if (config.use_class && config.require_class && !classId) {
            return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
        }
        if (config.use_section && config.require_section && !sectionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
        }

        const [subjCheck, deptCheck, sessCheck, classCheck, secCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2`, [subjectId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);
        if (subjCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid subject.' }, { status: 400 });
        if (deptCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid department.' }, { status: 400 });
        if (sessCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid session.' }, { status: 400 });
        if (classCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid class.' }, { status: 400 });
        if (secCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid section.' }, { status: 400 });

        const fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Math.max(0, Number(body.full_marks) || 0) : existing.full_marks;
        const passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Math.max(0, Number(body.pass_marks) || 0) : existing.pass_marks;
        const isOptional = body.is_optional !== undefined ? Boolean(body.is_optional) : existing.is_optional;

        await queryDb(
            `UPDATE website_academic_subjects
             SET subject_id = $1,
                 department_id = $2,
                 session_id = $3,
                 class_id = $4,
                 section_id = $5,
                 full_marks = $6,
                 pass_marks = $7,
                 is_optional = $8,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $9 AND website_id = $10`,
            [subjectId, departmentId, sessionId, classId, sectionId, fullMarks, passMarks, isOptional, id, websiteId]
        );

        const enriched = await queryDb(`${ENRICHED_ACADEMIC_SUBJECT_SELECT} WHERE was.id = $1`, [id]);

        return NextResponse.json({
            success: true,
            academicSubject: enriched.rows[0],
            message: 'Academic subject mapping updated successfully.',
        });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'This subject is already assigned to this exact academic combination.' }, { status: 409 });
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
        const id = parseNullableId(searchParams.get('id'));
        if (!id) {
            return NextResponse.json({ success: false, error: 'Assignment ID is required.' }, { status: 400 });
        }

        const delRes = await queryDb(
            `DELETE FROM website_academic_subjects WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, auth.website.id]
        );
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            message: 'Academic subject mapping deleted successfully.',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
