import { NextResponse } from 'next/server';
import { queryDb, pool } from 'src/lib/database/db';
import { getStudentActionPermissions, verifyStudentStaffAccess } from 'src/lib/middleware/student-auth';
import { revokeAllStudentSessions } from 'src/lib/middleware/students';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import {
  invalidateAlumniCache,
  invalidateStudentExitsCache,
  invalidateStudentsCache,
} from 'src/lib/redis/redisClient';

export const dynamic = 'force-dynamic';

function computeLoginWindow(
  preset: string,
  graduationDateStr: string,
  customUntil?: string | null
): { isLoginAllowed: boolean; loginAllowedUntil: Date | null; loginLimitLabel: string } {
  const cleanPreset = String(preset || '1_year').toLowerCase().trim();
  const baseDate = graduationDateStr ? new Date(graduationDateStr) : new Date();
  const validBase = !Number.isNaN(baseDate.getTime()) ? baseDate : new Date();

  if (cleanPreset === 'disabled' || cleanPreset === 'no_login') {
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
  if (cleanPreset === '3_months') {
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

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get('department_id');
    const classId = searchParams.get('class_id');
    const sectionId = searchParams.get('section_id');
    const sessionId = searchParams.get('session_id');
    const semesterId = searchParams.get('semester_id');
    const graduationYear = searchParams.get('graduation_year');
    const loginStatus = searchParams.get('login_status') || 'all';
    const search = searchParams.get('search')?.trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));
    const offset = (page - 1) * limit;

    const conditions = ['wg.website_id = $1'];
    const values: any[] = [website.id];
    let pIdx = 2;

    if (departmentId) {
      conditions.push(`COALESCE(wg.department_id, s.department_id) = $${pIdx++}`);
      values.push(departmentId);
    }
    if (classId) {
      conditions.push(`COALESCE(wg.class_id, s.class_id) = $${pIdx++}`);
      values.push(classId);
    }
    if (sectionId) {
      conditions.push(`COALESCE(wg.section_id, s.section_id) = $${pIdx++}`);
      values.push(sectionId);
    }
    if (sessionId) {
      conditions.push(`COALESCE(wg.session_id, s.session_id) = $${pIdx++}`);
      values.push(sessionId);
    }
    if (semesterId) {
      conditions.push(`COALESCE(wg.semester_id, s.semester_id) = $${pIdx++}`);
      values.push(semesterId);
    }
    if (graduationYear && graduationYear !== 'all' && !Number.isNaN(Number(graduationYear))) {
      conditions.push(`wg.graduation_year = $${pIdx++}`);
      values.push(Number(graduationYear));
    }
    if (loginStatus === 'active') {
      conditions.push(`wg.is_login_allowed = TRUE AND (wg.login_allowed_until IS NULL OR wg.login_allowed_until > NOW())`);
    } else if (loginStatus === 'expired') {
      conditions.push(`wg.is_login_allowed = TRUE AND wg.login_allowed_until IS NOT NULL AND wg.login_allowed_until <= NOW()`);
    } else if (loginStatus === 'disabled') {
      conditions.push(`wg.is_login_allowed = FALSE`);
    }
    if (search) {
      conditions.push(
        `(COALESCE(i.name, i.data->>'name', '') ILIKE $${pIdx}
          OR COALESCE(s.registration_no, '') ILIKE $${pIdx}
          OR COALESCE(s.roll_no, '') ILIKE $${pIdx}
          OR COALESCE(i.student_unique_id, '') ILIKE $${pIdx})`
      );
      values.push(`%${search}%`);
      pIdx++;
    }

    const whereClause = conditions.join(' AND ');
    const academicConfig = await getWebsiteAcademicConfig(website);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getStudentActionPermissions(auth);

    const [countRes, listRes, statsRes] = await Promise.all([
      queryDb(
        `SELECT COUNT(*)::int AS total
         FROM website_graduated_students wg
         JOIN website_students s ON s.id = wg.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         WHERE ${whereClause}`,
        values
      ),
      queryDb(
        `SELECT wg.*,
                s.registration_no, s.roll_no,
                i.student_unique_id,
                COALESCE(i.is_active, FALSE) AS student_is_active,
                COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
                COALESCE(i.email, i.data->>'email') AS email,
                COALESCE(i.phone, i.number, i.data->>'number') AS phone,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name,
                sem.name AS semester_name,
                st.name AS marked_by_staff_name,
                (wg.is_login_allowed AND (wg.login_allowed_until IS NULL OR wg.login_allowed_until > NOW())) AS login_access_active
         FROM website_graduated_students wg
         JOIN website_students s ON s.id = wg.student_id
         LEFT JOIN website_student_info i ON i.student_id = s.id
         LEFT JOIN website_departments dept ON dept.id = COALESCE(wg.department_id, s.department_id)
         LEFT JOIN website_classes cls ON cls.id = COALESCE(wg.class_id, s.class_id)
         LEFT JOIN website_sections sec ON sec.id = COALESCE(wg.section_id, s.section_id)
         LEFT JOIN website_sessions ses ON ses.id = COALESCE(wg.session_id, s.session_id)
         LEFT JOIN website_semesters sem ON sem.id = COALESCE(wg.semester_id, s.semester_id)
         LEFT JOIN website_staffs st ON st.id = wg.marked_by_staff_id
         WHERE ${whereClause}
         ORDER BY wg.graduation_date DESC, wg.id DESC
         LIMIT $${pIdx} OFFSET $${pIdx + 1}`,
        [...values, limit, offset]
      ),
      queryDb(
        `SELECT COUNT(*)::int AS total_graduated,
                COUNT(*) FILTER (WHERE is_login_allowed = TRUE AND (login_allowed_until IS NULL OR login_allowed_until > NOW()))::int AS active_access_count,
                COUNT(*) FILTER (WHERE is_login_allowed = FALSE OR (login_allowed_until IS NOT NULL AND login_allowed_until <= NOW()))::int AS locked_access_count
         FROM website_graduated_students
         WHERE website_id = $1`,
        [website.id]
      ),
    ]);

    const total = countRes.rows[0]?.total || 0;
    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      permissions,
      payload: {
        graduates: listRes.rows,
        stats: statsRes.rows[0] || { total_graduated: 0, active_access_count: 0, locked_access_count: 0 },
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
        academicConfig,
        enabledDimensions,
        permissions,
      },
    });
  } catch (err: any) {
    console.error('Error fetching graduated students:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to load graduated students.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  const client = await pool.connect();
  try {
    const auth = await verifyStudentStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, staffSession } = auth;
    const staffId = auth.isCreator
      ? null
      : Number(auth.staff?.id || staffSession?.staff_id || staffSession?.id) || null;

    const body = await request.json().catch(() => ({}));
    const rawIds = Array.isArray(body.student_ids)
      ? body.student_ids
      : body.student_id
        ? [body.student_id]
        : [];
    const studentIds = Array.from(
      new Set(rawIds.map((x: any) => Number(x)).filter((n: number) => Number.isInteger(n) && n > 0))
    );

    if (studentIds.length === 0) {
      return NextResponse.json({ success: false, error: 'Select at least one student to mark as graduated.' }, { status: 400 });
    }

    const graduationDate = String(body.graduation_date || new Date().toISOString().slice(0, 10)).slice(0, 10);
    const graduationYear = Number(body.graduation_year) || new Date(graduationDate).getFullYear() || new Date().getFullYear();
    const { isLoginAllowed, loginAllowedUntil, loginLimitLabel } = computeLoginWindow(
      body.login_duration_preset || (body.is_login_allowed === false ? 'disabled' : '1_year'),
      graduationDate,
      body.login_allowed_until || null
    );
    const effectiveLoginAllowed = body.is_login_allowed !== undefined ? Boolean(body.is_login_allowed) && isLoginAllowed : isLoginAllowed;
    const remarks = body.remarks ? String(body.remarks).trim() : null;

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
    for (const s of stuRes.rows) {
      const upRes = await client.query(
        `INSERT INTO website_graduated_students (
           website_id, student_id, department_id, class_id, section_id, session_id, semester_id,
           graduation_date, graduation_year, is_login_allowed, login_allowed_until, login_limit_label,
           remarks, marked_by_staff_id
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
         ON CONFLICT (website_id, student_id)
         DO UPDATE SET
           department_id = EXCLUDED.department_id,
           class_id = EXCLUDED.class_id,
           section_id = EXCLUDED.section_id,
           session_id = EXCLUDED.session_id,
           semester_id = EXCLUDED.semester_id,
           graduation_date = EXCLUDED.graduation_date,
           graduation_year = EXCLUDED.graduation_year,
           is_login_allowed = EXCLUDED.is_login_allowed,
           login_allowed_until = EXCLUDED.login_allowed_until,
           login_limit_label = EXCLUDED.login_limit_label,
           remarks = COALESCE(EXCLUDED.remarks, website_graduated_students.remarks),
           marked_by_staff_id = COALESCE(EXCLUDED.marked_by_staff_id, website_graduated_students.marked_by_staff_id),
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          website.id,
          s.id,
          s.department_id || null,
          s.class_id || null,
          s.section_id || null,
          s.session_id || null,
          s.semester_id || null,
          graduationDate,
          graduationYear,
          effectiveLoginAllowed,
          loginAllowedUntil ? loginAllowedUntil.toISOString() : null,
          effectiveLoginAllowed ? loginLimitLabel : 'Login Disabled',
          remarks,
          staffId,
        ]
      );
      savedRows.push(upRes.rows[0]);

      await client.query(
        `INSERT INTO website_student_promotions (
           website_id, student_id,
           from_department_id, to_department_id,
           from_session_id, to_session_id,
           from_semester_id, to_semester_id,
           from_class_id, to_class_id,
           from_section_id, to_section_id,
           roll_no, promotion_type, remarks
         ) VALUES ($1,$2,$3,$3,$4,$4,$5,$5,$6,$6,$7,$7,$8,'graduated',$9)`,
        [
          website.id,
          s.id,
          s.department_id || null,
          s.session_id || null,
          s.semester_id || null,
          s.class_id || null,
          s.section_id || null,
          s.roll_no || null,
          remarks || `Graduated (${graduationYear})`,
        ]
      ).catch(() => {});

      await client.query(
        `INSERT INTO website_student_info (website_id, student_id, is_active, updated_at)
         VALUES ($1, $2, $3, CURRENT_TIMESTAMP)
         ON CONFLICT (student_id) DO UPDATE SET
           is_active = EXCLUDED.is_active,
           updated_at = CURRENT_TIMESTAMP`,
        [website.id, s.id, effectiveLoginAllowed]
      );
    }

    await client.query('COMMIT');

    const isExpiredNow = Boolean(loginAllowedUntil && loginAllowedUntil.getTime() <= Date.now());
    if (!effectiveLoginAllowed || isExpiredNow) {
      await Promise.all(stuRes.rows.map((s: any) => revokeAllStudentSessions(website.id, s.id).catch(() => {})));
    }
    await Promise.all([
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
      invalidateStudentExitsCache(website.id),
    ]);

    return NextResponse.json(
      {
        success: true,
        message: `Marked ${savedRows.length} student(s) as graduated.`,
        payload: { graduated: savedRows },
      },
      { status: 201 }
    );
  } catch (err: any) {
    await client.query('ROLLBACK').catch(() => {});
    console.error('Error marking graduated students:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to mark graduated students.' }, { status: 400 });
  } finally {
    client.release();
  }
}

export async function PUT(request: any, context: any) {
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

    const existingRes = await queryDb(
      `SELECT * FROM website_graduated_students WHERE website_id = $1 AND ($2::bigint IS NOT NULL AND id = $2 OR $3::bigint IS NOT NULL AND student_id = $3) LIMIT 1`,
      [website.id, id, studentId]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Graduated student record not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];
    const nextDate = body.graduation_date ? String(body.graduation_date).slice(0, 10) : String(existing.graduation_date).slice(0, 10);
    const nextYear = body.graduation_year ? Number(body.graduation_year) : new Date(nextDate).getFullYear();

    const preset = body.login_duration_preset || (body.is_login_allowed === false ? 'disabled' : 'custom_date');
    const win = body.login_duration_preset || body.login_allowed_until !== undefined || body.is_login_allowed !== undefined
      ? computeLoginWindow(
          preset,
          nextDate,
          body.login_allowed_until !== undefined ? body.login_allowed_until : existing.login_allowed_until
        )
      : {
          isLoginAllowed: existing.is_login_allowed,
          loginAllowedUntil: existing.login_allowed_until ? new Date(existing.login_allowed_until) : null,
          loginLimitLabel: existing.login_limit_label || '1 Year',
        };

    const effectiveAllowed = body.is_login_allowed !== undefined ? Boolean(body.is_login_allowed) && win.isLoginAllowed : win.isLoginAllowed;

    const updRes = await queryDb(
      `UPDATE website_graduated_students
       SET graduation_date = $1,
           graduation_year = $2,
           is_login_allowed = $3,
           login_allowed_until = $4,
           login_limit_label = $5,
           remarks = COALESCE($6, remarks),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $7 AND id = $8
       RETURNING *`,
      [
        nextDate,
        nextYear,
        effectiveAllowed,
        win.loginAllowedUntil ? win.loginAllowedUntil.toISOString() : null,
        effectiveAllowed ? win.loginLimitLabel : 'Login Disabled',
        body.remarks !== undefined ? (body.remarks ? String(body.remarks).trim() : null) : null,
        website.id,
        existing.id,
      ]
    );

    const expiredNow = Boolean(win.loginAllowedUntil && win.loginAllowedUntil.getTime() <= Date.now());
    await queryDb(
      `UPDATE website_student_info SET is_active = $1, updated_at = CURRENT_TIMESTAMP WHERE website_id = $2 AND student_id = $3`,
      [effectiveAllowed && !expiredNow, website.id, existing.student_id]
    ).catch(() => {});

    if (!effectiveAllowed || expiredNow) {
      await revokeAllStudentSessions(website.id, existing.student_id).catch(() => {});
    }

    await Promise.all([
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Graduation login limit updated successfully.',
      payload: { graduated: updRes.rows[0] },
    });
  } catch (err: any) {
    console.error('Error updating graduated student:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Failed to update graduated student.' }, { status: 400 });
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
    const studentId = searchParams.get('student_id');
    if (!id && !studentId) {
      return NextResponse.json({ success: false, error: 'Record id or student_id is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_graduated_students
       WHERE website_id = $1 AND ($2::bigint IS NOT NULL AND id = $2 OR $3::bigint IS NOT NULL AND student_id = $3)
       RETURNING student_id`,
      [website.id, id ? Number(id) : null, studentId ? Number(studentId) : null]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Graduated student record not found.' }, { status: 404 });
    }

    await queryDb(
      `UPDATE website_student_info SET is_active = TRUE, updated_at = CURRENT_TIMESTAMP WHERE website_id = $1 AND student_id = $2`,
      [website.id, delRes.rows[0].student_id]
    ).catch(() => {});

    await Promise.all([
      invalidateStudentsCache(website.id),
      invalidateAlumniCache(website.id),
    ]);

    return NextResponse.json({
      success: true,
      message: 'Removed graduation status and restored active student portal status.',
    });
  } catch (err: any) {
    console.error('Error removing graduated student:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
