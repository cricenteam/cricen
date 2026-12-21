import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getTeacherSession } from 'src/lib/middleware/teacher';
import {
  AcademicDimension,
  getWebsiteAcademicConfig,
  VALID_ACADEMIC_DIMENSIONS,
} from 'src/lib/modules/academicConfig';

export interface AcademicHeadAssignedScope {
  id: number;
  scopeId: number;
  scopeName: string;
  scopeCode: string | null;
  role: string;
  remarks: string | null;
}

export interface AcademicHeadScope {
  isAcademicHead: boolean;
  websiteId: number;
  teacherId: number;
  primaryCol: AcademicDimension;
  scopeColumn: `${AcademicDimension}_id`;
  primaryLabel: string;
  academicConfig: any;
  assignedScopes: AcademicHeadAssignedScope[];
  primaryScopeIds: number[];
  primaryScopeId: number | null;
}

interface ScopeTableMeta {
  table: string;
  column: `${AcademicDimension}_id`;
  hasCode: boolean;
}

const SCOPE_TABLE_MAP: Record<AcademicDimension, ScopeTableMeta> = {
  department: { table: 'website_departments', column: 'department_id', hasCode: true },
  session: { table: 'website_sessions', column: 'session_id', hasCode: false },
  class: { table: 'website_classes', column: 'class_id', hasCode: true },
  section: { table: 'website_sections', column: 'section_id', hasCode: false },
  semester: { table: 'website_semesters', column: 'semester_id', hasCode: true },
};

export function getScopeColumnForPrimaryCol(primaryCol: AcademicDimension): `${AcademicDimension}_id` {
  return SCOPE_TABLE_MAP[primaryCol]?.column || 'class_id';
}

/**
 * Reusable zero-trust server helper:
 * Reads `website_academic_configs.primary_col` and loads active `website_academic_head`
 * assignments for `(websiteId, teacherId)` strictly scoped to `<primary_col>_id`.
 */
export async function getAcademicHeadScope(
  websiteIdInput: number | string,
  teacherIdInput: number | string
): Promise<AcademicHeadScope> {
  const websiteId = Number(websiteIdInput);
  const teacherId = Number(teacherIdInput);
  const academicConfig = await getWebsiteAcademicConfig(websiteId);
  const primaryCol: AcademicDimension =
    VALID_ACADEMIC_DIMENSIONS.includes(academicConfig?.primary_col)
      ? academicConfig.primary_col
      : 'class';
  const meta = SCOPE_TABLE_MAP[primaryCol];
  const primaryLabel = academicConfig?.labels?.[primaryCol] || primaryCol;

  if (!Number.isFinite(websiteId) || websiteId <= 0 || !Number.isFinite(teacherId) || teacherId <= 0) {
    return {
      isAcademicHead: false,
      websiteId: websiteId || 0,
      teacherId: teacherId || 0,
      primaryCol,
      scopeColumn: meta.column,
      primaryLabel,
      academicConfig,
      assignedScopes: [],
      primaryScopeIds: [],
      primaryScopeId: null,
    };
  }

  const codeSelect = meta.hasCode ? 'dim.code AS scope_code' : 'NULL::text AS scope_code';
  const res = await queryDb(
    `SELECT ah.id,
            ah.${meta.column} AS scope_id,
            ah.role,
            ah.remarks,
            dim.name AS scope_name,
            ${codeSelect}
     FROM website_academic_head ah
     JOIN ${meta.table} dim
       ON dim.id = ah.${meta.column} AND dim.website_id = ah.website_id
     WHERE ah.website_id = $1
       AND ah.teacher_id = $2
       AND ah.is_active = TRUE
       AND ah.${meta.column} IS NOT NULL
     ORDER BY dim.name ASC, ah.id ASC`,
    [websiteId, teacherId]
  );

  const assignedScopes: AcademicHeadAssignedScope[] = (res.rows || [])
    .map((r: any) => ({
      id: Number(r.id),
      scopeId: Number(r.scope_id),
      scopeName: String(r.scope_name || ''),
      scopeCode: r.scope_code ? String(r.scope_code) : null,
      role: String(r.role || `${primaryLabel} Head`),
      remarks: r.remarks ? String(r.remarks) : null,
    }))
    .filter((s) => Number.isFinite(s.scopeId) && s.scopeId > 0);

  const primaryScopeIds = Array.from(new Set(assignedScopes.map((s) => s.scopeId)));

  return {
    isAcademicHead: primaryScopeIds.length > 0,
    websiteId,
    teacherId,
    primaryCol,
    scopeColumn: meta.column,
    primaryLabel,
    academicConfig,
    assignedScopes,
    primaryScopeIds,
    primaryScopeId: primaryScopeIds[0] ?? null,
  };
}

