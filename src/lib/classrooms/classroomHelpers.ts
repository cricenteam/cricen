import { queryDb } from 'src/lib/database/db';
import { invalidateClassroomsCache } from 'src/lib/redis/redisClient';

export interface ClassroomLinkItem {
  label: string;
  url: string;
  type?: string;
}

export function sanitizeSafeHttpUrl(raw: any): string | null {
  const val = String(raw || '').trim();
  if (!val) return null;
  if (/^https?:\/\//i.test(val) || (val.startsWith('/') && !val.startsWith('//'))) {
    return val;
  }
  return null;
}

export function normalizeClassroomLinks(input: any): ClassroomLinkItem[] {
  if (!Array.isArray(input)) return [];
  const results: ClassroomLinkItem[] = [];
  for (const raw of input) {
    if (!raw) continue;
    const url = sanitizeSafeHttpUrl(typeof raw === 'string' ? raw : raw.url);
    if (!url) continue;
    const labelRaw = typeof raw === 'object' ? String(raw.label || raw.title || '').trim() : '';
    const linkType = typeof raw === 'object' ? String(raw.type || 'link').trim().toLowerCase() : 'link';
    results.push({
      label: labelRaw || url,
      url,
      type: linkType || 'link',
    });
  }
  return results.slice(0, 20);
}

export async function ensureClassroomForAcademicSubject(
  websiteId: number | string,
  academicSubjectId: number | string,
  staffId: number | string | null = null
) {
  const asRes = await queryDb(
    `SELECT was.id, was.website_id, was.subject_id, was.department_id, was.session_id, was.semester_id, was.class_id, was.section_id,
            ws.name AS subject_name, ws.code AS subject_code,
            wd.name AS department_name, wses.name AS session_name, wsem.name AS semester_name, wc.name AS class_name, wsec.name AS section_name
     FROM website_academic_subject was
     JOIN website_subjects ws ON ws.id = was.subject_id
     LEFT JOIN website_departments wd ON wd.id = was.department_id
     LEFT JOIN website_sessions wses ON wses.id = was.session_id
     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
     LEFT JOIN website_classes wc ON wc.id = was.class_id
     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
     WHERE was.website_id = $1 AND was.id = $2
     LIMIT 1`,
    [websiteId, academicSubjectId]
  );

  if (asRes.rows.length === 0) return null;
  const row = asRes.rows[0];
  const scopeParts = [row.department_name, row.semester_name, row.class_name, row.section_name, row.session_name].filter(Boolean);
  const subjectLabel = row.subject_code ? `${row.subject_name} (${row.subject_code})` : row.subject_name;
  const defaultName = scopeParts.length > 0 ? `${subjectLabel} — ${scopeParts.join(' / ')}` : subjectLabel;

  const existing = await queryDb(
    `SELECT * FROM website_classrooms WHERE website_id = $1 AND academic_subject_id = $2 LIMIT 1`,
    [websiteId, academicSubjectId]
  );

  let saved;
  if (existing.rows.length > 0) {
    const upd = await queryDb(
      `UPDATE website_classrooms
       SET subject_id = $1,
           department_id = $2,
           session_id = $3,
           semester_id = $4,
           class_id = $5,
           section_id = $6,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $7 AND website_id = $8
       RETURNING *`,
      [
        row.subject_id,
        row.department_id || null,
        row.session_id || null,
        row.semester_id || null,
        row.class_id || null,
        row.section_id || null,
        existing.rows[0].id,
        websiteId,
      ]
    );
    saved = upd.rows[0];
  } else {
    const ins = await queryDb(
      `INSERT INTO website_classrooms (
         website_id, academic_subject_id, subject_id, department_id, session_id, semester_id, class_id, section_id,
         name, description, is_active, created_by_staff_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, TRUE, $11)
       RETURNING *`,
      [
        websiteId,
        row.id,
        row.subject_id,
        row.department_id || null,
        row.session_id || null,
        row.semester_id || null,
        row.class_id || null,
        row.section_id || null,
        defaultName,
        'Subject classroom workspace for topics, learning materials, and assignments.',
        staffId || null,
      ]
    );
    saved = ins.rows[0];
  }

  await invalidateClassroomsCache(websiteId);
  return saved;
}

export async function ensureAllAcademicSubjectClassrooms(
  websiteId: number | string,
  staffId: number | string | null = null
): Promise<number> {
  const res = await queryDb(
    `INSERT INTO website_classrooms (
       website_id, academic_subject_id, subject_id, department_id, session_id, semester_id, class_id, section_id,
       name, description, is_active, created_by_staff_id
     )
     SELECT
       was.website_id,
       was.id,
       was.subject_id,
       was.department_id,
       was.session_id,
       was.semester_id,
       was.class_id,
       was.section_id,
       CONCAT_WS(' — ',
         NULLIF(TRIM(ws.name || COALESCE(' (' || ws.code || ')', '')), ''),
         NULLIF(TRIM(CONCAT_WS(' / ', wd.name, wsem.name, wc.name, wsec.name, wses.name)), '')
       ),
       'Subject classroom workspace for topics, learning materials, and assignments.',
       TRUE,
       $2
     FROM website_academic_subject was
     JOIN website_subjects ws ON ws.id = was.subject_id
     LEFT JOIN website_departments wd ON wd.id = was.department_id
     LEFT JOIN website_semesters wsem ON wsem.id = was.semester_id
     LEFT JOIN website_classes wc ON wc.id = was.class_id
     LEFT JOIN website_sections wsec ON wsec.id = was.section_id
     LEFT JOIN website_sessions wses ON wses.id = was.session_id
     WHERE was.website_id = $1
       AND NOT EXISTS (
         SELECT 1 FROM website_classrooms cr
         WHERE cr.website_id = was.website_id AND cr.academic_subject_id = was.id
       )
     RETURNING id`,
    [websiteId, staffId || null]
  );

  if ((res.rowCount || 0) > 0) {
    await invalidateClassroomsCache(websiteId);
  }
  return res.rowCount || 0;
}
