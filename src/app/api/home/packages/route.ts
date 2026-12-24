import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { fetchPackagesList, fetchPackageByIdOrSlug } from 'src/lib/redis/redisClient';
import { formatPackageRecord } from 'src/lib/packages/formatPackage';

export async function GET(request: any) {
    try {
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        const slug = searchParams.get('slug');
        const baseQuery = `
      SELECT p.*,
             COALESCE(
               (
                 SELECT json_agg(
                   json_build_object(
                     'id', pf.id,
                     'package_id', pf.package_id,
                     'title', pf.title,
                     'slug', pf.slug,
                     'display_order', pf.display_order,
                     'is_active', pf.is_active
                   ) ORDER BY pf.display_order ASC, pf.id ASC
                 )
                 FROM package_features pf
                 WHERE pf.package_id = p.id AND pf.is_active = TRUE
               ),
               '[]'::json
             ) AS package_features,
             COALESCE(
               (
                 SELECT json_agg(
                   json_build_object(
                     'id', cm.id,
                     'name', cm.name,
                     'slug', cm.slug,
                     'path', cm.path,
                     'category', cm.category,
                     'description', cm.description,
                     'icon', cm.icon,
                     'is_active', cm.is_active
                   ) ORDER BY cm.category ASC, cm.display_order ASC, cm.id ASC
                 )
                 FROM package_control_modules pcm
                 JOIN website_control_modules cm ON pcm.control_module_id = cm.id
                 WHERE pcm.package_id = p.id
               ),
               '[]'::json
             ) AS control_modules,
             COALESCE(
               (
                 SELECT json_agg(pcm.control_module_id ORDER BY pcm.control_module_id ASC)
                 FROM package_control_modules pcm
                 WHERE pcm.package_id = p.id
               ),
               '[]'::json
             ) AS control_module_ids
      FROM packages p
    `;
        if (id || slug) {
            const identifier = String(id || slug);
            const formatted = await fetchPackageByIdOrSlug(identifier, async () => {
                const isNum = !isNaN(Number(identifier));
                const filterClause = isNum
                    ? `WHERE (p.id = $1 OR p.slug = $2) AND p.is_active = TRUE AND p.is_public = TRUE LIMIT 1`
                    : `WHERE p.slug = $1 AND p.is_active = TRUE AND p.is_public = TRUE LIMIT 1`;
                const params = isNum ? [Number(identifier), String(identifier)] : [String(identifier)];
                const res = await queryDb(`${baseQuery} ${filterClause}`, params);
                if (res.rows.length === 0) return null;
                return formatPackageRecord(res.rows[0]);
            });
            if (!formatted) {
                return NextResponse.json({ success: false, error: 'Package not found.' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                package: formatted,
                record: formatted,
            });
        }
        const formattedPackages = await fetchPackagesList(async () => {
            const listQuery = `
              ${baseQuery}
              WHERE p.is_active = TRUE AND p.is_public = TRUE
              ORDER BY p.sort_order ASC, p.bdt_per_month ASC, p.id ASC
            `;
            const res = await queryDb(listQuery);
            return (res.rows || [])
                .map(formatPackageRecord)
                .filter((p: any) => p.is_public === true && p.is_active === true);
        });
        return NextResponse.json({
            success: true,
            packages: formattedPackages,
            apps: [],
        });
    } catch (error: any) {
        console.error('Home packages GET error:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch packages.' }, { status: 500 });
    }
}