/**
 * Verifies authenticated teacher session + tenant website + active Academic Head assignment.
 * Always derives scope server-side; returns 401/403/404 cleanly on violation.
 */
export async function requireAcademicHeadScope(request: any, context: any) {
  const website = await resolveWebsiteFromRequest(request, context);
  if (!website) {
    return { error: 'Educational institution portal not found.', status: 404 as const };
  }

  const session = await getTeacherSession(request);
  if (!session || !session.id) {
    return { error: 'Teacher authentication required.', status: 401 as const };
  }

  const sessionWebsiteId = session?.website_id || session?.websiteId;
  if (sessionWebsiteId && String(sessionWebsiteId) !== String(website.id)) {
    return { error: 'Forbidden: Cross-institution teacher session denied.', status: 403 as const };
  }

  const scope = await getAcademicHeadScope(website.id, session.id);
  if (!scope.isAcademicHead) {
    return {
      error: 'Forbidden: Academic Head assignment required to access this resource.',
      status: 403 as const,
    };
  }

  return { website, session, teacherId: Number(session.id), scope };
}

/**
 * Enforces that any client-supplied primary scope ID belongs to the authenticated
 * Academic Head's assigned primary scope IDs. Never trusts unvalidated client IDs.
 */
export function resolveAuthorizedScopeIds(
  scope: AcademicHeadScope,
  requestedRaw?: string | number | null
): { ok: true; scopeIds: number[] } | { ok: false; error: string; status: 403 | 400 } {
  if (
    requestedRaw === undefined ||
    requestedRaw === null ||
    requestedRaw === '' ||
    requestedRaw === 'all'
  ) {
    return { ok: true, scopeIds: scope.primaryScopeIds };
  }
  const n = Number(requestedRaw);
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, error: `Invalid ${scope.primaryLabel} ID.`, status: 400 };
  }
  if (!scope.primaryScopeIds.includes(n)) {
    return {
      ok: false,
      error: `Forbidden: Access denied for ${scope.primaryLabel} #${n} outside your Academic Head assignment.`,
      status: 403,
    };
  }
  return { ok: true, scopeIds: [n] };
}

/**
 * For mutations (POST/PUT/PATCH/DELETE), requires a single authorized primary scope ID
 * matching the Academic Head's jurisdiction. Rejects any cross-scope attempt with 403.
 */
export function resolveAuthorizedWriteScopeId(
  scope: AcademicHeadScope,
  payload: Record<string, any> | null | undefined
): { ok: true; scopeId: number } | { ok: false; error: string; status: 403 | 400 } {
  const raw = payload?.[scope.scopeColumn];
  if (raw === undefined || raw === null || raw === '') {
    if (scope.primaryScopeIds.length === 1) {
      return { ok: true, scopeId: scope.primaryScopeIds[0] };
    }
    return {
      ok: false,
      error: `Please select your assigned ${scope.primaryLabel}.`,
      status: 400,
    };
  }
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    return { ok: false, error: `Invalid ${scope.primaryLabel} selection.`, status: 400 };
  }
  if (!scope.primaryScopeIds.includes(n)) {
    return {
      ok: false,
      error: `Forbidden: Cannot create or modify records outside your assigned ${scope.primaryLabel}.`,
      status: 403,
    };
  }
  return { ok: true, scopeId: n };
}
