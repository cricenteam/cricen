import { NextResponse } from 'next/server';
import { queryDb, pool } from 'src/lib/database/db';
import { getStudentActionPermissions, verifyStudentStaffAccess } from 'src/lib/middleware/student-auth';
import { revokeAllStudentSessions } from 'src/lib/middleware/students';
import { checkStudentQuota } from 'src/lib/database/usageLimiter';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
  invalidateAlumniCache,
  invalidateDocumentsCache,
  invalidateStudentExitsCache,
  invalidateStudentsCache,
} from 'src/lib/redis/redisClient';

export type StudentExitType = 'graduated' | 'transferred' | 'dropped_out' | 'rusticated';

export const VALID_EXIT_TYPES: StudentExitType[] = ['graduated', 'transferred', 'dropped_out', 'rusticated'];

export function computeExitLoginWindow(
  preset: string | undefined | null,
  baseDateStr: string,
  customUntil?: string | null
): { isLoginAllowed: boolean; loginAllowedUntil: Date | null; loginLimitLabel: string } {
  const cleanPreset = String(preset || '1_year').toLowerCase().trim();
  const parsedBase = baseDateStr ? new Date(baseDateStr) : new Date();
  const validBase = !Number.isNaN(parsedBase.getTime()) ? parsedBase : new Date();

  if (cleanPreset === 'disabled' || cleanPreset === 'no_login' || cleanPreset === 'none') {
    return { isLoginAllowed: false, loginAllowedUntil: validBase, loginLimitLabel: 'Login Disabled' };
  }
  if (cleanPreset === 'unlimited' || cleanPreset === 'lifetime') {
    return { isLoginAllowed: true, loginAllowedUntil: null, loginLimitLabel: 'Unlimited Access' };
  }
  if (cleanPreset === 'custom_date' && customUntil) {
    const parsed = new Date(customUntil);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error('Invalid custom login expiry date provided.');
    }
    return {
      isLoginAllowed: true,
      loginAllowedUntil: parsed,
      loginLimitLabel: `Until ${parsed.toISOString().slice(0, 10)}`,
    };
  }

  const until = new Date(validBase.getTime());
  let label = '1 Year';
  if (cleanPreset === '1_month' || cleanPreset === '30_days') {
    until.setMonth(until.getMonth() + 1);
    label = '1 Month';
  } else if (cleanPreset === '3_months') {
    until.setMonth(until.getMonth() + 3);
    label = '3 Months';
  } else if (cleanPreset === '6_months') {
    until.setMonth(until.getMonth() + 6);
    label = '6 Months';
  } else if (cleanPreset === '2_years') {
    until.setFullYear(until.getFullYear() + 2);
    label = '2 Years';
  } else if (cleanPreset === '3_years') {
    until.setFullYear(until.getFullYear() + 3);
    label = '3 Years';
  } else {
    until.setFullYear(until.getFullYear() + 1);
    label = '1 Year';
  }

  return { isLoginAllowed: true, loginAllowedUntil: until, loginLimitLabel: label };
}

