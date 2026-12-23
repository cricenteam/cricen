import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateHostelsCache } from 'src/lib/redis/redisClient';

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website, teacher, provostHostelIds } = auth;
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
           reviewed_by_teacher_id = $3,
           reviewed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
         AND (preferred_hostel_id IS NULL OR preferred_hostel_id = ANY($6::bigint[]))
       RETURNING *`,
      [nextStatus, admin_remarks?.trim() || '', teacher.id, id, website.id, provostHostelIds]
    );
    if (updated.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Application not found or belongs to another hostel.' }, { status: 404 });
    }

    await invalidateHostelsCache(website.id);
    return NextResponse.json({
      success: true,
      message: `Application updated to "${nextStatus}".`,
      application: updated.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to update application.' }, { status: 500 });
  }
}
