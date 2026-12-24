import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { z } from 'zod';
import { queryDb, withTransaction } from 'src/lib/database/db';
import {
  requireAcademicHeadScope,
  resolveAuthorizedWriteScopeId,
} from 'src/lib/academic/academicHeadScope';
import {
  checkInstitutionEmailAvailability,
  checkInstitutionPhoneAvailability,
} from 'src/lib/database/emailUniqueness';
import { checkStudentQuota } from 'src/lib/database/usageLimiter';
import { buildStudentSetupUrl } from 'src/lib/student/urls';
import { notifyRecipientWithSmsFallback } from 'src/lib/notifications/dispatchChannel';
import { invalidateStudentsCache } from 'src/lib/redis/redisClient';

const NullableId = z.preprocess(
  (v) => (v === '' || v === null || v === undefined ? null : Number(v)),
  z.number().int().positive().nullable()
).optional().default(null);

const EnrollStudentSchema = z.object({
  registration_no: z.string().trim().min(2, 'Registration number is required.').max(100),
  roll_no: z.string().trim().max(50).optional().nullable(),
  name: z.string().trim().min(2, 'Student full name is required.').max(255),
  email: z.string().trim().email('Valid email address is required.').optional().nullable().or(z.literal('')),
  phone: z.string().trim().max(50).optional().nullable(),
  gender: z.string().trim().max(30).optional().nullable(),
  blood_group: z.string().trim().max(20).optional().nullable(),
  date_of_birth: z.string().trim().max(40).optional().nullable(),
  religion: z.string().trim().max(50).optional().nullable(),
  student_type: z.enum(['regular', 'irregular']).optional().default('regular'),
  department_id: NullableId,
  session_id: NullableId,
  semester_id: NullableId,
  class_id: NullableId,
  section_id: NullableId,
  father_name: z.string().trim().max(255).optional().nullable(),
  mother_name: z.string().trim().max(255).optional().nullable(),
  guardian_phone: z.string().trim().max(50).optional().nullable(),
  present_address: z.string().trim().max(500).optional().nullable(),
});

