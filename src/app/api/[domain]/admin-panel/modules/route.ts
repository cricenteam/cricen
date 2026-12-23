import { NextResponse } from 'next/server';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';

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
        const auth = await verifyAdminModuleAccess(request, context, ['modules', 'system', 'settings'], 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
        }
        const website = auth.website;
        const adminSession = auth.adminSession;
        const { searchParams } = new URL(request.url);
        const type = (searchParams.get('type') || 'all').toLowerCase();
        const category = searchParams.get('category');
        const search = searchParams.get('search');
        const active = searchParams.get('active');
        const scope = (searchParams.get('scope') || 'all').toLowerCase();

        const adminAllowedRaw =
            adminSession &&
            String(adminSession.websiteId || adminSession.website_id) === String(website.id) &&
            Array.isArray(adminSession.allowedModules)
                ? adminSession.allowedModules.map((s: any) => String(s || '').toLowerCase()).filter(Boolean)
                : null;
        const adminAllowedSet =
            adminAllowedRaw && !adminAllowedRaw.includes('all') && !auth.isCreator && !adminSession?.isAdmin && !adminSession?.isSuperAdmin
                ? new Set(adminAllowedRaw)
                : null;

        let baseControl = Array.isArray(website.allowed_control_modules) ? website.allowed_control_modules : [];
        if (scope === 'admin') {
            baseControl = baseControl.filter((m: any) => String(m.path || '').startsWith('/admin-panel/'));
        }
        if (adminAllowedSet && scope !== 'all') {
            baseControl = baseControl.filter((m: any) => adminAllowedSet.has(String(m.slug || '').toLowerCase()));
        }
        const controlModules = filterModuleList(baseControl, { active, category, search }).map((m: any) => ({
            ...m,
            in_package: true,
            permitted: adminAllowedSet ? adminAllowedSet.has(String(m.slug || '').toLowerCase()) : true,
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
    const auth = await verifyAdminModuleAccess(request, context, ['modules', 'system', 'settings'], 'edit');
    if (auth.error) {
        return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    return NextResponse.json(
        {
            success: false,
            error: 'Global control module definitions cannot be modified from an institution portal.',
        },
        { status: 403 }
    );
}
