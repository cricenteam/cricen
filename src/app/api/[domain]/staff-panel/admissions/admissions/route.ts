import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
    getAdmissionActionPermissions,
    resolveStaffActorId,
    verifyAdmissionStaffAccess,
} from 'src/lib/middleware/admission-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchAdmissionsListCache, invalidateAdmissionsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const websiteId = auth.website.id;
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
        const permissions = getAdmissionActionPermissions(auth);

        const cacheKey = [
            academicConfig.use_department ? 'd1' : 'd0',
            academicConfig.use_session ? 'y1' : 'y0',
            academicConfig.use_semester ? 'm1' : 'm0',
            academicConfig.use_class ? 'c1' : 'c0',
        ].join(':');

        const payload = await fetchAdmissionsListCache(websiteId, `list:${cacheKey}`, async () => {
            const [circularsRes, examSubjectsRes, departmentsRes, classesRes, sessionsRes, semestersRes] = await Promise.all([
                queryDb(`
      SELECT a.*,
             d.name AS department_name,
             d.code AS department_code,
             c.name AS class_name,
             c.max_seats AS class_max_seats,
             s.name AS session_name,
             sem.name AS semester_name,
             sem.code AS semester_code,
             af.id AS fee_id, af.fee_title, af.amount AS fee_amount, af.currency AS fee_currency, af.late_fee,
             COALESCE(st.total_applicants, 0)::int AS total_applicants,
             COALESCE(st.pending_applicants, 0)::int AS pending_applicants,
             COALESCE(st.selected_applicants, 0)::int AS selected_applicants,
             COALESCE(st.rejected_applicants, 0)::int AS rejected_applicants,
             COALESCE(st.enrolled_applicants, 0)::int AS enrolled_applicants,
             COALESCE(st.completed_applicants, 0)::int AS completed_applicants,
             ex.id AS exam_record_id,
             ex.exam_date AS admission_exam_date,
             ex.admit_publish_date AS admission_admit_publish_date,
             ex.venue AS exam_venue,
             ex.instructions AS exam_instructions
      FROM website_admissions a
      LEFT JOIN website_departments d ON d.id = a.department_id
      LEFT JOIN website_classes c ON c.id = a.class_id
      LEFT JOIN website_sessions s ON s.id = a.session_id
      LEFT JOIN website_semesters sem ON sem.id = a.semester_id
      LEFT JOIN website_admission_fees af ON af.admission_id = a.id AND af.status = 'active'
      LEFT JOIN website_admission_exams ex ON ex.admission_id = a.id
      LEFT JOIN (
        SELECT admission_id,
               COUNT(*)::int AS total_applicants,
               COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS pending_applicants,
               COUNT(CASE WHEN status IN ('selected', 'accepted') THEN 1 END)::int AS selected_applicants,
               COUNT(CASE WHEN status = 'rejected' THEN 1 END)::int AS rejected_applicants,
               COUNT(CASE WHEN status = 'enrolled' THEN 1 END)::int AS enrolled_applicants,
               COUNT(CASE WHEN status = 'completed' THEN 1 END)::int AS completed_applicants
        FROM website_admission_applicants
        WHERE website_id = $1
        GROUP BY admission_id
      ) st ON st.admission_id = a.id
      WHERE a.website_id = $1
      ORDER BY a.created_at DESC
    `, [websiteId]),
                queryDb(`
      SELECT id, admission_id, admission_exam_id, title, mark, time
      FROM website_admission_exam_subjects
      WHERE website_id = $1
      ORDER BY id ASC
    `, [websiteId]),
                academicConfig.use_department
                    ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_class
                    ? queryDb(`SELECT id, name, code, max_seats FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_session
                    ? queryDb(`SELECT id, name, status, (status = 'active') AS is_current FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
                academicConfig.use_semester
                    ? queryDb(`SELECT id, name, code, order_no, status FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC, id DESC`, [websiteId])
                    : Promise.resolve({ rows: [] }),
            ]);

            const subjectsByAdmission: any = {};
            for (const sub of examSubjectsRes.rows) {
                if (!subjectsByAdmission[sub.admission_id]) {
                    subjectsByAdmission[sub.admission_id] = [];
                }
                subjectsByAdmission[sub.admission_id].push(sub);
            }
            const circularsWithSubjects = circularsRes.rows.map((circ: any) => ({
                ...circ,
                exam_subjects: subjectsByAdmission[circ.id] || [],
            }));
            return {
                circulars: circularsWithSubjects,
                departments: departmentsRes.rows,
                classes: classesRes.rows,
                sessions: sessionsRes.rows,
                semesters: semestersRes.rows,
            };
        });

        return NextResponse.json({
            success: true,
            academic_config: academicConfig,
            academicConfig,
            enabledDimensions,
            permissions,
            ...payload,
        });
    }
    catch (error: any) {
        console.error('Error in GET /staff/panel/admissions:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { title, description, department_id, session_id, semester_id, class_id, start_date, end_date, exam_date, result_date, admit_publish_date, exam_venue, exam_instructions, min_age, max_age, capacity = 100, status = 'open', is_published = true, fee_title = 'Application Form Fee', fee_amount = 500.00, fee_currency = 'BDT', late_fee = 0.00, selection_method = 'manual', last_class, last_class_grade, last_institution, criteria_rules = null, form_field_configs = null, exam_subjects = [] } = body;
        if (!title || !title.trim()) {
            return NextResponse.json({ success: false, error: 'Admission circular title is required.' }, { status: 400 });
        }
        if (!start_date || !end_date) {
            return NextResponse.json({ success: false, error: 'Start date and end date are required.' }, { status: 400 });
        }
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const deptLabel = academicConfig.labels?.department || 'Department';
        const sessionLabel = academicConfig.labels?.session || 'Academic Session';
        const semesterLabel = academicConfig.labels?.semester || 'Semester';
        const classLabel = academicConfig.labels?.class || 'Class';

        const finalDeptId = academicConfig.use_department && department_id ? parseInt(department_id, 10) : null;
        const finalSessionId = academicConfig.use_session && session_id ? parseInt(session_id, 10) : null;
        const finalSemesterId = academicConfig.use_semester && semester_id ? parseInt(semester_id, 10) : null;
        const finalClassId = academicConfig.use_class && class_id ? parseInt(class_id, 10) : null;

        if (academicConfig.use_department && academicConfig.require_department && !finalDeptId) {
            return NextResponse.json({ success: false, error: `${deptLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_session && academicConfig.require_session && !finalSessionId) {
            return NextResponse.json({ success: false, error: `${sessionLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !finalSemesterId) {
            return NextResponse.json({ success: false, error: `${semesterLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_class && academicConfig.require_class && !finalClassId) {
            return NextResponse.json({ success: false, error: `${classLabel} selection is required.` }, { status: 400 });
        }

        const parsedCapacity = parseInt(capacity, 10) || 100;
        if (finalClassId) {
            const classCheck = await queryDb(`SELECT id, name, max_seats FROM website_classes WHERE id = $1 AND website_id = $2`, [finalClassId, auth.website.id]);
            if (classCheck.rows.length === 0) {
                return NextResponse.json({ success: false, error: `Selected ${classLabel.toLowerCase()} does not exist.` }, { status: 400 });
            }
            const classRow = classCheck.rows[0];
            const maxSeats = classRow.max_seats ? parseInt(classRow.max_seats, 10) : null;
            if (maxSeats && parsedCapacity > maxSeats) {
                return NextResponse.json({
                    success: false,
                    error: `Circular capacity (${parsedCapacity}) cannot exceed maximum seats (${maxSeats}) of '${classRow.name}'.`
                }, { status: 400 });
            }
        }
        const validSelectionMethod = ['exam', 'merit', 'manual'].includes(selection_method) ? selection_method : 'manual';
        const staffId = resolveStaffActorId(auth);
        const insertRes = await queryDb(`
      INSERT INTO website_admissions (
        website_id, department_id, session_id, semester_id, class_id, title, description,
        start_date, end_date, exam_date, result_date, min_age, max_age, capacity,
        status, is_published, created_by_staff_id,
        selection_method, last_class, last_class_grade, last_institution,
        criteria_rules
      ) VALUES (
        $1, $2, $3, $4, $5, $6, $7,
        $8, $9, $10, $11, $12, $13, $14,
        $15, $16, $17,
        $18, $19, $20, $21,
        $22
      ) RETURNING *
    `, [
            auth.website.id,
            finalDeptId,
            finalSessionId,
            finalSemesterId,
            finalClassId,
            title.trim(),
            description ? description.trim() : null,
            start_date,
            end_date,
            exam_date || null,
            result_date || null,
            min_age ? parseInt(min_age, 10) : null,
            max_age ? parseInt(max_age, 10) : null,
            parsedCapacity,
            status || 'open',
            Boolean(is_published),
            staffId,
            validSelectionMethod,
            last_class ? last_class.trim() : 'N/A',
            last_class_grade !== undefined && last_class_grade !== '' && last_class_grade !== null ? parseFloat(last_class_grade) : null,
            last_institution ? last_institution.trim() : 'N/A',
            criteria_rules ? JSON.stringify(criteria_rules) : JSON.stringify({
                age: { enabled: false, min_years: null, max_years: null, as_of_date: null },
                rules: { all: [] }
            })
        ]);
        const createdAdm = insertRes.rows[0];
        const feeRes = await queryDb(`
      INSERT INTO website_admission_fees (
        website_id, admission_id, fee_title, amount, currency, late_fee, status
      ) VALUES (
        $1, $2, $3, $4, $5, $6, 'active'
      ) RETURNING *
    `, [
            auth.website.id,
            createdAdm.id,
            fee_title ? fee_title.trim() : 'Application Form Fee',
            parseFloat(fee_amount) || 0.00,
            String(fee_currency || 'BDT').toUpperCase().trim(),
            parseFloat(late_fee) || 0.00
        ]);
        let createdExam = null;
        let createdSubjects: any[] = [];
        if (validSelectionMethod === 'exam') {
            const examRes = await queryDb(`
        INSERT INTO website_admission_exams (
          website_id, admission_id, exam_date, admit_publish_date, venue, instructions
        ) VALUES (
          $1, $2, $3, $4, $5, $6
        ) RETURNING *
      `, [
                auth.website.id,
                createdAdm.id,
                exam_date ? new Date(exam_date).toISOString() : null,
                admit_publish_date ? new Date(admit_publish_date).toISOString() : null,
                exam_venue ? exam_venue.trim() : null,
                exam_instructions ? exam_instructions.trim() : null
            ]);
            createdExam = examRes.rows[0];
            if (Array.isArray(exam_subjects) && exam_subjects.length > 0) {
                for (const sub of exam_subjects) {
                    if (sub.title && sub.title.trim()) {
                        const subRes = await queryDb(`
              INSERT INTO website_admission_exam_subjects (
                website_id, admission_id, admission_exam_id, title, mark, time
              ) VALUES ($1, $2, $3, $4, $5, $6) RETURNING *
            `, [
                            auth.website.id,
                            createdAdm.id,
                            createdExam.id,
                            sub.title.trim(),
                            parseFloat(sub.mark) || 100.00,
                            sub.time ? sub.time.trim() : '1 hour'
                        ]);
                        createdSubjects.push(subRes.rows[0]);
                    }
                }
            }
        }
        await invalidateAdmissionsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: `Admission circular '${createdAdm.title}' created successfully.`,
            circular: {
                ...createdAdm,
                fee: feeRes.rows[0],
                exam: createdExam,
                exam_subjects: createdSubjects
            }
        });
    }
    catch (error: any) {
        console.error('Error in POST /staff/panel/admissions:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const body = await request.json().catch(() => ({}));
        const { id, title, description, department_id, class_id, session_id, semester_id, start_date, end_date, exam_date, result_date, admit_publish_date, exam_venue, exam_instructions, min_age, max_age, capacity, status, is_published, fee_title, fee_amount, fee_currency, late_fee, selection_method, last_class, last_class_grade, last_institution, criteria_rules = null, form_field_configs = null, exam_subjects } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Admission circular ID is required.' }, { status: 400 });
        }
        const checkRes = await queryDb(`SELECT * FROM website_admissions WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        const existingCircular = checkRes.rows[0];
        const academicConfig = await getWebsiteAcademicConfig(auth.website);
        const deptLabel = academicConfig.labels?.department || 'Department';
        const sessionLabel = academicConfig.labels?.session || 'Academic Session';
        const semesterLabel = academicConfig.labels?.semester || 'Semester';
        const classLabel = academicConfig.labels?.class || 'Class';

        const targetDeptId = academicConfig.use_department
            ? (department_id !== undefined ? (department_id ? parseInt(department_id, 10) : null) : existingCircular.department_id)
            : null;
        const targetSessionId = academicConfig.use_session
            ? (session_id !== undefined ? (session_id ? parseInt(session_id, 10) : null) : existingCircular.session_id)
            : null;
        const targetSemesterId = academicConfig.use_semester
            ? (semester_id !== undefined ? (semester_id ? parseInt(semester_id, 10) : null) : existingCircular.semester_id)
            : null;
        const targetClassId = academicConfig.use_class
            ? (class_id !== undefined ? (class_id ? parseInt(class_id, 10) : null) : existingCircular.class_id)
            : null;

        if (academicConfig.use_department && academicConfig.require_department && !targetDeptId) {
            return NextResponse.json({ success: false, error: `${deptLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_session && academicConfig.require_session && !targetSessionId) {
            return NextResponse.json({ success: false, error: `${sessionLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_semester && academicConfig.require_semester && !targetSemesterId) {
            return NextResponse.json({ success: false, error: `${semesterLabel} selection is required.` }, { status: 400 });
        }
        if (academicConfig.use_class && academicConfig.require_class && !targetClassId) {
            return NextResponse.json({ success: false, error: `${classLabel} selection is required.` }, { status: 400 });
        }

        const targetCapacity = capacity !== undefined ? parseInt(capacity, 10) : existingCircular.capacity;
        if (targetClassId) {
            const classCheck = await queryDb(`SELECT id, name, max_seats FROM website_classes WHERE id = $1 AND website_id = $2`, [targetClassId, auth.website.id]);
            if (classCheck.rows.length > 0 && classCheck.rows[0].max_seats) {
                const maxSeats = parseInt(classCheck.rows[0].max_seats, 10);
                if (targetCapacity > maxSeats) {
                    return NextResponse.json({
                        success: false,
                        error: `Circular capacity (${targetCapacity}) cannot exceed maximum seats (${maxSeats}) of '${classCheck.rows[0].name}'.`
                    }, { status: 400 });
                }
            }
        }
        const updateRes = await queryDb(`
      UPDATE website_admissions
      SET title = COALESCE($1, title),
          description = COALESCE($2, description),
          department_id = $3,
          session_id = $4,
          semester_id = $5,
          class_id = $6,
          start_date = COALESCE($7, start_date),
          end_date = COALESCE($8, end_date),
          exam_date = $9,
          result_date = $10,
          min_age = $11,
          max_age = $12,
          capacity = COALESCE($13, capacity),
          status = COALESCE($14, status),
          is_published = COALESCE($15, is_published),
          selection_method = COALESCE($16, selection_method),
          last_class = COALESCE($17, last_class),
          last_class_grade = $18,
          last_institution = COALESCE($19, last_institution),
          criteria_rules = COALESCE($20, criteria_rules),
          updated_at = CURRENT_TIMESTAMP
      WHERE id = $21 AND website_id = $22
      RETURNING *
    `, [
            title ? title.trim() : null,
            description !== undefined ? description : null,
            targetDeptId,
            targetSessionId,
            targetSemesterId,
            targetClassId,
            start_date || null,
            end_date || null,
            exam_date || null,
            result_date || null,
            min_age ? parseInt(min_age, 10) : null,
            max_age ? parseInt(max_age, 10) : null,
            targetCapacity,
            status || null,
            is_published !== undefined ? Boolean(is_published) : null,
            selection_method || null,
            last_class !== undefined ? (last_class ? last_class.trim() : 'N/A') : null,
            last_class_grade !== undefined && last_class_grade !== '' && last_class_grade !== null ? parseFloat(last_class_grade) : null,
            last_institution !== undefined ? (last_institution ? last_institution.trim() : 'N/A') : null,
            criteria_rules ? JSON.stringify(criteria_rules) : null,
            id,
            auth.website.id
        ]);
        const updatedCirc = updateRes.rows[0];
        if (fee_amount !== undefined) {
            const existingFee = await queryDb(`SELECT id FROM website_admission_fees WHERE admission_id = $1 AND website_id = $2 LIMIT 1`, [id, auth.website.id]);
            if (existingFee.rows.length > 0) {
                await queryDb(`
          UPDATE website_admission_fees
          SET fee_title = COALESCE($1, fee_title),
              amount = $2,
              currency = COALESCE($3, currency),
              late_fee = COALESCE($4, late_fee),
              updated_at = CURRENT_TIMESTAMP
          WHERE id = $5
        `, [
                    fee_title ? fee_title.trim() : null,
                    parseFloat(fee_amount) || 0.00,
                    fee_currency ? String(fee_currency).toUpperCase().trim() : null,
                    late_fee !== undefined ? parseFloat(late_fee) || 0.00 : null,
                    existingFee.rows[0].id
                ]);
            }
            else {
                await queryDb(`
          INSERT INTO website_admission_fees (
            website_id, admission_id, fee_title, amount, currency, late_fee, status
          ) VALUES (
            $1, $2, $3, $4, $5, $6, 'active'
          )
        `, [
                    auth.website.id,
                    id,
                    fee_title ? fee_title.trim() : 'Application Form Fee',
                    parseFloat(fee_amount) || 0.00,
                    String(fee_currency || 'BDT').toUpperCase().trim(),
                    parseFloat(late_fee) || 0.00
                ]);
            }
        }
        if (updatedCirc.selection_method === 'exam') {
            const examUpsert = await queryDb(`
        INSERT INTO website_admission_exams (
          website_id, admission_id, exam_date, admit_publish_date, venue, instructions
        ) VALUES (
          $1, $2, $3, $4, $5, $6
        )
        ON CONFLICT (admission_id)
        DO UPDATE SET
          exam_date = EXCLUDED.exam_date,
          admit_publish_date = EXCLUDED.admit_publish_date,
          venue = EXCLUDED.venue,
          instructions = EXCLUDED.instructions,
          updated_at = CURRENT_TIMESTAMP
        RETURNING id
      `, [
                auth.website.id,
                id,
                exam_date ? new Date(exam_date).toISOString() : null,
                admit_publish_date ? new Date(admit_publish_date).toISOString() : null,
                exam_venue ? exam_venue.trim() : null,
                exam_instructions ? exam_instructions.trim() : null
            ]);
            const examId = examUpsert.rows[0]?.id;
            if (Array.isArray(exam_subjects) && exam_subjects.length > 0) {
                await queryDb(`DELETE FROM website_admission_exam_subjects WHERE admission_id = $1`, [id]);
                for (const sub of exam_subjects) {
                    if (sub.title && sub.title.trim()) {
                        await queryDb(`
              INSERT INTO website_admission_exam_subjects (
                website_id, admission_id, admission_exam_id, title, mark, time
              ) VALUES ($1, $2, $3, $4, $5, $6)
            `, [
                            auth.website.id,
                            id,
                            examId,
                            sub.title.trim(),
                            parseFloat(sub.mark) || 100.00,
                            sub.time ? sub.time.trim() : '1 hour'
                        ]);
                    }
                }
            }
        }
        await invalidateAdmissionsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Admission circular updated successfully.',
            circular: updatedCirc
        });
    }
    catch (error: any) {
        console.error('Error in PUT /staff/panel/admissions:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyAdmissionStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Circular ID is required.' }, { status: 400 });
        }
        const delRes = await queryDb(`DELETE FROM website_admissions WHERE id = $1 AND website_id = $2 RETURNING id`, [id, auth.website.id]);
        if (delRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Admission circular not found.' }, { status: 404 });
        }
        await invalidateAdmissionsCache(auth.website.id);
        return NextResponse.json({
            success: true,
            message: 'Admission circular deleted successfully.'
        });
    }
    catch (error: any) {
        console.error('Error in DELETE /staff/panel/admissions:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
