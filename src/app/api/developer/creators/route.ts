import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, ['creators', 'subscriptions']);
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        const emailParam = searchParams.get('email');
        if (emailParam) {
            const cleanEmail = emailParam.trim().toLowerCase();
            const checkRes = await queryDb(`SELECT c.id, c.name, c.email, c.phone, c.country, c.city, c.is_active, c.email_verified AS is_verified
         FROM creators c
         WHERE LOWER(TRIM(c.email)) = $1
         LIMIT 1`, [cleanEmail]);
            if (checkRes.rows.length === 0) {
                return NextResponse.json({
                    success: true,
                    found: false,
                    available: false,
                    creator: null,
                    message: 'No registered creator found with this email address.',
                });
            }
            const foundCreator = checkRes.rows[0];
            const isAvailable = Boolean(foundCreator.is_active);
            return NextResponse.json({
                success: true,
                found: true,
                available: isAvailable,
                creator: {
                    ...foundCreator,
                    id: Number(foundCreator.id),
                },
                message: isAvailable
                    ? 'Creator is registered and available.'
                    : 'Creator account is currently disabled/inactive.',
            });
        }
        const res = await queryDb(`
      SELECT c.id, c.name, c.email, c.phone, c.country, c.city, c.address,
             c.is_active, c.email_verified AS is_verified,
             (CASE WHEN c.two_factor_code IS NOT NULL THEN true ELSE false END) AS two_factor_enabled,
             c.last_login_at, c.created_at,
             COUNT(DISTINCT w.id)::int AS websites_count,
             p.name AS current_package,
             pu.status AS subscription_status
      FROM creators c
      LEFT JOIN websites w ON w.creator_id = c.id
      LEFT JOIN LATERAL (
        SELECT psub.package_id, psub.status 
        FROM purchases psub 
        WHERE psub.creator_id = c.id 
        ORDER BY psub.id DESC LIMIT 1
      ) pu ON true
      LEFT JOIN packages p ON p.id = pu.package_id
      GROUP BY c.id, p.name, pu.status
      ORDER BY c.id DESC
    `).catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, creators: res.rows, records: res.rows });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
const SAFE_CREATOR_RETURN = `id, name, email, phone, country, city, address, bio, is_active, email_verified, is_verified, two_factor_enabled, failed_login_attempts, locked_until, last_login_at, created_at, updated_at`;
const ALLOWED_CREATOR_COLUMNS = new Set([
    'name',
    'email',
    'phone',
    'country',
    'city',
    'address',
    'bio',
    'is_active',
    'email_verified',
    'is_verified',
    'two_factor_enabled',
]);

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'creators', 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_CREATOR_COLUMNS.has(k));
        if (keys.length === 0) {
            return NextResponse.json({ success: false, error: 'No valid creator fields supplied.' }, { status: 400 });
        }
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const placeholders = keys.map((_: any, i: any) => '$' + (i + 1));
        const res = await queryDb(`INSERT INTO creators (${keys.map((k: string) => `"${k}"`).join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING ${SAFE_CREATOR_RETURN}`, values);
        return NextResponse.json({ success: true, record: res.rows[0], creator: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, 'creators', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const body = await request.json();
        const id = body.creatorId || body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'Creator ID is required' }, { status: 400 });
        if (body.toggle_active !== undefined) {
            const res = await queryDb(`UPDATE creators SET is_active = NOT is_active, updated_at = CURRENT_TIMESTAMP WHERE id = $1 RETURNING ${SAFE_CREATOR_RETURN}`, [id]);
            return NextResponse.json({ success: true, creator: res.rows[0], record: res.rows[0] });
        }
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_CREATOR_COLUMNS.has(k));
        if (keys.length === 0)
            return NextResponse.json({ success: true });
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const setClauses = keys.map((k: string, i: any) => `"${k}" = $${i + 1}`);
        values.push(id);
        const res = await queryDb(`UPDATE creators SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING ${SAFE_CREATOR_RETURN}`, values);
        return NextResponse.json({ success: true, creator: res.rows[0], record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'creators', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Access denied' }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id') || searchParams.get('creatorId');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.id || body.creatorId;
        }
        if (!id)
            return NextResponse.json({ success: false, error: 'Creator ID is required' }, { status: 400 });
        await queryDb('DELETE FROM creators WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
