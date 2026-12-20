import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getStaffModuleActionPermissions, verifyStaffModuleAccess } from 'src/lib/middleware/staff';
import { getWebsiteAcademicConfig } from 'src/lib/modules/academicConfig';

const SUBJECT_MODULES = ['subjects', 'academic-subject', 'class-routine', 'routine'];
async function verifyStaffAccess(request: any, context: any, action: any = 'view') {
    return verifyStaffModuleAccess(request, context, SUBJECT_MODULES, action);
}

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'view');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const [result, academicConfig] = await Promise.all([
            queryDb(
                `SELECT s.id,
                        s.website_id,
                        s.name,
                        s.code,
                        s.type,
                        s.description,
                        s.created_at,
                        s.updated_at,
                        COALESCE((SELECT COUNT(*) FROM website_academic_subject was WHERE was.subject_id = s.id AND was.website_id = s.website_id), 0)::int AS assignment_count
                 FROM website_subjects s
                 WHERE s.website_id = $1
                 ORDER BY s.name ASC`,
                [auth.website.id]
            ),
            getWebsiteAcademicConfig(auth.website),
        ]);

        return NextResponse.json({
            success: true,
            academicConfig,
            permissions: getStaffModuleActionPermissions(auth, SUBJECT_MODULES),
            subjects: result.rows,
            payload: {
                subjects: result.rows,
            },
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'create');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const body = await request.json().catch(() => ({}));
        const { name, code, type = 'Theory', description = '' } = body;

        if (!name || !String(name).trim()) {
            return NextResponse.json({ success: false, error: 'Subject name is required.' }, { status: 400 });
        }

        const trimmedName = String(name).trim();
        const trimmedCode = code && String(code).trim()
            ? String(code).trim().toUpperCase()
            : trimmedName.substring(0, 4).toUpperCase() + '-' + Math.floor(100 + Math.random() * 900);
        const validTypes = ['Theory', 'Practical', 'Both', 'Optional'];
        const validType = validTypes.includes(type) ? type : 'Theory';

        const insertRes = await queryDb(
            `INSERT INTO website_subjects (website_id, name, code, type, description)
             VALUES ($1, $2, $3, $4, $5)
             RETURNING *, 0::int AS assignment_count`,
            [
                auth.website.id,
                trimmedName,
                trimmedCode,
                validType,
                description && String(description).trim() ? String(description).trim() : null,
            ]
        );

        return NextResponse.json({
            success: true,
            subject: insertRes.rows[0],
            message: 'Subject created successfully.',
        }, { status: 201 });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'A subject with this name or code already exists.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'edit');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const body = await request.json().catch(() => ({}));
        const { id, name, code, type, description } = body;

        if (!id) {
            return NextResponse.json({ success: false, error: 'Subject ID is required.' }, { status: 400 });
        }

        const validTypes = ['Theory', 'Practical', 'Both', 'Optional'];
        const resolvedType = type !== undefined && validTypes.includes(type) ? type : null;

        const updateRes = await queryDb(
            `UPDATE website_subjects
             SET name = COALESCE($1, name),
                 code = COALESCE($2, code),
                 type = COALESCE($3, type),
                 description = CASE WHEN $4::boolean THEN $5 ELSE description END,
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $6 AND website_id = $7
             RETURNING *`,
            [
                name !== undefined && String(name).trim() ? String(name).trim() : null,
                code !== undefined && String(code).trim() ? String(code).trim().toUpperCase() : null,
                resolvedType,
                description !== undefined,
                description !== undefined && String(description).trim() ? String(description).trim() : null,
                id,
                auth.website.id,
            ]
        );

        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });
        }

        const countRes = await queryDb(
            `SELECT COUNT(*)::int AS assignment_count FROM website_academic_subject WHERE subject_id = $1 AND website_id = $2`,
            [id, auth.website.id]
        );

        return NextResponse.json({
            success: true,
            subject: {
                ...updateRes.rows[0],
                assignment_count: countRes.rows[0]?.assignment_count ?? 0,
            },
            message: 'Subject updated successfully.',
        });
    } catch (error: any) {
        if (error.code === '23505') {
            return NextResponse.json({ success: false, error: 'Another subject already uses this name or code.' }, { status: 409 });
        }
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyStaffAccess(request, context, 'delete');
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }

        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Subject ID is required.' }, { status: 400 });
        }

        const delRes = await queryDb(
            `DELETE FROM website_subjects WHERE id = $1 AND website_id = $2 RETURNING id, name`,
            [id, auth.website.id]
        );
        if (delRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Subject not found.' }, { status: 404 });
        }

        return NextResponse.json({
            success: true,
            message: `Subject "${delRes.rows[0].name}" deleted successfully.`,
        });
    } catch (error: any) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }
}
