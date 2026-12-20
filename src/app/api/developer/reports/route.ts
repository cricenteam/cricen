import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, 'reports');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const res = await queryDb('SELECT * FROM reports ORDER BY id DESC').catch(() => ({ rows: [] }));
        return NextResponse.json({ success: true, table: 'reports', records: res.rows });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
const ALLOWED_REPORT_COLUMNS = new Set([
    'reporter_name',
    'reporter_email',
    'subject',
    'description',
    'category',
    'priority',
    'status',
    'admin_response',
]);

export async function POST(request: any) {
    try {
        const auth = await hasModulePermission(request, 'reports', 'create');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_REPORT_COLUMNS.has(k));
        if (keys.length === 0) {
            return NextResponse.json({ success: false, error: 'No valid report fields supplied.' }, { status: 400 });
        }
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const placeholders = keys.map((_: any, i: any) => '$' + (i + 1));
        const res = await queryDb(`INSERT INTO reports (${keys.map((k: string) => `"${k}"`).join(', ')}) VALUES (${placeholders.join(', ')}) RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, 'reports', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message }, { status: auth.status });
        }
        const body = await request.json();
        const id = body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        const data = body.data || body;
        const keys = Object.keys(data).filter((k: string) => ALLOWED_REPORT_COLUMNS.has(k));
        if (keys.length === 0)
            return NextResponse.json({ success: true });
        const values = keys.map((k: string) => (typeof data[k] === 'object' && data[k] !== null ? JSON.stringify(data[k]) : data[k]));
        const setClauses = keys.map((k: string, i: any) => `"${k}" = $${i + 1}`);
        values.push(id);
        const res = await queryDb(`UPDATE reports SET ${setClauses.join(', ')}, updated_at = CURRENT_TIMESTAMP WHERE id = $${values.length} RETURNING *`, values);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export const PATCH = PUT;
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'reports', 'delete');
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
        await queryDb('DELETE FROM reports WHERE id = $1', [id]);
        return NextResponse.json({ success: true });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
