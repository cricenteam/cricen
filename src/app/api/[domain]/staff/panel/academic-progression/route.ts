import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/creator';
import { getStaffSession } from 'src/lib/middleware/staff';
async function verifyStaffAccess(request: any, context: any) {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
        return { error: 'Educational institution portal not found.', status: 404 };
    }
    const staffSession = await getStaffSession(request);
    if (!staffSession) {
        return { error: 'Unauthorized: Staff access required.', status: 401 };
    }
    const staffWebsiteId = staffSession?.website_id ||
        staffSession?.websiteId ||
        staffSession?.staff?.websiteId ||
        staffSession?.staff?.website_id;
    if (staffWebsiteId && String(staffWebsiteId) !== String(website.id)) {
        return { error: 'Forbidden: Cross-tenant access denied.', status: 403 };
    }
    return { website, staffSession };
}
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const websiteId = auth.website.id;
        const promotionsRes = await queryDb(`SELECT p.*, COALESCE(i.name, i.data->>'name') as student_name
       FROM website_student_promotions p
       JOIN website_students s ON s.id = p.student_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE p.website_id = $1
       ORDER BY p.created_at DESC
       LIMIT 50`, [websiteId]);
        const alumniRes = await queryDb(`SELECT * FROM website_alumni_records WHERE website_id = $1 ORDER BY graduation_year DESC, name ASC`, [websiteId]);
        return NextResponse.json({
            success: true,
            promotions: promotionsRes.rows || [],
            alumni: alumniRes.rows || [],
        });
    }
    catch (error: any) {
        console.error('Error in academic-progression GET:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const body = await request.json();
        const { action } = body;
        const websiteId = auth.website.id;
        if (action === 'record_promotion') {
            const { student_id, to_class_id, to_section_id, new_roll, previous_roll, remarks } = body;
            if (!student_id) {
                return NextResponse.json({ success: false, error: 'Student ID required' }, { status: 400 });
            }
            const res = await queryDb(`INSERT INTO website_student_promotions (website_id, student_id, to_class_id, to_section_id, new_roll, previous_roll, remarks)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         RETURNING *`, [websiteId, student_id, to_class_id || null, to_section_id || null, new_roll || null, previous_roll || null, remarks || null]);
            return NextResponse.json({ success: true, message: 'Student promotion logged', promotion: res.rows[0] });
        }
        if (action === 'add_alumni') {
            const { name, graduation_year, passing_class, email, phone, current_profession, company_name } = body;
            if (!name || !graduation_year) {
                return NextResponse.json({ success: false, error: 'Name and graduation year required' }, { status: 400 });
            }
            const res = await queryDb(`INSERT INTO website_alumni_records (website_id, name, graduation_year, passing_class, email, phone, current_profession, company_name)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING *`, [websiteId, name.trim(), parseInt(graduation_year, 10), passing_class || null, email || null, phone || null, current_profession || null, company_name || null]);
            return NextResponse.json({ success: true, message: 'Alumni profile saved', alumni: res.rows[0] });
        }
        return NextResponse.json({ success: false, error: 'Invalid action specified' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in academic-progression POST:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context);
        if (auth.error)
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        const { searchParams } = new URL(request.url);
        const alumniId = searchParams.get('alumni_id');
        const websiteId = auth.website.id;
        if (alumniId) {
            await queryDb(`DELETE FROM website_alumni_records WHERE id = $1 AND website_id = $2`, [alumniId, websiteId]);
            return NextResponse.json({ success: true, message: 'Alumni record removed' });
        }
        return NextResponse.json({ success: false, error: 'Target ID not provided' }, { status: 400 });
    }
    catch (error: any) {
        console.error('Error in academic-progression DELETE:', error);
        return NextResponse.json({ success: false, error: error.message || 'Internal server error' }, { status: 500 });
    }
}
