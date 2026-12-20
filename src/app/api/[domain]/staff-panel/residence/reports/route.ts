import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getResidenceActionPermissions, verifyResidenceStaffAccess } from 'src/lib/middleware/residence-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchResidenceReportsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyResidenceStaffAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hallId = searchParams.get('hall_id') || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getResidenceActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const cacheKey = `summary:h=${hallId || 'all'}`;
    const data = await fetchResidenceReportsCache(website.id, cacheKey, async () => {
      const kpiParams: any[] = [website.id];
      const hallClause = hallId ? 'AND id = $2' : '';
      const hallRefClause = hallId ? 'AND hall_id = $2' : '';
      if (hallId) kpiParams.push(hallId);

      const roomConditions = ['r.website_id = $1'];
      const roomValues: any[] = [website.id];
      if (hallId) {
        roomConditions.push('r.hall_id = $2');
        roomValues.push(hallId);
      }

      const [kpiRes, hallBreakdownRes, roomsVacancyRes] = await Promise.all([
        queryDb(
          `SELECT
             (SELECT COUNT(*)::int FROM website_halls WHERE website_id = $1 ${hallClause}) AS total_halls,
             (SELECT COUNT(*)::int FROM website_hall_rooms WHERE website_id = $1 ${hallRefClause}) AS total_rooms,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 ${hallRefClause}) AS total_capacity,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 ${hallRefClause} AND status = 'allocated') AS occupied_seats,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 ${hallRefClause} AND status = 'available') AS vacant_seats,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 ${hallRefClause} AND status = 'maintenance') AS maintenance_seats,
             (SELECT COUNT(*)::int FROM website_hall_room_seats WHERE website_id = $1 ${hallRefClause} AND status = 'reserved') AS reserved_seats,
             (SELECT COUNT(*)::int FROM website_hall_seat_allocations WHERE website_id = $1 ${hallRefClause}) AS total_allocations_all_time,
             (SELECT COUNT(*)::int FROM website_hall_seat_allocations WHERE website_id = $1 ${hallRefClause} AND status = 'active') AS active_allocations,
             (SELECT COALESCE(SUM(fee_monthly), 0)::numeric(12,2) FROM website_hall_seat_allocations WHERE website_id = $1 ${hallRefClause} AND status = 'active') AS monthly_revenue`,
          kpiParams
        ),
        queryDb(
          `SELECT
             h.id, h.name, h.code, h.gender, h.provost_teacher_id, t.name AS provost_name, des.title AS provost_designation,
             h.contact_number, h.total_floors, h.monthly_fee, h.is_active,
             COUNT(DISTINCT r.id)::int AS total_rooms,
             COUNT(DISTINCT s.id)::int AS total_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS occupied_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'available' THEN s.id END)::int AS vacant_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats,
             CASE
               WHEN COUNT(DISTINCT s.id) > 0 THEN
                 ROUND((COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::numeric / COUNT(DISTINCT s.id)::numeric) * 100, 1)
               ELSE 0
             END AS occupancy_rate
           FROM website_halls h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = t.website_id
           LEFT JOIN website_hall_rooms r ON h.id = r.hall_id
           LEFT JOIN website_hall_room_seats s ON h.id = s.hall_id
           WHERE h.website_id = $1
           GROUP BY h.id, t.name, des.title
           ORDER BY h.name ASC`,
          [website.id]
        ),
        queryDb(
          `SELECT
             r.id, r.room_number, r.floor_number, r.room_type, r.capacity, r.rent_monthly, r.is_active,
             h.id AS hall_id, h.name AS hall_name, h.gender AS hall_gender,
             COUNT(s.id)::int AS total_seats,
             COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS occupied_seats,
             COUNT(CASE WHEN s.status = 'available' THEN s.id END)::int AS vacant_seats,
             COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
             COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_hall_rooms r
           JOIN website_halls h ON r.hall_id = h.id
           LEFT JOIN website_hall_room_seats s ON r.id = s.room_id
           WHERE ${roomConditions.join(' AND ')}
           GROUP BY r.id, h.id, h.name, h.gender
           ORDER BY h.name ASC, r.floor_number ASC, r.room_number ASC`,
          roomValues
        ),
      ]);

      return {
        kpi: kpiRes.rows[0] || {},
        hallBreakdown: hallBreakdownRes.rows,
        rooms: roomsVacancyRes.rows,
      };
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: {
        ...data,
        currency,
        academicConfig,
        permissions,
      },
    });
  } catch (error: any) {
    console.error('Error generating residence report:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate report.' }, { status: 500 });
  }
}
