import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const res = await queryDb(
      `SELECT wtq.*
       FROM website_teacher_qualifications wtq
       WHERE wtq.website_id = $1 AND wtq.teacher_id = $2
       ORDER BY wtq.passing_year DESC NULLS LAST, wtq.id DESC`,
      [website.id, session.id]
    );

    const qualifications = res.rows || [];
    return NextResponse.json({
      success: true,
      qualifications,
      paylod: { qualifications },
      payload: { qualifications },
    });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/qualifications:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch qualifications.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }
    const session = await getTeacherSession(request);
    if (!session || !session.id) {
      return NextResponse.json({ success: false, error: 'Teacher authentication required.' }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const degree = String(body.degree || '').trim();
    const institute = String(body.institute || body.institution || '').trim();
    const board = body.board ? String(body.board).trim() : null;
    const passingYear = body.passing_year ? Number(body.passing_year) : null;
    const result = body.result ? String(body.result).trim() : null;

    if (!degree || !institute || !passingYear) {
      return NextResponse.json({ success: false, error: 'Degree, Institution, and Passing Year are required.' }, { status: 400 });
    }

    const insertRes = await queryDb(
      `INSERT INTO website_teacher_qualifications (website_id, teacher_id, degree, institute, board, passing_year, result)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [website.id, session.id, degree, institute, board, passingYear, result]
    );

    return NextResponse.json({
      success: true,
      qualification: insertRes.rows[0],
      message: 'Qualification added successfully.',
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/[domain]/teacher/qualifications:', error);
    return NextResponse.json({ success: false, error: 'Failed to save qualification.' }, { status: 500 });
  }
}
