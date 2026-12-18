import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyStudentStaffAccess, getStudentActionPermissions } from 'src/lib/middleware/student-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchDocumentsCache, invalidateDocumentsCache } from 'src/lib/redis/redisClient';
import { resolveWebsiteTemplateIdForTask } from 'src/lib/templates/documentPuckService';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStudentStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const academicConfig = await getWebsiteAcademicConfig(website);
        const permissions = getStudentActionPermissions(auth);
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const studentId = searchParams.get('student_id');
        const status = searchParams.get('status');
        const search = searchParams.get('search')?.trim() || '';
        const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
        const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
        const offset = (page - 1) * limit;
        const baseSelect = `
      SELECT tm.id, tm.website_id, tm.student_id, tm.testimonial_no,
             tm.certificate_number, tm.template_id, tm.certificate_type,
             tm.purpose, tm.examination_name, tm.session_name,
             tm.passing_year, tm.gpa, tm.conduct, tm.academic_character, tm.status,
             tm.issue_date, tm.issued_by_staff_id, tm.remarks, tm.custom_data,
             tm.created_at, tm.updated_at,
             s.registration_no, s.roll_no, i.student_unique_id, COALESCE(i.is_active, FALSE) AS student_is_active,
             COALESCE(i.name, i.data->>'name', 'Student Name') AS student_name,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(NULLIF(tm.father_name, ''), g.data->>'father_name') AS father_name,
             COALESCE(NULLIF(tm.mother_name, ''), g.data->>'mother_name') AS mother_name,
             g.data->>'guardian_name' AS guardian_name,
             d.name AS department_name,
             c.name AS class_name,
             sec.name AS section_name,
             ses.name AS academic_session_name,
             st.name AS issued_by_staff_name,
             tpl.name AS template_name,
             ex.exit_type AS student_exit_type
      FROM website_student_testimonials tm
      JOIN website_students s ON tm.student_id = s.id
      LEFT JOIN website_student_exits ex ON ex.student_id = s.id AND ex.website_id = tm.website_id
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_student_guardians g ON s.id = g.student_id
      LEFT JOIN website_departments d ON s.department_id = d.id
      LEFT JOIN website_classes c ON s.class_id = c.id
      LEFT JOIN website_sections sec ON s.section_id = sec.id
      LEFT JOIN website_sessions ses ON s.session_id = ses.id
      LEFT JOIN website_staffs st ON tm.issued_by_staff_id = st.id
      LEFT JOIN website_student_testimonial_templates tpl ON tm.template_id = tpl.id
    `;
        if (id) {
            const singleItem = await fetchDocumentsCache(website.id, `testimonials:id:${id}`, async () => {
                const res = await queryDb(`${baseSelect} WHERE tm.website_id = $1 AND tm.id = $2 LIMIT 1`, [website.id, id]);
                return res.rows[0] || null;
            }, 60);
            if (!singleItem) {
                return NextResponse.json({ success: false, error: 'Testimonial not found.' }, { status: 404 });
            }
            return NextResponse.json({ success: true, academicConfig, permissions, payload: { testimonial: singleItem } });
        }
        const conditions = ['tm.website_id = $1'];
        const values = [website.id];
        let pIdx = 2;
        if (studentId) {
            conditions.push(`tm.student_id = $${pIdx++}`);
            values.push(studentId);
        }
        if (status && status !== 'all') {
            conditions.push(`tm.status = $${pIdx++}`);
            values.push(status);
        }
        if (search) {
            conditions.push(`(
        s.registration_no ILIKE $${pIdx} OR
        s.roll_no ILIKE $${pIdx} OR
        COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx} OR
        tm.testimonial_no ILIKE $${pIdx} OR
        tm.certificate_number ILIKE $${pIdx}
      )`);
            values.push(`%${search}%`);
            pIdx++;
        }
        const whereClause = `WHERE ${conditions.join(' AND ')}`;
        const cacheKey = `testimonials:list:${studentId || ''}:${status || ''}:${search}:${page}:${limit}`;
        const listPayload = await fetchDocumentsCache(website.id, cacheKey, async () => {
            const [countRes, listRes] = await Promise.all([
                queryDb(`SELECT COUNT(*) AS total
         FROM website_student_testimonials tm
         JOIN website_students s ON tm.student_id = s.id
         LEFT JOIN website_student_info i ON s.id = i.student_id
         ${whereClause}`, values),
                queryDb(`${baseSelect}
         ${whereClause}
         ORDER BY tm.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`, [...values, limit, offset]),
            ]);
            const total = parseInt(countRes.rows[0]?.total || '0', 10);
            return {
                testimonials: listRes.rows,
                pagination: {
                    page,
                    limit,
                    total,
                    totalPages: Math.ceil(total / limit),
                },
            };
        }, 60);
        return NextResponse.json({
            success: true,
            academicConfig,
            permissions,
            payload: listPayload,
        });
    }
    catch (err: any) {
        console.error('Error fetching testimonials:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStudentStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website, staffSession } = auth;
        const body = await request.json();
        const staffId = auth.isCreator ? null : (Number(auth.staff?.id || staffSession?.staff?.id || staffSession?.staff_id || staffSession?.id) || null);
        const { request_id, student_id, testimonial_no, template_id, certificate_type = 'Academic & Character Testimonial', purpose = 'Higher Studies & Official Reference', examination_name = 'Secondary School Certificate (SSC)', session_name = '2024 - 2026', passing_year = new Date().getFullYear().toString(), gpa, conduct = 'praiseworthy, disciplined and exemplary', academic_character = 'Very Good', father_name, mother_name, status = 'issued', remarks = '', issue_date = new Date().toISOString().split('T')[0], custom_data = {}, } = body;
        if (!student_id) {
            return NextResponse.json({ success: false, error: 'Student is required.' }, { status: 400 });
        }
        const resolvedTemplateId = await resolveWebsiteTemplateIdForTask(
            Number(website.id),
            'testimonial',
            template_id,
            staffId ? Number(staffId) : null
        );
        const generatedTestimonialNo = testimonial_no?.trim() || `TEST-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
        const gpaVal = gpa !== undefined && gpa !== null && String(gpa).trim() !== '' ? String(gpa).trim() : null;
        let insertRes;
        const targetRequestId = request_id ? Number(request_id) : null;
        if (targetRequestId) {
            insertRes = await queryDb(
                `UPDATE website_student_testimonials
                 SET testimonial_no = COALESCE(NULLIF(testimonial_no, ''), $1),
                     certificate_number = COALESCE(NULLIF(certificate_number, ''), $2),
                     template_id = $3,
                     certificate_type = $4,
                     purpose = $5,
                     examination_name = $6,
                     session_name = $7,
                     passing_year = COALESCE($8, passing_year),
                     gpa = COALESCE($9, gpa),
                     conduct = $10,
                     academic_character = $11,
                     father_name = COALESCE($12, father_name),
                     mother_name = COALESCE($13, mother_name),
                     status = $14,
                     issue_date = $15,
                     issued_by_staff_id = $16,
                     remarks = $17,
                     custom_data = $18,
                     updated_at = CURRENT_TIMESTAMP
                 WHERE id = $19 AND website_id = $20 AND student_id = $21
                 RETURNING *`,
                [
                    generatedTestimonialNo,
                    generatedTestimonialNo,
                    resolvedTemplateId,
                    certificate_type,
                    purpose,
                    examination_name,
                    session_name,
                    passing_year ? String(passing_year).trim() : null,
                    gpaVal,
                    conduct,
                    academic_character,
                    father_name?.trim() || null,
                    mother_name?.trim() || null,
                    status,
                    issue_date,
                    staffId,
                    remarks,
                    JSON.stringify(custom_data),
                    targetRequestId,
                    website.id,
                    student_id,
                ]
            );
        }
        if (!insertRes || insertRes.rows.length === 0) {
            insertRes = await queryDb(`INSERT INTO website_student_testimonials (
          website_id, student_id, testimonial_no, certificate_number,
          template_id, certificate_type, purpose, examination_name,
          session_name, passing_year, gpa, conduct, academic_character,
          father_name, mother_name, status,
          issue_date, issued_by_staff_id, remarks, custom_data
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20)
       RETURNING *`, [
                website.id,
                student_id,
                generatedTestimonialNo,
                generatedTestimonialNo,
                resolvedTemplateId,
                certificate_type,
                purpose,
                examination_name,
                session_name,
                passing_year,
                gpaVal,
                conduct,
                academic_character,
                father_name?.trim() || null,
                mother_name?.trim() || null,
                status,
                issue_date,
                staffId,
                remarks,
                JSON.stringify(custom_data),
            ]);
        }
        try {
            await queryDb(
                `INSERT INTO website_issued_documents (website_id, template_id, category, document_serial, recipient_type, recipient_id, issued_data, issued_by_staff_id)
                 VALUES ($1, $2, 'student_testimonial', $3, 'student', $4, $5, $6)`,
                [website.id, resolvedTemplateId, generatedTestimonialNo, student_id, JSON.stringify({ certificate_type, purpose, examination_name, passing_year, gpa, conduct, issue_date }), staffId]
            );
        } catch {}
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Testimonial issued successfully.',
            payload: { testimonial: insertRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error issuing testimonial:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStudentStaffAccess(request, context, 'update');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json();
        const { id, status, conduct, academic_character, examination_name, session_name, passing_year, gpa, remarks, father_name, mother_name, purpose, testimonial_no, issue_date } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Testimonial id is required.' }, { status: 400 });
        }
        const updateRes = await queryDb(`UPDATE website_student_testimonials
       SET status = COALESCE($1, status),
           conduct = COALESCE($2, conduct),
           academic_character = COALESCE($3, academic_character),
           examination_name = COALESCE($4, examination_name),
           session_name = COALESCE($5, session_name),
           passing_year = COALESCE($6, passing_year),
           gpa = COALESCE($7, gpa),
           remarks = COALESCE($8, remarks),
           father_name = COALESCE($9, father_name),
           mother_name = COALESCE($10, mother_name),
           purpose = COALESCE($11, purpose),
           testimonial_no = COALESCE($12, testimonial_no),
           certificate_number = COALESCE($12, certificate_number),
           issue_date = COALESCE($13::date, issue_date),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $14 AND id = $15
       RETURNING *`, [
            status || null,
            conduct || null,
            academic_character || null,
            examination_name || null,
            session_name || null,
            passing_year || null,
            gpa !== undefined && gpa !== null && String(gpa).trim() !== '' ? String(gpa).trim() : null,
            remarks || null,
            father_name?.trim() || null,
            mother_name?.trim() || null,
            purpose?.trim() || null,
            testimonial_no?.trim() || null,
            issue_date || null,
            website.id,
            id,
        ]);
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Testimonial not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Testimonial updated successfully.',
            payload: { testimonial: updateRes.rows[0] },
        });
    }
    catch (err: any) {
        console.error('Error updating testimonial:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStudentStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Testimonial id is required.' }, { status: 400 });
        }
        const deleteRes = await queryDb(`DELETE FROM website_student_testimonials WHERE website_id = $1 AND id = $2 RETURNING id`, [website.id, id]);
        if (deleteRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Testimonial not found.' }, { status: 404 });
        }
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({ success: true, message: 'Testimonial deleted successfully.' });
    }
    catch (err: any) {
        console.error('Error deleting testimonial:', err);
        return NextResponse.json({ success: false, error: err.message || 'Server error' }, { status: 500 });
    }
}
