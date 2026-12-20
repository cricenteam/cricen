import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyExamAccess } from 'src/lib/middleware/exam_auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchExamsCache, invalidateExamsCache } from 'src/lib/redis/redisClient';

function parseNullableId(val: any): number | null {
    if (val === undefined || val === null || val === '' || val === 'none' || val === 'null' || val === 'all') {
        return null;
    }
    const parsed = parseInt(String(val), 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export async function GET(request: Request, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const { searchParams } = new URL(request.url);
        const examId = parseNullableId(searchParams.get('exam_id'));

        const cacheKey = `exam-subjects:${examId || 'all'}`;
        const dataPayload = await fetchExamsCache(websiteId, cacheKey, async () => {
            const whereClause = examId ? 'WHERE wes.website_id = $1 AND wes.exam_id = $2' : 'WHERE wes.website_id = $1';
            const params = examId ? [websiteId, examId] : [websiteId];

            const [examSubjectsRes, availableAcademicSubjectsRes] = await Promise.all([
                queryDb(
                    `SELECT wes.*,
                            e.name AS exam_name,
                            e.term AS exam_term,
                            e.exam_category,
                            was.department_id,
                            was.session_id,
                            was.class_id,
                            was.section_id,
                            ws.name AS subject_name,
                            ws.code AS subject_code,
                            ws.type AS subject_type,
                            wd.name AS department_name,
                            wses.name AS session_name,
                            wc.name AS class_name,
                            wsec.name AS section_name,
                            r.id AS routine_id,
                            r.exam_date,
                            r.start_time,
                            r.end_time,
                            r.room_number,
                            (
                                SELECT wt.name
                                FROM website_teacher_academics wta
                                JOIN website_teachers wt ON wt.id = wta.teacher_id
                                WHERE wta.website_id = wes.website_id
                                  AND (
                                    wta.academic_subject_id = wes.academic_subject_id
                                    OR (
                                      wta.academic_subject_id IS NULL
                                      AND wta.subject_id = wes.subject_id
                                      AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                                      AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                                      AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                                      AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                                    )
                                  )
                                ORDER BY (wta.academic_subject_id = wes.academic_subject_id) DESC, wta.is_primary DESC, wta.id ASC
                                LIMIT 1
                            ) AS teacher_name
                     FROM website_exam_subjects wes
                     JOIN website_exams e ON e.id = wes.exam_id AND e.website_id = wes.website_id
                     JOIN website_academic_subject was ON was.id = wes.academic_subject_id AND was.website_id = wes.website_id
                     JOIN website_subjects ws ON ws.id = wes.subject_id AND ws.website_id = wes.website_id
                     LEFT JOIN website_departments wd ON wd.id = was.department_id
                     LEFT JOIN website_sessions wses ON wses.id = was.session_id
                     LEFT JOIN website_classes wc ON wc.id = was.class_id
                     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                     LEFT JOIN website_exam_routines r
                       ON r.website_id = wes.website_id
                      AND r.exam_id = wes.exam_id
                      AND (r.academic_subject_id = wes.academic_subject_id OR r.subject_id = wes.subject_id)
                     ${whereClause}
                     ORDER BY ws.name ASC, wc.name ASC NULLS FIRST`,
                    params
                ),
                queryDb(
                    `SELECT was.*,
                            ws.name AS subject_name,
                            ws.code AS subject_code,
                            ws.type AS subject_type,
                            wd.name AS department_name,
                            wses.name AS session_name,
                            wc.name AS class_name,
                            wsec.name AS section_name,
                            (
                                SELECT wt.name
                                FROM website_teacher_academics wta
                                JOIN website_teachers wt ON wt.id = wta.teacher_id
                                WHERE wta.website_id = was.website_id
                                  AND (
                                    wta.academic_subject_id = was.id
                                    OR (
                                      wta.academic_subject_id IS NULL
                                      AND wta.subject_id = was.subject_id
                                      AND (wta.department_id IS NULL OR was.department_id IS NULL OR wta.department_id = was.department_id)
                                      AND (wta.session_id IS NULL OR was.session_id IS NULL OR wta.session_id = was.session_id)
                                      AND (wta.class_id IS NULL OR was.class_id IS NULL OR wta.class_id = was.class_id)
                                      AND (wta.section_id IS NULL OR was.section_id IS NULL OR wta.section_id = was.section_id)
                                    )
                                  )
                                ORDER BY (wta.academic_subject_id = was.id) DESC, wta.is_primary DESC, wta.id ASC
                                LIMIT 1
                            ) AS primary_teacher_name,
                            was.semester_id,
                            wsem.name AS semester_name
                     FROM website_academic_subject was
                     JOIN website_subjects ws ON ws.id = was.subject_id AND ws.website_id = was.website_id
                     LEFT JOIN website_departments wd ON wd.id = was.department_id
                     LEFT JOIN website_sessions wses ON wses.id = was.session_id
                     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
                     LEFT JOIN website_classes wc ON wc.id = was.class_id
                     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
                     WHERE was.website_id = $1
                     ORDER BY wc.name ASC NULLS FIRST, wd.name ASC NULLS FIRST, ws.name ASC`,
                    [websiteId]
                ),
            ]);

            return {
                exam_subjects: examSubjectsRes.rows,
                academic_subjects: availableAcademicSubjectsRes.rows,
            };
        });

        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            ...dataPayload,
        });
    } catch (error: any) {
        console.error('Error fetching exam subjects:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to load exam subjects.' }, { status: 500 });
    }
}

