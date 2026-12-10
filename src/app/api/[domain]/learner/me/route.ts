import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import {
  compareLearnerPassword,
  getLearnerSession,
  hashLearnerPassword,
  revokeAllLearnerSessions,
} from 'src/lib/middleware/learners';
import { invalidatePanelSessionsByTag } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    const session = await getLearnerSession(request);
    if (!session || (session.website_id && String(session.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Learner login required.' }, { status: 401 });
    }

    const enrRes = await queryDb(
      `SELECT e.id, e.course_id, e.enrollment_code, e.status, e.payment_status, e.progress_percent, e.enrolled_at,
              c.title AS course_title, c.slug AS course_slug, c.thumbnail_url, c.level, c.duration_label
       FROM website_course_enrollments e
       JOIN website_courses c ON c.id = e.course_id
       WHERE e.website_id = $1 AND e.learner_id = $2
       ORDER BY e.created_at DESC`,
      [website.id, session.id]
    );

    return NextResponse.json({
      success: true,
      learner: session,
      enrollments: enrRes.rows,
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Failed to load profile.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getLearnerSession(request);
    if (!session || (session.website_id && String(session.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const { name, phone, current_password, new_password } = body;

    if (new_password) {
      if (String(new_password).length < 6) {
        return NextResponse.json({ success: false, error: 'New password must be at least 6 characters.' }, { status: 400 });
      }
      if (!current_password || !String(current_password).trim()) {
        return NextResponse.json({ success: false, error: 'Current password is required to set a new password.' }, { status: 400 });
      }
      const rowRes = await queryDb(
        `SELECT password FROM website_course_learners WHERE id = $1 AND website_id = $2`,
        [session.id, website.id]
      );
      if (rowRes.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Account not found.' }, { status: 404 });
      }
      const match = await compareLearnerPassword(current_password, rowRes.rows[0].password);
      if (!match) {
        return NextResponse.json({ success: false, error: 'Current password is incorrect.' }, { status: 400 });
      }
      const hashed = await hashLearnerPassword(new_password);
      await queryDb(
        `UPDATE website_course_learners SET password = $1, updated_at = CURRENT_TIMESTAMP WHERE id = $2`,
        [hashed, session.id]
      );
      await revokeAllLearnerSessions(website.id, session.id);
    }

    const upd = await queryDb(
      `UPDATE website_course_learners
       SET name = COALESCE($1, name),
           phone = CASE WHEN $2::boolean THEN $3 ELSE phone END,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $4 AND website_id = $5
       RETURNING id, website_id, student_id, enrollment_uid, name, email, phone`,
      [
        name !== undefined && String(name).trim() ? String(name).trim() : null,
        phone !== undefined,
        phone !== undefined && String(phone).trim() ? String(phone).trim() : null,
        session.id,
        website.id,
      ]
    );

    await invalidatePanelSessionsByTag('learner', `learner:${session.id}`);

    return NextResponse.json({
      success: true,
      message: new_password ? 'Password updated. Please sign in again with your new password.' : 'Learner profile updated.',
      passwordChanged: Boolean(new_password),
      learner: upd.rows[0],
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: error.message || 'Update failed.' }, { status: 500 });
  }
}
