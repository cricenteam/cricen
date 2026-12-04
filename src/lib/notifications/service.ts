import { queryDb } from '../database/db';
import { expandModuleAliases } from '../middleware/developer';
import { expandModuleKeys } from '../modules/moduleMappings';
import {
  emitCreatorNotification,
  emitDeveloperNotification,
  emitStaffNotification,
} from '../realtime/socketServer';

const OWNER_EMAIL = 'tanvir004006@gmail.com';

export interface DeveloperNotifyParams {
  moduleSlug: string;
  targetDeveloperIds?: Array<number | string> | null;
  excludeDeveloperId?: number | string | null;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  referenceType?: string | null;
  referenceId?: string | number | null;
  metadata?: Record<string, any>;
}

export interface CreatorNotifyParams {
  creatorId?: number | string | null;
  creatorIds?: Array<number | string> | null;
  websiteId?: number | string | null;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  referenceType?: string | null;
  referenceId?: string | number | null;
  metadata?: Record<string, any>;
  dedupeByRef?: boolean;
}

export interface StaffNotifyParams {
  websiteId: number | string;
  moduleSlug?: string;
  moduleSlugs?: string[];
  excludeStaffId?: number | string | null;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  referenceType?: string | null;
  referenceId?: string | number | null;
  metadata?: Record<string, any>;
}

export async function notifyDeveloperAllowed(params: DeveloperNotifyParams): Promise<void> {
  try {
    const cleanModule = String(params.moduleSlug || '').toLowerCase().trim();
    if (!cleanModule) return;
    const candidateSlugs = expandModuleAliases([cleanModule]);
    const excludeId = params.excludeDeveloperId ? Number(params.excludeDeveloperId) : null;
    const targetIds = Array.isArray(params.targetDeveloperIds)
      ? Array.from(new Set(params.targetDeveloperIds.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)))
      : null;

    const allowedDevsRes = await queryDb(
      `SELECT DISTINCT d.id
       FROM developers d
       LEFT JOIN developer_role_permissions drp ON drp.role_id = d.role_id AND drp.can_view = TRUE
       LEFT JOIN modules m_role ON m_role.id = drp.module_id AND m_role.is_active = TRUE
       LEFT JOIN module_permissions mp ON mp.developer_id = d.id AND mp.can_view = TRUE
       LEFT JOIN modules m_direct ON m_direct.id = mp.module_id AND m_direct.is_active = TRUE
       WHERE d.is_active = TRUE
         AND (
           d.id = 1
           OR LOWER(d.email) = $1
           OR LOWER(m_role.slug) = ANY($2)
           OR LOWER(m_direct.slug) = ANY($2)
         )`,
      [OWNER_EMAIL, candidateSlugs]
    );

    let recipientIds: number[] = (allowedDevsRes.rows || []).map((r: any) => Number(r.id)).filter(Boolean);
    if (targetIds && targetIds.length > 0) {
      const targetSet = new Set(targetIds);
      recipientIds = recipientIds.filter((id) => targetSet.has(id));
    }
    if (excludeId) {
      recipientIds = recipientIds.filter((id) => id !== excludeId);
    }
    if (recipientIds.length === 0) return;

    const refIdStr = params.referenceId !== undefined && params.referenceId !== null ? String(params.referenceId) : null;
    const metaJson = JSON.stringify(params.metadata || {});

    const insertRes = await queryDb(
      `INSERT INTO developer_notifications (
         developer_id, module_slug, type, title, message, link, reference_type, reference_id, metadata
       )
       SELECT rec_id, $2, $3, $4, $5, $6, $7, $8, $9::jsonb
       FROM UNNEST($1::bigint[]) AS rec_id
       RETURNING *`,
      [
        recipientIds,
        cleanModule,
        params.type || 'general',
        String(params.title || '').slice(0, 255),
        String(params.message || ''),
        params.link || null,
        params.referenceType || null,
        refIdStr,
        metaJson,
      ]
    );

    for (const row of insertRes.rows || []) {
      emitDeveloperNotification({
        developerId: row.developer_id,
        notification: row,
      });
    }
  } catch (err: any) {
    console.warn('Developer notification dispatch notice:', err?.message || err);
  }
}