export async function POST(request: Request, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'create');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const body = await request.json().catch(() => ({}));
        const examId = parseNullableId(body.exam_id);
        if (!examId) {
            return NextResponse.json({ success: false, error: 'Examination ID is required.' }, { status: 400 });
        }

        const examRes = await queryDb(
            `SELECT id, department_id, session_id, semester_id, class_id, section_id FROM website_exams WHERE id = $1 AND website_id = $2`,
            [examId, websiteId]
        );
        if (examRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Examination not found.' }, { status: 404 });
        }

        const items = Array.isArray(body.academic_subject_ids)
            ? body.academic_subject_ids.map((id: any) => ({
                  academic_subject_id: parseNullableId(id),
                  full_marks: body.full_marks,
                  pass_marks: body.pass_marks,
                  is_optional: body.is_optional,
              }))
            : [
                  {
                      academic_subject_id: parseNullableId(body.academic_subject_id),
                      full_marks: body.full_marks,
                      pass_marks: body.pass_marks,
                      is_optional: body.is_optional,
                  },
              ];

        const validItems = items.filter((item: any) => Boolean(item.academic_subject_id));
        if (validItems.length === 0) {
            return NextResponse.json({ success: false, error: 'Please select at least one Academic Subject from website_academic_subject.' }, { status: 400 });
        }

        const saved: any[] = [];
        for (const item of validItems) {
            const wasRes = await queryDb(
                `SELECT id, subject_id, full_marks, pass_marks, is_optional
                 FROM website_academic_subject
                 WHERE id = $1 AND website_id = $2
                 LIMIT 1`,
                [item.academic_subject_id, websiteId]
            );
            if (wasRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Selected Academic Subject was not found.' }, { status: 404 });
            }
            const was = wasRes.rows[0];
            const fullMarks = item.full_marks !== undefined && item.full_marks !== '' ? Math.max(0, Number(item.full_marks) || 0) : Number(was.full_marks || 100);
            const passMarks = item.pass_marks !== undefined && item.pass_marks !== '' ? Math.max(0, Number(item.pass_marks) || 0) : Number(was.pass_marks || 33);
            if (passMarks > fullMarks) {
                return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
            }
            const isOptional = item.is_optional !== undefined ? Boolean(item.is_optional) : Boolean(was.is_optional);

            const upsert = await queryDb(
                `INSERT INTO website_exam_subjects (
                    website_id, exam_id, academic_subject_id, subject_id, full_marks, pass_marks, is_optional
                 ) VALUES ($1, $2, $3, $4, $5, $6, $7)
                 ON CONFLICT (website_id, exam_id, academic_subject_id) DO UPDATE
                   SET subject_id = EXCLUDED.subject_id,
                       full_marks = EXCLUDED.full_marks,
                       pass_marks = EXCLUDED.pass_marks,
                       is_optional = EXCLUDED.is_optional,
                       updated_at = CURRENT_TIMESTAMP
                 RETURNING *`,
                [websiteId, examId, was.id, was.subject_id, fullMarks, passMarks, isOptional]
            );
            saved.push(upsert.rows[0]);
        }

        await invalidateExamsCache(websiteId);

        return NextResponse.json({
            success: true,
            message: saved.length === 1 ? 'Exam subject linked successfully.' : `Linked ${saved.length} exam subjects.`,
            exam_subject: saved[0],
            exam_subjects: saved,
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error connecting exam subject:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to save exam subject.' }, { status: 500 });
    }
}

