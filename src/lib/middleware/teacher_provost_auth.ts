import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from './websiteResolver';
import { getTeacherSession } from './teacher';

export function normalizeResidenceGender(val: any): string | null {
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
  requiredHallId: number | string | null = null,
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
    `SELECT t.id, t.website_id, t.name, t.email, t.employee_id, t.designation_id, t.is_active,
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

  const hallsRes = await queryDb(
    `SELECT h.*,
            COUNT(DISTINCT r.id)::int AS room_count,
            COUNT(DISTINCT s.id)::int AS total_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'allocated' THEN s.id END)::int AS occupied_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'available' AND s.is_active = TRUE THEN s.id END)::int AS available_seats,
            COUNT(DISTINCT CASE WHEN s.status = 'maintenance' THEN s.id END)::int AS maintenance_seats
     FROM website_halls h
     LEFT JOIN website_hall_rooms r ON r.hall_id = h.id AND r.website_id = h.website_id
     LEFT JOIN website_hall_room_seats s ON s.hall_id = h.id AND s.website_id = h.website_id
     WHERE h.website_id = $1 AND h.provost_teacher_id = $2
     GROUP BY h.id
     ORDER BY h.name ASC`,
    [website.id, teacher.id]
  );

  const halls = hallsRes.rows || [];
  const provostHallIds = halls.map((h: any) => Number(h.id));

  if (provostHallIds.length === 0) {
    if (allowNonProvostRead) {
      return { website, teacher, halls: [], provostHallIds: [], isProvost: false, allowed: true };
    }
    return {
      error: 'Forbidden: You are not assigned as Provost of any residence hall.',
      status: 403,
      code: 'NOT_HALL_PROVOST',
      isProvost: false,
    };
  }

  if (requiredHallId !== null && requiredHallId !== undefined && requiredHallId !== '') {
    const parsedHallId = Number(requiredHallId);
    if (!Number.isFinite(parsedHallId) || !provostHallIds.includes(parsedHallId)) {
      return {
        error: 'Forbidden: You can only manage residence halls where you are assigned as Provost.',
        status: 403,
        code: 'HALL_ACCESS_DENIED',
      };
    }
  }

  return {
    website,
    teacher,
    halls,
    provostHallIds,
    isProvost: true,
    allowed: true,
  };
}
