import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStudentSession } from 'src/lib/middleware/students';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { buildStudentScopeSql } from 'src/lib/exams/examHelpers';
import { fetchDocumentsCache } from 'src/lib/redis/redisClient';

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
            return NextResponse.json({ success: false, error: 'Forbidden: Access denied to foreign institution resources.' }, { status: 403 });
        }
        const academicConfig = await getWebsiteAcademicConfig(website);
        const cached = await fetchDocumentsCache(website.id, `student:cards:${session.id}`, async () => {
        const studentId = session.id;
        const studentRes = await queryDb(`SELECT s.id, s.website_id, s.registration_no, s.roll_no, i.student_unique_id,
              s.class_id, s.section_id, s.session_id, s.department_id,
              COALESCE(i.name, i.data->>'name') AS name,
              COALESCE(i.email, i.data->>'email') AS email,
              COALESCE(i.number, i.phone, i.data->>'number') AS number,
              COALESCE(i.gender, i.data->>'gender') AS gender,
              COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
              COALESCE(i.date_of_birth, (i.data->>'date_of_birth')::date) AS date_of_birth,
              COALESCE(i.admission_date, (i.data->>'admission_date')::date, s.created_at::date) AS admission_date,
              c.name AS class_name,
              sec.name AS section_name,
              ses.name AS session_name,
              p.image_url AS photo_url,
              sig.signature_url,
              COALESCE(g.data->>'father_name', '') AS father_name,
              COALESCE(g.data->>'mother_name', '') AS mother_name,
              COALESCE(g.data->>'guardian_phone', i.number, i.phone, '') AS emergency_phone,
              COALESCE(addr.data->>'present_address', '') AS present_address,
              COALESCE(addr.data->>'city', '') AS city
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = s.class_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id
       LEFT JOIN website_student_pictures p ON p.student_id = s.id AND p.is_primary = TRUE
       LEFT JOIN website_student_signatures sig ON sig.student_id = s.id
       LEFT JOIN website_student_guardians g ON g.student_id = s.id
       LEFT JOIN website_student_addresses addr ON addr.student_id = s.id
       WHERE s.id = $1 AND s.website_id = $2
       LIMIT 1`, [studentId, website.id]);
        if (studentRes.rows.length === 0) {
            return { notFound: true };
        }
        const rawStudent = studentRes.rows[0];
        const formattedStudent: any = {
            ...rawStudent,
            roll: rawStudent.roll_no ? String(rawStudent.roll_no) : '',
            registration_number: rawStudent.registration_no || `REG-${rawStudent.id}`,
            class_name: rawStudent.class_name || 'Assigned Class',
            section_name: rawStudent.section_name || 'A',
            session_name: rawStudent.session_name || 'Academic Session',
            image: rawStudent.photo_url || null,
            signature: rawStudent.signature_url || null,
        };
        let rawIdCard = null;
        try {
            const cardRes = await queryDb(`SELECT * FROM website_student_ids WHERE website_id = $1 AND student_id = $2 ORDER BY id DESC LIMIT 1`, [website.id, studentId]);
            if (cardRes.rows.length > 0) {
                rawIdCard = cardRes.rows[0];
            }
        }
        catch (e: any) {
            console.warn('Note: website_student_ids lookup:', e.message);
        }
        const isIdCardIssued = Boolean(rawIdCard && rawIdCard.card_status !== 'revoked');
        const idCard = rawIdCard
            ? {
                id_card_no: rawIdCard.card_number,
                issue_date: rawIdCard.issue_date,
                expiry_date: rawIdCard.expiry_date,
                status: rawIdCard.card_status || 'active',
                barcode_data: rawIdCard.barcode_data || formattedStudent.registration_number,
                isProvided: isIdCardIssued,
            }
            : {
                id_card_no: `ID-${formattedStudent.registration_number || formattedStudent.id}`,
                issue_date: rawStudent.admission_date || null,
                expiry_date: null,
                status: 'not_issued',
                barcode_data: rawStudent.student_unique_id || formattedStudent.registration_number,
                isProvided: false,
            };
        let idTemplate = null;
        try {
            if (rawIdCard?.template_id) {
                const issuedTplRes = await queryDb(
                    `SELECT wt.id, wt.name,
                            COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                            COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                            wt.custom_puck_data, wt.custom_puck_back_data,
                            COALESCE(wt.custom_html, st.html_content) AS html_content,
                            COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                            COALESCE(wt.custom_css, st.css_content) AS css_content,
                            COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                            COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                            COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
                     FROM website_student_id_templates wt
                     LEFT JOIN system_student_id_templates st ON wt.system_template_id = st.id
                     WHERE wt.website_id = $1 AND wt.id = $2 AND wt.is_active = TRUE
                     LIMIT 1`,
                    [website.id, rawIdCard.template_id]
                );
                if (issuedTplRes.rows.length > 0) {
                    idTemplate = issuedTplRes.rows[0];
                }
            }
            if (!idTemplate && rawStudent.class_id) {
                const classTplRes = await queryDb(`SELECT st.id, st.name, st.puck_data, st.puck_back_data,
                  st.html_content, st.html_back_content, st.css_content,
                  st.dimension_width, st.dimension_height, st.dimension_unit
           FROM website_class_student_id_templates ct
           JOIN system_student_id_templates st ON st.id = ct.system_template_id
           WHERE ct.website_id = $1 AND ct.class_id = $2
           LIMIT 1`, [website.id, rawStudent.class_id]);
                if (classTplRes.rows.length > 0) {
                    idTemplate = classTplRes.rows[0];
                }
            }
            if (!idTemplate) {
                const webTplRes = await queryDb(`SELECT wt.id, wt.name,
                  COALESCE(wt.custom_puck_data, st.puck_data) AS puck_data,
                  COALESCE(wt.custom_puck_back_data, st.puck_back_data) AS puck_back_data,
                  wt.custom_puck_data, wt.custom_puck_back_data,
                  COALESCE(wt.custom_html, st.html_content) AS html_content,
                  COALESCE(wt.custom_html_back, st.html_back_content) AS html_back_content,
                  COALESCE(wt.custom_css, st.css_content) AS css_content,
                  COALESCE(wt.dimension_width, st.dimension_width) AS dimension_width,
                  COALESCE(wt.dimension_height, st.dimension_height) AS dimension_height,
                  COALESCE(wt.dimension_unit, st.dimension_unit) AS dimension_unit
           FROM website_student_id_templates wt
           LEFT JOIN system_student_id_templates st ON wt.system_template_id = st.id
           WHERE wt.website_id = $1 AND wt.is_default = TRUE
           LIMIT 1`, [website.id]);
                if (webTplRes.rows.length > 0) {
                    idTemplate = webTplRes.rows[0];
                }
            }
            if (!idTemplate) {
                const sysTplRes = await queryDb(`SELECT id, name, puck_data, puck_back_data, html_content, html_back_content, css_content,
                  dimension_width, dimension_height, dimension_unit
           FROM system_student_id_templates
           WHERE is_active = TRUE
           ORDER BY is_system_default DESC, id ASC
           LIMIT 1`);
                if (sysTplRes.rows.length > 0) {
                    idTemplate = sysTplRes.rows[0];
                }
            }
        }
        catch (e: any) {
            console.warn('Note: idTemplate lookup:', e.message);
        }
        let admitCards: any[] = [];
        try {
            const examParams: any[] = [studentId, website.id];
            const scopeSql = buildStudentScopeSql('e', rawStudent, academicConfig, examParams);
            const examsRes = await queryDb(`SELECT e.id, e.name, e.term, e.exam_category, e.start_date, e.end_date, e.status, e.is_published,
                cand.candidate_status, cand.admit_card_number, cand.applied_date
         FROM website_exams e
         LEFT JOIN website_exam_candidates cand 
           ON cand.exam_id = e.id AND cand.student_id = $1 AND cand.website_id = e.website_id
         WHERE e.website_id = $2 
           ${scopeSql}
           AND e.is_published = TRUE
         ORDER BY e.start_date DESC`, examParams);
            const examIds = examsRes.rows.map((r: any) => r.id);
            const routinesByExam = new Map<number, any[]>();
            if (examIds.length > 0) {
                const rtRes = await queryDb(`SELECT r.id, r.exam_id, r.exam_date, r.start_time, r.end_time, r.room_number,
                    sub.name AS subject_name, sub.code AS subject_code
             FROM website_exam_routines r
             JOIN website_subjects sub ON sub.id = r.subject_id
             WHERE r.website_id = $1 AND r.exam_id = ANY($2::bigint[])
             ORDER BY r.exam_date ASC, r.start_time ASC`, [website.id, examIds]);
                for (const row of rtRes.rows) {
                    const eid = Number(row.exam_id);
                    if (!routinesByExam.has(eid)) routinesByExam.set(eid, []);
                    routinesByExam.get(eid)!.push(row);
                }
            }
            const subjectsRes = await queryDb(`SELECT DISTINCT sub.id, sub.name, sub.code
         FROM website_subjects sub
         JOIN website_academic_subject was ON was.subject_id = sub.id
         WHERE sub.website_id = $1
           AND (was.department_id IS NULL OR $2::bigint IS NULL OR was.department_id = $2)
           AND (was.session_id IS NULL OR $3::bigint IS NULL OR was.session_id = $3)
           AND (was.class_id IS NULL OR $4::bigint IS NULL OR was.class_id = $4)
           AND (was.section_id IS NULL OR $5::bigint IS NULL OR was.section_id = $5)
         ORDER BY sub.name ASC`, [website.id, rawStudent.department_id || null, rawStudent.session_id || null, rawStudent.class_id || null, rawStudent.section_id || null]);
            const classSubjects = subjectsRes.rows || [];
            admitCards = examsRes.rows.map((exam: any) => {
                const isProvided = exam.candidate_status === 'approved' ||
                    exam.candidate_status === 'admit_issued' ||
                    Boolean(exam.admit_card_number);
                const realRoutines = routinesByExam.get(Number(exam.id)) || [];
                const examStart = exam.start_date ? new Date(exam.start_date) : new Date();
                const schedules = realRoutines.length > 0
                    ? realRoutines.map((rt: any) => ({
                        id: rt.id,
                        subject_name: rt.subject_name,
                        subject_code: rt.subject_code,
                        exam_date: rt.exam_date ? new Date(rt.exam_date).toISOString().split('T')[0] : examStart.toISOString().split('T')[0],
                        start_time: rt.start_time,
                        end_time: rt.end_time,
                        room_number: rt.room_number || 'Exam Hall'
                    }))
                    : classSubjects.map((sub: any, idx: any) => {
                        const subjectExamDate = new Date(examStart);
                        subjectExamDate.setDate(subjectExamDate.getDate() + (idx * 2));
                        return {
                            id: sub.id,
                            subject_name: sub.name,
                            subject_code: sub.code,
                            exam_date: subjectExamDate.toISOString().split('T')[0],
                            start_time: '10:00 AM',
                            end_time: '01:00 PM',
                            room_number: `Hall ${101 + (idx % 3)}`
                        };
                    });
                return {
                    id: exam.id,
                    name: exam.name,
                    term: exam.term,
                    start_date: exam.start_date,
                    end_date: exam.end_date,
                    candidate_status: exam.candidate_status || 'approved',
                    admit_card_number: exam.admit_card_number || `AC-${exam.id}-${formattedStudent.registration_number}`,
                    isProvided,
                    schedules
                };
            });
        }
        catch (e: any) {
            console.warn('Note: admitCards lookup:', e.message);
        }
        let activeLoans = 0;
        try {
            const loanRes = await queryDb(`SELECT COUNT(*)::int AS count FROM website_book_student_issues WHERE website_id = $1 AND student_id = $2 AND status = 'issued'`, [website.id, studentId]);
            activeLoans = loanRes.rows[0]?.count || 0;
        }
        catch (e: any) {
            console.warn('Note: library loan lookup:', e.message);
        }
        const libraryCard = {
            card_number: `LIB-${formattedStudent.registration_number}`,
            issue_date: rawStudent.admission_date || 'Active Session',
            valid_upto: 'End of Academic Session',
            category: 'Student Borrower',
            borrow_limit: 5,
            active_loans: activeLoans,
            status: 'active',
            status_label: 'Good Standing',
            barcode_data: `LIB-${formattedStudent.registration_number}`
        };
        let residenceCard = null;
        try {
            const allocRes = await queryDb(`SELECT a.id, a.allocated_date AS allocation_date, a.fee_monthly AS monthly_fee, a.status,
                h.name AS hostel_name, h.gender AS hostel_type, provost.name AS warden_name, COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
                r.room_number, r.floor_number,
                s.seat_number, s.seat_number AS seat_code
         FROM website_hostel_allocations a
         JOIN website_hostels h ON h.id = a.hostel_id
         LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
         JOIN website_hostel_rooms r ON r.id = a.room_id
         JOIN website_hostel_seats s ON s.id = a.seat_id
         WHERE a.website_id = $1 AND a.student_id = $2 AND a.status IN ('pending', 'allocated')
         LIMIT 1`, [website.id, studentId]);
            if (allocRes.rows.length > 0) {
                const row = allocRes.rows[0];
                residenceCard = {
                    card_number: `HST-${row.id}-${formattedStudent.registration_number}`,
                    hostel_name: row.hostel_name,
                    hostel_type: row.hostel_type,
                    room_number: row.room_number,
                    floor_number: row.floor_number,
                    seat_number: row.seat_number,
                    seat_code: row.seat_code,
                    allocation_date: row.allocation_date ? new Date(row.allocation_date).toLocaleDateString('en-GB') : 'Active',
                    monthly_fee: row.monthly_fee,
                    warden_name: row.warden_name,
                    warden_phone: row.warden_phone,
                    status: 'active'
                };
            }
        }
        catch (e: any) {
            console.warn('Note: residenceCard lookup:', e.message);
        }
        const registrationCard = {
            card_number: `REG-${formattedStudent.registration_number}`,
            student_unique_id: rawStudent.student_unique_id || `STU-${rawStudent.id}`,
            registration_no: formattedStudent.registration_number,
            admission_date: rawStudent.admission_date ? new Date(rawStudent.admission_date).toLocaleDateString('en-GB') : 'Enrolled',
            class_name: formattedStudent.class_name,
            section_name: formattedStudent.section_name,
            session_name: formattedStudent.session_name,
            blood_group: formattedStudent.blood_group || 'O+',
            status: 'active',
            status_label: 'Enrolled & Verified',
            barcode_data: formattedStudent.registration_number
        };
        let clubMemberCards: any[] = [];
        try {
            const clubRes = await queryDb(`
                SELECT cid.id, cid.card_number, cid.member_role, cid.issue_date, cid.expiry_date, cid.valid_upto, cid.card_status, cid.barcode_data,
                       c.name AS club_name, c.category AS club_category
                FROM website_club_member_ids cid
                JOIN website_clubs c ON c.id = cid.club_id
                WHERE cid.website_id = $1 AND cid.student_id = $2
                ORDER BY cid.id DESC
            `, [website.id, studentId]);
            clubMemberCards = clubRes.rows || [];
        } catch {}
        const cards = [
            {
                id: `id-card-${idCard.id_card_no}`,
                type: 'id_card',
                title: 'Student Identity Card',
                subtitle: 'Official Academic Identity Pass',
                badge: 'Institutional ID',
                card_number: idCard.id_card_no,
                issue_date: idCard.issue_date,
                expiry_date: idCard.expiry_date,
                status: idCard.status || 'not_issued',
                status_label: isIdCardIssued ? 'Active & Verified' : 'Not Yet Issued',
                is_downloadable: isIdCardIssued,
                gradient: 'from-primary via-primary-dark to-slate-900',
                accent_color: '#1e293b',
                details: {
                    class_name: formattedStudent.class_name,
                    section_name: formattedStudent.section_name,
                    session_name: formattedStudent.session_name,
                    roll: formattedStudent.roll,
                    blood_group: formattedStudent.blood_group || 'N/A'
                },
                data: { idCard, template: idTemplate }
            },
            {
                id: `reg-card-${registrationCard.card_number}`,
                type: 'registration_card',
                title: 'Academic Registration Card',
                subtitle: 'Institutional Enrollment Credential',
                badge: 'Permanent Registration',
                card_number: registrationCard.card_number,
                issue_date: registrationCard.admission_date,
                expiry_date: 'Full Program Validity',
                status: 'active',
                status_label: 'Enrolled & Verified',
                is_downloadable: true,
                gradient: 'from-secondary via-secondary-dark to-slate-900',
                accent_color: '#0f766e',
                details: {
                    unique_id: registrationCard.student_unique_id,
                    class_name: formattedStudent.class_name,
                    session_name: formattedStudent.session_name,
                    admission_date: registrationCard.admission_date
                },
                data: registrationCard
            },
            {
                id: `lib-card-${libraryCard.card_number}`,
                type: 'library_card',
                title: 'Digital Library Card',
                subtitle: 'Library & Resource Circulation Pass',
                badge: 'Library Services',
                card_number: libraryCard.card_number,
                issue_date: libraryCard.issue_date,
                expiry_date: libraryCard.valid_upto,
                status: 'active',
                status_label: 'Good Standing',
                is_downloadable: true,
                gradient: 'from-primary-dark via-primary to-slate-900',
                accent_color: '#334155',
                details: {
                    borrow_limit: `${libraryCard.borrow_limit} Books`,
                    active_loans: `${libraryCard.active_loans} Borrowed`,
                    category: libraryCard.category
                },
                data: libraryCard
            },
            ...(residenceCard ? [{
                id: `res-card-${residenceCard.card_number}`,
                type: 'residence_card',
                title: 'Hostel Accommodation Pass',
                subtitle: `${residenceCard.hostel_name} • Room ${residenceCard.room_number}`,
                badge: 'Residential Permit',
                card_number: residenceCard.card_number,
                issue_date: residenceCard.allocation_date,
                expiry_date: 'Active Session',
                status: 'active',
                status_label: 'Active Resident',
                is_downloadable: true,
                gradient: 'from-secondary-dark via-primary to-slate-900',
                accent_color: '#475569',
                details: {
                    hostel_name: residenceCard.hostel_name,
                    room_number: residenceCard.room_number,
                    seat_number: residenceCard.seat_number,
                    warden_phone: residenceCard.warden_phone || 'N/A'
                },
                data: residenceCard
            }] : []),
            ...admitCards.map((ac: any) => ({
                id: `admit-card-${ac.id}`,
                type: 'admit_card',
                title: `${ac.name} Admit Card`,
                subtitle: `${ac.term || 'Term Final'} • ${ac.schedules?.length || 0} Scheduled Subjects`,
                badge: 'Examination Permit',
                card_number: ac.admit_card_number,
                issue_date: ac.start_date ? new Date(ac.start_date).toLocaleDateString('en-GB') : 'TBA',
                expiry_date: ac.end_date ? new Date(ac.end_date).toLocaleDateString('en-GB') : 'TBA',
                status: ac.isProvided ? 'active' : 'pending',
                status_label: ac.isProvided ? 'Issued & Ready' : 'Pending Clearance',
                is_downloadable: Boolean(ac.isProvided),
                gradient: 'from-slate-800 via-slate-900 to-slate-950',
                accent_color: '#1e293b',
                details: {
                    examination: ac.name,
                    term: ac.term || 'Term Final',
                    schedules_count: `${ac.schedules?.length || 0} Subjects`
                },
                data: ac
            })),
            ...clubMemberCards.map((cc: any) => ({
                id: `club-card-${cc.id}`,
                type: 'club_card',
                title: `${cc.club_name} Member Card`,
                subtitle: `Role: ${cc.member_role || 'Member'} • ${cc.club_category || 'Campus Club'}`,
                badge: 'Club Pass',
                card_number: cc.card_number,
                issue_date: cc.issue_date ? new Date(cc.issue_date).toLocaleDateString('en-GB') : 'Issued',
                expiry_date: cc.valid_upto || 'Active Session',
                status: cc.card_status || 'active',
                status_label: cc.card_status === 'active' ? 'Active Member Pass' : String(cc.card_status || 'inactive').toUpperCase(),
                is_downloadable: cc.card_status !== 'revoked',
                gradient: 'from-primary via-secondary-dark to-slate-900',
                accent_color: '#0f172a',
                details: {
                    club: cc.club_name,
                    role: cc.member_role || 'Member',
                    valid_upto: cc.valid_upto || 'Active',
                },
                data: cc
            }))
        ];
        const institution = {
            name: website.name || 'Campus Academic Portal',
            slug: website.slug,
            address: website.address || 'Academic Campus',
            logo: website.logo_icon || website.logo,
            logo_url: website.logo_url || website.logo,
            phone: website.phone,
            email: website.email,
            domain: website.domain,
        };
        const payload = {
            student: formattedStudent,
            institution,
            cards,
            idCard,
            idTemplate,
            admitCards,
            exams: admitCards,
            libraryCard,
            residenceCard,
            registrationCard,
        };
        return {
            success: true,
            student: formattedStudent,
            institution,
            cards,
            idCard,
            idTemplate,
            admitCards,
            exams: admitCards,
            libraryCard,
            residenceCard,
            registrationCard,
            payload,
        };
        }, 60);
        if ((cached as any)?.notFound) {
            return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
        }
        return NextResponse.json(cached);
    }
    catch (error: any) {
        console.error('Error fetching student cards:', error);
        return NextResponse.json({ success: false, error: 'Internal server error.' }, { status: 500 });
    }
}