export async function GET(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const cfg = scope.academicConfig || {};
    const scopeCol = scope.scopeColumn;

    const [sessionsRes, semestersRes, classesRes, sectionsRes, departmentsRes, recentRes] = await Promise.all([
      cfg.use_session
        ? queryDb(`SELECT id, name, status FROM website_sessions WHERE website_id = $1 ORDER BY (status = 'active') DESC, name DESC`, [website.id])
        : Promise.resolve({ rows: [] }),
      cfg.use_semester
        ? queryDb(`SELECT id, name, code FROM website_semesters WHERE website_id = $1 ORDER BY order_no ASC, name ASC`, [website.id])
        : Promise.resolve({ rows: [] }),
      cfg.use_class
        ? queryDb(`SELECT id, name, code FROM website_classes WHERE website_id = $1 ORDER BY name ASC`, [website.id])
        : Promise.resolve({ rows: [] }),
      cfg.use_section
        ? queryDb(`SELECT id, name FROM website_sections WHERE website_id = $1 ORDER BY name ASC`, [website.id])
        : Promise.resolve({ rows: [] }),
      cfg.use_department
        ? queryDb(`SELECT id, name, code FROM website_departments WHERE website_id = $1 AND is_active = TRUE ORDER BY order_no ASC, name ASC`, [website.id])
        : Promise.resolve({ rows: [] }),
      queryDb(
        `SELECT ws.id, ws.registration_no, ws.roll_no, ws.student_type, ws.created_at,
                COALESCE(si.name, ws.registration_no) AS name,
                si.email,
                COALESCE(si.phone, si.number) AS phone
         FROM website_students ws
         LEFT JOIN website_student_info si ON si.student_id = ws.id AND si.website_id = ws.website_id
         WHERE ws.website_id = $1 AND ws.${scopeCol} = ANY($2::bigint[])
         ORDER BY ws.id DESC
         LIMIT 20`,
        [website.id, scope.primaryScopeIds]
      ),
    ]);

    return NextResponse.json({
      success: true,
      scope,
      options: {
        departments: (departmentsRes.rows || []).filter((d: any) =>
          scope.primaryCol !== 'department' || scope.primaryScopeIds.includes(Number(d.id))
        ),
        sessions: (sessionsRes.rows || []).filter((d: any) =>
          scope.primaryCol !== 'session' || scope.primaryScopeIds.includes(Number(d.id))
        ),
        semesters: (semestersRes.rows || []).filter((d: any) =>
          scope.primaryCol !== 'semester' || scope.primaryScopeIds.includes(Number(d.id))
        ),
        classes: (classesRes.rows || []).filter((d: any) =>
          scope.primaryCol !== 'class' || scope.primaryScopeIds.includes(Number(d.id))
        ),
        sections: (sectionsRes.rows || []).filter((d: any) =>
          scope.primaryCol !== 'section' || scope.primaryScopeIds.includes(Number(d.id))
        ),
      },
      recentEnrollments: recentRes.rows || [],
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load enrollment metadata.' },
      { status: 500 }
    );
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await requireAcademicHeadScope(request, context);
    if ('error' in auth) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, scope } = auth;
    const rawBody = await request.json().catch(() => ({}));
    const parsedRes = EnrollStudentSchema.safeParse(rawBody);
    if (!parsedRes.success) {
      return NextResponse.json(
        { success: false, error: parsedRes.error.issues[0]?.message || 'Invalid student registration payload.' },
        { status: 400 }
      );
    }

    const data = parsedRes.data;
    const writeScope = resolveAuthorizedWriteScopeId(scope, data);
    if (!writeScope.ok) {
      return NextResponse.json({ success: false, error: writeScope.error }, { status: writeScope.status });
    }

    const cfg = scope.academicConfig || {};
    const finalDeptId = scope.primaryCol === 'department' ? writeScope.scopeId : (cfg.use_department ? data.department_id : null);
    const finalSessionId = scope.primaryCol === 'session' ? writeScope.scopeId : (cfg.use_session ? data.session_id : null);
    const finalSemesterId = scope.primaryCol === 'semester' ? writeScope.scopeId : (cfg.use_semester ? data.semester_id : null);
    const finalClassId = scope.primaryCol === 'class' ? writeScope.scopeId : (cfg.use_class ? data.class_id : null);
    const finalSectionId = scope.primaryCol === 'section' ? writeScope.scopeId : (cfg.use_section ? data.section_id : null);

    try {
      await checkStudentQuota(website.id, 1);
    } catch (qErr: any) {
      return NextResponse.json({ success: false, error: qErr.message, quotaExceeded: true }, { status: qErr.status || 403 });
    }

    const cleanReg = data.registration_no.trim();
    const dupReg = await queryDb(
      `SELECT id FROM website_students
       WHERE website_id = $1 AND LOWER(TRIM(REGEXP_REPLACE(registration_no, '^reg-?', '', 'i'))) = LOWER(TRIM($2))
       LIMIT 1`,
      [website.id, cleanReg.replace(/^reg-?/i, '')]
    );
    if (dupReg.rows.length > 0) {
      return NextResponse.json({ success: false, error: `Registration number "${cleanReg}" already exists.` }, { status: 409 });
    }

    const cleanEmail = data.email && data.email.trim() ? data.email.trim().toLowerCase() : null;
    if (cleanEmail) {
      const emailAvail = await checkInstitutionEmailAvailability(website.id, cleanEmail);
      if (!emailAvail.available) {
        return NextResponse.json({ success: false, error: emailAvail.message }, { status: 409 });
      }
    }

    const cleanPhone = data.phone && data.phone.trim() ? data.phone.trim() : null;
    if (cleanPhone) {
      const phoneAvail = await checkInstitutionPhoneAvailability(website.id, cleanPhone);
      if (!phoneAvail.available) {
        return NextResponse.json({ success: false, error: phoneAvail.message }, { status: 409 });
      }
    }

    const verificationToken = cleanEmail ? crypto.randomBytes(24).toString('hex') : null;
    const studentUniqueId = `STU-${Date.now().toString(36).toUpperCase()}-${Math.floor(100 + Math.random() * 900)}`;

    const created = await withTransaction(async (txQuery) => {
      const stuIns = await txQuery(
        `INSERT INTO website_students (
           website_id, department_id, session_id, semester_id, class_id, section_id,
           registration_no, roll_no, is_completed, student_type
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, FALSE, $9)
         RETURNING *`,
        [
          website.id,
          finalDeptId,
          finalSessionId,
          finalSemesterId,
          finalClassId,
          finalSectionId,
          cleanReg,
          data.roll_no || null,
          data.student_type,
        ]
      );
      const student = stuIns.rows[0];

      const infoPayload = {
        name: data.name,
        email: cleanEmail,
        phone: cleanPhone,
        gender: data.gender || null,
        blood_group: data.blood_group || null,
        date_of_birth: data.date_of_birth || null,
        religion: data.religion || null,
      };

      await txQuery(
        `INSERT INTO website_student_info (
           website_id, student_id, student_unique_id, name, email, phone, number,
           gender, blood_group, date_of_birth, religion,
           verification_token, verification_token_expires,
           is_active, is_verified, verification_status, data
         ) VALUES (
           $1, $2, $3, $4, $5, $6, $6,
           $7, $8, $9, $10,
           $11, CURRENT_TIMESTAMP + INTERVAL '7 days',
           FALSE, FALSE, 'pending_setup', $12::jsonb
         )`,
        [
          website.id,
          student.id,
          studentUniqueId,
          data.name,
          cleanEmail,
          cleanPhone,
          data.gender || null,
          data.blood_group || null,
          data.date_of_birth || null,
          data.religion || null,
          verificationToken,
          JSON.stringify(infoPayload),
        ]
      );

      if (data.father_name || data.mother_name || data.guardian_phone) {
        await txQuery(
          `INSERT INTO website_student_guardians (website_id, student_id, data)
           VALUES ($1, $2, $3::jsonb)
           ON CONFLICT (student_id) DO NOTHING`,
          [
            website.id,
            student.id,
            JSON.stringify({
              father_name: data.father_name || null,
              mother_name: data.mother_name || null,
              guardian_phone: data.guardian_phone || null,
            }),
          ]
        );
      }

      if (data.present_address) {
        await txQuery(
          `INSERT INTO website_student_addresses (website_id, student_id, data)
           VALUES ($1, $2, $3::jsonb)
           ON CONFLICT (student_id) DO NOTHING`,
          [website.id, student.id, JSON.stringify({ present_address: data.present_address })]
        );
      }

      return student;
    });

    await invalidateStudentsCache(website.id).catch(() => {});

    if (cleanEmail && verificationToken) {
      const setupUrl = buildStudentSetupUrl(website, verificationToken, request, cleanEmail || undefined);
      await notifyRecipientWithSmsFallback({
        websiteId: website.id,
        websiteName: website.name || 'Campus Portal',
        recipientType: 'student',
        recipientId: created.id,
        recipientName: data.name,
        phone: cleanPhone,
        email: cleanEmail,
        purpose: 'student_registration',
        smsMessage: `${website.name || 'Campus'}: Your student account (${cleanReg}) has been registered. Complete setup: ${setupUrl}`,
        emailSubject: `Complete Your Student Portal Account - ${website.name || 'Campus'}`,
        emailParagraphs: [
          `You have been registered under ${scope.primaryLabel} (Registration No: ${cleanReg}).`,
        ],
        steps: [
          'Click the "Complete Student Setup" button below or open the setup link in your browser.',
          `Confirm your registration details (${cleanReg}) and choose a secure password.`,
          'Sign in at the Student Portal once setup is finished.',
        ],
        expiryText: 'Valid for 7 days',
        actionText: 'Complete Student Setup',
        actionUrl: setupUrl,
      }).catch(() => {});
    }

    return NextResponse.json(
      {
        success: true,
        message: 'Student registered successfully inside your Academic Head scope.',
        student: { ...created, name: data.name, email: cleanEmail, phone: cleanPhone },
      },
      { status: 201 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to register student.' },
      { status: 500 }
    );
  }
}
