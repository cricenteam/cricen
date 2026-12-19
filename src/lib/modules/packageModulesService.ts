import { queryDb } from 'src/lib/database/db';
import {
    fetchPackageModulesCache,
    fetchPlatformControlModules,
} from 'src/lib/redis/redisClient';

export interface PackageModulesBundle {
    control_modules: any[];
    control_module_ids: number[];
    control_module_paths: string[];
    control_module_slugs: string[];
}

/**
 * Loads connected control modules for a package via Redis cache
 * (`package:modules:${packageId}`), falling back cleanly to PostgreSQL
 * (`package_control_modules`).
 */
export async function getPackageModulesBundle(packageId?: number | string | null): Promise<PackageModulesBundle> {
    const pkgIdNum = Number(packageId || 0);
    if (!pkgIdNum || Number.isNaN(pkgIdNum)) {
        const allControl = await fetchPlatformControlModules(async () => {
            const r = await queryDb(
                `SELECT id, slug, name, path, category, description, icon, is_active, display_order
                 FROM website_control_modules
                 WHERE is_active = TRUE
                 ORDER BY category ASC, display_order ASC, id ASC`
            ).catch(() => ({ rows: [] }));
            return r.rows || [];
        });
        return {
            control_modules: allControl,
            control_module_ids: allControl.map((m: any) => Number(m.id)),
            control_module_paths: allControl.map((m: any) => m.path).filter(Boolean),
            control_module_slugs: allControl.map((m: any) => m.slug).filter(Boolean),
        };
    }

    return fetchPackageModulesCache(pkgIdNum, async () => {
        const cmRes = await queryDb(
            `SELECT cm.id, cm.slug, cm.name, cm.path, cm.category, cm.description, cm.icon, cm.is_active, cm.display_order
             FROM package_control_modules pcm
             JOIN website_control_modules cm ON cm.id = pcm.control_module_id
             WHERE pcm.package_id = $1 AND cm.is_active = TRUE
             ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC`,
            [pkgIdNum]
        ).catch(() => ({ rows: [] }));

        const controlRows = cmRes.rows || [];

        return {
            control_modules: controlRows,
            control_module_ids: controlRows.map((m: any) => Number(m.id)),
            control_module_paths: controlRows.map((m: any) => m.path).filter(Boolean),
            control_module_slugs: controlRows.map((m: any) => m.slug).filter(Boolean),
        };
    });
}
