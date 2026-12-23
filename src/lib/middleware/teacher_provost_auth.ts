import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from './websiteResolver';
import { getTeacherSession } from './teacher';

export function normalizeHostelGender(val: any): string | null {
  const s = String(val || '').toLowerCase().trim();
  if (!s) return null;
  if (['m', 'male', 'boy', 'boys'].includes(s)) return 'male';
  if (['f', 'female', 'girl', 'girls'].includes(s)) return 'female';
  if (['co-ed', 'coed', 'both', 'mixed'].includes(s)) return 'co-ed';
  return s;
}

export async function verifyTeacherProvostAccess(
  request: any,
  context?: any,
  requiredHostelId: number | string | null = null,
  allowNonProvostRead: boolean = false
): Promise<any> {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404, code: 'WEBSITE_NOT_FOUND' };
  }

  const teacherSession = await getTeacherSession(request);
  if (!teacherSession) {
    return { error: 'Unauthorized: Please sign in to the Teacher Portal.', status: 401, code: 'UNAUTHORIZED' };
  }

  const teacherWebsiteId =
    teacherSession.website_id ||
    teacherSession.websiteId ||
    teacherSession.teacher?.website_id ||
    teacherSession.teacher?.websiteId;

  if (teacherWebsiteId && String(teacherWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-tenant access denied.', status: 403, code: 'FORBIDDEN_CROSS_TENANT' };
  }

  const teacherId = teacherSession.id || teacherSession.teacherId || teacherSession.teacher?.id;
  if (!teacherId) {
    return { error: 'Unauthorized: Invalid teacher session.', status: 401, code: 'INVALID_SESSION' };
  }

  const teacherRes = await queryDb(
    `SELECT t.id, t.website_id, t.name, t.email, t.designation_id, t.is_active,
            d.title AS designation_title
     FROM website_teachers t
     LEFT JOIN website_teacher_designation d ON d.id = t.designation_id
     WHERE t.id = $1 AND t.website_id = $2
     LIMIT 1`,
    [teacherId, website.id]
  );

  if (teacherRes.rows.length === 0) {
    return { error: 'Forbidden: Teacher profile not found.', status: 403, code: 'TEACHER_NOT_FOUND' };
  }

  const teacher = teacherRes.rows[0];
  if (!teacher.is_active) {
    return { error: 'Forbidden: Your teacher account is currently inactive.', status: 403, code: 'TEACHER_INACTIVE' };
  }

  const hostelsRes = await queryDb(
    `SELECT h.*,
            COUNT(DISTINCT r.id)::int AS room_count,
            COUNT(DISTINCT s.id)::int AS total_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS allocated_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'pending' THEN s.id END)::int AS pending_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'vacant' AND s.is_active = TRUE THEN s.id END)::int AS vacant_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats
     FROM website_hostels h
     LEFT JOIN website_hostel_rooms r ON r.hostel_id = h.id AND r.website_id = h.website_id
     LEFT JOIN website_hostel_seats s ON s.hostel_id = h.id AND s.website_id = h.website_id
     WHERE h.website_id = $1 AND h.provost_teacher_id = $2
     GROUP BY h.id
     ORDER BY h.name ASC`,
    [website.id, teacher.id]
  );

  const hostels = hostelsRes.rows || [];
  const provostHostelIds = hostels.map((h: any) => Number(h.id));

  if (provostHostelIds.length === 0) {
    if (allowNonProvostRead) {
      return {
        website,
        teacher,
        hostels: [],
        provostHostelIds: [],
        isProvost: false,
        allowed: true,
      };
    }
    return {
      error: 'Forbidden: You are not assigned as Provost of any hostel.',
      status: 403,
      code: 'NOT_HOSTEL_PROVOST',
      isProvost: false,
    };
  }

  if (requiredHostelId !== null && requiredHostelId !== undefined && requiredHostelId !== '') {
    const parsedHostelId = Number(requiredHostelId);
    if (!Number.isFinite(parsedHostelId) || !provostHostelIds.includes(parsedHostelId)) {
      return {
        error: 'Forbidden: You can only manage hostels where you are assigned as Provost.',
        status: 403,
        code: 'HOSTEL_ACCESS_DENIED',
      };
    }
  }

  return {
    website,
    teacher,
    hostels,
    provostHostelIds,
    isProvost: true,
    allowed: true,
  };
}
