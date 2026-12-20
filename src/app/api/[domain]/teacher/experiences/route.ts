import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session?.id) {
      return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    }
    const tbl = await queryDb(`SELECT to_regclass('website_teacher_experiences') AS tbl`);
    if (!tbl.rows[0]?.tbl) {
      return NextResponse.json({ success: false, error: 'Experience records are not configured in schema.' }, { status: 400 });
    }
    const body = await request.json().catch(() => ({}));
    const ins = await queryDb(
      `INSERT INTO website_teacher_experiences (website_id, teacher_id, title, organization, start_date, end_date, is_current, description)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [website.id, session.id, body.title, body.organization, body.start_date || null, body.end_date || null, Boolean(body.is_current), body.description || null]
    );
    return NextResponse.json({ success: true, paylod: { experience: ins.rows[0] } }, { status: 201 });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to save experience.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session?.id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const tbl = await queryDb(`SELECT to_regclass('website_teacher_experiences') AS tbl`);
    if (!tbl.rows[0]?.tbl) {
      return NextResponse.json({ success: false, error: 'Experience records are not configured in schema.' }, { status: 400 });
    }
    const body = await request.json().catch(() => ({}));
    const upd = await queryDb(
      `UPDATE website_teacher_experiences
       SET title = COALESCE($1, title), organization = COALESCE($2, organization),
           start_date = $3, end_date = $4, is_current = $5, description = $6
       WHERE id = $7 AND website_id = $8 AND teacher_id = $9
       RETURNING *`,
      [body.title || null, body.organization || null, body.start_date || null, body.end_date || null, Boolean(body.is_current), body.description || null, body.id, website.id, session.id]
    );
    return NextResponse.json({ success: true, paylod: { experience: upd.rows[0] } });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to update experience.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) return NextResponse.json({ success: false, error: 'Portal not found.' }, { status: 404 });
    const session = await getTeacherSession(request);
    if (!session?.id) return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
    const tbl = await queryDb(`SELECT to_regclass('website_teacher_experiences') AS tbl`);
    if (!tbl.rows[0]?.tbl) {
      return NextResponse.json({ success: false, error: 'Experience records are not configured in schema.' }, { status: 400 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id') || 0);
    await queryDb(`DELETE FROM website_teacher_experiences WHERE id = $1 AND website_id = $2 AND teacher_id = $3`, [id, website.id, session.id]);
    return NextResponse.json({ success: true });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete experience.' }, { status: 500 });
  }
}
