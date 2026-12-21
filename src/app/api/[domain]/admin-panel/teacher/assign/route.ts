import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getTeacherActionPermissions, verifyTeacherAdminAccess } from 'src/lib/middleware/teacher-auth';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';
import {
    fetchTeacherAssignCache,
    invalidateAcademicSubjectCache,
    invalidateTeacherAssignCache,
    invalidateTeachersCache,
} from 'src/lib/redis/redisClient';

const ASSIGN_MODULES = ['teacher-assign', 'academic-subject'];

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const parsed = parseInt(String(val), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const ENRICHED_ASSIGN_SELECT = `
    SELECT wta.id,
           wta.website_id,
           wta.teacher_id,
           wta.academic_subject_id,
           wta.department_id,
           wta.session_id,
           wta.semester_id,
           wta.class_id,
           wta.section_id,
           wta.subject_id,
           wta.role,
           wta.is_primary,
           wta.remarks,
           wta.created_at,
           wta.updated_at,
           wt.name AS teacher_name,
           wt.email AS teacher_email,
           wt.photo_url AS teacher_photo,
           des.title AS designation_title,
           wd.name AS department_name,
           wses.name AS session_name,
           wsem.name AS semester_name,
           wc.name AS class_name,
           wc.code AS class_code,
           wsec.name AS section_name,
           ws.name AS subject_name,
           ws.code AS subject_code,
           was.full_marks AS academic_subject_full_marks,
           was.pass_marks AS academic_subject_pass_marks,
           was.is_optional AS academic_subject_is_optional
    FROM website_teacher_academics wta
    JOIN website_teachers wt ON wt.id = wta.teacher_id
    LEFT JOIN website_academic_subject was ON was.id = wta.academic_subject_id AND was.website_id = wta.website_id
    LEFT JOIN website_teacher_designation des ON des.id = wt.designation_id
    LEFT JOIN website_departments wd ON wd.id = COALESCE(wta.department_id, was.department_id)
    LEFT JOIN website_sessions wses ON wses.id = COALESCE(wta.session_id, was.session_id)
    LEFT JOIN website_semesters wsem ON wsem.id = COALESCE(wta.semester_id, was.semester_id)
    LEFT JOIN website_classes wc ON wc.id = COALESCE(wta.class_id, was.class_id)
    LEFT JOIN website_sections wsec ON wsec.id = COALESCE(wta.section_id, was.section_id)
    LEFT JOIN website_subjects ws ON ws.id = COALESCE(wta.subject_id, was.subject_id)
`;

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'view', ASSIGN_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const teacherId = parseNullableId(searchParams.get('teacher_id'));
        const academicSubjectId = parseNullableId(searchParams.get('academic_subject_id'));
        const departmentId = parseNullableId(searchParams.get('department_id'));
        const sessionId = parseNullableId(searchParams.get('session_id'));
        const semesterId = parseNullableId(searchParams.get('semester_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const subjectId = parseNullableId(searchParams.get('subject_id'));

        const config = await getWebsiteAcademicConfig(website);
        const enabledDimensions = getEnabledAcademicDimensions(config);
        const cacheKey = JSON.stringify({
            teacherId,
            academicSubjectId,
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

        const payload = await fetchTeacherAssignCache(website.id, cacheKey, async () => {
            let assignQuery = `${ENRICHED_ASSIGN_SELECT} WHERE wta.website_id = $1`;
            const params: any[] = [website.id];

            if (teacherId) {
                params.push(teacherId);
                assignQuery += ` AND wta.teacher_id = $${params.length}`;
            }
            if (academicSubjectId) {
                params.push(academicSubjectId);
                assignQuery += ` AND wta.academic_subject_id = $${params.length}`;
            }
            if (departmentId) {
                params.push(departmentId);
                assignQuery += ` AND wta.department_id = $${params.length}`;
            }
            if (sessionId) {
                params.push(sessionId);
                assignQuery += ` AND wta.session_id = $${params.length}`;
            }
            if (semesterId) {
                params.push(semesterId);
                assignQuery += ` AND wta.semester_id = $${params.length}`;
            }
            if (classId) {
                params.push(classId);
                assignQuery += ` AND wta.class_id = $${params.length}`;
            }
            if (sectionId) {
                params.push(sectionId);
                assignQuery += ` AND wta.section_id = $${params.length}`;
            }
            if (subjectId) {
                params.push(subjectId);
                assignQuery += ` AND wta.subject_id = $${params.length}`;
            }

            assignQuery += ` ORDER BY wt.name ASC, wta.is_primary DESC, ws.name ASC NULLS LAST, wc.name ASC NULLS FIRST, wta.id DESC`;

            const [
                assignRes,
                academicSubjectsRes,
                subjectsRes,
                departmentsRes,
                sessionsRes,
                semestersRes,
                classesRes,
                sectionsRes,
            ] = await Promise.all([
                queryDb(assignQuery, params),
                queryDb(
                    `SELECT was.id,
                            was.subject_id,
                            was.department_id,
                            was.session_id,
                            was.semester_id,
                            was.class_id,
                            was.section_id,
                            was.full_marks,
                            was.pass_marks,
                            was.is_optional,
                            ws.name AS subject_name,
                            ws.code AS subject_code,
                            wd.name AS department_name,
                            wses.name AS session_name,
                            wsem.name AS semester_name,
                            wc.name AS class_name,
                            wsec.name AS section_name
                     FROM website_academic_subject was
                     JOIN website_subjects ws ON ws.id = was.subject_id
                     LEFT JOIN website_departments wd ON wd.id = was.department_id
                     LEFT JOIN website_sessions wses ON wses.id = was.session_id
                     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
                     LEFT JOIN website_classes wc ON wc.id = was.class_id
                     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                     WHERE was.website_id = $1
                     ORDER BY wd.name ASC NULLS FIRST, wses.name DESC NULLS FIRST, wsem.name ASC NULLS FIRST, wc.name ASC NULLS FIRST, wsec.name ASC NULLS FIRST, ws.name ASC`,
                    [website.id]
                ),
                queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
                config.use_department
                    ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [website.id])
                    : Promise.resolve({ rows: [] }),
                config.use_session
                    ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [website.id])
                    : Promise.resolve({ rows: [] }),
                config.use_semester
                    ? queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [website.id])
                    : Promise.resolve({ rows: [] }),
                config.use_class
                    ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                    : Promise.resolve({ rows: [] }),
                config.use_section
                    ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                    : Promise.resolve({ rows: [] }),
            ]);

            return {
                assignments: assignRes.rows,
                academicSubjects: academicSubjectsRes.rows,
                subjects: subjectsRes.rows,
                departments: departmentsRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
                classes: classesRes.rows,
                sections: sectionsRes.rows,
            };
        });

        return NextResponse.json({
            success: true,
            academicConfig: config,
            enabledDimensions,
            permissions: getTeacherActionPermissions(auth, ASSIGN_MODULES),
            ...payload,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch assignments.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'create', ASSIGN_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { website } = auth;
        const config = await getWebsiteAcademicConfig(website);
        const body = await request.json().catch(() => ({}));
        const teacherId = parseNullableId(body.teacher_id);

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'teacher_id is required.' }, { status: 400 });
        }

        const teacherCheck = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`, [teacherId, website.id]);
        if (teacherCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher not found in this institution.' }, { status: 404 });
        }

        const academicSubjectId = parseNullableId(body.academic_subject_id);
        let departmentId = config.use_department ? parseNullableId(body.department_id) : null;
        let sessionId = config.use_session ? parseNullableId(body.session_id) : null;
        let semesterId = config.use_semester ? parseNullableId(body.semester_id) : null;
        let classId = config.use_class ? parseNullableId(body.class_id) : null;
        let sectionId = config.use_section ? parseNullableId(body.section_id) : null;
        let subjectId = parseNullableId(body.subject_id);

        if (academicSubjectId) {
            const wasRes = await queryDb(
                `SELECT id, subject_id, department_id, session_id, semester_id, class_id, section_id
                 FROM website_academic_subject
                 WHERE id = $1 AND website_id = $2
                 LIMIT 1`,
                [academicSubjectId, website.id]
            );
            if (wasRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected academic subject mapping was not found.' }, { status: 404 });
            }
            const wasRow = wasRes.rows[0];
            subjectId = Number(wasRow.subject_id);
            departmentId = config.use_department ? parseNullableId(wasRow.department_id) : null;
            sessionId = config.use_session ? parseNullableId(wasRow.session_id) : null;
            semesterId = config.use_semester ? parseNullableId(wasRow.semester_id) : null;
            classId = config.use_class ? parseNullableId(wasRow.class_id) : null;
            sectionId = config.use_section ? parseNullableId(wasRow.section_id) : null;
        }

        if (!academicSubjectId && !departmentId && !sessionId && !semesterId && !classId && !sectionId && !subjectId) {
            return NextResponse.json({ success: false, error: 'Please select an Academic Subject or at least one academic scope.' }, { status: 400 });
        }

        const [deptCheck, sessionCheck, semesterCheck, classCheck, secCheck, subjCheck] = await Promise.all([
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2 LIMIT 1`, [departmentId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2 LIMIT 1`, [sessionId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            semesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2 LIMIT 1`, [semesterId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2 LIMIT 1`, [classId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2 LIMIT 1`, [sectionId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            subjectId ? queryDb(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2 LIMIT 1`, [subjectId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
        ]);
        if (deptCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Department not found in this institution.' }, { status: 404 });
        if (sessionCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Session not found in this institution.' }, { status: 404 });
        if (semesterCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Semester not found in this institution.' }, { status: 404 });
        if (classCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Class not found in this institution.' }, { status: 404 });
        if (secCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Section not found in this institution.' }, { status: 404 });
        if (subjCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Subject not found in this institution.' }, { status: 404 });

        const role = body.role && String(body.role).trim()
            ? String(body.role).trim()
            : ((academicSubjectId || subjectId) ? 'Subject Teacher' : 'Academic Coordinator');
        const isPrimary = body.is_primary === undefined ? true : Boolean(body.is_primary);
        const remarks = body.remarks && String(body.remarks).trim() ? String(body.remarks).trim() : null;

        const existingRes = await queryDb(
            `SELECT id FROM website_teacher_academics
             WHERE website_id = $1
               AND teacher_id = $2
               AND COALESCE(academic_subject_id, 0) = $3
               AND COALESCE(department_id, 0) = $4
               AND COALESCE(session_id, 0) = $5
               AND COALESCE(semester_id, 0) = $6
               AND COALESCE(class_id, 0) = $7
               AND COALESCE(section_id, 0) = $8
               AND COALESCE(subject_id, 0) = $9
             LIMIT 1`,
            [website.id, teacherId, academicSubjectId || 0, departmentId || 0, sessionId || 0, semesterId || 0, classId || 0, sectionId || 0, subjectId || 0]
        );

        let savedId: number;
        if (existingRes.rows.length > 0) {
            savedId = existingRes.rows[0].id;
            await queryDb(
                `UPDATE website_teacher_academics
                 SET role = $1, is_primary = $2, remarks = $3, updated_at = CURRENT_TIMESTAMP
                 WHERE id = $4 AND website_id = $5`,
                [role, isPrimary, remarks, savedId, website.id]
            );
        } else {
            const insertRes = await queryDb(
                `INSERT INTO website_teacher_academics (
                    website_id, teacher_id, academic_subject_id, department_id, session_id, semester_id, class_id, section_id, subject_id, role, is_primary, remarks
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
                RETURNING id`,
                [website.id, teacherId, academicSubjectId, departmentId, sessionId, semesterId, classId, sectionId, subjectId, role, isPrimary, remarks]
            );
            savedId = insertRes.rows[0].id;
        }

        const enriched = await queryDb(`${ENRICHED_ASSIGN_SELECT} WHERE wta.id = $1`, [savedId]);
        await Promise.all([
            invalidateTeacherAssignCache(website.id),
            invalidateAcademicSubjectCache(website.id),
            invalidateTeachersCache(website.id),
        ]);

        return NextResponse.json({
            success: true,
            assignment: enriched.rows[0],
            message: 'Teacher academic assignment saved successfully.',
        }, { status: 201 });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to save assignment.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'edit', ASSIGN_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { website } = auth;
        const config = await getWebsiteAcademicConfig(website);
        const body = await request.json().catch(() => ({}));
        const id = parseNullableId(body.id);

        if (!id) {
            return NextResponse.json({ success: false, error: 'Assignment ID is required.' }, { status: 400 });
        }

        const existingRes = await queryDb(`SELECT * FROM website_teacher_academics WHERE id = $1 AND website_id = $2 LIMIT 1`, [id, website.id]);
        if (existingRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Assignment not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];

        const teacherId = body.teacher_id !== undefined ? parseNullableId(body.teacher_id) : existing.teacher_id;
        const academicSubjectId = body.academic_subject_id !== undefined
            ? parseNullableId(body.academic_subject_id)
            : parseNullableId(existing.academic_subject_id);

        let departmentId = config.use_department ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id) : null;
        let sessionId = config.use_session ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id) : null;
        let semesterId = config.use_semester ? (body.semester_id !== undefined ? parseNullableId(body.semester_id) : existing.semester_id) : null;
        let classId = config.use_class ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id) : null;
        let sectionId = config.use_section ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id) : null;
        let subjectId = body.subject_id !== undefined ? parseNullableId(body.subject_id) : existing.subject_id;

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Valid teacher is required.' }, { status: 400 });
        }

        if (academicSubjectId) {
            const wasRes = await queryDb(
                `SELECT id, subject_id, department_id, session_id, semester_id, class_id, section_id
                 FROM website_academic_subject
                 WHERE id = $1 AND website_id = $2
                 LIMIT 1`,
                [academicSubjectId, website.id]
            );
            if (wasRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected academic subject mapping was not found.' }, { status: 404 });
            }
            const wasRow = wasRes.rows[0];
            subjectId = Number(wasRow.subject_id);
            departmentId = config.use_department ? parseNullableId(wasRow.department_id) : null;
            sessionId = config.use_session ? parseNullableId(wasRow.session_id) : null;
            semesterId = config.use_semester ? parseNullableId(wasRow.semester_id) : null;
            classId = config.use_class ? parseNullableId(wasRow.class_id) : null;
            sectionId = config.use_section ? parseNullableId(wasRow.section_id) : null;
        }

        if (!academicSubjectId && !departmentId && !sessionId && !semesterId && !classId && !sectionId && !subjectId) {
            return NextResponse.json({ success: false, error: 'Please select an Academic Subject or at least one academic scope.' }, { status: 400 });
        }

        const [teacherCheck, deptCheck, sessionCheck, semesterCheck, classCheck, secCheck, subjCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`, [teacherId, website.id]),
            departmentId ? queryDb(`SELECT id FROM website_departments WHERE id = $1 AND website_id = $2 LIMIT 1`, [departmentId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            sessionId ? queryDb(`SELECT id FROM website_sessions WHERE id = $1 AND website_id = $2 LIMIT 1`, [sessionId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            semesterId ? queryDb(`SELECT id FROM website_semesters WHERE id = $1 AND website_id = $2 LIMIT 1`, [semesterId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            classId ? queryDb(`SELECT id FROM website_classes WHERE id = $1 AND website_id = $2 LIMIT 1`, [classId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            sectionId ? queryDb(`SELECT id FROM website_sections WHERE id = $1 AND website_id = $2 LIMIT 1`, [sectionId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
            subjectId ? queryDb(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2 LIMIT 1`, [subjectId, website.id]) : Promise.resolve({ rows: [{ id: 1 }] }),
        ]);
        if (teacherCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Teacher not found in this institution.' }, { status: 404 });
        if (deptCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Department not found in this institution.' }, { status: 404 });
        if (sessionCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Session not found in this institution.' }, { status: 404 });
        if (semesterCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Semester not found in this institution.' }, { status: 404 });
        if (classCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Class not found in this institution.' }, { status: 404 });
        if (secCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Section not found in this institution.' }, { status: 404 });
        if (subjCheck.rows.length === 0) return NextResponse.json({ success: false, error: 'Subject not found in this institution.' }, { status: 404 });

        const role = body.role !== undefined && String(body.role).trim() ? String(body.role).trim() : existing.role;
        const isPrimary = body.is_primary !== undefined ? Boolean(body.is_primary) : existing.is_primary;
        const remarks = body.remarks !== undefined ? (body.remarks ? String(body.remarks).trim() : null) : existing.remarks;

        await queryDb(
            `UPDATE website_teacher_academics
             SET teacher_id = $1,
                 academic_subject_id = $2,
                 department_id = $3,
                 session_id = $4,
                 semester_id = $5,
                 class_id = $6,
                 section_id = $7,
                 subject_id = $8,
                 role = $9,
                 is_primary = $10,
                 remarks = $11,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $12 AND website_id = $13`,
            [teacherId, academicSubjectId, departmentId, sessionId, semesterId, classId, sectionId, subjectId, role, isPrimary, remarks, id, website.id]
        );

        const enriched = await queryDb(`${ENRICHED_ASSIGN_SELECT} WHERE wta.id = $1`, [id]);
        await Promise.all([
            invalidateTeacherAssignCache(website.id),
            invalidateAcademicSubjectCache(website.id),
            invalidateTeachersCache(website.id),
        ]);

        return NextResponse.json({
            success: true,
            assignment: enriched.rows[0],
            message: 'Assignment updated successfully.',
        });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'Duplicate teacher academic assignment already exists.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message || 'Failed to update assignment.' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyTeacherAdminAccess(request, context, 'delete', ASSIGN_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = parseNullableId(searchParams.get('id'));

        if (!id) {
            return NextResponse.json({ success: false, error: 'Assignment ID parameter is required.' }, { status: 400 });
        }

        const delRes = await queryDb(
            `DELETE FROM website_teacher_academics WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, website.id]
        );
        if (delRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher assignment not found.' }, { status: 404 });
        }
        await Promise.all([
            invalidateTeacherAssignCache(website.id),
            invalidateAcademicSubjectCache(website.id),
            invalidateTeachersCache(website.id),
        ]);
        return NextResponse.json({ success: true, message: 'Teacher assignment removed successfully.' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to remove assignment.' }, { status: 500 });
    }
}
