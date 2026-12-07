import { queryDb } from '../database/db';
import { normalizePuckData } from '../themes/types';
import { TaskTemplateConfig } from './templateTables';
import { generateStarterDocumentPuckData, hasValidPuckContent } from './documentPuckStarter';

export { generateStarterDocumentPuckData, hasValidPuckContent };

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

    const puckFront = hasValidPuckContent(sys.puck_data)
        ? normalizePuckData(sys.puck_data)
        : generateStarterDocumentPuckData(params.task.key, 'front');
    const puckBack = params.task.supportsBackSide
        ? (hasValidPuckContent(sys.puck_back_data)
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
