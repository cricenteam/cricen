import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { hasModulePermission } from 'src/lib/middleware/developer';
export async function GET(request: any) {
    try {
        const auth = await hasModulePermission(request, 'contacts');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (id) {
            const singleRes = await queryDb(`
        SELECT 
          c.id,
          c.name,
          c.email,
          c.phone,
          c.institution,
          c.subject,
          c.message,
          c.status,
          c.admin_notes AS reply,
          c.admin_notes,
          c.assigned_developer_id,
          c.assigned_developer_id AS replied_by_developer_id,
          c.created_at,
          c.updated_at,
          d.name AS replied_by_name,
          d.email AS replied_by_email,
          'developer' AS replied_by_role
        FROM contacts c
        LEFT JOIN developers d ON c.assigned_developer_id = d.id
        WHERE c.id = $1
        LIMIT 1
      `, [id]);
            if (singleRes.rows.length === 0) {
                return NextResponse.json({ success: false, error: 'Contact inquiry not found' }, { status: 404 });
            }
            return NextResponse.json({
                success: true,
                contact: singleRes.rows[0],
                record: singleRes.rows[0],
                currentUserRole: auth.user?.role || auth.staff?.role || 'developer'
            });
        }
        const res = await queryDb(`
      SELECT 
        c.id,
        c.name,
        c.email,
        c.phone,
        c.institution,
        c.subject,
        c.message,
        c.status,
        c.admin_notes AS reply,
        c.admin_notes,
        c.assigned_developer_id,
        c.assigned_developer_id AS replied_by_developer_id,
        c.created_at,
        c.updated_at,
        d.name AS replied_by_name,
        d.email AS replied_by_email,
        'developer' AS replied_by_role
      FROM contacts c
      LEFT JOIN developers d ON c.assigned_developer_id = d.id
      ORDER BY c.id DESC
    `).catch(() => ({ rows: [] }));
        return NextResponse.json({
            success: true,
            table: 'contacts',
            records: res.rows,
            currentUserRole: auth.user?.role || auth.staff?.role || 'developer'
        });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
export async function POST() {
    return NextResponse.json({ success: false, error: 'Manual contact creation is disabled. Contacts can only be submitted via the public contact page.' }, { status: 405 });
}
export async function PUT(request: any) {
    try {
        const auth = await hasModulePermission(request, 'contacts', 'edit');
        if (!auth.success) {
            return NextResponse.json({ success: false, error: auth.message || 'Unauthorized' }, { status: auth.status || 401 });
        }
        const body = await request.json();
        const id = body.id || body.data?.id;
        if (!id)
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        const data = body.data || body;
        const name = data.name?.trim();
        const email = data.email?.trim();
        const subject = data.subject?.trim();
        const message = data.message?.trim();
        const rawStatus = data.status;
        let cleanStatus = rawStatus ? String(rawStatus).toLowerCase() : null;
        if (cleanStatus === 'replied' || cleanStatus === 'resolved')
            cleanStatus = 'replied';
        else if (cleanStatus === 'read')
            cleanStatus = 'read';
        else if (cleanStatus === 'in_progress')
            cleanStatus = 'in_progress';
        else if (cleanStatus === 'closed')
            cleanStatus = 'closed';
        else if (cleanStatus)
            cleanStatus = 'new';
        const reply = data.reply !== undefined ? data.reply : data.admin_notes || data.admin_reply;
        const assignedDevId = data.assigned_developer_id !== undefined ? data.assigned_developer_id : (data.replied_by_developer_id || null);
        const res = await queryDb(`UPDATE contacts 
       SET name = COALESCE($1, name),
           email = COALESCE($2, email),
           subject = COALESCE($3, subject),
           message = COALESCE($4, message),
           status = COALESCE($5, status),
           admin_notes = COALESCE($6, admin_notes),
           assigned_developer_id = COALESCE($7, assigned_developer_id),
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $8
       RETURNING *, admin_notes AS reply`, [name || null, email || null, subject || null, message || null, cleanStatus, reply || null, assignedDevId, id]);
        return NextResponse.json({ success: true, record: res.rows[0] });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 400 });
    }
}
export const PATCH = PUT;
export async function DELETE(request: any) {
    try {
        const auth = await hasModulePermission(request, 'contacts', 'delete');
        if (!auth.success) {
            return NextResponse.json({
                success: false,
                error: auth.message || 'Access denied: Permission contacts required to delete contact inquiries.'
            }, { status: auth.status || 403 });
        }
        const { searchParams } = new URL(request.url);
        let id = searchParams.get('id');
        if (!id) {
            const body = await request.json().catch(() => ({}));
            id = body.id;
        }
        if (!id) {
            return NextResponse.json({ success: false, error: 'ID is required' }, { status: 400 });
        }
        const deleteRes = await queryDb('DELETE FROM contacts WHERE id = $1 RETURNING id', [id]);
        if (deleteRes.rowCount === 0) {
            return NextResponse.json({ success: false, error: 'Contact inquiry not found.' }, { status: 404 });
        }
        return NextResponse.json({ success: true, message: 'Contact inquiry deleted successfully.' });
    }
    catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