export async function notifyCreator(params: CreatorNotifyParams): Promise<void> {
  try {
    const rawIds = [
      ...(params.creatorId ? [params.creatorId] : []),
      ...(Array.isArray(params.creatorIds) ? params.creatorIds : []),
    ];
    const recipientIds = Array.from(
      new Set(rawIds.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0))
    );
    if (recipientIds.length === 0) return;

    const refIdStr = params.referenceId !== undefined && params.referenceId !== null ? String(params.referenceId) : null;
    const metaJson = JSON.stringify(params.metadata || {});
    const websiteId = params.websiteId ? Number(params.websiteId) : null;
    const rawLink = params.link || null;

    let targetRecipients = recipientIds;
    if (params.dedupeByRef && params.referenceType && refIdStr) {
      const existingRes = await queryDb(
        `SELECT creator_id FROM creator_notifications
         WHERE creator_id = ANY($1::bigint[])
           AND type = $2
           AND reference_type = $3
           AND reference_id = $4`,
        [recipientIds, params.type, params.referenceType, refIdStr]
      );
      const existingSet = new Set((existingRes.rows || []).map((r: any) => Number(r.creator_id)));
      targetRecipients = recipientIds.filter((id) => !existingSet.has(id));
      if (targetRecipients.length === 0) return;
    }

    const insertRes = await queryDb(
      `INSERT INTO creator_notifications (
         creator_id, website_id, type, title, message, link, reference_type, reference_id, metadata
       )
       SELECT cid, $2, $3, $4, $5,
              CASE WHEN $6::text IS NOT NULL THEN REPLACE($6::text, '{creatorId}', cid::text) ELSE NULL END,
              $7, $8, $9::jsonb
       FROM UNNEST($1::bigint[]) AS cid
       RETURNING *`,
      [
        targetRecipients,
        websiteId,
        params.type || 'general',
        String(params.title || '').slice(0, 255),
        String(params.message || ''),
        rawLink,
        params.referenceType || null,
        refIdStr,
        metaJson,
      ]
    );

    for (const row of insertRes.rows || []) {
      emitCreatorNotification({
        creatorId: row.creator_id,
        notification: row,
      });
    }
  } catch (err: any) {
    console.warn('Creator notification dispatch notice:', err?.message || err);
  }
}

export async function notifyStaffAllowed(params: StaffNotifyParams): Promise<void> {
  try {
    const websiteId = Number(params.websiteId);
    if (!websiteId || Number.isNaN(websiteId)) return;

    const rawInputs = [
      ...(params.moduleSlug ? [params.moduleSlug] : []),
      ...(Array.isArray(params.moduleSlugs) ? params.moduleSlugs : []),
    ];
    if (rawInputs.length === 0) return;

    const expandedSlugs = expandModuleKeys(rawInputs);
    const primaryModuleSlug = String(params.moduleSlug || rawInputs[0]).toLowerCase().trim();
    const excludeId = params.excludeStaffId ? Number(params.excludeStaffId) : null;

    const staffRes = await queryDb(
      `SELECT DISTINCT ws.id
       FROM website_staffs ws
       JOIN website_modules_permissions wmp ON wmp.staff_id = ws.id AND wmp.website_id = $1 AND wmp.can_view = TRUE
       JOIN website_control_modules wcm ON wcm.id = COALESCE(wmp.control_module_id, wmp.website_module_id)
       WHERE ws.website_id = $1
         AND ws.is_active = TRUE
         AND LOWER(wcm.slug) = ANY($2)`,
      [websiteId, expandedSlugs]
    );

    let staffIds: number[] = (staffRes.rows || []).map((r: any) => Number(r.id)).filter(Boolean);
    if (excludeId) {
      staffIds = staffIds.filter((id) => id !== excludeId);
    }

    const refIdStr = params.referenceId !== undefined && params.referenceId !== null ? String(params.referenceId) : null;
    const metaJson = JSON.stringify(params.metadata || {});

    const targets: Array<number | null> = [...staffIds, null];
    const insertRes = await queryDb(
      `INSERT INTO staff_notifications (
         website_id, staff_id, module_slug, type, title, message, link, reference_type, reference_id, metadata
       )
       SELECT $1, sid, $3, $4, $5, $6, $7, $8, $9, $10::jsonb
       FROM UNNEST($2::bigint[]) AS sid
       RETURNING *`,
      [
        websiteId,
        targets,
        primaryModuleSlug,
        params.type || 'general',
        String(params.title || '').slice(0, 255),
        String(params.message || ''),
        params.link || null,
        params.referenceType || null,
        refIdStr,
        metaJson,
      ]
    );

    for (const row of insertRes.rows || []) {
      emitStaffNotification({
        websiteId,
        staffId: row.staff_id,
        notification: row,
      });
    }
  } catch (err: any) {
    console.warn('Staff notification dispatch notice:', err?.message || err);
  }
}