export async function handleStudentExitsGet(
  request: any,
  context: any,
  fixedExitType: StudentExitType | null = null
) {
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const studentId = searchParams.get('student_id');
    const queryExitType = searchParams.get('exit_type');
    const effectiveExitType = fixedExitType || (queryExitType && queryExitType !== 'all' ? queryExitType : null);
    const departmentId = searchParams.get('department_id');
    const classId = searchParams.get('class_id');
    const sectionId = searchParams.get('section_id');
    const sessionId = searchParams.get('session_id');
    const semesterId = searchParams.get('semester_id');
    const graduationYear = searchParams.get('graduation_year') || searchParams.get('year');
    const loginStatus = searchParams.get('login_status') || 'all';
    const search = searchParams.get('search')?.trim() || '';
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10) || 50));
    const offset = (page - 1) * limit;

    const academicConfig = await getWebsiteAcademicConfig(website);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getStudentActionPermissions(auth);

    const baseSelect = `
      SELECT e.id, e.website_id, e.student_id, e.exit_type, e.exit_date,
             COALESCE(e.graduation_year, EXTRACT(YEAR FROM e.exit_date)::int) AS graduation_year,
             e.exit_date AS graduation_date,
             e.reason, e.destination_institution, e.destination_address,
             e.last_department_id, e.last_class_id, e.last_section_id, e.last_session_id, e.last_semester_id,
             e.tc_id,
             e.is_login_allowed, e.login_allowed_until, COALESCE(e.login_limit_label, '1 Year') AS login_limit_label,
             e.financial_clearance, e.library_clearance, e.hall_clearance,
             e.clearance_notes, e.remarks, e.recorded_by_staff_id,
             e.created_at, e.updated_at,
             s.registration_no, s.roll_no, i.student_unique_id,
             COALESCE(i.is_active, FALSE) AS student_is_active,
             COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
             COALESCE(i.email, i.data->>'email') AS email,
             COALESCE(i.gender, i.data->>'gender') AS gender,
             COALESCE(i.blood_group, i.data->>'blood_group') AS blood_group,
             COALESCE(i.number, i.phone, i.data->>'number') AS student_phone,
             COALESCE(i.number, i.phone, i.data->>'number') AS phone,
             g.data->>'father_name' AS father_name,
             g.data->>'mother_name' AS mother_name,
             g.data->>'guardian_phone' AS guardian_phone,
             dept.name AS department_name,
             cls.name AS class_name,
             sec.name AS section_name,
             ses.name AS session_name,
             sem.name AS semester_name,
             st.name AS recorded_by_staff_name,
             st.name AS marked_by_staff_name,
             tc.tc_number,
             tm_doc.id AS latest_testimonial_id,
             COALESCE(tm_doc.testimonial_no, tm_doc.certificate_number) AS testimonial_no,
             cert_doc.id AS latest_certificate_id,
             cert_doc.certificate_no,
             (e.is_login_allowed AND (e.login_allowed_until IS NULL OR e.login_allowed_until > NOW())) AS login_access_active
      FROM website_student_exits e
      JOIN website_students s ON e.student_id = s.id
      LEFT JOIN website_student_info i ON s.id = i.student_id
      LEFT JOIN website_student_guardians g ON s.id = g.student_id
      LEFT JOIN website_departments dept ON COALESCE(e.last_department_id, s.department_id) = dept.id
      LEFT JOIN website_classes cls ON COALESCE(e.last_class_id, s.class_id) = cls.id
      LEFT JOIN website_sections sec ON COALESCE(e.last_section_id, s.section_id) = sec.id
      LEFT JOIN website_sessions ses ON COALESCE(e.last_session_id, s.session_id) = ses.id
      LEFT JOIN website_semesters sem ON COALESCE(e.last_semester_id, s.semester_id) = sem.id
      LEFT JOIN website_staffs st ON e.recorded_by_staff_id = st.id
      LEFT JOIN LATERAL (
        SELECT id, tc_number FROM website_student_tcs
        WHERE website_id = e.website_id AND student_id = e.student_id AND status <> 'cancelled'
        ORDER BY (id = e.tc_id) DESC NULLS LAST, id DESC
        LIMIT 1
      ) tc ON true
      LEFT JOIN LATERAL (
        SELECT id, testimonial_no, certificate_number FROM website_student_testimonials
        WHERE website_id = e.website_id AND student_id = e.student_id AND status IN ('approved', 'issued')
        ORDER BY id DESC
        LIMIT 1
      ) tm_doc ON true
      LEFT JOIN LATERAL (
        SELECT id, certificate_no FROM website_student_certificates
        WHERE website_id = e.website_id AND student_id = e.student_id AND status = 'issued'
        ORDER BY id DESC
        LIMIT 1
      ) cert_doc ON true
    `;

    if (id) {
      const singleCond = fixedExitType
        ? 'e.website_id = $1 AND e.id = $2 AND e.exit_type = $3'
        : 'e.website_id = $1 AND e.id = $2';
      const singleParams = fixedExitType ? [website.id, id, fixedExitType] : [website.id, id];
      const res = await queryDb(`${baseSelect} WHERE ${singleCond} LIMIT 1`, singleParams);
      if (res.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Student exit record not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        academicConfig,
        enabledDimensions,
        permissions,
        payload: { exit: res.rows[0], graduated: res.rows[0], academicConfig, enabledDimensions, permissions },
      });
    }

    const conditions = ['e.website_id = $1'];
    const values: any[] = [website.id];
    let pIdx = 2;

    if (studentId) {
      conditions.push(`e.student_id = $${pIdx++}`);
      values.push(studentId);
    }
    if (effectiveExitType && VALID_EXIT_TYPES.includes(effectiveExitType as StudentExitType)) {
      conditions.push(`e.exit_type = $${pIdx++}`);
      values.push(effectiveExitType);
    }
    if (departmentId) {
      conditions.push(`COALESCE(e.last_department_id, s.department_id) = $${pIdx++}`);
      values.push(departmentId);
    }
    if (classId) {
      conditions.push(`COALESCE(e.last_class_id, s.class_id) = $${pIdx++}`);
      values.push(classId);
    }
    if (sectionId) {
      conditions.push(`COALESCE(e.last_section_id, s.section_id) = $${pIdx++}`);
      values.push(sectionId);
    }
    if (sessionId) {
      conditions.push(`COALESCE(e.last_session_id, s.session_id) = $${pIdx++}`);
      values.push(sessionId);
    }
    if (semesterId) {
      conditions.push(`COALESCE(e.last_semester_id, s.semester_id) = $${pIdx++}`);
      values.push(semesterId);
    }
    if (graduationYear && graduationYear !== 'all' && !Number.isNaN(Number(graduationYear))) {
      conditions.push(`COALESCE(e.graduation_year, EXTRACT(YEAR FROM e.exit_date)::int) = $${pIdx++}`);
      values.push(Number(graduationYear));
    }
    if (loginStatus === 'active') {
      conditions.push(`e.is_login_allowed = TRUE AND (e.login_allowed_until IS NULL OR e.login_allowed_until > NOW())`);
    } else if (loginStatus === 'expired') {
      conditions.push(`e.is_login_allowed = TRUE AND e.login_allowed_until IS NOT NULL AND e.login_allowed_until <= NOW()`);
    } else if (loginStatus === 'disabled') {
      conditions.push(`e.is_login_allowed = FALSE`);
    }
    if (search) {
      conditions.push(
        `(COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx}
          OR COALESCE(s.registration_no, '') ILIKE $${pIdx}
          OR COALESCE(s.roll_no, '') ILIKE $${pIdx}
          OR COALESCE(i.student_unique_id, '') ILIKE $${pIdx}
          OR COALESCE(e.destination_institution, '') ILIKE $${pIdx}
          OR COALESCE(e.reason, '') ILIKE $${pIdx})`
      );
      values.push(`%${search}%`);
      pIdx++;
    }

    const whereClause = `WHERE ${conditions.join(' AND ')}`;
    const statsCond = fixedExitType ? `website_id = $1 AND exit_type = $2` : `website_id = $1`;
    const statsParams = fixedExitType ? [website.id, fixedExitType] : [website.id];

    const [countRes, listRes, statsRes] = await Promise.all([
      queryDb(
        `SELECT COUNT(*)::int AS total
         FROM website_student_exits e
         JOIN website_students s ON e.student_id = s.id
         LEFT JOIN website_student_info i ON s.id = i.student_id
         ${whereClause}`,
        values
      ),
      queryDb(
        `${baseSelect}
         ${whereClause}
         ORDER BY e.exit_date DESC, e.id DESC
         LIMIT $${pIdx++} OFFSET $${pIdx++}`,
        [...values, limit, offset]
      ),
      queryDb(
        `SELECT
           COUNT(*)::int AS total_exits,
           COUNT(*) FILTER (WHERE exit_type = 'graduated')::int AS total_graduated,
           COUNT(*) FILTER (WHERE exit_type = 'transferred')::int AS total_transferred,
           COUNT(*) FILTER (WHERE exit_type = 'dropped_out')::int AS total_dropped_out,
           COUNT(*) FILTER (WHERE exit_type = 'rusticated')::int AS total_rusticated,
           COUNT(*) FILTER (WHERE is_login_allowed = TRUE AND (login_allowed_until IS NULL OR login_allowed_until > NOW()))::int AS active_access_count,
           COUNT(*) FILTER (WHERE is_login_allowed = FALSE OR (login_allowed_until IS NOT NULL AND login_allowed_until <= NOW()))::int AS locked_access_count
         FROM website_student_exits
         WHERE ${statsCond}`,
        statsParams
      ),
    ]);

    const total = Number(countRes.rows[0]?.total || 0);
    const rows = listRes.rows || [];
    const stats = statsRes.rows[0] || { total_exits: 0, total_graduated: 0, total_transferred: 0, total_dropped_out: 0, total_rusticated: 0, active_access_count: 0, locked_access_count: 0 };

    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      permissions,
      payload: {
        exits: rows,
        graduated: fixedExitType === 'graduated' ? rows : undefined,
        graduates: fixedExitType === 'graduated' ? rows : undefined,
        records: rows,
        stats,
        pagination: {
          page,
          limit,
          total,
          totalPages: Math.max(1, Math.ceil(total / limit)),
        },
        academicConfig,
        enabledDimensions,
        permissions,
      },
    });
  } catch (err: any) {
    console.error('Error fetching student exits:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load student exit records.' }, { status: 500 });
  }
}

