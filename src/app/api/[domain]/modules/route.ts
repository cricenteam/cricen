import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, getCreatorSession } from 'src/lib/middleware/creator';
import { getStaffSession } from 'src/lib/middleware/staff';
import { invalidateWebsiteCache } from 'src/lib/middleware/websiteResolver';
import { invalidateModulesCache, invalidateWebsiteModulesCache, invalidatePackageModulesCache } from 'src/lib/redis/redisClient';

function filterModuleList(list: any[], { active, category, search }: any) {
    return (list || []).filter((m: any) => {
        if (active === 'true' && !m.is_active)
            return false;
        if (active === 'false' && m.is_active)
            return false;
        if (category && category.trim() && String(m.category || '').toLowerCase() !== category.trim().toLowerCase())
            return false;
        if (search && search.trim()) {
            const q = search.trim().toLowerCase();
            const match = String(m.name || '').toLowerCase().includes(q) ||
                String(m.slug || '').toLowerCase().includes(q) ||
                String(m.description || '').toLowerCase().includes(q) ||
                String(m.path || '').toLowerCase().includes(q);
            if (!match)
                return false;
        }
        return true;
    });
}

export async function GET(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const { searchParams } = new URL(request.url);
        const type = (searchParams.get('type') || 'all').toLowerCase();
        const category = searchParams.get('category');
        const search = searchParams.get('search');
        const active = searchParams.get('active');
        const scope = (searchParams.get('scope') || 'all').toLowerCase();

        const staffSession = await getStaffSession(request).catch(() => null);
        const staffAllowedRaw =
            staffSession &&
            String(staffSession.websiteId || staffSession.website_id) === String(website.id) &&
            Array.isArray(staffSession.allowedModules)
                ? staffSession.allowedModules.map((s: any) => String(s || '').toLowerCase()).filter(Boolean)
                : null;
        const staffAllowedSet =
            staffAllowedRaw && !staffAllowedRaw.includes('all') && !staffSession?.isCreator && !staffSession?.isAdmin && !staffSession?.isSuperAdmin
                ? new Set(staffAllowedRaw)
                : null;

        let baseControl = Array.isArray(website.allowed_control_modules) ? website.allowed_control_modules : [];
        if (scope === 'staff') {
            baseControl = baseControl.filter((m: any) => String(m.path || '').startsWith('/staff-panel/'));
        }
        if (staffAllowedSet && scope !== 'all') {
            baseControl = baseControl.filter((m: any) => staffAllowedSet.has(String(m.slug || '').toLowerCase()));
        }
        const controlModules = filterModuleList(baseControl, { active, category, search }).map((m: any) => ({
            ...m,
            in_package: true,
            permitted: staffAllowedSet ? staffAllowedSet.has(String(m.slug || '').toLowerCase()) : true,
        }));
        const controlCategories = Array.from(new Set(controlModules.map((m: any) => m.category).filter(Boolean)));
        return NextResponse.json({
            success: true,
            website_id: website.id,
            institution_name: website.name,
            package: website.package || null,
            type,
            control_modules: controlModules,
            summary: {
                total_control: controlModules.length,
                total_all: controlModules.length,
                control_categories: controlCategories,
                package_name: website.package?.name || null,
                cached: true,
            },
        });
    }
    catch (error: any) {
        console.error('Error fetching tenant modules:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function PATCH(request: any, context: any) {
    try {
        const website = await resolveWebsiteFromRequest(request, context);
        if (!website) {
            return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
        }
        const [staffSession, creatorSession] = await Promise.all([
            getStaffSession(request).catch(() => null),
            getCreatorSession(request).catch(() => null),
        ]);
        if (!staffSession && !creatorSession) {
            return NextResponse.json({ success: false, error: 'Unauthorized: Staff or creator session required.' }, { status: 401 });
        }
        const body = await request.json();
        const { id, slug, is_active, display_order, description, name } = body;
        if (!id && !slug) {
            return NextResponse.json({ success: false, error: 'Module id or slug is required.' }, { status: 400 });
        }
        const tableName = 'website_control_modules';
        const identifierCol = id ? 'id' : 'slug';
        const identifierVal = id || slug;
        const updates: any[] = [];
        const params: any[] = [];
        if (typeof is_active === 'boolean') {
            params.push(is_active);
            updates.push(`is_active = $${params.length}`);
        }
        if (typeof display_order === 'number') {
            params.push(display_order);
            updates.push(`display_order = $${params.length}`);
        }
        if (typeof description === 'string') {
            params.push(description.trim());
            updates.push(`description = $${params.length}`);
        }
        if (typeof name === 'string' && name.trim()) {
            params.push(name.trim());
            updates.push(`name = $${params.length}`);
        }
        if (updates.length === 0) {
            return NextResponse.json({ success: false, error: 'No fields provided to update.' }, { status: 400 });
        }
        updates.push(`updated_at = CURRENT_TIMESTAMP`);
        params.push(identifierVal);
        const updateSql = `
      UPDATE ${tableName}
      SET ${updates.join(', ')}
      WHERE ${identifierCol} = $${params.length}
      RETURNING *
    `;
        const res = await queryDb(updateSql, params);
        if (res.rowCount === 0) {
            return NextResponse.json({ success: false, error: `Module not found in ${tableName}.` }, { status: 404 });
        }
        await Promise.all([
            invalidateModulesCache(),
            invalidatePackageModulesCache(website.package_id),
            invalidateWebsiteModulesCache(),
            invalidateWebsiteCache(website.id),
        ]).catch(() => { });
        return NextResponse.json({
            success: true,
            message: 'Control module updated successfully.',
            module: res.rows[0],
        });
    }
    catch (error: any) {
        console.error('Error updating tenant module:', error);
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
