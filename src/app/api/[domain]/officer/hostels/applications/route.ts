import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || 'all';
    const permissions = getHostelActionPermissions(auth);

    const params: any[] = [website.id];
    const conds = ['app.website_id = $1'];
    if (status !== 'all') {
      params.push(status);
      conds.push(`app.status = $${params.length}`);
    }

    const appsRes = await queryDb(
      `SELECT app.*, h.name AS preferred_hostel_name, stu.registration_no, stu.roll_no,
              COALESCE(info.name, info.data->>'name', 'Student') AS student_name,
              COALESCE(info.number, info.phone, info.data->>'number') AS student_number,
              COALESCE(info.gender, info.data->>'gender') AS student_gender
       FROM website_hostel_applications app
       JOIN website_students stu ON stu.id = app.student_id
       LEFT JOIN website_student_info info ON info.student_id = stu.id
       LEFT JOIN website_hostels h ON h.id = app.preferred_hostel_id
       WHERE ${conds.join(' AND ')}
       ORDER BY app.id DESC`,
      params
    );

    return NextResponse.json({ success: true, permissions, payload: { applications: appsRes.rows, permissions } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load applications.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'edit');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, status, admin_remarks = '' } = body;
    if (!id || !['pending', 'approved', 'rejected', 'allocated'].includes(String(status || '').toLowerCase())) {
      return NextResponse.json({ success: false, error: 'Valid ID and status are required.' }, { status: 400 });
    }
    const upd = await queryDb(
      `UPDATE website_hostel_applications
       SET status = $1, admin_remarks = COALESCE(NULLIF($2, ''), admin_remarks), reviewed_at = CURRENT_TIMESTAMP, updated_at = CURRENT_TIMESTAMP
       WHERE id = $3 AND website_id = $4 RETURNING *`,
      [String(status).toLowerCase(), admin_remarks?.trim() || '', id, website.id]
    );
    if (upd.rows.length === 0) return NextResponse.json({ success: false, error: 'Application not found.' }, { status: 404 });
    await invalidateHostelsCache(website.id);
    return NextResponse.json({ success: true, message: 'Application updated.', payload: { application: upd.rows[0] } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Update failed.' }, { status: 500 });
  }
}
