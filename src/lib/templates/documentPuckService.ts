import { queryDb } from '../database/db';
import { normalizePuckData } from '../themes/types';
import { resolveTaskConfig, TaskTemplateConfig } from './templateTables';
import { generateStarterDocumentPuckData, hasValidPuckContent } from './documentPuckStarter';
import { isLayeredCanvasData } from './layeredCanvas';

export { generateStarterDocumentPuckData, hasValidPuckContent };

export async function resolveWebsiteTemplateIdForTask(
    websiteId: number,
    taskKeyOrCategory: string,
    hintedTemplateId?: number | string | null,
    staffId?: number | null,
    preferredSource?: 'website' | 'system' | null
): Promise<number | null> {
    const task = resolveTaskConfig(taskKeyOrCategory);
    if (!task?.websiteTable || !task?.systemTable) return null;

    const numId = hintedTemplateId ? Number(hintedTemplateId) : null;
    if (numId && !Number.isNaN(numId)) {
        if (preferredSource === 'system') {
            const linkedWeb = await queryDb(
                `SELECT id FROM ${task.websiteTable} WHERE website_id = $1 AND system_template_id = $2 LIMIT 1`,
                [websiteId, numId]
            );
            if (linkedWeb.rows.length > 0) return Number(linkedWeb.rows[0].id);
        } else {
            const directWeb = await queryDb(
                `SELECT id FROM ${task.websiteTable} WHERE website_id = $1 AND id = $2 LIMIT 1`,
                [websiteId, numId]
            );
            if (directWeb.rows.length > 0) return Number(directWeb.rows[0].id);

            const linkedWeb = await queryDb(
                `SELECT id FROM ${task.websiteTable} WHERE website_id = $1 AND system_template_id = $2 LIMIT 1`,
                [websiteId, numId]
            );
            if (linkedWeb.rows.length > 0) return Number(linkedWeb.rows[0].id);
        }
    }

    const defaultWeb = await queryDb(
        `SELECT id FROM ${task.websiteTable} WHERE website_id = $1 ORDER BY is_default DESC, id DESC LIMIT 1`,
        [websiteId]
    );
    if (!numId && defaultWeb.rows.length > 0) return Number(defaultWeb.rows[0].id);

    const sysQuery = numId
        ? `SELECT * FROM ${task.systemTable} WHERE id = $1 LIMIT 1`
        : `SELECT * FROM ${task.systemTable} WHERE is_active = TRUE ORDER BY is_system_default DESC, id ASC LIMIT 1`;
    const sysRes = await queryDb(sysQuery, numId ? [numId] : []);
    if (sysRes.rows.length > 0) {
        const sys = sysRes.rows[0];
        try {
            const provisioned = await extractDocumentTemplateForWebsite({
                websiteId,
                task,
                systemTemplateId: Number(sys.id),
                staffId: staffId || null,
                customName: sys.name,
                setDefault: defaultWeb.rows.length === 0,
            });
            if (provisioned?.id) return Number(provisioned.id);
        } catch {
            // Fall through to defaultWeb check
        }
    }

    return defaultWeb.rows[0]?.id ? Number(defaultWeb.rows[0].id) : null;
}

export async function extractDocumentTemplateForWebsite(params: {
    websiteId: number;
    task: TaskTemplateConfig;
    systemTemplateId: number;
    staffId?: number | null;
    customName?: string;
    setDefault?: boolean;
}) {
    if (!params.task.websiteTable) {
        throw new Error('This template type does not have a tenant website table');
    }
    const sysRes = await queryDb(
        `SELECT * FROM ${params.task.systemTable} WHERE id = $1 LIMIT 1`,
        [params.systemTemplateId]
    );
    if (!sysRes.rows.length) {
        throw new Error('System document template not found');
    }
    const sys = sysRes.rows[0];
    let finalName = (params.customName || `${sys.name} (Custom)`).trim();

    const dup = await queryDb(
        `SELECT id FROM ${params.task.websiteTable} WHERE website_id = $1 AND name = $2 LIMIT 1`,
        [params.websiteId, finalName]
    );
    if (dup.rows.length > 0) {
        finalName = `${finalName} #${Date.now().toString(36).slice(-3)}`;
    }

    if (params.setDefault) {
        await queryDb(`UPDATE ${params.task.websiteTable} SET is_default = FALSE WHERE website_id = $1`, [params.websiteId]);
    }

    const puckFront = isLayeredCanvasData(sys.puck_data)
        ? sys.puck_data
        : hasValidPuckContent(sys.puck_data)
            ? normalizePuckData(sys.puck_data)
            : generateStarterDocumentPuckData(params.task.key, 'front');
    const puckBack = params.task.supportsBackSide
        ? (isLayeredCanvasData(sys.puck_back_data)
            ? sys.puck_back_data
            : hasValidPuckContent(sys.puck_back_data)
                ? normalizePuckData(sys.puck_back_data)
                : generateStarterDocumentPuckData(params.task.key, 'back'))
        : { root: { props: {} }, content: [], zones: {} };

    const ins = await queryDb(
        `INSERT INTO ${params.task.websiteTable} (
            website_id, system_template_id, name, description,
            is_active, is_default,
            dimension_width, dimension_height, dimension_unit,
            custom_puck_data, custom_puck_back_data,
            custom_fabric_data, custom_fabric_back_data,
            custom_html, custom_html_back, custom_css,
            created_by_staff_id
        ) VALUES ($1,$2,$3,$4,TRUE,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
        RETURNING *`,
        [
            params.websiteId,
            sys.id,
            finalName,
            sys.description || '',
            Boolean(params.setDefault),
            sys.dimension_width || params.task.defaultWidth,
            sys.dimension_height || params.task.defaultHeight,
            sys.dimension_unit || params.task.defaultUnit || 'mm',
            JSON.stringify(puckFront),
            JSON.stringify(puckBack),
            JSON.stringify(sys.fabric_data || {}),
            JSON.stringify(sys.fabric_back_data || {}),
            sys.html_content || '',
            sys.html_back_content || '',
            sys.css_content || '',
            params.staffId || null,
        ]
    );
    return ins.rows[0];
}
