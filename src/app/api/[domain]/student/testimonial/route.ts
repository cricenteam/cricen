import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { fetchDocumentsCache, invalidateDocumentsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        if (session.website_id && String(session.website_id) !== String(website.id)) {
            return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
        }

        const cached = await fetchDocumentsCache(website.id, `student:testimonial:${session.id}`, async () => {
            const studentId = session.id;
            const studentRes = await queryDb(`SELECT s.id, s.registration_no, s.roll_no, s.department_id, s.session_id, s.class_id, s.section_id,
                  COALESCE(i.name, i.data->>'name') AS name,
                  COALESCE(g.data->>'father_name', '') AS father_name,
                  COALESCE(g.data->>'mother_name', '') AS mother_name,
                  COALESCE(i.gender, i.data->>'gender') AS gender,
                  COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
                  d.name AS department_name,
                  ses.name AS session_name,
                  c.name AS class_name,
                  sec.name AS section_name,
                  wse.exit_type, wse.is_login_allowed AS exit_login_allowed, wse.login_allowed_until, wse.login_limit_label
           FROM website_students s
           LEFT JOIN website_student_info i ON i.student_id = s.id
           LEFT JOIN website_student_guardians g ON g.student_id = s.id
           LEFT JOIN website_departments d ON d.id = s.department_id
           LEFT JOIN website_sessions ses ON ses.id = s.session_id
           LEFT JOIN website_classes c ON c.id = s.class_id
           LEFT JOIN website_sections sec ON sec.id = s.section_id
           LEFT JOIN website_student_exits wse ON wse.student_id = s.id AND wse.website_id = s.website_id
           WHERE s.id = $1 AND s.website_id = $2
           LIMIT 1`, [studentId, website.id]);
            if (studentRes.rows.length === 0) {
                return { notFound: true };
            }
            const rawStudent = studentRes.rows[0];
            const student = {
                id: rawStudent.id,
                name: rawStudent.name,
                registration_number: rawStudent.registration_no,
                registration_no: rawStudent.registration_no,
                roll: rawStudent.roll_no,
                roll_no: rawStudent.roll_no,
                department_name: rawStudent.department_name || '',
                session_name: rawStudent.session_name || '',
                class_name: rawStudent.class_name || 'N/A',
                section_name: rawStudent.section_name || 'A',
                father_name: rawStudent.father_name || 'N/A',
                mother_name: rawStudent.mother_name || 'N/A',
                gender: rawStudent.gender || 'N/A',
                date_of_birth: rawStudent.date_of_birth,
            };
            let testimonials: any[] = [];
            try {
                const res = await queryDb(`SELECT t.*,
                    s.registration_no, s.roll_no,
                    COALESCE(i.name, i.data->>'name') AS student_name,
                    c.name AS class_name
             FROM website_student_testimonials t
             JOIN website_students s ON s.id = t.student_id
             LEFT JOIN website_student_info i ON i.student_id = s.id
             LEFT JOIN website_classes c ON c.id = s.class_id
             WHERE t.website_id = $1 AND t.student_id = $2
             ORDER BY t.created_at DESC`, [website.id, studentId]);
                testimonials = res.rows;
            }
            catch (err: any) {
                console.error('Error fetching testimonials:', err);
            }

            let template = null;
            try {
                const tplRes = await queryDb(`SELECT wt.id, wt.name,
                    COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                    COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                    wt.custom_puck_data, wt.custom_puck_back_data,
                    COALESCE(wt.custom_html, st.html_content) AS html_content,
                    COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                    COALESCE(wt.custom_css, st.css_content) AS css_content,
                    COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                    COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                    COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
             FROM website_student_testimonial_templates wt
             LEFT JOIN system_student_testimonial_templates st ON wt.system_template_id = st.id
             WHERE wt.website_id = $1 AND wt.is_default = TRUE
             LIMIT 1`, [website.id]);
                if (tplRes.rows.length > 0) {
                    template = tplRes.rows[0];
                }
                if (!template) {
                    const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                      dimension_width, dimension_height, dimension_unit
               FROM system_student_testimonial_templates
               WHERE is_active = TRUE
               ORDER BY is_system_default DESC, id ASC
               LIMIT 1`);
                    if (sysTplRes.rows.length > 0) {
                        template = sysTplRes.rows[0];
                    }
                }
            }
            catch (e: any) {
                console.warn('Error fetching testimonial template:', e);
            }

            const approvedTestimonial = testimonials.find((t: any) => t.status === 'approved' || t.status === 'issued') || testimonials[0] || null;
            const isProvided = approvedTestimonial ? (approvedTestimonial.status === 'approved' || approvedTestimonial.status === 'issued') : false;
            const numericGpa = approvedTestimonial?.gpa ? parseFloat(String(approvedTestimonial.gpa)) : NaN;
            const testimonial = approvedTestimonial ? {
                id: approvedTestimonial.id,
                testimonial_no: approvedTestimonial.testimonial_no || approvedTestimonial.certificate_number || `TEST-${String(approvedTestimonial.id).padStart(6, '0')}`,
                certificate_number: approvedTestimonial.certificate_number || approvedTestimonial.testimonial_no,
                issue_date: approvedTestimonial.issue_date || approvedTestimonial.created_at,
                academic_character: approvedTestimonial.academic_character || (!isNaN(numericGpa) && numericGpa >= 4.0 ? 'Outstanding' : 'Very Good'),
                conduct: approvedTestimonial.conduct || 'Satisfactory & Exemplary',
                examination_name: approvedTestimonial.examination_name,
                session_name: approvedTestimonial.session_name,
                passing_year: approvedTestimonial.passing_year,
                gpa: approvedTestimonial.gpa,
                father_name: approvedTestimonial.father_name || student.father_name,
                mother_name: approvedTestimonial.mother_name || student.mother_name,
                remarks: approvedTestimonial.remarks || `Student has maintained satisfactory conduct and discipline throughout the session.`,
                status: approvedTestimonial.status,
                certificate_type: approvedTestimonial.certificate_type,
                purpose: approvedTestimonial.purpose,
            } : null;

            const institution = {
                name: website.name || 'Campus Academic Portal',
                slug: website.slug,
                address: website.address || 'Academic Campus',
                logo_url: website.logo_url || website.logo,
                phone: website.phone,
                email: website.email,
                domain: website.domain,
            };

            const innerPayload = {
                student,
                testimonials,
                testimonial,
                template,
                institution,
                isProvided,
                exitType: rawStudent.exit_type || null,
                loginAllowedUntil: rawStudent.login_allowed_until || null,
                loginLimitLabel: rawStudent.login_limit_label || null,
            };
            return {
                success: true,
                ...innerPayload,
                payload: innerPayload,
            };
        }, 60);

        if ((cached as any)?.notFound) {
            return NextResponse.json({ success: false, error: 'Student not found.' }, { status: 404 });
        }
        return NextResponse.json(cached);
    }
    catch (error: any) {
        console.error('Error in student testimonial route:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
        }
        const session = await getStudentSession(request);
        if (!session || !session.isActive || !session.isVerified) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Active verified student session required.' }, { status: 401 });
        }
        const body = await request.json().catch(() => ({}));
        const { certificate_type = 'Character Certificate', purpose, passing_year, gpa } = body;
        if (!purpose || !purpose.trim()) {
            return NextResponse.json({ success: false, error: 'Please describe the purpose of your certificate application.' }, { status: 400 });
        }
        const certRes = await queryDb(`INSERT INTO website_student_testimonials (
         website_id, student_id, certificate_type, purpose, passing_year, gpa, status
       ) VALUES ($1, $2, $3, $4, $5, $6, 'pending')
       RETURNING *`, [
            website.id,
            session.id,
            certificate_type,
            purpose.trim(),
            passing_year ? String(passing_year).trim() : null,
            gpa !== undefined && gpa !== null && String(gpa).trim() !== '' ? String(gpa).trim() : null,
        ]);
        await invalidateDocumentsCache(website.id);
        return NextResponse.json({
            success: true,
            message: 'Certificate application submitted successfully! Registrar staff will review your request.',
            testimonial: certRes.rows[0],
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Error applying for testimonial:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
