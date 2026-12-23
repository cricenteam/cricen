import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getHostelActionPermissions, verifyHostelAdminAccess } from 'src/lib/middleware/hostel-auth';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';
import { fetchHostelReportsCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyHostelAdminAccess(request, context, 'view');
    if (auth.error) return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const hostelId = searchParams.get('hostel_id') || '';
    const academicConfig = await getWebsiteAcademicConfig(website.id);
    const permissions = getHostelActionPermissions(auth);
    const currency = website.currency || 'BDT';

    const data = await fetchHostelReportsCache(website.id, `summary:h=${hostelId || 'all'}`, async () => {
      const kpiParams: any[] = [website.id];
      const hClause = hostelId ? 'AND id = $2' : '';
      const refClause = hostelId ? 'AND hostel_id = $2' : '';
      if (hostelId) kpiParams.push(hostelId);

      const [kpiRes, hostelBreakdownRes] = await Promise.all([
        queryDb(
          `SELECT
             (SELECT COUNT(*)::int FROM website_hostels WHERE website_id = $1 ${hClause}) AS total_hostels,
             (SELECT COUNT(*)::int FROM website_hostel_rooms WHERE website_id = $1 ${refClause}) AS total_rooms,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${refClause}) AS total_capacity,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${refClause} AND status = 'allocated') AS allocated_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${refClause} AND status = 'pending') AS pending_seats,
             (SELECT COUNT(*)::int FROM website_hostel_seats WHERE website_id = $1 ${refClause} AND status = 'vacant' AND is_active = TRUE) AS vacant_seats,
             (SELECT COUNT(*)::int FROM website_hostel_allocations WHERE website_id = $1 ${refClause} AND status = 'allocated') AS active_allocations`,
          kpiParams
        ),
        queryDb(
          `SELECT h.id, h.name, h.code, h.gender, h.monthly_fee, h.is_active,
                  COUNT(DISTINCT r.id)::int AS total_rooms,
                  COUNT(DISTINCT s.id)::int AS total_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
                  COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats
           FROM website_hostels h
           LEFT JOIN website_hostel_rooms r ON h.id = r.hostel_id
           LEFT JOIN website_hostel_seats s ON h.id = s.hostel_id
           WHERE h.website_id = $1
           GROUP BY h.id
           ORDER BY h.name ASC`,
          [website.id]
        ),
      ]);

      return {
        kpi: kpiRes.rows[0] || {},
        hostelBreakdown: hostelBreakdownRes.rows,
      };
    });

    return NextResponse.json({
      success: true,
      currency,
      academicConfig,
      permissions,
      payload: { ...data, currency, academicConfig, permissions },
    });
  } catch (error: any) {
    return NextResponse.json({ success: false, error: 'Failed to load hostel reports.' }, { status: 500 });
  }
}