export async function PUT(request: Request, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'edit');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const websiteId = auth.website.id;
        const body = await request.json().catch(() => ({}));
        const id = parseNullableId(body.id);
        if (!id) {
            return NextResponse.json({ success: false, error: 'Exam Subject ID is required.' }, { status: 400 });
        }

        const existingRes = await queryDb(
            `SELECT * FROM website_exam_subjects WHERE id = $1 AND website_id = $2`,
            [id, websiteId]
        );
        if (existingRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Exam subject link not found.' }, { status: 404 });
        }
        const existing = existingRes.rows[0];
        const fullMarks = body.full_marks !== undefined && body.full_marks !== '' ? Math.max(0, Number(body.full_marks) || 0) : Number(existing.full_marks);
        const passMarks = body.pass_marks !== undefined && body.pass_marks !== '' ? Math.max(0, Number(body.pass_marks) || 0) : Number(existing.pass_marks);
        if (passMarks > fullMarks) {
            return NextResponse.json({ success: false, error: 'Pass marks cannot exceed full marks.' }, { status: 400 });
        }
        const isOptional = body.is_optional !== undefined ? Boolean(body.is_optional) : existing.is_optional;

        const upd = await queryDb(
            `UPDATE website_exam_subjects
             SET full_marks = $1, pass_marks = $2, is_optional = $3, updated_at = CURRENT_TIMESTAMP
             WHERE id = $4 AND website_id = $5
             RETURNING *`,
            [fullMarks, passMarks, isOptional, id, websiteId]
        );

        await queryDb(
            `UPDATE website_exam_routines
             SET full_marks = $1, pass_marks = $2, updated_at = CURRENT_TIMESTAMP
             WHERE website_id = $3 AND exam_id = $4 AND (exam_subject_id = $5 OR academic_subject_id = $6)`,
            [fullMarks, passMarks, websiteId, existing.exam_id, id, existing.academic_subject_id]
        );

        await invalidateExamsCache(websiteId);

        return NextResponse.json({
            success: true,
            exam_subject: upd.rows[0],
            message: 'Exam subject updated successfully.',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to update exam subject.' }, { status: 500 });
    }
}

export async function DELETE(request: Request, context: any) {
    try {
        const auth = await verifyExamAccess(request, context, 'delete');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { searchParams } = new URL(request.url);
        const id = parseNullableId(searchParams.get('id'));
        if (!id) {
            return NextResponse.json({ success: false, error: 'Exam Subject ID is required.' }, { status: 400 });
        }

        const del = await queryDb(
            `DELETE FROM website_exam_subjects WHERE id = $1 AND website_id = $2 RETURNING id`,
            [id, auth.website.id]
        );
        if (del.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Exam subject link not found.' }, { status: 404 });
        }

        await invalidateExamsCache(auth.website.id);

        return NextResponse.json({
            success: true,
            message: 'Exam subject removed successfully.',
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete exam subject.' }, { status: 500 });
    }
}
