import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getTeacherActionPermissions, verifyTeacherStaffAccess } from 'src/lib/middleware/teacher-auth';
import {
    fetchTeacherQualificationsCache,
    invalidateTeacherQualificationsCache,
    invalidateTeachersCache,
} from 'src/lib/redis/redisClient';

const QUAL_MODULES = ['teacher-qualifications'];

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'view', QUAL_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const teacherId = searchParams.get('teacher_id');
        if (!teacherId) {
            return NextResponse.json({ success: false, error: 'teacher_id parameter is required.' }, { status: 400 });
        }

        const qualifications = await fetchTeacherQualificationsCache(website.id, teacherId, async () => {
            const res = await queryDb(
                `SELECT wtq.*, wt.name AS teacher_name
                 FROM website_teacher_qualifications wtq
                 JOIN website_teachers wt ON wt.id = wtq.teacher_id AND wt.website_id = wtq.website_id
                 WHERE wtq.website_id = $1 AND wtq.teacher_id = $2
                 ORDER BY wtq.passing_year DESC NULLS LAST, wtq.id DESC`,
                [website.id, teacherId]
            );
            return res.rows;
        });

        return NextResponse.json({
            success: true,
            qualifications,
            permissions: getTeacherActionPermissions(auth, QUAL_MODULES),
        });
    } catch (error: any) {
        console.error('Error fetching qualifications:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to fetch qualifications.' }, { status: 500 });
    }
}

export async function POST(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'create', QUAL_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const { teacher_id, degree, institute, board = null, passing_year = null, result = null, certificate_url = null, certificate_id = null } = body;
        if (!teacher_id) {
            return NextResponse.json({ success: false, error: 'teacher_id is required.' }, { status: 400 });
        }
        if (!degree || !String(degree).trim()) {
            return NextResponse.json({ success: false, error: 'Degree/Certificate title is required.' }, { status: 400 });
        }
        if (!institute || !String(institute).trim()) {
            return NextResponse.json({ success: false, error: 'Institute/University name is required.' }, { status: 400 });
        }
        const parsedYear = passing_year !== null && passing_year !== undefined && String(passing_year).trim() !== ''
            ? parseInt(String(passing_year), 10)
            : null;
        if (parsedYear !== null && (Number.isNaN(parsedYear) || parsedYear < 1940 || parsedYear > 2040)) {
            return NextResponse.json({ success: false, error: 'Passing year must be between 1940 and 2040.' }, { status: 400 });
        }

        const teacherCheck = await queryDb(`SELECT id FROM website_teachers WHERE id = $1 AND website_id = $2 LIMIT 1`, [teacher_id, website.id]);
        if (teacherCheck.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Teacher not found in this institution.' }, { status: 404 });
        }
        const insertRes = await queryDb(
            `INSERT INTO website_teacher_qualifications (
               website_id, teacher_id, degree, institute, board, passing_year, result, certificate_url, certificate_id
             ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
             RETURNING *`,
            [
                website.id,
                teacher_id,
                String(degree).trim(),
                String(institute).trim(),
                board?.trim() || null,
                parsedYear,
                result?.trim() || null,
                certificate_url?.trim() || null,
                certificate_id?.trim() || null,
            ]
        );
        await Promise.all([
            invalidateTeacherQualificationsCache(website.id, teacher_id),
            invalidateTeachersCache(website.id),
        ]);
        return NextResponse.json({
            success: true,
            qualification: insertRes.rows[0],
            message: 'Qualification added successfully.',
        }, { status: 201 });
    } catch (error: any) {
        console.error('Error adding qualification:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to add qualification.' }, { status: 500 });
    }
}

export async function PUT(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'edit', QUAL_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const body = await request.json().catch(() => ({}));
        const { id, degree, institute, board, passing_year, result, certificate_url, certificate_id } = body;
        if (!id) {
            return NextResponse.json({ success: false, error: 'Qualification ID is required.' }, { status: 400 });
        }
        const checkRes = await queryDb(`SELECT * FROM website_teacher_qualifications WHERE id = $1 AND website_id = $2 LIMIT 1`, [id, website.id]);
        if (checkRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Qualification record not found or access denied.' }, { status: 404 });
        }
        const currentQual = checkRes.rows[0];
        const finalBoard = board !== undefined ? (board?.trim() || null) : currentQual.board;
        const finalPassingYear = passing_year !== undefined
            ? (passing_year !== null && String(passing_year).trim() !== '' ? parseInt(String(passing_year), 10) : null)
            : currentQual.passing_year;
        if (finalPassingYear !== null && (Number.isNaN(finalPassingYear) || finalPassingYear < 1940 || finalPassingYear > 2040)) {
            return NextResponse.json({ success: false, error: 'Passing year must be between 1940 and 2040.' }, { status: 400 });
        }
        const finalResult = result !== undefined ? (result?.trim() || null) : currentQual.result;
        const updateRes = await queryDb(
            `UPDATE website_teacher_qualifications
             SET degree = COALESCE($1, degree),
                 institute = COALESCE($2, institute),
                 board = $3,
                 passing_year = $4,
                 result = $5,
                 certificate_url = COALESCE($6, certificate_url),
                 certificate_id = COALESCE($7, certificate_id),
                 updated_at = CURRENT_TIMESTAMP
             WHERE id = $8 AND website_id = $9
             RETURNING *`,
            [
                degree?.trim() || null,
                institute?.trim() || null,
                finalBoard,
                finalPassingYear,
                finalResult,
                certificate_url !== undefined ? (certificate_url?.trim() || null) : null,
                certificate_id !== undefined ? (certificate_id?.trim() || null) : null,
                id,
                website.id,
            ]
        );
        if (updateRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Qualification record not found or access denied.' }, { status: 404 });
        }
        await Promise.all([
            invalidateTeacherQualificationsCache(website.id, currentQual.teacher_id),
            invalidateTeachersCache(website.id),
        ]);
        return NextResponse.json({
            success: true,
            qualification: updateRes.rows[0],
            message: 'Qualification record updated successfully.',
        });
    } catch (error: any) {
        console.error('Error updating qualification:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to update qualification.' }, { status: 500 });
    }
}

export async function DELETE(request: any, context: any) {
    try {
        const auth = await verifyTeacherStaffAccess(request, context, 'delete', QUAL_MODULES);
        if (auth.error) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { website } = auth;
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Qualification ID parameter is required.' }, { status: 400 });
        }
        const delRes = await queryDb(
            `DELETE FROM website_teacher_qualifications WHERE id = $1 AND website_id = $2 RETURNING id, degree, teacher_id`,
            [id, website.id]
        );
        if (delRes.rows.length === 0) {
            return NextResponse.json({ success: false, error: 'Qualification record not found or already deleted.' }, { status: 404 });
        }
        await Promise.all([
            invalidateTeacherQualificationsCache(website.id, delRes.rows[0].teacher_id),
            invalidateTeachersCache(website.id),
        ]);
        return NextResponse.json({
            success: true,
            message: `Qualification "${delRes.rows[0].degree}" removed successfully.`,
        });
    } catch (error: any) {
        console.error('Error deleting qualification:', error);
        return NextResponse.json({ success: false, error: error.message || 'Failed to delete qualification.' }, { status: 500 });
    }
}
