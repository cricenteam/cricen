import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchHostelReportsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';

    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const cacheKey = `summary:h=${hostelId || 'all'}`;
    const data = await fetchHostelReportsCache(website.id, cacheKey, async () => {
      const kpiParams: any[] = [website.id];
      const hostelClause = hostelId ? 'AND id = $2' : '';
      const hostelRefClause = hostelId ? 'AND hostel_id = $2' : '';
      if (hostelId) kpiParams.push(hostelId);

      const roomConditions = ['r.website_id = $1'];
      const roomValues: any[] = [website.id];
      if (hostelId) {
        roomConditions.push('r.hostel_id = $2');
        roomValues.push(hostelId);
      }

      const [kpiRes, hostelBreakdownRes, roomsVacancyRes] = await Promise.all([
        queryDb(
          `SELECT
             (SELECT COUNT(*)::int FROM website_hostels WHERE website_id = $1 ${hostelClause}) AS total_hostels,
             (SELECT COUNT(*)::int FROM website_hostel_rooms WHERE website_id = $1 ${hostelRefClause}) AS total_rooms,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause}) AS total_capacity,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause} AND status = 'allocated') AS allocated_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause} AND status = 'pending') AS pending_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause} AND status = 'vacant' AND is_active = TRUE) AS vacant_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause} AND status = 'maintenance') AS maintenance_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${hostelRefClause} AND status = 'reserved') AS reserved_seats,
             (SELECT COUNT(*)::int FROM website_hostel_allocations WHERE website_id = $1 ${hostelRefClause}) AS total_allocations_all_time,
             (SELECT COUNT(*)::int FROM website_hostel_allocations WHERE website_id = $1 ${hostelRefClause} AND status = 'allocated') AS active_allocations,
             (SELECT COALESCE(SUM(fee_monthly), 0)::numeric(12,2) FROM website_hostel_allocations WHERE website_id = $1 ${hostelRefClause} AND status = 'allocated') AS monthly_revenue`,
          kpiParams
        ),
        queryDb(
          `SELECT
             h.id, h.name, h.code, h.gender, h.provost_teacher_id, t.name AS provost_name, des.title AS provost_designation,
             h.contact_number, h.total_floors, h.monthly_fee, h.is_active,
             COUNT(DISTINCT r.id)::int AS total_rooms,
             COUNT(DISTINCT s.id)::int AS total_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
             COUNT(DISTINCT CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats,
             CASE
               WHEN COUNT(DISTINCT s.id) > 0 THEN
                 ROUND((COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::numeric / COUNT(DISTINCT s.id)::numeric) * 100, 1)
               ELSE 0
             END AS occupancy_rate
           FROM website_hostels h
           LEFT JOIN website_teachers t ON h.provost_teacher_id = t.id AND t.website_id = h.website_id
           LEFT JOIN website_teacher_designation des ON des.id = t.designation_id AND des.website_id = h.website_id
           LEFT JOIN website_hostel_rooms r ON h.id = r.hostel_id
           LEFT JOIN website_hostel_seats s ON h.id = s.hostel_id
           WHERE h.website_id = $1
           GROUP BY h.id, t.name, des.title
           ORDER BY h.name ASC`,
          [website.id]
        ),
        queryDb(
          `SELECT
             r.id, r.room_number, r.floor_number, r.room_type, r.capacity, r.rent_monthly, r.is_active,
             h.id AS hostel_id, h.name AS hostel_name, h.gender AS hostel_gender,
             COUNT(s.id)::int AS total_seats,
             COUNT(CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
             COUNT(CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
             COUNT(CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
             COUNT(CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats,
             COUNT(CASE WHEN s.status = 'reserved' THEN s.id END)::int AS reserved_seats
           FROM website_hostel_rooms r
           JOIN website_hostels h ON r.hostel_id = h.id
           LEFT JOIN website_hostel_seats s ON r.id = s.room_id
           WHERE ${roomConditions.join(' AND ')}
           GROUP BY r.id, h.id, h.name, h.gender
           ORDER BY h.name ASC, r.floor_number ASC, r.room_number ASC`,
          roomValues
        ),
      ]);

      return {
        kpi: kpiRes.rows[0] || {},
        hostelBreakdown: hostelBreakdownRes.rows,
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
    console.error('Error generating hostel reports:', error);
    return NextResponse.json({ success: false, error: 'Failed to generate hostel reports.' }, { status: 500 });
  }
}
