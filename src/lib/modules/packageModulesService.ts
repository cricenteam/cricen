import { queryDb } from 'src/lib/database/db';
import {
    fetchPackageModulesCache,
    fetchPlatformControlModules,
    fetchPlatformHomeModules,
} from 'src/lib/redis/redisClient';

export interface PackageModulesBundle {
    home_modules: any[];
    control_modules: any[];
    home_module_ids: number[];
    control_module_ids: number[];
    home_module_paths: string[];
    home_module_slugs: string[];
    control_module_paths: string[];
    control_module_slugs: string[];
}

/**
 * Loads connected home & control modules for a package via Redis cache
 * (`package:modules:${packageId}`), falling back cleanly to PostgreSQL
 * (`package_home_modules` / `package_control_modules`).
 */
export async function getPackageModulesBundle(packageId?: number | string | null): Promise<PackageModulesBundle> {
    const pkgIdNum = Number(packageId || 0);
    if (!pkgIdNum || Number.isNaN(pkgIdNum)) {
        const [allHome, allControl] = await Promise.all([
            fetchPlatformHomeModules(async () => {
                const r = await queryDb(
                    `SELECT id, slug, name, path, category, description, icon, is_active, display_order
                     FROM website_home_modules
                     WHERE is_active = TRUE
                     ORDER BY display_order ASC, id ASC`
                ).catch(() => ({ rows: [] }));
                return r.rows || [];
            }),
            fetchPlatformControlModules(async () => {
                const r = await queryDb(
                    `SELECT id, slug, name, path, category, description, icon, is_active, display_order
                     FROM website_control_modules
                     WHERE is_active = TRUE
                     ORDER BY category ASC, display_order ASC, id ASC`
                ).catch(() => ({ rows: [] }));
                return r.rows || [];
            }),
        ]);
        return {
            home_modules: allHome,
            control_modules: allControl,
            home_module_ids: allHome.map((m: any) => Number(m.id)),
            control_module_ids: allControl.map((m: any) => Number(m.id)),
            home_module_paths: allHome.map((m: any) => m.path).filter(Boolean),
            home_module_slugs: allHome.map((m: any) => m.slug).filter(Boolean),
            control_module_paths: allControl.map((m: any) => m.path).filter(Boolean),
            control_module_slugs: allControl.map((m: any) => m.slug).filter(Boolean),
        };
    }

    return fetchPackageModulesCache(pkgIdNum, async () => {
        const [hmRes, cmRes] = await Promise.all([
            queryDb(
                `SELECT hm.id, hm.slug, hm.name, hm.path, hm.category, hm.description, hm.icon, hm.is_active, hm.display_order
                 FROM package_home_modules phm
                 JOIN website_home_modules hm ON hm.id = phm.home_module_id
                 WHERE phm.package_id = $1 AND hm.is_active = TRUE
                 ORDER BY hm.display_order ASC, hm.id ASC`,
                [pkgIdNum]
            ).catch(() => ({ rows: [] })),
            queryDb(
                `SELECT cm.id, cm.slug, cm.name, cm.path, cm.category, cm.description, cm.icon, cm.is_active, cm.display_order
                 FROM package_control_modules pcm
                 JOIN website_control_modules cm ON cm.id = pcm.control_module_id
                 WHERE pcm.package_id = $1 AND cm.is_active = TRUE
                 ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC`,
                [pkgIdNum]
            ).catch(() => ({ rows: [] })),
        ]);

        const homeRows = hmRes.rows || [];
        const controlRows = cmRes.rows || [];

        return {
            home_modules: homeRows,
            control_modules: controlRows,
            home_module_ids: homeRows.map((m: any) => Number(m.id)),
            control_module_ids: controlRows.map((m: any) => Number(m.id)),
            home_module_paths: homeRows.map((m: any) => m.path).filter(Boolean),
            home_module_slugs: homeRows.map((m: any) => m.slug).filter(Boolean),
            control_module_paths: controlRows.map((m: any) => m.path).filter(Boolean),
            control_module_slugs: controlRows.map((m: any) => m.slug).filter(Boolean),
        };
    });
}
