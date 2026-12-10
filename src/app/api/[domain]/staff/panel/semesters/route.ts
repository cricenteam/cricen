import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { verifyAcademicDimensionEnabled } from 'src/lib/modules/academicConfig';
import { invalidateAcademicHeadsCache, invalidateStudentFilterMetadataCache } from 'src/lib/redis/redisClient';

const SEMESTER_MODULES = ['semesters', 'academic-year', 'routine', 'class-setup'];
const VALID_SEMESTER_STATUSES = ['active', 'inactive', 'archived', 'upcoming'];

async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
  const auth = await verifyStaffModuleAccess(request, context, SEMESTER_MODULES, action);
  if (auth.error) return auth;
  const dim = await verifyAcademicDimensionEnabled(auth.website, 'semester');
  if (dim.locked && action !== 'view') {
    return { error: dim.message, status: 403, locked: true, code: 'ACADEMIC_DIMENSION_LOCKED' };
  }
  return { ...auth, academicDim: dim };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json(
        { success: false, error: auth.error, locked: Boolean(auth.locked) },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search')?.trim();
    const status = searchParams.get('status')?.trim();

    let query = `
      SELECT sem.*,
             COALESCE((SELECT COUNT(*) FROM website_students st WHERE st.semester_id = sem.id), 0)::int AS student_count,
             COALESCE((SELECT COUNT(*) FROM website_academic_subject was WHERE was.semester_id = sem.id), 0)::int AS subject_count
      FROM website_semesters sem
      WHERE sem.website_id = $1
    `;
    const params: any[] = [auth.website.id];

    if (search) {
      params.push(`%${search}%`);
      query += ` AND (sem.name ILIKE $${params.length} OR COALESCE(sem.code, '') ILIKE $${params.length})`;
    }
    if (status && status !== 'all') {
      params.push(status);
      query += ` AND sem.status = $${params.length}`;
    }

    query += ` ORDER BY sem.order_no ASC, sem.name ASC, sem.id DESC`;
    const result = await queryDb(query, params);

    return NextResponse.json({
      success: true,
      locked: Boolean(auth.academicDim?.locked),
      academicConfig: auth.academicDim?.config || null,
      permissions: getStaffModuleActionPermissions(auth, SEMESTER_MODULES),
      semesters: result.rows,
      payload: { semesters: result.rows },
    });
  } catch (error: any) {
    console.error('Error in GET /staff/panel/semesters:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json(
        { success: false, error: auth.error, locked: Boolean(auth.locked) },
        { status: auth.status }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { name, code = '', order_no = 1, description = '', status = 'active' } = body;
    if (!name || !String(name).trim()) {
      return NextResponse.json(
        { success: false, error: 'Semester name is required (e.g., 1st Semester or Fall 2026).' },
        { status: 400 }
      );
    }

    const trimmedName = String(name).trim();
    const trimmedCode = code ? String(code).trim() : null;
    const orderNum = Number.isFinite(Number(order_no)) ? parseInt(String(order_no), 10) : 1;
    const safeStatus = VALID_SEMESTER_STATUSES.includes(status) ? status : 'active';

    const insertRes = await queryDb(
      `INSERT INTO website_semesters (website_id, name, code, order_no, description, status)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING *`,
      [
        auth.website.id,
        trimmedName,
        trimmedCode,
        orderNum,
        description ? String(description).trim() : null,
        safeStatus,
      ]
    );

    const savedRow = insertRes.rows[0];
    await Promise.all([
      invalidateAcademicHeadsCache(auth.website.id),
      invalidateStudentFilterMetadataCache(auth.website.id),
    ]).catch(() => {});

    return NextResponse.json({
      success: true,
      semester: { ...savedRow, student_count: 0, subject_count: 0 },
      message: 'Academic semester created successfully.',
    });
  } catch (error: any) {
    console.error('Error in POST /staff/panel/semesters:', error);
    if (error.code === '23505') {
      return NextResponse.json({ success: false, error: 'A semester with this name already exists.' }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyStaffAccess(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json(
        { success: false, error: auth.error, locked: Boolean(auth.locked) },
        { status: auth.status }
      );
    }

    const body = await request.json().catch(() => ({}));
    const { id, name, code, order_no, description, status } = body;
    if (!id) {
      return NextResponse.json({ success: false, error: 'Semester ID is required.' }, { status: 400 });
    }

    const safeStatus = status && VALID_SEMESTER_STATUSES.includes(status) ? status : null;
    const orderNum = order_no !== undefined && order_no !== '' ? parseInt(String(order_no), 10) : null;

    const updateRes = await queryDb(
      `UPDATE website_semesters
       SET name = COALESCE($1, name),
           code = COALESCE($2, code),
           order_no = COALESCE($3, order_no),
           description = COALESCE($4, description),
           status = COALESCE($5, status),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $6 AND website_id = $7
       RETURNING *`,
      [
        name ? String(name).trim() : null,
        code !== undefined ? (String(code).trim() || null) : null,
        Number.isFinite(orderNum) ? orderNum : null,
        description !== undefined ? (String(description).trim() || null) : null,
        safeStatus,
        id,
        auth.website.id,
      ]
    );

    if (updateRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Semester not found.' }, { status: 404 });
    }

    await Promise.all([
      invalidateAcademicHeadsCache(auth.website.id),
      invalidateStudentFilterMetadataCache(auth.website.id),
    ]).catch(() => {});

    return NextResponse.json({
      success: true,
      semester: updateRes.rows[0],
      message: 'Academic semester updated successfully.',
    });
  } catch (error: any) {
    console.error('Error in PUT /staff/panel/semesters:', error);
    if (error.code === '23505') {
      return NextResponse.json({ success: false, error: 'A semester with this name already exists.' }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json(
        { success: false, error: auth.error, locked: Boolean(auth.locked) },
        { status: auth.status }
      );
    }

    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Semester ID is required.' }, { status: 400 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_semesters WHERE id = $1 AND website_id = $2 RETURNING id, name`,
      [id, auth.website.id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Semester not found.' }, { status: 404 });
    }

    await Promise.all([
      invalidateAcademicHeadsCache(auth.website.id),
      invalidateStudentFilterMetadataCache(auth.website.id),
    ]).catch(() => {});

    return NextResponse.json({
      success: true,
      message: `Academic semester "${delRes.rows[0].name}" deleted successfully.`,
    });
  } catch (error: any) {
    console.error('Error in DELETE /staff/panel/semesters:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}
