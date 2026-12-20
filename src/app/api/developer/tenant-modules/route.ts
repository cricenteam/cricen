import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
import {
    fetchPlatformControlModules,
    invalidateModulesCache,
    invalidateWebsiteModulesCache,
} from 'src/lib/redis/redisClient';
import { clearWebsiteCache } from 'src/lib/middleware/websiteResolver';
import slugify from 'slugify';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['modules', 'packages', 'features'], 'view');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search');
        const includeInactive = searchParams.get('include_inactive') === 'true';
        if (includeInactive || (search && search.trim())) {
            let sql = 'SELECT * FROM website_control_modules';
            const conds: any[] = [];
            const params: any[] = [];
            if (!includeInactive)
                conds.push('is_active = TRUE');
            if (search && search.trim()) {
                params.push(`%${search.trim().toLowerCase()}%`);
                conds.push(`(LOWER(name) LIKE $${params.length} OR LOWER(description) LIKE $${params.length} OR LOWER(slug) LIKE $${params.length} OR LOWER(path) LIKE $${params.length})`);
            }
            if (conds.length > 0)
                sql += ' WHERE ' + conds.join(' AND ');
            sql += ' ORDER BY category ASC, display_order ASC, id ASC';
            const res = await queryDb(sql, params).catch(() => ({ rows: [] }));
            return NextResponse.json({
                success: true,
                type: 'control',
                records: res.rows,
                modules: res.rows,
                control_modules: res.rows,
                total: res.rows.length,
            });
        }
        const controlRows = await fetchPlatformControlModules(async () => {
            const r = await queryDb('SELECT * FROM website_control_modules WHERE is_active = TRUE ORDER BY category ASC, display_order ASC, id ASC').catch(() => ({ rows: [] }));
            return r.rows || [];
        });
        return NextResponse.json({
            success: true,
            type: 'control',
            records: controlRows,
            modules: controlRows,
            control_modules: controlRows,
            total: controlRows.length,
        });
    }
    catch (error: any) {
        console.error('Error fetching tenant modules:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, ['modules', 'packages'], 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const name = (data.name || '').trim();
        if (!name) {
            return NextResponse.json({ success: false, error: 'Module name is required' }, { status: 400 });
        }
        const targetTable = 'website_control_modules';
        const baseSlug = slugify(data.slug || name, { lower: true, strict: true, trim: true }) || 'module';
        let slug = baseSlug;
        let counter = 1;
        while (true) {
            const check = await queryDb(`SELECT id FROM ${targetTable} WHERE slug = $1 LIMIT 1`, [slug]);
            if (check.rows.length === 0)
                break;
            counter++;
            slug = `${baseSlug}-${counter}`;
        }
        const description = data.description || '';
        const icon = data.icon || 'BiGridAlt';
        const category = data.category || 'General Management';
        const path = data.path || `/staff-panel/${slug}`;
        const isActive = data.is_active !== undefined ? Boolean(data.is_active) : true;
        const res = await queryDb(`INSERT INTO ${targetTable} (name, slug, path, category, description, icon, is_active)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`, [name, slug, path, category, description, icon, isActive]);
        await Promise.all([invalidateModulesCache(), invalidateWebsiteModulesCache(), clearWebsiteCache()]);
        return NextResponse.json({
            success: true,
            message: 'Control module created successfully',
            record: res.rows[0],
        }, { status: 201 });
    }
    catch (error: any) {
        console.error('Error creating tenant module:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, ['modules', 'packages'], 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const id = data.id || new URL(request.url).searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Module ID is required' }, { status: 400 });
        }
        const targetTable = 'website_control_modules';
        const existingRes = await queryDb(`SELECT * FROM ${targetTable} WHERE id = $1`, [id]);
        if (existingRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Module not found' }, { status: 404 });
        }
        const current = existingRes.rows[0];
        const name = data.name !== undefined ? data.name.trim() : current.name;
        const description = data.description !== undefined ? data.description : current.description;
        const icon = data.icon !== undefined ? data.icon : current.icon;
        const category = data.category !== undefined ? data.category : current.category;
        const path = data.path !== undefined ? data.path : current.path;
        const isActive = data.is_active !== undefined ? Boolean(data.is_active) : current.is_active;
        const res = await queryDb(`UPDATE ${targetTable}
       SET name = $1, description = $2, icon = $3, category = $4, path = $5, is_active = $6, updated_at = CURRENT_TIMESTAMP
       WHERE id = $7
       RETURNING *`, [name, description, icon, category, path, isActive, id]);
        await Promise.all([invalidateModulesCache(), invalidateWebsiteModulesCache(), clearWebsiteCache()]);
        return NextResponse.json({
            success: true,
            message: 'Control module updated successfully',
            record: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating module:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, ['modules', 'packages'], 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Module ID is required' }, { status: 400 });
        }
        await queryDb(`DELETE FROM website_control_modules WHERE id = $1`, [id]);
        await Promise.all([invalidateModulesCache(), invalidateWebsiteModulesCache(), clearWebsiteCache()]);
        return NextResponse.json({
            success: true,
            message: 'Control module deleted successfully',
        });
    }
    catch (error: any) {
        console.error('Error deleting module:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