export async function handleStudentExitsPost(
  request: any,
  context: any,
  fixedExitType: StudentExitType | null = null
) {
  const client = await pool.connect();
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, staffSession } = auth;
    const body = await request.json().catch(() => ({}));
    const staffId = auth.isCreator ? null : (Number(auth.staff?.id || staffSession?.staff_id || staffSession?.id) || null);

    const exitType = (fixedExitType || String(body.exit_type || '').trim()) as StudentExitType;
    if (!VALID_EXIT_TYPES.includes(exitType)) {
      return NextResponse.json(
        { success: false, error: `Invalid exit type. Must be one of: ${VALID_EXIT_TYPES.join(', ')}` },
        { status: 400 }
      );
    }

    const rawIds: any[] = Array.isArray(body.student_ids)
      ? body.student_ids
      : body.student_id
        ? [body.student_id]
        : [];
    const studentIds = Array.from(
      new Set(rawIds.map((v: any) => Number(v)).filter((n: number) => Number.isInteger(n) && n > 0))
    );
    if (studentIds.length === 0) {
      return NextResponse.json({ success: false, error: 'At least one student must be selected.' }, { status: 400 });
    }

    const exitDateRaw = body.exit_date || body.graduation_date || new Date().toISOString().slice(0, 10);
    const exitDate = String(exitDateRaw).slice(0, 10);
    const graduationYear =
      exitType === 'graduated'
        ? Number(body.graduation_year || new Date(exitDate).getFullYear() || new Date().getFullYear())
        : body.graduation_year
          ? Number(body.graduation_year)
          : null;

    const defaultPreset = body.login_duration_preset || (body.is_login_allowed === false ? 'disabled' : '1_year');
    const { isLoginAllowed, loginAllowedUntil, loginLimitLabel } = computeExitLoginWindow(
      defaultPreset,
      exitDate,
      body.login_allowed_until || null
    );
    const effectiveLoginAllowed = body.is_login_allowed !== undefined ? Boolean(body.is_login_allowed) && isLoginAllowed : isLoginAllowed;
    const reason =
      body.reason?.trim() ||
      (exitType === 'graduated'
        ? `Completed academic program (${graduationYear || new Date(exitDate).getFullYear()})`
        : exitType === 'transferred'
          ? 'Transferred to another institution'
          : exitType === 'dropped_out'
            ? 'Student dropped out'
            : 'Student rusticated');

    await client.query('BEGIN');

    const stuRes = await client.query(
      `SELECT id, department_id, class_id, section_id, session_id, semester_id, roll_no
       FROM website_students
       WHERE website_id = $1 AND id = ANY($2::bigint[])`,
      [website.id, studentIds]
    );
    if (stuRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'No matching students found in this institution.' }, { status: 404 });
    }

    const savedRows: any[] = [];
    const isExpiredNow = Boolean(loginAllowedUntil && loginAllowedUntil.getTime() <= Date.now());
    const canKeepPortalActive = effectiveLoginAllowed && !isExpiredNow;

    for (const s of stuRes.rows) {
      const upRes = await client.query(
        `INSERT INTO website_student_exits (
           website_id, student_id, exit_type, exit_date, graduation_year,
           reason, destination_institution, destination_address,
           last_department_id, last_class_id, last_section_id, last_session_id, last_semester_id,
           tc_id, is_login_allowed, login_allowed_until, login_limit_label,
           financial_clearance, library_clearance, hall_clearance,
           clearance_notes, remarks, recorded_by_staff_id
         ) VALUES (
           $1,$2,$3,$4,$5,
           $6,$7,$8,
           $9,$10,$11,$12,$13,
           $14,$15,$16,$17,
           $18,$19,$20,
           $21,$22,$23
         )
         ON CONFLICT (website_id, student_id)
         DO UPDATE SET
           exit_type = EXCLUDED.exit_type,
           exit_date = EXCLUDED.exit_date,
           graduation_year = EXCLUDED.graduation_year,
           reason = COALESCE(NULLIF(EXCLUDED.reason, ''), website_student_exits.reason),
           destination_institution = COALESCE(NULLIF(EXCLUDED.destination_institution, ''), website_student_exits.destination_institution),
           destination_address = COALESCE(NULLIF(EXCLUDED.destination_address, ''), website_student_exits.destination_address),
           last_department_id = COALESCE(EXCLUDED.last_department_id, website_student_exits.last_department_id),
           last_class_id = COALESCE(EXCLUDED.last_class_id, website_student_exits.last_class_id),
           last_section_id = COALESCE(EXCLUDED.last_section_id, website_student_exits.last_section_id),
           last_session_id = COALESCE(EXCLUDED.last_session_id, website_student_exits.last_session_id),
           last_semester_id = COALESCE(EXCLUDED.last_semester_id, website_student_exits.last_semester_id),
           tc_id = COALESCE(EXCLUDED.tc_id, website_student_exits.tc_id),
           is_login_allowed = EXCLUDED.is_login_allowed,
           login_allowed_until = EXCLUDED.login_allowed_until,
           login_limit_label = EXCLUDED.login_limit_label,
           financial_clearance = EXCLUDED.financial_clearance,
           library_clearance = EXCLUDED.library_clearance,
           hall_clearance = EXCLUDED.hall_clearance,
           clearance_notes = COALESCE(NULLIF(EXCLUDED.clearance_notes, ''), website_student_exits.clearance_notes),
           remarks = COALESCE(NULLIF(EXCLUDED.remarks, ''), website_student_exits.remarks),
           recorded_by_staff_id = COALESCE(EXCLUDED.recorded_by_staff_id, website_student_exits.recorded_by_staff_id),
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          s.id,
          exitType,
          exitDate,
          graduationYear,
          reason,
          body.destination_institution?.trim() || '',
          body.destination_address?.trim() || '',
          body.last_department_id || s.department_id || null,
          body.last_class_id || s.class_id || null,
          body.last_section_id || s.section_id || null,
          body.last_session_id || s.session_id || null,
          body.last_semester_id || s.semester_id || null,
          body.tc_id || null,
          effectiveLoginAllowed,
          loginAllowedUntil ? loginAllowedUntil.toISOString() : null,
          effectiveLoginAllowed ? loginLimitLabel : 'Login Disabled',
          body.financial_clearance !== undefined ? Boolean(body.financial_clearance) : true,
          body.library_clearance !== undefined ? Boolean(body.library_clearance) : true,
          body.hall_clearance !== undefined ? Boolean(body.hall_clearance) : true,
          body.clearance_notes?.trim() || '',
          body.remarks?.trim() || reason,
          staffId,
        ]
      );
      savedRows.push(upRes.rows[0]);

      if (exitType === 'graduated') {
        await client.query(
          `INSERT INTO website_student_promotions (
             website_id, student_id,
             from_department_id, to_department_id,
             from_session_id, to_session_id,
             from_semester_id, to_semester_id,
             from_class_id, to_class_id,
             from_section_id, to_section_id,
             previous_roll, new_roll, promotion_status, promotion_type, remarks, promoted_by_staff_id
           ) VALUES ($1,$2,$3,$3,$4,$4,$5,$5,$6,$6,$7,$7,$8,$8,'graduated','general',$9,$10)`,
          [
            website.id,
            s.id,
            s.department_id || null,
            s.session_id || null,
            s.semester_id || null,
            s.class_id || null,
            s.section_id || null,
            s.roll_no || null,
            body.remarks?.trim() || `Graduated (${graduationYear || new Date(exitDate).getFullYear()})`,
            staffId,
          ]
        ).catch(() => {});
      }

      await client.query(
        `INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP`,
        [website.id, s.id, canKeepPortalActive]
      );
    }

    await client.query('COMMIT');

    if (!canKeepPortalActive) {
      await Promise.all(stuRes.rows.map((s: any) => revokeAllStudentSessions(website.id, s.id).catch(() => {})));
    }
    await Promise.all([
      invalidateStudentExitsCache(website.id),
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
      invalidateDocumentsCache(website.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        message: `Saved ${savedRows.length} student exit record(s) under '${exitType}'.`,
        payload: {
          exit: savedRows[0],
          exits: savedRows,
          graduated: exitType === 'graduated' ? savedRows : undefined,
        },
      },
      { status: 201 }
    );
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error saving student exits:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to save student exit record.' }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function handleStudentExitsPut(
  request: any,
  context: any,
  fixedExitType: StudentExitType | null = null
) {
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const id = body.id ? Number(body.id) : null;
    const studentId = body.student_id ? Number(body.student_id) : null;
    if (!id && !studentId) {
      return NextResponse.json({ success: false, error: 'Record id or student_id is required.' }, { status: 400 });
    }

    const typeFilterSql = fixedExitType ? ' AND exit_type = $4' : '';
    const existingParams: any[] = [website.id, id, studentId];
    if (fixedExitType) existingParams.push(fixedExitType);

    const existingRes = await queryDb(
      `SELECT * FROM website_student_exits
       WHERE website_id = $1 AND ($2::bigint IS NOT NULL AND id = $2 OR $3::bigint IS NOT NULL AND student_id = $3)${typeFilterSql}
       LIMIT 1`,
      existingParams
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Student exit record not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const nextDateRaw = body.exit_date || body.graduation_date || existing.exit_date;
    const nextDate = nextDateRaw ? String(nextDateRaw).slice(0, 10) : new Date().toISOString().slice(0, 10);
    const nextExitType = (fixedExitType || body.exit_type || existing.exit_type) as StudentExitType;
    if (!VALID_EXIT_TYPES.includes(nextExitType)) {
      return NextResponse.json({ success: false, error: 'Invalid exit_type value.' }, { status: 400 });
    }

    const nextGradYear =
      nextExitType === 'graduated'
        ? Number(body.graduation_year || new Date(nextDate).getFullYear())
        : body.graduation_year !== undefined
          ? Number(body.graduation_year) || null
          : existing.graduation_year;

    const shouldRecomputeWindow = Boolean(
      body.login_duration_preset !== undefined ||
        body.login_allowed_until !== undefined ||
        body.is_login_allowed !== undefined
    );
    const preset = body.login_duration_preset || (body.is_login_allowed === false ? 'disabled' : 'custom_date');
    const win = shouldRecomputeWindow
      ? computeExitLoginWindow(
          preset,
          nextDate,
          body.login_allowed_until !== undefined ? body.login_allowed_until : existing.login_allowed_until
        )
      : {
          isLoginAllowed: existing.is_login_allowed !== false,
          loginAllowedUntil: existing.login_allowed_until ? new Date(existing.login_allowed_until) : null,
          loginLimitLabel: existing.login_limit_label || '1 Year',
        };

    const effectiveAllowed =
      body.is_login_allowed !== undefined ? Boolean(body.is_login_allowed) && win.isLoginAllowed : win.isLoginAllowed;

    const updRes = await queryDb(
      `UPDATE website_student_exits
       SET exit_type = $1,
           exit_date = $2,
           graduation_year = $3,
           reason = COALESCE($4, reason),
           destination_institution = COALESCE($5, destination_institution),
           destination_address = COALESCE($6, destination_address),
           financial_clearance = COALESCE($7, financial_clearance),
           library_clearance = COALESCE($8, library_clearance),
           hall_clearance = COALESCE($9, hall_clearance),
           clearance_notes = COALESCE($10, clearance_notes),
           remarks = COALESCE($11, remarks),
           is_login_allowed = $12,
           login_allowed_until = $13,
           login_limit_label = $14,
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $15 AND id = $16
       RETURNING *`,
      [
        nextExitType,
        nextDate,
        nextGradYear,
        body.reason !== undefined ? body.reason : null,
        body.destination_institution !== undefined ? body.destination_institution : null,
        body.destination_address !== undefined ? body.destination_address : null,
        typeof body.financial_clearance === 'boolean' ? body.financial_clearance : null,
        typeof body.library_clearance === 'boolean' ? body.library_clearance : null,
        typeof body.hall_clearance === 'boolean' ? body.hall_clearance : null,
        body.clearance_notes !== undefined ? body.clearance_notes : null,
        body.remarks !== undefined ? body.remarks : null,
        effectiveAllowed,
        win.loginAllowedUntil ? win.loginAllowedUntil.toISOString() : null,
        effectiveAllowed ? win.loginLimitLabel : 'Login Disabled',
        website.id,
        existing.id,
      ]
    );

    const expiredNow = Boolean(win.loginAllowedUntil && win.loginAllowedUntil.getTime() <= Date.now());
    const canKeepPortalActive = effectiveAllowed && !expiredNow;

    await queryDb(
      `UPDATE website_student_info SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE website_id = $2 AND student_id = $3`,
      [canKeepPortalActive, website.id, existing.student_id]
    ).catch(() => {});

    if (!canKeepPortalActive) {
      await revokeAllStudentSessions(website.id, existing.student_id).catch(() => {});
    }

    await Promise.all([
      invalidateStudentExitsCache(website.id),
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
      invalidateDocumentsCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Exit record & portal login allowance updated successfully.',
      payload: { exit: updRes.rows[0], graduated: updRes.rows[0] },
    });
  } catch (err: any) {
    console.error('Error updating student exit:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update exit record.' }, { status: 400 });
  }
}

export async function handleStudentExitsDelete(
  request: any,
  context: any,
  fixedExitType: StudentExitType | null = null
) {
  const client = await pool.connect();
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    const studentId = searchParams.get('student_id');
    if (!id && !studentId) {
      return NextResponse.json({ success: false, error: 'Exit record id or student_id is required.' }, { status: 400 });
    }

    try {
      await checkStudentQuota(website.id, 1);
    } catch (quotaErr: any) {
      return NextResponse.json(
        { success: false, error: quotaErr.message, quotaExceeded: true },
        { status: quotaErr.status || 403 }
      );
    }

    await client.query('BEGIN');
    const typeFilterSql = fixedExitType ? ' AND exit_type = $4' : '';
    const delParams: any[] = [website.id, id ? Number(id) : null, studentId ? Number(studentId) : null];
    if (fixedExitType) delParams.push(fixedExitType);

    const exitRes = await client.query(
      `DELETE FROM website_student_exits
       WHERE website_id = $1 AND ($2::bigint IS NOT NULL AND id = $2 OR $3::bigint IS NOT NULL AND student_id = $3)${typeFilterSql}
       RETURNING student_id`,
      delParams
    );
    if (exitRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ success: false, error: 'Student exit record not found.' }, { status: 404 });
    }

    const restoredStudentId = exitRes.rows[0].student_id;
    await client.query(
      `INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
       VALUES ($1, $2, TRUE, CURRENT_TIMESTAMP)
       ON CONFLICT (student_id) DO UPDATE SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP`,
      [website.id, restoredStudentId]
    );

    await client.query('COMMIT');
    await Promise.all([
      invalidateStudentExitsCache(website.id),
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
      invalidateDocumentsCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Exit record removed and student restored to active enrollment.',
    });
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error deleting student exit record:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  } finally {
    client.release();
  }
}
