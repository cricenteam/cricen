import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

export async function PUT(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const params = await context.params;
    const id = Number(params?.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Invalid qualification ID.' }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const degree = body.degree ? String(body.degree).trim() : null;
    const institute = (body.institute || body.institution) ? String(body.institute || body.institution).trim() : null;
    const passingYear = body.passing_year ? Number(body.passing_year) : null;
    const result = body.result !== undefined ? String(body.result || '').trim() : null;

    const upd = await queryDb(
      `UPDATE website_teacher_qualifications
       SET degree = COALESCE($1, degree),
           institute = COALESCE($2, institute),
           passing_year = COALESCE($3, passing_year),
           result = COALESCE($4, result),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $5 AND website_id = $6 AND teacher_id = $7
       RETURNING *`,
      [degree, institute, passingYear, result, id, website.id, session.id]
    );

    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Qualification not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, qualification: upd.rows[0] });
  } catch (error: any) {
    console.error('Error in PUT /api/[domain]/teacher/qualifications/[id]:', error);
    return NextResponse.json({ success: false, error: 'Failed to update qualification.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const params = await context.params;
    const id = Number(params?.id);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Invalid qualification ID.' }, { status: 400 });
    }

    const del = await queryDb(
      `DELETE FROM website_teacher_qualifications
       WHERE id = $1 AND website_id = $2 AND teacher_id = $3
       RETURNING id`,
      [id, website.id, session.id]
    );

    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Qualification not found.' }, { status: 404 });
    }

    return NextResponse.json({ success: true, message: 'Qualification removed.' });
  } catch (error: any) {
    console.error('Error in DELETE /api/[domain]/teacher/qualifications/[id]:', error);
    return NextResponse.json({ success: false, error: 'Failed to remove qualification.' }, { status: 500 });
  }
}
