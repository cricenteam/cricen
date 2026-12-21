import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminPaymentAccess } from 'src/lib/database/paymentGateways';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-supplier', 'view');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const websiteId = auth.website.id;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || 'all').trim();

    const conds: string[] = ['s.website_id = $1'];
    const params: any[] = [websiteId];
    let idx = 2;

    if (status === 'active') conds.push('s.is_active = TRUE');
    else if (status === 'inactive') conds.push('s.is_active = FALSE');

    if (search) {
      conds.push(`(s.name ILIKE $${idx} OR COALESCE(s.company_name, '') ILIKE $${idx} OR COALESCE(s.phone, '') ILIKE $${idx} OR COALESCE(s.email, '') ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }

    const res = await queryDb(
      `SELECT s.*,
              COUNT(e.id)::int AS expense_count,
              COALESCE(SUM(e.total_amount), 0)::numeric(14,2) AS total_billed,
              COALESCE(SUM(e.paid_amount), 0)::numeric(14,2) AS total_paid,
              COALESCE(SUM(GREATEST(0, e.total_amount - e.paid_amount)), 0)::numeric(14,2) AS total_due
       FROM website_inventory_suppliers s
       LEFT JOIN website_purchase_expenses e ON e.supplier_id = s.id AND e.website_id = s.website_id
       WHERE ${conds.join(' AND ')}
       GROUP BY s.id
       ORDER BY s.name ASC, s.id DESC`,
      params
    );

    const suppliers = res.rows;
    const totalBilled = suppliers.reduce((sum: number, s: any) => sum + Number(s.total_billed || 0), 0);
    const totalDue = suppliers.reduce((sum: number, s: any) => sum + Number(s.total_due || 0), 0);

    return NextResponse.json({
      success: true,
      suppliers,
      summary: {
        totalSuppliers: suppliers.length,
        activeSuppliers: suppliers.filter((s: any) => s.is_active).length,
        totalBilled: Number(totalBilled.toFixed(2)),
        totalDue: Number(totalDue.toFixed(2)),
      },
      websiteCurrency: auth.website.currency || 'BDT',
    });
  } catch (error: any) {
    console.error('GET /api/admin-panel/inventory/suppliers error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-supplier', 'create');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const body = await request.json().catch(() => ({}));
    const name = String(body.name || '').trim();
    if (!name) {
      return NextResponse.json({ success: false, error: 'Supplier name is required.' }, { status: 400 });
    }
    const adminId = auth.adminSession?.admin_id || auth.adminSession?.id || auth.actor?.id || null;

    const ins = await queryDb(
      `INSERT INTO website_inventory_suppliers (
         website_id, name, company_name, phone, email, address, category, tax_id, notes, is_active, created_by_admin_id
       ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
       RETURNING *`,
      [
        auth.website.id,
        name,
        body.company_name ? String(body.company_name).trim() : null,
        body.phone ? String(body.phone).trim() : null,
        body.email ? String(body.email).trim() : null,
        body.address ? String(body.address).trim() : null,
        body.category ? String(body.category).trim() : 'general',
        body.tax_id ? String(body.tax_id).trim() : null,
        body.notes ? String(body.notes).trim() : null,
        body.is_active !== undefined ? Boolean(body.is_active) : true,
        adminId,
      ]
    );
    return NextResponse.json({ success: true, message: 'Supplier created.', supplier: ins.rows[0] }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/admin-panel/inventory/suppliers error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-supplier', 'edit');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Supplier ID is required.' }, { status: 400 });
    }

    const upd = await queryDb(
      `UPDATE website_inventory_suppliers
       SET name = COALESCE(NULLIF($1, ''), name),
           company_name = COALESCE($2, company_name),
           phone = COALESCE($3, phone),
           email = COALESCE($4, email),
           address = COALESCE($5, address),
           category = COALESCE($6, category),
           tax_id = COALESCE($7, tax_id),
           notes = COALESCE($8, notes),
           is_active = COALESCE($9, is_active),
           updated_at = NOW()
       WHERE id = $10 AND website_id = $11
       RETURNING *`,
      [
        body.name?.trim() || '',
        body.company_name !== undefined ? body.company_name : null,
        body.phone !== undefined ? body.phone : null,
        body.email !== undefined ? body.email : null,
        body.address !== undefined ? body.address : null,
        body.category !== undefined ? body.category : null,
        body.tax_id !== undefined ? body.tax_id : null,
        body.notes !== undefined ? body.notes : null,
        body.is_active !== undefined ? Boolean(body.is_active) : null,
        id,
        auth.website.id,
      ]
    );
    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Supplier not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Supplier updated.', supplier: upd.rows[0] });
  } catch (error: any) {
    console.error('PUT /api/admin-panel/inventory/suppliers error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyAdminPaymentAccess(request, context, 'inventory-supplier', 'delete');
    if (!auth.allowed) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status || 401 });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id') || 0);
    if (!id) {
      return NextResponse.json({ success: false, error: 'Supplier ID is required.' }, { status: 400 });
    }
    const del = await queryDb(
      `DELETE FROM website_inventory_suppliers WHERE id = $1 AND website_id = $2 RETURNING id`,
      [id, auth.website.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Supplier not found.' }, { status: 404 });
    }
    return NextResponse.json({ success: true, message: 'Supplier removed.' });
  } catch (error: any) {
    console.error('DELETE /api/admin-panel/inventory/suppliers error:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 400 });
  }
}
