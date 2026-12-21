import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import {
    fetchAcademicSubjectCache,
    invalidateAcademicSubjectCache,
    invalidateAcademicHeadsCache,
    invalidateTeachersCache,
    invalidateClassroomsCache,
} from 'src/lib/redis/redisClient';
import { ensureClassroomForAcademicSubject } from 'src/lib/classrooms/classroomHelpers';

const ACADEMIC_SUBJECT_MODULES = ['subjects', 'academic-subject', 'class-routine', 'routine', 'class-setup'];

async function verifyStaffAccess(request: Request, context: any, action: string = 'view') {
    return verifyStaffModuleAccess(request, context, ACADEMIC_SUBJECT_MODULES, action);
}

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const parsed = parseInt(String(val), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const TEACHER_MATCH_CLAUSE = `
    wta.website_id = was.website_id
    AND (
        wta.academic_subject_id = was.id
        OR (
            wta.academic_subject_id IS NULL
            AND wta.subject_id = was.subject_id
            AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
            AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
            AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
            AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
            AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
        )
    )
`;

const ENRICHED_ACADEMIC_SUBJECT_SELECT = `
    SELECT
        was.id,
        was.website_id,
        was.subject_id,
        was.department_id,
        was.session_id,
        was.semester_id,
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
        wsem.name AS semester_name,
        wsem.code AS semester_code,
        COALESCE((
            SELECT COUNT(DISTINCT wta.teacher_id)
            FROM website_teacher_academics wta
            WHERE ${TEACHER_MATCH_CLAUSE}
        ), 0)::int AS teacher_count,
        COALESCE((SELECT COUNT(*) FROM website_routines wr WHERE wr.academic_subject_id = was.id AND wr.website_id = was.website_id), 0)::int AS routine_count,
        (
            SELECT wta.teacher_id
            FROM website_teacher_academics wta
            WHERE ${TEACHER_MATCH_CLAUSE}
            ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
            LIMIT 1
        ) AS primary_teacher_id,
        (
            SELECT wt.name
            FROM website_teacher_academics wta
            JOIN website_teachers wt ON wt.id = wta.teacher_id
            WHERE ${TEACHER_MATCH_CLAUSE}
            ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
            LIMIT 1
        ) AS primary_teacher_name,
        COALESCE((
            SELECT json_agg(
                json_build_object(
                    'assignment_id', t_rows.assignment_id,
                    'teacher_id', t_rows.teacher_id,
                    'teacher_name', t_rows.teacher_name,
                    'designation_title', t_rows.designation_title,
                    'role', t_rows.role,
                    'is_primary', t_rows.is_primary,
                    'is_direct', t_rows.is_direct
                )
                ORDER BY t_rows.is_direct DESC, t_rows.is_primary DESC, t_rows.teacher_name ASC
            )
            FROM (
                SELECT DISTINCT ON (wta.teacher_id)
                    wta.id AS assignment_id,
                    wt.id AS teacher_id,
                    wt.name AS teacher_name,
                    des.title AS designation_title,
                    wta.role,
                    wta.is_primary,
                    (wta.academic_subject_id = was.id) AS is_direct
                FROM website_teacher_academics wta
                JOIN website_teachers wt ON wt.id = wta.teacher_id
                LEFT JOIN website_teacher_designation des ON des.id = wt.designation_id
                WHERE ${TEACHER_MATCH_CLAUSE}
                ORDER BY wta.teacher_id, (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
            ) t_rows
        ), '[]'::json) AS assigned_teachers
    FROM website_academic_subject was
    JOIN website_subjects ws ON ws.id = was.subject_id
    LEFT JOIN website_departments wd ON wd.id = was.department_id
    LEFT JOIN website_sessions wses ON wses.id = was.session_id
    LEFT JOIN website_classes wc ON wc.id = was.class_id
    LEFT JOIN website_sections wsec ON wsec.id = was.section_id
    LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
`;

async function syncPrimaryTeacherAllocation(
    websiteId: number,
    academicSubjectId: number,
    teacherId: number | null,
    scope: {
        subjectId: number;
        departmentId: number | null;
        sessionId: number | null;
        semesterId: number | null;
        classId: number | null;
        sectionId: number | null;
    }
) {
    if (!teacherId) {
        await queryDb(
            `DELETE FROM website_teacher_academics
             WHERE website_id = $1 AND academic_subject_id = $2 AND is_primary = TRUE`,
            [websiteId, academicSubjectId]
        );
        return;
    }

    // Demote any other primary rows directly attached to this academic subject
    await queryDb(
        `UPDATE website_teacher_academics
         SET is_primary = FALSE, updated_at = CURRENT_TIMESTAMP
         WHERE website_id = $1 AND academic_subject_id = $2 AND teacher_id <> $3 AND is_primary = TRUE`,
        [websiteId, academicSubjectId, teacherId]
    );

    const existing = await queryDb(
        `SELECT id FROM website_teacher_academics
         WHERE website_id = $1 AND teacher_id = $2 AND academic_subject_id = $3
         LIMIT 1`,
        [websiteId, teacherId, academicSubjectId]
    );

    if (existing.rows.length > 0) {
        await queryDb(
            `UPDATE website_teacher_academics
             SET department_id = $1,
                 session_id = $2,
                 semester_id = $3,
                 class_id = $4,
                 section_id = $5,
                 subject_id = $6,
                 role = COALESCE(NULLIF(role, ''), 'Subject Teacher'),
                 is_primary = TRUE,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $7 AND website_id = $8`,
            [
                scope.departmentId,
                scope.sessionId,
                scope.semesterId,
                scope.classId,
                scope.sectionId,
                scope.subjectId,
                existing.rows[0].id,
                websiteId,
            ]
        );
    } else {
        await queryDb(
            `INSERT INTO website_teacher_academics (
                website_id, teacher_id, academic_subject_id, department_id, session_id, semester_id, class_id, section_id, subject_id, role, is_primary
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, 'Subject Teacher', TRUE)`,
            [
                websiteId,
                teacherId,
                academicSubjectId,
                scope.departmentId,
                scope.sessionId,
                scope.semesterId,
                scope.classId,
                scope.sectionId,
                scope.subjectId,
            ]
        );
    }
}

export async function GET(request: Request, context: any) {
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
        const semesterId = parseNullableId(searchParams.get('semester_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const subjectId = parseNullableId(searchParams.get('subject_id'));

        const cacheKey = JSON.stringify({
            departmentId,
            sessionId,
            semesterId,
            classId,
            sectionId,
            subjectId,
            use_department: config.use_department,
            use_session: config.use_session,
            use_semester: config.use_semester,
            use_class: config.use_class,
            use_section: config.use_section,
        });

        const dataPayload = await fetchAcademicSubjectCache(websiteId, cacheKey, async () => {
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
            if (semesterId) {
                params.push(semesterId);
                queryText += ` AND was.semester_id = $${params.length}`;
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

            queryText += ` ORDER BY wd.name ASC NULLS FIRST, wses.name DESC NULLS FIRST, wsem.order_no ASC NULLS FIRST, wc.name ASC NULLS FIRST, wsec.name ASC NULLS FIRST, ws.name ASC`;

            const [
                academicSubjectsRes,
                subjectsRes,
                departmentsRes,
                sessionsRes,
                semestersRes,
                classesRes,
                sectionsRes,
                teachersRes,
            ] = await Promise.all([
                queryDb(queryText, params),
                queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
                config.use_department
                    ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_session
                    ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_semester
                    ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_class
                    ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                config.use_section
                    ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                queryDb(
                    `SELECT wt.id, wt.name, wt.email, wt.photo_url, des.title AS designation_title
                     FROM website_teachers wt
                     LEFT JOIN website_teacher_designation des ON des.id = wt.designation_id AND des.website_id = wt.website_id
                     WHERE wt.website_id = $1 AND wt.is_active = TRUE
                     ORDER BY des.display_order ASC NULLS LAST, wt.name ASC`,
                    [websiteId]
                ),
            ]);

            return {
                academicSubjects: academicSubjectsRes.rows,
                subjects: subjectsRes.rows,
                departments: departmentsRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
                teachers: teachersRes.rows,
            };
        });

        const payload = {
            academicConfig: config,
            enabledDimensions,
            permissions: getStaffModuleActionPermissions(auth, ACADEMIC_SUBJECT_MODULES),
            ...dataPayload,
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

export async function POST(request: Request, context: any) {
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
        const semesterId = config.use_semester ? parseNullableId(body.semester_id) : null;
        const classId = config.use_class ? parseNullableId(body.class_id) : null;
        const sectionId = config.use_section ? parseNullableId(body.section_id) : null;
        const teacherId = parseNullableId(body.teacher_id);

        if (config.use_department && config.require_department && !departmentId) {
            return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
        }
        if (config.use_session && config.require_session && !sessionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
        }
        if (config.use_semester && config.require_semester && !semesterId) {
            return NextResponse.json({ success: false, error: `${config.labels?.semester || 'Semester'} is required.` }, { status: 400 });
        }
        if (config.use_class && config.require_class && !classId) {
            return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
        }
        if (config.use_section && config.require_section && !sectionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
        }

        if (!departmentId && !sessionId && !semesterId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'Please select at least one academic scope (e.g. Department, Session, Semester, Class, or Section).' }, { status: 400 });
        }

        const [deptCheck, sessCheck, semCheck, classCheck, secCheck, teacherCheck] = await Promise.all([
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            semesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [semesterId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            teacherId ? queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 AND is_active = TRUE`, [teacherId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);

        if (deptCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid department.' }, { status: 400 });
        if (sessCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid session.' }, { status: 400 });
        if (semCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid semester.' }, { status: 400 });
        if (classCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid class.' }, { status: 400 });
        if (secCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid section.' }, { status: 400 });
        if (teacherCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Selected teacher was not found or is inactive.' }, { status: 400 });

        const fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Math.max(0, Number(body.full_marks) || 0) : 100;
        const passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Math.max(0, Number(body.pass_marks) || 0) : 33;
        if (passMarks > fullMarks) {
            return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
        }
        const isOptional = body.is_optional !== undefined ? Boolean(body.is_optional) : subjectCheck.rows[0].type === 'Optional';

        const insertRes = await queryDb(
            `INSERT INTO website_academic_subject (
                website_id, subject_id, department_id, session_id, semester_id, class_id, section_id, full_marks, pass_marks, is_optional
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
            RETURNING id`,
            [websiteId, subjectId, departmentId, sessionId, semesterId, classId, sectionId, fullMarks, passMarks, isOptional]
        );
        const createdId = Number(insertRes.rows[0].id);

        if (teacherId) {
            await syncPrimaryTeacherAllocation(websiteId, createdId, teacherId, {
                subjectId,
                departmentId,
                sessionId,
                semesterId,
                classId,
                sectionId,
            });
        }

        await ensureClassroomForAcademicSubject(websiteId, createdId, auth.staff?.id || null);

        const enriched = await queryDb(`${ENRICHED_ACADEMIC_SUBJECT_SELECT} WHERE was.id = $1`, [createdId]);
        await Promise.all([
            invalidateAcademicSubjectCache(websiteId),
            invalidateAcademicHeadsCache(websiteId),
            invalidateTeachersCache(websiteId),
        ]);

        return NextResponse.json({
            success: true,
            academicSubject: enriched.rows[0],
            message: 'Academic subject mapping saved successfully.',
        }, { status: 201 });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'This subject is already assigned to this exact academic combination.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: Request, context: any) {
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

        const existingRes = await queryDb(`SELECT * FROM website_academic_subject WHERE id = $1 AND website_id = $2`, [id, websiteId]);
        if (existingRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];

        const subjectId = body.subject_id !== undefined ? parseNullableId(body.subject_id) : Number(existing.subject_id);
        if (!subjectId) {
            return NextResponse.json({ success: false, error: 'Valid subject is required.' }, { status: 400 });
        }

        const departmentId = config.use_department
            ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id)
            : null;
        const sessionId = config.use_session
            ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id)
            : null;
        const semesterId = config.use_semester
            ? (body.semester_id !== undefined ? parseNullableId(body.semester_id) : existing.semester_id)
            : null;
        const classId = config.use_class
            ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id)
            : null;
        const sectionId = config.use_section
            ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id)
            : null;

        if (!departmentId && !sessionId && !semesterId && !classId && !sectionId) {
            return NextResponse.json({ success: false, error: 'At least one academic scope must remain selected.' }, { status: 400 });
        }
        if (config.use_department && config.require_department && !departmentId) {
            return NextResponse.json({ success: false, error: `${config.labels?.department || 'Department'} is required.` }, { status: 400 });
        }
        if (config.use_session && config.require_session && !sessionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.session || 'Academic Year'} is required.` }, { status: 400 });
        }
        if (config.use_semester && config.require_semester && !semesterId) {
            return NextResponse.json({ success: false, error: `${config.labels?.semester || 'Semester'} is required.` }, { status: 400 });
        }
        if (config.use_class && config.require_class && !classId) {
            return NextResponse.json({ success: false, error: `${config.labels?.class || 'Class'} is required.` }, { status: 400 });
        }
        if (config.use_section && config.require_section && !sectionId) {
            return NextResponse.json({ success: false, error: `${config.labels?.section || 'Section'} is required.` }, { status: 400 });
        }

        const hasTeacherField = body.teacher_id !== undefined;
        const teacherId = hasTeacherField ? parseNullableId(body.teacher_id) : null;

        const [subjCheck, deptCheck, sessCheck, semCheck, classCheck, secCheck, teacherCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2`, [subjectId, websiteId]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2`, [departmentId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2`, [sessionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            semesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2`, [semesterId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2`, [classId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2`, [sectionId, websiteId]) : Promise.resolve({ rowCount: 1 }),
            teacherId ? queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 AND is_active = TRUE`, [teacherId, websiteId]) : Promise.resolve({ rowCount: 1 }),
        ]);

        if (subjCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid subject.' }, { status: 400 });
        if (deptCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid department.' }, { status: 400 });
        if (sessCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid session.' }, { status: 400 });
        if (semCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid semester.' }, { status: 400 });
        if (classCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid class.' }, { status: 400 });
        if (secCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Invalid section.' }, { status: 400 });
        if (teacherCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Selected teacher was not found or is inactive.' }, { status: 400 });

        const fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Math.max(0, Number(body.full_marks) || 0) : Number(existing.full_marks);
        const passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Math.max(0, Number(body.pass_marks) || 0) : Number(existing.pass_marks);
        if (passMarks > fullMarks) {
            return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
        }
        const isOptional = body.is_optional !== undefined ? Boolean(body.is_optional) : existing.is_optional;

        await queryDb(
            `UPDATE website_academic_subject
             SET subject_id = $1,
                 department_id = $2,
                 session_id = $3,
                 semester_id = $4,
                 class_id = $5,
                 section_id = $6,
                 full_marks = $7,
                 pass_marks = $8,
                 is_optional = $9,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $10 AND website_id = $11`,
            [subjectId, departmentId, sessionId, semesterId, classId, sectionId, fullMarks, passMarks, isOptional, id, websiteId]
        );

        await queryDb(
            `UPDATE website_teacher_academics
             SET subject_id = $1,
                 department_id = $2,
                 session_id = $3,
                 semester_id = $4,
                 class_id = $5,
                 section_id = $6,
                 updated_at = CURRENT_TIMESTAMP
             WHERE website_id = $7 AND academic_subject_id = $8`,
            [subjectId, departmentId, sessionId, semesterId, classId, sectionId, websiteId, id]
        );

        if (hasTeacherField) {
            await syncPrimaryTeacherAllocation(websiteId, id, teacherId, {
                subjectId,
                departmentId,
                sessionId,
                semesterId,
                classId,
                sectionId,
            });
        }

        await ensureClassroomForAcademicSubject(websiteId, id, auth.staff?.id || null);

        const enriched = await queryDb(`${ENRICHED_ACADEMIC_SUBJECT_SELECT} WHERE was.id = $1`, [id]);
        await Promise.all([
            invalidateAcademicSubjectCache(websiteId),
            invalidateAcademicHeadsCache(websiteId),
            invalidateTeachersCache(websiteId),
        ]);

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

export async function DELETE(request: Request, context: any) {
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
            `DELETE FROM website_academic_subject WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, auth.website.id]
        );
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        }

        await Promise.all([
            invalidateAcademicSubjectCache(auth.website.id),
            invalidateAcademicHeadsCache(auth.website.id),
            invalidateTeachersCache(auth.website.id),
            invalidateClassroomsCache(auth.website.id),
        ]);

        return NextResponse.json({
            success: true,
            message: 'Academic subject mapping deleted successfully.',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
