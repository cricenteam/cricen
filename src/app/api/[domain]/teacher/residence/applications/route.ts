import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyTeacherProvostAccess } from 'src/lib/middleware/teacher_provost_auth';
import { invalidateResidenceCache } from 'src/lib/redis/redisClient';

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyTeacherProvostAccess(request, context);
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }

    const { website, teacher, provostHallIds } = auth;
    const body = await request.json().catch(() => ({}));
    const { id, status, admin_remarks } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Application ID is required.' }, { status: 400 });
    }
    if (!['pending', 'approved', 'rejected', 'allocated'].includes(status)) {
      return NextResponse.json({ success: false, error: 'Invalid application status.' }, { status: 400 });
    }

    const existing = await queryDb(
      `SELECT app.*,
              EXISTS (
                SELECT 1 FROM website_hall_seat_allocations a
                WHERE a.website_id = app.website_id AND a.student_id = app.student_id AND a.status = 'active'
              ) AS has_active_allocation
       FROM website_hall_applications app
       WHERE app.website_id = $1 AND app.id = $2
       LIMIT 1`,
      [website.id, id]
    );
    if (existing.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Application not found.' }, { status: 404 });
    }

    const app = existing.rows[0];
    if (app.preferred_hall_id && !provostHallIds.includes(Number(app.preferred_hall_id))) {
      return NextResponse.json(
        { success: false, error: 'Forbidden: This application is for a different residence hall.' },
        { status: 403 }
      );
    }

    if (app.has_active_allocation && status !== 'allocated') {
      return NextResponse.json(
        { success: false, error: 'Student currently holds an active seat allocation. Vacate the seat first.' },
        { status: 409 }
      );
    }

    const upd = await queryDb(
      `UPDATE website_hall_applications
       SET status = $1,
           admin_remarks = COALESCE($2, admin_remarks),
           reviewed_by_teacher_id = $3,
           reviewed_at = CURRENT_TIMESTAMP,
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $4 AND id = $5
       RETURNING *`,
      [
        status,
        admin_remarks !== undefined ? admin_remarks?.trim() || null : null,
        teacher.id,
        website.id,
        id,
      ]
    );

    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Application updated to "${status}".`,
      application: upd.rows[0],
    });
  } catch (error: any) {
    console.error('Error updating provost application:', error);
    return NextResponse.json({ success: false, error: 'Failed to update application.' }, { status: 500 });
  }
}
