import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig, getEnabledAcademicDimensions } from 'src/lib/modules/academicConfig';

const ROUTINE_MODULES = ['class-routine', 'routine', 'class-setup', 'subjects', 'academic-subject'];
async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
    return verifyStaffModuleAccess(request, context, ROUTINE_MODULES, action);
}

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const parsed = parseInt(String(val), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

const ENRICHED_ROUTINE_SELECT = `
    SELECT
        wr.id,
        wr.website_id,
        wr.academic_subject_id,
        wr.day_id,
        wr.period_id,
        COALESCE(
            wr.teacher_id,
            (
                SELECT wta.teacher_id
                FROM website_teacher_academics wta
                WHERE wta.website_id = wr.website_id
                  AND (
                    wta.academic_subject_id = was.id
                    OR (
                      wta.subject_id = was.subject_id
                      AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                      AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                      AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                      AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                      AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                    )
                  )
                ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                LIMIT 1
            )
        ) AS teacher_id,
        wr.teacher_id AS explicit_teacher_id,
        wr.room_number,
        wr.created_at,
        wr.updated_at,
        was.subject_id,
        was.department_id,
        was.session_id,
        was.semester_id,
        was.class_id,
        was.section_id,
        ws.name AS subject_name,
        ws.code AS subject_code,
        ws.type AS subject_type,
        wdp.name AS department_name,
        wses.name AS session_name,
        wsem.name AS semester_name,
        wc.name AS class_name,
        wc.code AS class_code,
        wsec.name AS section_name,
        wd.name AS day_name,
        wd.day_order,
        wp.name AS period_name,
        wp.start_time,
        wp.end_time,
        wp.is_break,
        wt.name AS teacher_name,
        wt.email AS teacher_email
    FROM website_routines wr
    JOIN website_academic_subject was ON was.id = wr.academic_subject_id
    JOIN website_subjects ws ON ws.id = was.subject_id
    LEFT JOIN website_departments wdp ON wdp.id = was.department_id
    LEFT JOIN website_sessions wses ON wses.id = was.session_id
    LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
    LEFT JOIN website_classes wc ON wc.id = was.class_id
    LEFT JOIN website_sections wsec ON wsec.id = was.section_id
    JOIN website_days wd ON wd.id = wr.day_id
    JOIN website_periods wp ON wp.id = wr.period_id
    LEFT JOIN website_teachers wt ON wt.id = COALESCE(
        wr.teacher_id,
        (
            SELECT wta.teacher_id
            FROM website_teacher_academics wta
            WHERE wta.website_id = wr.website_id
              AND (
                wta.academic_subject_id = was.id
                OR (
                  wta.subject_id = was.subject_id
                  AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                  AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                  AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                  AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                  AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                )
              )
            ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
            LIMIT 1
        )
    )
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
        const semesterId = parseNullableId(searchParams.get('semester_id'));
        const classId = parseNullableId(searchParams.get('class_id'));
        const sectionId = parseNullableId(searchParams.get('section_id'));
        const dayId = parseNullableId(searchParams.get('day_id'));
        const teacherId = parseNullableId(searchParams.get('teacher_id'));

        let routineSql = `${ENRICHED_ROUTINE_SELECT} WHERE wr.website_id = $1`;
        const params: any[] = [websiteId];

        if (departmentId) {
            params.push(departmentId);
            routineSql += ` AND was.department_id = $${params.length}`;
        }
        if (sessionId) {
            params.push(sessionId);
            routineSql += ` AND was.session_id = $${params.length}`;
        }
        if (semesterId) {
            params.push(semesterId);
            routineSql += ` AND was.semester_id = $${params.length}`;
        }
        if (classId) {
            params.push(classId);
            routineSql += ` AND was.class_id = $${params.length}`;
        }
        if (sectionId) {
            params.push(sectionId);
            routineSql += ` AND was.section_id = $${params.length}`;
        }
        if (dayId) {
            params.push(dayId);
            routineSql += ` AND wr.day_id = $${params.length}`;
        }
        if (teacherId) {
            params.push(teacherId);
            routineSql += ` AND COALESCE(
                wr.teacher_id,
                (
                    SELECT wta.teacher_id
                    FROM website_teacher_academics wta
                    WHERE wta.website_id = wr.website_id
                      AND (
                        wta.academic_subject_id = was.id
                        OR (
                          wta.subject_id = was.subject_id
                          AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                          AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                          AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                          AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                        )
                      )
                    ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                    LIMIT 1
                )
            ) = $${params.length}`;
        }

        routineSql += ` ORDER BY wd.day_order ASC, wp.start_time ASC, wc.name ASC NULLS FIRST, wsec.name ASC NULLS FIRST`;

        const [
            routinesRes,
            academicSubjectsRes,
            daysRes,
            periodsRes,
            teachersRes,
            departmentsRes,
            sessionsRes,
            semestersRes,
            classesRes,
            sectionsRes
        ] = await Promise.all([
            queryDb(routineSql, params),
            queryDb(
                `SELECT
                    was.id,
                    was.subject_id,
                    was.department_id,
                    was.session_id,
                    was.semester_id,
                    was.class_id,
                    was.section_id,
                    ws.name AS subject_name,
                    ws.code AS subject_code,
                    wd.name AS department_name,
                    wses.name AS session_name,
                    wsem.name AS semester_name,
                    wc.name AS class_name,
                    wsec.name AS section_name,
                    (
                        SELECT wta.teacher_id
                        FROM website_teacher_academics wta
                        WHERE wta.website_id = was.website_id
                          AND (
                            wta.academic_subject_id = was.id
                            OR (
                              wta.subject_id = was.subject_id
                              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                              AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                            )
                          )
                        ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                        LIMIT 1
                    ) AS default_teacher_id,
                    (
                        SELECT wt.name
                        FROM website_teacher_academics wta
                        JOIN website_teachers wt ON wt.id = wta.teacher_id
                        WHERE wta.website_id = was.website_id
                          AND (
                            wta.academic_subject_id = was.id
                            OR (
                              wta.subject_id = was.subject_id
                              AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                              AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                              AND (wta.semester_id IS NULL OR was.semester_id IS NULL OR wta.semester_id = was.semester_id)
                              AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                              AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                            )
                          )
                        ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                        LIMIT 1
                    ) AS default_teacher_name
                FROM website_academic_subject was
                JOIN website_subjects ws ON ws.id = was.subject_id
                LEFT JOIN website_departments wd ON wd.id = was.department_id
                LEFT JOIN website_sessions wses ON wses.id = was.session_id
                LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
                LEFT JOIN website_classes wc ON wc.id = was.class_id
                LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                WHERE was.website_id = $1
                ORDER BY wc.name ASC NULLS FIRST, wses.name DESC NULLS FIRST, wd.name ASC NULLS FIRST, ws.name ASC`,
                [websiteId]
            ),
            queryDb(`SELECT id, name, day_order, status FROM website_days WHERE website_id = $1 ORDER BY day_order ASC`, [websiteId]),
            queryDb(
                `SELECT p.*, d.name AS day_name, d.day_order
                 FROM website_periods p
                 JOIN website_days d ON d.id = p.day_id
                 WHERE p.website_id = $1
                 ORDER BY d.day_order ASC, p.start_time ASC`,
                [websiteId]
            ),
            queryDb(`SELECT id, name, email FROM website_teachers WHERE website_id = $1 ORDER BY name ASC`, [websiteId]),
            config.use_department
                ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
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
        ]);

        const payload = {
            academicConfig: config,
            enabledDimensions,
            permissions: getStaffModuleActionPermissions(auth, ROUTINE_MODULES),
            routines: routinesRes.rows,
            academicSubjects: academicSubjectsRes.rows,
            days: daysRes.rows,
            periods: periodsRes.rows,
            teachers: teachersRes.rows,
            departments: departmentsRes.rows,
            sessions: sessionsRes.rows,
            semesters: semestersRes.rows,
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

async function resolveOrCreatePeriod(websiteId: number, dayId: number, periodIdInput: any, newPeriod: any) {
    let periodId = parseNullableId(periodIdInput);
    if (!periodId && newPeriod && newPeriod.name && newPeriod.start_time && newPeriod.end_time) {
        const pName = String(newPeriod.name).trim();
        const existingPeriod = await queryDb(
            `SELECT id FROM website_periods WHERE website_id = $1 AND day_id = $2 AND LOWER(name) = LOWER($3) LIMIT 1`,
            [websiteId, dayId, pName]
        );
        if (existingPeriod.rows.length > 0) {
            periodId = existingPeriod.rows[0].id;
        } else {
            const createdPeriod = await queryDb(
                `INSERT INTO website_periods (website_id, day_id, name, start_time, end_time, is_break)
                 VALUES ($1, $2, $3, $4, $5, FALSE)
                 RETURNING id`,
                [websiteId, dayId, pName, String(newPeriod.start_time).trim(), String(newPeriod.end_time).trim()]
            );
            periodId = createdPeriod.rows[0].id;
        }
    }
    return periodId;
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const body = await request.json().catch(() => ({}));
        const academicSubjectId = parseNullableId(body.academic_subject_id);
        const dayId = parseNullableId(body.day_id);

        if (!academicSubjectId || !dayId) {
            return NextResponse.json({ success: false, error: 'Academic subject and day are required.' }, { status: 400 });
        }

        const periodId = await resolveOrCreatePeriod(websiteId, dayId, body.period_id, body.new_period);
        if (!periodId) {
            return NextResponse.json({ success: false, error: 'Period selection or new period details are required.' }, { status: 400 });
        }

        const [subjCheck, dayCheck, periodCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_academic_subject WHERE id = $1 AND website_id = $2`, [academicSubjectId, websiteId]),
            queryDb(`SELECT id FROM website_days WHERE id = $1 AND website_id = $2`, [dayId, websiteId]),
            queryDb(`SELECT id, day_id FROM website_periods WHERE id = $1 AND website_id = $2`, [periodId, websiteId]),
        ]);

        if (subjCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        if (dayCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Day not found.' }, { status: 404 });
        if (periodCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Period not found.' }, { status: 404 });
        if (Number(periodCheck.rows[0].day_id) !== Number(dayId)) {
            return NextResponse.json({ success: false, error: 'Selected period does not belong to the chosen day.' }, { status: 400 });
        }

        let teacherId = parseNullableId(body.teacher_id);
        if (teacherId) {
            const teacherCheck = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]);
            if (teacherCheck.rowCount === 0) {
                return NextResponse.json({ success: false, error: 'Selected teacher was not found.' }, { status: 404 });
            }
            const conflict = await queryDb(
                `SELECT wr.id, ws.name AS subject_name
                 FROM website_routines wr
                 JOIN website_academic_subject was ON was.id = wr.academic_subject_id
                 JOIN website_subjects ws ON ws.id = was.subject_id
                 WHERE wr.website_id = $1 AND wr.day_id = $2 AND wr.period_id = $3 AND wr.teacher_id = $4
                 LIMIT 1`,
                [websiteId, dayId, periodId, teacherId]
            );
            if (conflict.rowCount && conflict.rowCount > 0) {
                return NextResponse.json({
                    success: false,
                    error: `Selected teacher is already scheduled in this period for "${conflict.rows[0].subject_name}".`,
                }, { status: 409 });
            }
        }

        const dupSlot = await queryDb(
            `SELECT id FROM website_routines WHERE website_id = $1 AND academic_subject_id = $2 AND day_id = $3 AND period_id = $4 LIMIT 1`,
            [websiteId, academicSubjectId, dayId, periodId]
        );
        if (dupSlot.rowCount && dupSlot.rowCount > 0) {
            return NextResponse.json({
                success: false,
                error: 'This academic subject is already scheduled in this day and period.',
            }, { status: 409 });
        }

        const roomNumber = body.room_number !== undefined && String(body.room_number).trim()
            ? String(body.room_number).trim()
            : null;

        const insertRes = await queryDb(
            `INSERT INTO website_routines (website_id, academic_subject_id, day_id, period_id, teacher_id, room_number)
             VALUES ($1, $2, $3, $4, $5, $6)
             RETURNING id`,
            [websiteId, academicSubjectId, dayId, periodId, teacherId, roomNumber]
        );

        const enriched = await queryDb(`${ENRICHED_ROUTINE_SELECT} WHERE wr.id = $1`, [insertRes.rows[0].id]);

        return NextResponse.json({
            success: true,
            routine: enriched.rows[0],
            message: 'Routine entry created successfully.',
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
        const body = await request.json().catch(() => ({}));
        const id = parseNullableId(body.id);

        if (!id) {
            return NextResponse.json({ success: false, error: 'Routine ID is required.' }, { status: 400 });
        }

        const existingRes = await queryDb(`SELECT * FROM website_routines WHERE id = $1 AND website_id = $2`, [id, websiteId]);
        if (existingRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Routine entry not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];

        const academicSubjectId = body.academic_subject_id !== undefined ? parseNullableId(body.academic_subject_id) : existing.academic_subject_id;
        const dayId = body.day_id !== undefined ? parseNullableId(body.day_id) : existing.day_id;
        if (!academicSubjectId || !dayId) {
            return NextResponse.json({ success: false, error: 'Academic subject and day are required.' }, { status: 400 });
        }

        const periodId = body.period_id !== undefined || body.new_period
            ? await resolveOrCreatePeriod(websiteId, dayId, body.period_id, body.new_period)
            : existing.period_id;

        if (!periodId) {
            return NextResponse.json({ success: false, error: 'Valid period is required.' }, { status: 400 });
        }

        const [subjCheck, dayCheck, periodCheck] = await Promise.all([
            queryDb(`SELECT id FROM website_academic_subject WHERE id = $1 AND website_id = $2`, [academicSubjectId, websiteId]),
            queryDb(`SELECT id FROM website_days WHERE id = $1 AND website_id = $2`, [dayId, websiteId]),
            queryDb(`SELECT id, day_id FROM website_periods WHERE id = $1 AND website_id = $2`, [periodId, websiteId]),
        ]);
        if (subjCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Academic subject mapping not found.' }, { status: 404 });
        if (dayCheck.rowCount === 0) return NextResponse.json({ success: false, error: 'Day not found.' }, { status: 404 });
        if (periodCheck.rowCount === 0 || Number(periodCheck.rows[0].day_id) !== Number(dayId)) {
            return NextResponse.json({ success: false, error: 'Selected period does not belong to the chosen day.' }, { status: 400 });
        }

        const teacherId = body.teacher_id !== undefined ? parseNullableId(body.teacher_id) : existing.teacher_id;
        if (teacherId) {
            const teacherCheck = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2`, [teacherId, websiteId]);
            if (teacherCheck.rowCount === 0) {
                return NextResponse.json({ success: false, error: 'Selected teacher was not found.' }, { status: 404 });
            }
            const conflict = await queryDb(
                `SELECT id FROM website_routines WHERE website_id = $1 AND day_id = $2 AND period_id = $3 AND teacher_id = $4 AND id <> $5 LIMIT 1`,
                [websiteId, dayId, periodId, teacherId, id]
            );
            if (conflict.rowCount && conflict.rowCount > 0) {
                return NextResponse.json({ success: false, error: 'Selected teacher already has another class in this period.' }, { status: 409 });
            }
        }

        const dupSlot = await queryDb(
            `SELECT id FROM website_routines WHERE website_id = $1 AND academic_subject_id = $2 AND day_id = $3 AND period_id = $4 AND id <> $5 LIMIT 1`,
            [websiteId, academicSubjectId, dayId, periodId, id]
        );
        if (dupSlot.rowCount && dupSlot.rowCount > 0) {
            return NextResponse.json({ success: false, error: 'This academic subject is already scheduled in this day and period.' }, { status: 409 });
        }

        const roomNumber = body.room_number !== undefined
            ? (String(body.room_number).trim() ? String(body.room_number).trim() : null)
            : existing.room_number;

        await queryDb(
            `UPDATE website_routines
             SET academic_subject_id = $1,
                 day_id = $2,
                 period_id = $3,
                 teacher_id = $4,
                 room_number = $5,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $6 AND website_id = $7`,
            [academicSubjectId, dayId, periodId, teacherId, roomNumber, id, websiteId]
        );

        const enriched = await queryDb(`${ENRICHED_ROUTINE_SELECT} WHERE wr.id = $1`, [id]);

        return NextResponse.json({
            success: true,
            routine: enriched.rows[0],
            message: 'Routine entry updated successfully.',
        });
    } catch (error: any) {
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
            return NextResponse.json({ success: false, error: 'Routine ID is required.' }, { status: 400 });
        }

        const delRes = await queryDb(
            `DELETE FROM website_routines WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, auth.website.id]
        );
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Routine entry not found.' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            message: 'Routine entry deleted successfully.',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
