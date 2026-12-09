import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getResidenceActionPermissions, verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceHallsCache, invalidateResidenceCache } from 'src/lib/redis/redisClient';

const ALLOWED_GENDERS = new Set(['male', 'female', 'co-ed']);

function parseNullableTeacherId(val: any): number | null {
  if (val === undefined || val === null || val === '' || val === 'none' || val === 'null') {
    return null;
  }
  const n = parseInt(String(val), 10);
  return Number.isFinite(n) && n > 0 ? n : null;
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hallId = searchParams.get('id');
    const search = searchParams.get('search')?.trim() || '';
    const gender = searchParams.get('gender') || '';
    const status = searchParams.get('status') || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    if (hallId) {
      const payload = await fetchResidenceHallsCache(website.id, `detail:${hallId}`, async () => {
        const singleRes = await queryDb(
          `SELECT h.*,
                  t.name AS provost_name,
                  t.email AS provost_email,
                  COALESCE(t.phone, t.number) AS provost_phone,
                  t.photo_url AS provost_photo_url,
                  des.title AS provost_designation,
                  COUNT(DISTINCT r.id)::int AS total_rooms,
                  COUNT(DISTINCT s.id)::int AS total_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_halls h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           LEFT JOIN website_hall_rooms r ON h.id = r.hall_id
           LEFT JOIN website_hall_room_seats s ON h.id = s.hall_id
           WHERE h.website_id = $1 AND h.id = $2
           GROUP BY h.id, t.name, t.email, t.phone, t.number, t.photo_url, des.title`,
          [website.id, hallId]
        );
        return singleRes.rows[0] || null;
      });
      if (!payload) {
        return NextResponse.json({ success: false, error: 'Hall not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        currency,
        academicConfig,
        permissions,
        payload: { hall: payload, currency, academicConfig, permissions },
      });
    }

    const cacheKey = `list:g=${gender || 'all'}:st=${status || 'all'}:q=${search.toLowerCase()}`;
    const listData = await fetchResidenceHallsCache(website.id, cacheKey, async () => {
      const conditions = ['h.website_id = $1'];
      const values: any[] = [website.id];
      let pIdx = 2;
      if (gender && gender !== 'all') {
        conditions.push(`h.gender = $${pIdx++}`);
        values.push(gender);
      }
      if (status === 'active') {
        conditions.push(`h.is_active = TRUE`);
      } else if (status === 'inactive') {
        conditions.push(`h.is_active = FALSE`);
      }
      if (search) {
        conditions.push(`(h.name ILIKE $${pIdx} OR COALESCE(h.code, '') ILIKE $${pIdx} OR COALESCE(t.name, '') ILIKE $${pIdx} OR COALESCE(h.location, '') ILIKE $${pIdx})`);
        values.push(`%${search}%`);
        pIdx++;
      }

      const [hallsRes, statsRes, teachersRes] = await Promise.all([
        queryDb(
          `SELECT h.*,
                  t.name AS provost_name,
                  t.email AS provost_email,
                  COALESCE(t.phone, t.number) AS provost_phone,
                  t.photo_url AS provost_photo_url,
                  des.title AS provost_designation,
                  COUNT(DISTINCT r.id)::int AS total_rooms,
                  COUNT(DISTINCT s.id)::int AS total_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_halls h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           LEFT JOIN website_hall_rooms r ON h.id = r.hall_id
           LEFT JOIN website_hall_room_seats s ON h.id = s.hall_id
           WHERE ${conditions.join(' AND ')}
           GROUP BY h.id, t.name, t.email, t.phone, t.number, t.photo_url, des.title
           ORDER BY h.name ASC`,
          values
        ),
        queryDb(
          `SELECT
             (SELECT COUNT(*)::int FROM website_halls WHERE website_id = $1) AS total_halls,
             (SELECT COUNT(*)::int FROM website_hall_rooms WHERE website_id = $1) AS total_rooms,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1) AS total_seats,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 AND status = 'allocated') AS total_allocated,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 AND status = 'available') AS total_available`,
          [website.id]
        ),
        queryDb(
          `SELECT t.id, t.name, t.email, COALESCE(t.phone, t.number) AS phone, t.photo_url,
                  COALESCE(des.title, 'Faculty Member') AS designation
           FROM website_teachers t
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           WHERE t.website_id = $1 AND COALESCE(t.is_active, TRUE) = TRUE
           ORDER BY t.name ASC`,
          [website.id]
        ),
      ]);

      return {
        halls: hallsRes.rows,
        stats: statsRes.rows[0] || {},
        teachers: teachersRes.rows || [],
      };
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        ...listData,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error fetching halls:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch hall records.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const {
      name,
      code,
      gender = 'male',
      provost_teacher_id,
      contact_number,
      email,
      location,
      description,
      total_floors = 1,
      capacity = 0,
      monthly_fee = 0,
      image,
      is_active = true,
    } = body;

    if (!name?.trim()) {
      return NextResponse.json({ success: false, error: 'Hall name is required.' }, { status: 400 });
    }
    const cleanGender = String(gender || 'male').toLowerCase().trim();
    if (!ALLOWED_GENDERS.has(cleanGender)) {
      return NextResponse.json({ success: false, error: 'Gender must be male, female, or co-ed.' }, { status: 400 });
    }

    const teacherId = parseNullableTeacherId(provost_teacher_id);
    if (teacherId !== null) {
      const teacherCheck = await queryDb(
        `SELECT id FROM website_teachers WHERE website_id = $1 AND id = $2 LIMIT 1`,
        [website.id, teacherId]
      );
      if (teacherCheck.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Selected provost teacher not found.' }, { status: 404 });
      }
    }

    const cleanName = name.trim();
    const dupCheck = await queryDb(
      `SELECT id FROM website_halls WHERE website_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1`,
      [website.id, cleanName]
    );
    if (dupCheck.rows.length > 0) {
      return NextResponse.json({ success: false, error: `A hall named "${cleanName}" already exists.` }, { status: 409 });
    }

    const parsedFloors = Math.max(1, parseInt(total_floors, 10) || 1);
    const parsedCapacity = Math.max(0, parseInt(capacity, 10) || 0);
    const parsedFee = Math.max(0, parseFloat(monthly_fee) || 0);

    const insertRes = await queryDb(
      `INSERT INTO website_halls (
         website_id, name, code, gender, provost_teacher_id,
         contact_number, email, location, description,
         total_floors, capacity, monthly_fee, image, is_active
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
       RETURNING *`,
      [
        website.id,
        cleanName,
        code?.trim() || null,
        cleanGender,
        teacherId,
        contact_number?.trim() || null,
        email?.trim() || null,
        location?.trim() || null,
        description?.trim() || null,
        parsedFloors,
        parsedCapacity,
        parsedFee,
        image?.trim() || null,
        Boolean(is_active),
      ]
    );

    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Hall created successfully.',
      payload: { hall: insertRes.rows[0] },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating hall:', error);
    return NextResponse.json({ success: false, error: 'Failed to create hall.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'update');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));
    const {
      id,
      name,
      code,
      gender,
      provost_teacher_id,
      contact_number,
      email,
      location,
      description,
      total_floors,
      capacity,
      monthly_fee,
      image,
      is_active,
    } = body;

    if (!id) {
      return NextResponse.json({ success: false, error: 'Hall ID is required.' }, { status: 400 });
    }
    if (gender !== undefined) {
      const cleanGender = String(gender).toLowerCase().trim();
      if (!ALLOWED_GENDERS.has(cleanGender)) {
        return NextResponse.json({ success: false, error: 'Gender must be male, female, or co-ed.' }, { status: 400 });
      }
    }

    const hallCheck = await queryDb(
      `SELECT id FROM website_halls WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, id]
    );
    if (hallCheck.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Hall record not found.' }, { status: 404 });
    }

    const has = (k: string) => Object.prototype.hasOwnProperty.call(body, k);
    let parsedTeacherId: number | null = null;
    if (has('provost_teacher_id')) {
      parsedTeacherId = parseNullableTeacherId(provost_teacher_id);
      if (parsedTeacherId !== null) {
        const teacherCheck = await queryDb(
          `SELECT id FROM website_teachers WHERE website_id = $1 AND id = $2 LIMIT 1`,
          [website.id, parsedTeacherId]
        );
        if (teacherCheck.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Selected provost teacher not found.' }, { status: 404 });
        }
      }
    }

    if (name?.trim()) {
      const dupCheck = await queryDb(
        `SELECT id FROM website_halls WHERE website_id = $1 AND LOWER(name) = LOWER($2) AND id != $3 LIMIT 1`,
        [website.id, name.trim(), id]
      );
      if (dupCheck.rows.length > 0) {
        return NextResponse.json({ success: false, error: `A hall named "${name.trim()}" already exists.` }, { status: 409 });
      }
    }

    const updateRes = await queryDb(
      `UPDATE website_halls
       SET name = COALESCE($1, name),
           code = CASE WHEN $2 THEN $3 ELSE code END,
           gender = COALESCE($4, gender),
           provost_teacher_id = CASE WHEN $5 THEN $6 ELSE provost_teacher_id END,
           contact_number = CASE WHEN $7 THEN $8 ELSE contact_number END,
           email = CASE WHEN $9 THEN $10 ELSE email END,
           location = CASE WHEN $11 THEN $12 ELSE location END,
           description = CASE WHEN $13 THEN $14 ELSE description END,
           total_floors = COALESCE($15, total_floors),
           capacity = COALESCE($16, capacity),
           monthly_fee = COALESCE($17, monthly_fee),
           image = CASE WHEN $18 THEN $19 ELSE image END,
           is_active = COALESCE($20, is_active),
           updated_at = CURRENT_TIMESTAMP
       WHERE website_id = $21 AND id = $22
       RETURNING *`,
      [
        name?.trim() || null,
        has('code'), code?.trim() || null,
        gender ? String(gender).toLowerCase().trim() : null,
        has('provost_teacher_id'), parsedTeacherId,
        has('contact_number'), contact_number?.trim() || null,
        has('email'), email?.trim() || null,
        has('location'), location?.trim() || null,
        has('description'), description?.trim() || null,
        has('total_floors') && total_floors !== '' && total_floors !== null ? Math.max(1, parseInt(total_floors, 10) || 1) : null,
        has('capacity') && capacity !== '' && capacity !== null ? Math.max(0, parseInt(capacity, 10) || 0) : null,
        has('monthly_fee') && monthly_fee !== '' && monthly_fee !== null ? Math.max(0, parseFloat(monthly_fee) || 0) : null,
        has('image'), image?.trim() || null,
        has('is_active') && is_active !== undefined ? Boolean(is_active) : null,
        website.id,
        id,
      ]
    );

    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Hall updated successfully.',
      payload: { hall: updateRes.rows[0] },
    });
  } catch (error: any) {
    console.error('Error updating hall:', error);
    return NextResponse.json({ success: false, error: 'Failed to update hall.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Hall ID is required.' }, { status: 400 });
    }

    const activeAlloc = await queryDb(
      `SELECT id FROM website_hall_seat_allocations WHERE website_id = $1 AND hall_id = $2 AND status = 'active' LIMIT 1`,
      [website.id, id]
    );
    if (activeAlloc.rows.length > 0) {
      return NextResponse.json({
        success: false,
        error: 'Cannot delete hall with active student seat allocations. Please vacate students first.',
      }, { status: 409 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_halls WHERE website_id = $1 AND id = $2 RETURNING id, name`,
      [website.id, id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Hall not found.' }, { status: 404 });
    }

    await invalidateResidenceCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Hall "${delRes.rows[0].name}" deleted successfully.`,
      payload: { deletedId: delRes.rows[0].id },
    });
  } catch (error: any) {
    console.error('Error deleting hall:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete hall.' }, { status: 500 });
  }
}
