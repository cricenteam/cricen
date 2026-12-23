import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  getHostelActionPermissions,
  resolveHostelAdminActorId,
  verifyHostelAdminAccess,
} from 'src/lib/middleware/hostel-auth';
import { getEnabledAcademicDimensions, getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const hostelId = searchParams.get('hostel_id') || '';
    const search = (searchParams.get('search') || '').trim();

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const enabledDimensions = getEnabledAcademicDimensions(academicConfig);
    const permissions = getHostelActionPermissions(auth);

    const conditions = ['app.website_id = $1'];
    const params: any[] = [website.id];
    let pIdx = 2;

    if (status && status !== 'all') {
      conditions.push(`app.status = $${pIdx++}`);
      params.push(status);
    }
    if (hostelId) {
      conditions.push(`app.preferred_hostel_id = $${pIdx++}`);
      params.push(hostelId);
    }
    if (search) {
      conditions.push(
        `(stu.registration_no ILIKE $${pIdx} OR COALESCE(stu.roll_no, '') ILIKE $${pIdx} OR COALESCE(info.name, info.data->>'name', '') ILIKE $${pIdx} OR COALESCE(info.number, info.phone, info.data->>'number', '') ILIKE $${pIdx} OR COALESCE(h.name, '') ILIKE $${pIdx})`
      );
      params.push(`%${search}%`);
      pIdx++;
    }

    const [appsRes, statsRes] = await Promise.all([
      queryDb(
        `SELECT app.*,
                h.name AS preferred_hostel_name,
                h.gender AS preferred_hostel_gender,
                stu.registration_no,
                stu.roll_no,
                COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
                COALESCE(info.email, info.data->>'email') AS student_email,
                COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
                COALESCE(info.gender, info.data->>'gender') AS student_gender,
                dept.name AS department_name,
                cls.name AS class_name,
                sec.name AS section_name,
                ses.name AS session_name,
                EXISTS (
                  SELECT 1 FROM website_hostel_allocations a
                  WHERE a.website_id = app.website_id AND a.student_id = app.student_id AND a.status IN ('pending', 'allocated')
                ) AS has_active_allocation
         FROM website_hostel_applications app
         JOIN website_students stu ON stu.id = app.student_id
         LEFT JOIN website_student_info info ON info.student_id = stu.id
         LEFT JOIN website_departments dept ON dept.id = stu.department_id AND dept.website_id = stu.website_id
         LEFT JOIN website_classes cls ON cls.id = stu.class_id AND cls.website_id = stu.website_id
         LEFT JOIN website_sections sec ON sec.id = stu.section_id AND sec.website_id = stu.website_id
         LEFT JOIN website_sessions ses ON ses.id = stu.session_id AND ses.website_id = stu.website_id
         LEFT JOIN website_hostels h ON h.id = app.preferred_hostel_id AND h.website_id = app.website_id
         WHERE ${conditions.join(' AND ')}
         ORDER BY
           CASE app.status WHEN 'pending' THEN 1 WHEN 'approved' THEN 2 WHEN 'allocated' THEN 3 ELSE 4 END,
           app.applied_date DESC, app.id DESC`,
        params
      ),
      queryDb(
        `SELECT
           COUNT(*)::int AS total,
           COUNT(CASE WHEN status = 'pending' THEN 1 END)::int AS pending,
           COUNT(CASE WHEN status = 'approved' THEN 1 END)::int AS approved,
           COUNT(CASE WHEN status = 'allocated' THEN 1 END)::int AS allocated,
           COUNT(CASE WHEN status = 'rejected' THEN 1 END)::int AS rejected
         FROM website_hostel_applications
         WHERE website_id = $1`,
        [website.id]
      ),
    ]);

    return NextResponse.json({
      success: true,
      academicConfig,
      enabledDimensions,
      permissions,
      payload: {
        applications: appsRes.rows,
        stats: statsRes.rows[0] || {},
        academicConfig,
        enabledDimensions,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching hostel applications:', error);
    return NextResponse.json({ success: false, error: 'Failed to load hostel applications.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const adminId = resolveHostelAdminActorId(auth);
    const body = await request.json().catch(() => ({}));
    const { id, status, admin_remarks = '' } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Application ID is required.' }, { status: 400 });
    }
    const nextStatus = String(status || '').toLowerCase().trim();
    if (!['pending', 'approved', 'rejected', 'allocated'].includes(nextStatus)) {
      return NextResponse.json({ success: false, error: 'Invalid application status.' }, { status: 400 });
    }

    const updated = await queryDb(
      `UPDATE website_hostel_applications
       SET status = $1,
           admin_remarks = COALESCE(NULLIF($2, ''), admin_remarks),
           reviewed_by_admin_id = COALESCE($3, reviewed_by_admin_id),
           reviewed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING *`,
      [nextStatus, admin_remarks?.trim() || '', adminId, id, website.id]
    );
    if (updated.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Application not found.' }, { status: 404 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({
      success: true,
      message: `Application updated to "${nextStatus}".`,
      payload: { application: updated.rows[0] },
    });
  } catch (error: any) {
    console.error('Error updating hostel application:', error);
    return NextResponse.json({ success: false, error: 'Failed to update hostel application.' }, { status: 500 });
  }
}
