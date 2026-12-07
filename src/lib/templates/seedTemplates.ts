import { queryDb } from '../database/db';
import { ALL_TASKS } from './templateTables';
import { getDefaultMergeTagsForTask } from './mergeTags';
import { generateStarterIdCardPuckData, isIdCardTaskKey } from './idCardPuckStarter';
import { generateStarterDocumentPuckData } from './documentPuckStarter';

export interface SeedTemplateResult {
  action: 'created' | 'already_exists' | 'error';
  table: string;
  template?: any;
  slug?: string;
  error?: string;
}

export async function seedSystemTemplates(developerId: string | number | null = null): Promise<SeedTemplateResult[]> {
  const results: SeedTemplateResult[] = [];
  for (const cfg of ALL_TASKS) {
    try {
      const defaultSlug = `default-${cfg.key.replace(/_/g, '-')}`;
      const defaultName = `Standard Default ${cfg.title}`;

      const checkRes = await queryDb(
        `SELECT id FROM ${cfg.systemTable} WHERE slug = $1 LIMIT 1`,
        [defaultSlug]
      );

      if (checkRes.rows.length === 0) {
        const unit = cfg.defaultUnit || (cfg.category === 'poster' ? 'px' : 'mm');
        const puckFront = isIdCardTaskKey(cfg.key)
          ? generateStarterIdCardPuckData(cfg.key, 'front', { width: cfg.defaultWidth, height: cfg.defaultHeight, unit })
          : generateStarterDocumentPuckData(cfg.key, 'front');
        const puckBack = cfg.supportsBackSide
          ? (isIdCardTaskKey(cfg.key)
              ? generateStarterIdCardPuckData(cfg.key, 'back', { width: cfg.defaultWidth, height: cfg.defaultHeight, unit })
              : generateStarterDocumentPuckData(cfg.key, 'back'))
          : { root: { props: {} }, content: [], zones: {} };

        const insertRes = await queryDb(
          `INSERT INTO ${cfg.systemTable} 
           (name, slug, description, dimension_width, dimension_height, dimension_unit, puck_data, puck_back_data, fabric_data, fabric_back_data, available_merge_tags, is_active, is_system_default, created_by_developer_id)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, '{}'::jsonb, '{}'::jsonb, $9, TRUE, TRUE, $10)
           RETURNING id, name, slug`,
          [
            defaultName,
            defaultSlug,
            `Official standard visual Puck template for ${cfg.title}.`,
            cfg.defaultWidth,
            cfg.defaultHeight,
            unit,
            JSON.stringify(puckFront),
            JSON.stringify(puckBack),
            JSON.stringify(getDefaultMergeTagsForTask(cfg.key)),
            developerId,
          ]
        );
        results.push({ action: 'created', table: cfg.systemTable, template: insertRes.rows[0] });
      } else {
        results.push({ action: 'already_exists', table: cfg.systemTable, slug: defaultSlug });
      }
    } catch (e: any) {
      console.error(`Error seeding template for ${cfg.systemTable}:`, e.message);
      results.push({ action: 'error', table: cfg.systemTable, error: e.message });
    }
  }
  return results;
}
