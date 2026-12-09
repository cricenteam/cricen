import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const type = searchParams.get('type');
    const hallId = searchParams.get('id');

    let query = `
      SELECT
        h.id,
        h.name,
        h.code,
        h.gender,
        h.gender AS type,
        h.provost_teacher_id,
        provost.name AS provost_name,
        provost.name AS warden_name,
        h.contact_number,
        COALESCE(h.contact_number, provost.phone, provost.number) AS warden_phone,
        h.email,
        COALESCE(h.email, provost.email) AS warden_email,
        h.location,
        h.location AS address,
        h.description,
        h.image,
        h.total_floors,
        h.monthly_fee,
        h.is_active,
        CASE WHEN h.is_active THEN 'active' ELSE 'inactive' END AS status,
        COUNT(DISTINCT r.id)::int AS total_room,
        COUNT(DISTINCT r.id)::int AS total_rooms,
        GREATEST(COUNT(DISTINCT s.id)::int, h.capacity)::int AS capacity,
        GREATEST(COUNT(DISTINCT s.id)::int, h.capacity)::int AS total_seats,
        COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
        COUNT(DISTINCT CASE WHEN s.status = 'available' THEN s.id END)::int AS available_seats
      FROM website_halls h
      LEFT JOIN website_teachers provost ON provost.id = h.provost_teacher_id AND provost.website_id = h.website_id
      LEFT JOIN website_hall_rooms r ON r.hall_id = h.id AND r.website_id = h.website_id AND r.is_active = TRUE
      LEFT JOIN website_hall_room_seats s ON s.hall_id = h.id AND s.website_id = h.website_id AND s.is_active = TRUE
      WHERE h.website_id = $1 AND h.is_active = TRUE
    `;

    const params: any[] = [website.id];
    if (hallId) {
      params.push(hallId);
      query += ` AND h.id = $${params.length}`;
    }
    if (type && type !== 'all') {
      params.push(type.toLowerCase());
      query += ` AND LOWER(h.gender) = $${params.length}`;
    }

    query += ` GROUP BY h.id, provost.name, provost.phone, provost.number, provost.email ORDER BY h.name ASC`;
    const result = await queryDb(query, params);

    return NextResponse.json({
      success: true,
      hostels: result.rows,
      halls: result.rows,
      payload: {
        hostels: result.rows,
        halls: result.rows,
      },
    });
  } catch (error: any) {
    console.error('Error in home/hostels API:', error);
    return NextResponse.json({ success: false, error: error.message || 'Failed to fetch hostels.' }, { status: 500 });
  }
}
