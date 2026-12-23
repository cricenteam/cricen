import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import {
  getHostelActionPermissions,
  verifyHostelAdminAccess,
} from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchHostelsCache, invalidateHostelsCache } from 'src/lib/redis/redisClient';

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
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('id');
    const search = searchParams.get('search')?.trim() || '';
    const gender = searchParams.get('gender') || '';
    const status = searchParams.get('status') || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    if (hostelId) {
      const payload = await fetchHostelsCache(website.id, `detail:${hostelId}`, async () => {
        const singleRes = await queryDb(
          `SELECT h.*,
                  t.name AS provost_name,
                  t.email AS provost_email,
                  COALESCE(t.phone, t.number) AS provost_phone,
                  t.photo_url AS provost_photo_url,
                  des.title AS provost_designation,
                  COUNT(DISTINCT r.id)::int AS total_rooms,
                  COUNT(DISTINCT s.id)::int AS total_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_hostels h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           LEFT JOIN website_hostel_rooms r ON h.id = r.hostel_id
           LEFT JOIN website_hostel_seats s ON h.id = s.hostel_id
           WHERE h.website_id = $1 AND h.id = $2
           GROUP BY h.id, t.name, t.email, t.phone, t.number, t.photo_url, des.title`,
          [website.id, hostelId]
        );
        return singleRes.rows[0] || null;
      });
      if (!payload) {
        return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
      }
      return NextResponse.json({
        success: true,
        currency,
        academicConfig,
        permissions,
        payload: { hostel: payload, currency, academicConfig, permissions },
      });
    }

    const cacheKey = `list:g=${gender || 'all'}:st=${status || 'all'}:q=${search.toLowerCase()}`;
    const listData = await fetchHostelsCache(website.id, cacheKey, async () => {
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

      const [hostelsRes, statsRes, teachersRes] = await Promise.all([
        queryDb(
          `SELECT h.*,
                  t.name AS provost_name,
                  t.email AS provost_email,
                  COALESCE(t.phone, t.number) AS provost_phone,
                  t.photo_url AS provost_photo_url,
                  des.title AS provost_designation,
                  COUNT(DISTINCT r.id)::int AS total_rooms,
                  COUNT(DISTINCT s.id)::int AS total_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats
           FROM website_hostels h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           LEFT JOIN website_hostel_rooms r ON r.hostel_id = h.id
           LEFT JOIN website_hostel_seats s ON s.hostel_id = h.id
           WHERE ${conditions.join(' AND ')}
           GROUP BY h.id, t.name, t.email, t.phone, t.number, t.photo_url, des.title
           ORDER BY h.name ASC, h.id DESC`,
          values
        ),
        queryDb(
          `SELECT
             COUNT(*)::int AS total_hostels,
             COUNT(CASE WHEN is_active = TRUE THEN 1 END)::int AS active_hostels,
             (SELECT COUNT(*)::int FROM website_hostel_rooms WHERE website_id = $1) AS total_rooms,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1) AS total_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 AND status = 'vacant' AND is_active = TRUE) AS total_vacant,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 AND status = 'pending') AS total_pending,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 AND status = 'allocated') AS total_allocated
           FROM website_hostels WHERE website_id = $1`,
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
        hostels: hostelsRes.rows,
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
    console.error('Error fetching hostels:', error);
    return NextResponse.json({ success: false, error: 'Failed to fetch hostel records.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'create');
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
      return NextResponse.json({ success: false, error: 'Hostel name is required.' }, { status: 400 });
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
      `SELECT id FROM website_hostels WHERE website_id = $1 AND LOWER(name) = LOWER($2) LIMIT 1`,
      [website.id, cleanName]
    );
    if (dupCheck.rows.length > 0) {
      return NextResponse.json({ success: false, error: `A hostel named "${cleanName}" already exists.` }, { status: 409 });
    }

    const insertRes = await queryDb(
      `INSERT INTO website_hostels (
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
        Math.max(1, parseInt(total_floors, 10) || 1),
        Math.max(0, parseInt(capacity, 10) || 0),
        Math.max(0, parseFloat(monthly_fee) || 0),
        image?.trim() || null,
        Boolean(is_active),
      ]
    );

    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Hostel created successfully.',
      payload: { hostel: insertRes.rows[0] },
    }, { status: 201 });
  } catch (error: any) {
    console.error('Error creating hostel:', error);
    return NextResponse.json({ success: false, error: 'Failed to create hostel.' }, { status: 500 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'update');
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
      return NextResponse.json({ success: false, error: 'Hostel ID is required.' }, { status: 400 });
    }

    const existingRes = await queryDb(
      `SELECT * FROM website_hostels WHERE website_id = $1 AND id = $2 LIMIT 1`,
      [website.id, id]
    );
    if (existingRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
    }
    const existing = existingRes.rows[0];

    const nextGender = gender !== undefined ? String(gender).toLowerCase().trim() : existing.gender;
    if (!ALLOWED_GENDERS.has(nextGender)) {
      return NextResponse.json({ success: false, error: 'Gender must be male, female, or co-ed.' }, { status: 400 });
    }

    let teacherId = existing.provost_teacher_id;
    if (provost_teacher_id !== undefined) {
      teacherId = parseNullableTeacherId(provost_teacher_id);
      if (teacherId !== null) {
        const teacherCheck = await queryDb(
          `SELECT id FROM website_teachers WHERE website_id = $1 AND id = $2 LIMIT 1`,
          [website.id, teacherId]
        );
        if (teacherCheck.rows.length === 0) {
          return NextResponse.json({ success: false, error: 'Selected provost teacher not found.' }, { status: 404 });
        }
      }
    }

    const nextName = name !== undefined ? name.trim() : existing.name;
    if (!nextName) {
      return NextResponse.json({ success: false, error: 'Hostel name cannot be empty.' }, { status: 400 });
    }

    const dupCheck = await queryDb(
      `SELECT id FROM website_hostels WHERE website_id = $1 AND LOWER(name) = LOWER($2) AND id <> $3 LIMIT 1`,
      [website.id, nextName, id]
    );
    if (dupCheck.rows.length > 0) {
      return NextResponse.json({ success: false, error: `Another hostel named "${nextName}" already exists.` }, { status: 409 });
    }

    const updatedRes = await queryDb(
      `UPDATE website_hostels
       SET name = $1,
           code = $2,
           gender = $3,
           provost_teacher_id = $4,
           contact_number = $5,
           email = $6,
           location = $7,
           description = $8,
           total_floors = $9,
           capacity = $10,
           monthly_fee = $11,
           image = $12,
           is_active = $13,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $14 AND website_id = $15
       RETURNING *`,
      [
        nextName,
        code !== undefined ? code?.trim() || null : existing.code,
        nextGender,
        teacherId,
        contact_number !== undefined ? contact_number?.trim() || null : existing.contact_number,
        email !== undefined ? email?.trim() || null : existing.email,
        location !== undefined ? location?.trim() || null : existing.location,
        description !== undefined ? description?.trim() || null : existing.description,
        total_floors !== undefined ? Math.max(1, parseInt(total_floors, 10) || 1) : existing.total_floors,
        capacity !== undefined ? Math.max(0, parseInt(capacity, 10) || 0) : existing.capacity,
        monthly_fee !== undefined ? Math.max(0, parseFloat(monthly_fee) || 0) : existing.monthly_fee,
        image !== undefined ? image?.trim() || null : existing.image,
        is_active !== undefined ? Boolean(is_active) : existing.is_active,
        id,
        website.id,
      ]
    );

    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: 'Hostel updated successfully.',
      payload: { hostel: updatedRes.rows[0] },
    });
  } catch (error: any) {
    console.error('Error updating hostel:', error);
    return NextResponse.json({ success: false, error: 'Failed to update hostel.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ success: false, error: 'Hostel ID is required.' }, { status: 400 });
    }

    const activeAlloc = await queryDb(
      `SELECT COUNT(*)::int AS cnt
       FROM website_hostel_allocations
       WHERE website_id = $1 AND hostel_id = $2 AND status IN ('pending', 'allocated')`,
      [website.id, id]
    );
    if ((activeAlloc.rows[0]?.cnt || 0) > 0) {
      return NextResponse.json({
        success: false,
        error: 'Cannot delete hostel while active or pending student seat allocations exist. Unallocate seats first.',
      }, { status: 409 });
    }

    const delRes = await queryDb(
      `DELETE FROM website_hostels WHERE website_id = $1 AND id = $2 RETURNING id, name`,
      [website.id, id]
    );
    if (delRes.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Hostel not found.' }, { status: 404 });
    }

    await invalidateHostelsCache(website.id);

    return NextResponse.json({
      success: true,
      message: `Hostel "${delRes.rows[0].name}" deleted successfully.`,
    });
  } catch (error: any) {
    console.error('Error deleting hostel:', error);
    return NextResponse.json({ success: false, error: 'Failed to delete hostel.' }, { status: 500 });
  }
}
