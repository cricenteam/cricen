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

    const tbl = await queryDb(`SELECT to_regclass('website_teacher_leaves') AS tbl`);
    if (!tbl.rows[0]?.tbl) {
      return NextResponse.json({ success: true, applications: [], paylod: { applications: [] } });
    }

    const res = await queryDb(
      `SELECT * FROM website_teacher_leaves WHERE website_id = $1 AND teacher_id = $2 ORDER BY id DESC`,
      [website.id, session.id]
    );
    const applications = res.rows || [];
    return NextResponse.json({ success: true, applications, paylod: { applications } });
  } catch (error: any) {
    console.error('Error in GET /api/[domain]/teacher/leaves:', error);
    return NextResponse.json({ success: false, error: 'Failed to load leaves.' }, { status: 500 });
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

    const tbl = await queryDb(`SELECT to_regclass('website_teacher_leaves') AS tbl`);
    if (!tbl.rows[0]?.tbl) {
      return NextResponse.json(
        { success: false, error: 'Teacher leave applications are managed by institution staff.' },
        { status: 400 }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { type, start_date, end_date, reason } = body;
    if (!type || !start_date || !end_date || !reason) {
      return NextResponse.json({ success: false, error: 'All fields are required.' }, { status: 400 });
    }

    const ins = await queryDb(
      `INSERT INTO website_teacher_leaves (website_id, teacher_id, type, start_date, end_date, reason, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'Pending')
       RETURNING *`,
      [website.id, session.id, type, start_date, end_date, reason]
    );
    return NextResponse.json({ success: true, application: ins.rows[0] }, { status: 201 });
  } catch (error: any) {
    console.error('Error in POST /api/[domain]/teacher/leaves:', error);
    return NextResponse.json({ success: false, error: 'Failed to submit leave application.' }, { status: 500 });
  }
}
