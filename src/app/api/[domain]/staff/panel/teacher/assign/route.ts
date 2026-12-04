import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherStaffAccess } from 'src/lib/middleware/teacher-auth';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';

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
           wta.department_id,
           wta.session_id,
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
           wc.name AS class_name,
           wc.code AS class_code,
           wsec.name AS section_name,
           ws.name AS subject_name,
           ws.code AS subject_code
    FROM website_teacher_academics wta
    JOIN website_teachers wt ON wt.id = wta.teacher_id
    LEFT JOIN website_teacher_designation des ON des.id = wt.designation_id
    LEFT JOIN website_departments wd ON wd.id = wta.department_id
    LEFT JOIN website_sessions wses ON wses.id = wta.session_id
    LEFT JOIN website_classes wc ON wc.id = wta.class_id
    LEFT JOIN website_sections wsec ON wsec.id = wta.section_id
    LEFT JOIN website_subjects ws ON ws.id = wta.subject_id
`;

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const teacherId = parseNullableId(searchParams.get('teacher_id'));
        const departmentId = parseNullableId(searchParams.get('department_id'));
        const sessionId = parseNullableId(searchParams.get('session_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const subjectId = parseNullableId(searchParams.get('subject_id'));

        const config = await getWebsiteAcademicConfig(website);
        const enabledDimensions = getEnabledAcademicDimensions(config);

        let assignQuery = `${ENRICHED_ASSIGN_SELECT} WHERE wta.website_id = $1`;
        const params: any[] = [website.id];

        if (teacherId) {
            params.push(teacherId);
            assignQuery += ` AND wta.teacher_id = $${params.length}`;
        }
        if (departmentId) {
            params.push(departmentId);
            assignQuery += ` AND wta.department_id = $${params.length}`;
        }
        if (sessionId) {
            params.push(sessionId);
            assignQuery += ` AND wta.session_id = $${params.length}`;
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
            subjectsRes,
            departmentsRes,
            sessionsRes,
            classesRes,
            sectionsRes,
        ] = await Promise.all([
            queryDb(assignQuery, params),
            queryDb(`SELECT id, name, code, type FROM website_subjects WHERE website_id = $1 ORDER BY name ASC`, [website.id]),
            config.use_department
                ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                : Promise.resolve({ rows: [] }),
            config.use_session
                ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [website.id])
                : Promise.resolve({ rows: [] }),
            config.use_class
                ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                : Promise.resolve({ rows: [] }),
            config.use_section
                ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id])
                : Promise.resolve({ rows: [] }),
        ]);

        return NextResponse.json({
            success: true,
            academicConfig: config,
            enabledDimensions,
            assignments: assignRes.rows,
            subjects: subjectsRes.rows,
            departments: departmentsRes.rows,
            sessions: sessionsRes.rows,
            classes: classesRes.rows,
            sections: sectionsRes.rows,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch assignments.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'create');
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

        const departmentId = config.use_department ? parseNullableId(body.department_id) : null;
        const sessionId = config.use_session ? parseNullableId(body.session_id) : null;
        const classId = config.use_class ? parseNullableId(body.class_id) : null;
        const sectionId = config.use_section ? parseNullableId(body.section_id) : null;
        const subjectId = parseNullableId(body.subject_id);

        if (!departmentId && !sessionId && !classId && !sectionId && !subjectId) {
            return NextResponse.json({ success: false, error: 'Please select at least one academic scope or subject.' }, { status: 400 });
        }

        if (subjectId) {
            const subjCheck = await queryDb(`SELECT id FROM website_subjects WHERE id = $1 AND website_id = $2 LIMIT 1`, [subjectId, website.id]);
            if (subjCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Subject not found in this institution.' }, { status: 404 });
            }
        }

        const role = body.role && String(body.role).trim()
            ? String(body.role).trim()
            : (subjectId ? 'Subject Teacher' : 'Academic Coordinator');
        const isPrimary = body.is_primary === undefined ? true : Boolean(body.is_primary);
        const remarks = body.remarks && String(body.remarks).trim() ? String(body.remarks).trim() : null;

        const existingRes = await queryDb(
            `SELECT id FROM website_teacher_academics
             WHERE website_id = $1
               AND teacher_id = $2
               AND COALESCE(department_id, 0) = $3
               AND COALESCE(session_id, 0) = $4
               AND COALESCE(class_id, 0) = $5
               AND COALESCE(section_id, 0) = $6
               AND COALESCE(subject_id, 0) = $7
             LIMIT 1`,
            [website.id, teacherId, departmentId || 0, sessionId || 0, classId || 0, sectionId || 0, subjectId || 0]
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
                    website_id, teacher_id, department_id, session_id, class_id, section_id, subject_id, role, is_primary, remarks
                ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
                RETURNING id`,
                [website.id, teacherId, departmentId, sessionId, classId, sectionId, subjectId, role, isPrimary, remarks]
            );
            savedId = insertRes.rows[0].id;
        }

        const enriched = await queryDb(`${ENRICHED_ASSIGN_SELECT} WHERE wta.id = $1`, [savedId]);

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
        const auth = await verifyTeacherStaffAccess(request, context, 'edit');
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
        const departmentId = config.use_department ? (body.department_id !== undefined ? parseNullableId(body.department_id) : existing.department_id) : null;
        const sessionId = config.use_session ? (body.session_id !== undefined ? parseNullableId(body.session_id) : existing.session_id) : null;
        const classId = config.use_class ? (body.class_id !== undefined ? parseNullableId(body.class_id) : existing.class_id) : null;
        const sectionId = config.use_section ? (body.section_id !== undefined ? parseNullableId(body.section_id) : existing.section_id) : null;
        const subjectId = body.subject_id !== undefined ? parseNullableId(body.subject_id) : existing.subject_id;

        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'Valid teacher is required.' }, { status: 400 });
        }
        if (!departmentId && !sessionId && !classId && !sectionId && !subjectId) {
            return NextResponse.json({ success: false, error: 'At least one academic scope or subject is required.' }, { status: 400 });
        }

        const role = body.role !== undefined && String(body.role).trim() ? String(body.role).trim() : existing.role;
        const isPrimary = body.is_primary !== undefined ? Boolean(body.is_primary) : existing.is_primary;
        const remarks = body.remarks !== undefined ? (body.remarks ? String(body.remarks).trim() : null) : existing.remarks;

        await queryDb(
            `UPDATE website_teacher_academics
             SET teacher_id = $1,
                 department_id = $2,
                 session_id = $3,
                 class_id = $4,
                 section_id = $5,
                 subject_id = $6,
                 role = $7,
                 is_primary = $8,
                 remarks = $9,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $10 AND website_id = $11`,
            [teacherId, departmentId, sessionId, classId, sectionId, subjectId, role, isPrimary, remarks, id, website.id]
        );

        const enriched = await queryDb(`${ENRICHED_ASSIGN_SELECT} WHERE wta.id = $1`, [id]);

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
        const auth = await verifyTeacherStaffAccess(request, context, 'delete');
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

        return NextResponse.json({ success: true, message: 'Teacher assignment removed successfully.' });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to remove assignment.' }, { status: 500 });
    }
}
