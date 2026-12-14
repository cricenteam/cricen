import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, 'leads');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const res = await queryDb('SELECT * FROM leads ORDER BY id DESC').catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, table: 'leads', records: res.rows });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
const ALLOWED_LEAD_COLUMNS = new Set(['name', 'email', 'phone', 'company', 'source', 'status', 'notes']);

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'leads', 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_LEAD_COLUMNS.has(k));
        if (keys.length === 0) {
            return NextResponse.json({ success: false, error: 'No valid lead fields supplied.' }, { status: 400 });
        }
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const placeholders = keys.map((_: any, i: any) => '$' + (i + 1));
        const res = await queryDb(`INSERT INTO leads (${keys.map((k: string) => `"${k}"`).join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, 'leads', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const id = body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_LEAD_COLUMNS.has(k));
        if (keys.length === 0)
            return NextResponse.json({ success: true });
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const setClauses = keys.map((k: string, i: any) => `"${k}" = $${i + 1}`);
        values.push(id);
        const res = await queryDb(`UPDATE leads SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export const PATCH = PUT;
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'leads', 'delete');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.id;
        }
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        await queryDb('DELETE FROM leads WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
