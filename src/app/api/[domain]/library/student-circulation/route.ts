import { NextResponse } from 'next/server';
import { pool, queryDb } from 'src/lib/database/db';
import { verifyLibraryAccess } from 'src/lib/middleware/library_auth';
export async function GET(request: any, context: any) {
    try {
        const auth = await verifyLibraryAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const search = searchParams.get('search') || '';
        const status = searchParams.get('status') || 'all';
        const studentId = searchParams.get('student_id');
        const bookId = searchParams.get('book_id');
        const limit = parseInt(searchParams.get('limit') || '100', 10);
        const offset = parseInt(searchParams.get('offset') || '0', 10);
        let queryText = `
      SELECT i.*,
             b.title AS book_title,
             b.isbn AS book_isbn,
             b.call_number AS book_call_number,
             b.shelf_location AS book_shelf,
             s.registration_no,
             s.registration_no AS student_reg,
             s.roll_no,
             s.roll_no AS student_roll,
             COALESCE(si.name, si.data->>'name') AS student_name,
             COALESCE(si.number, si.phone, si.data->>'number') AS student_phone,
             COALESCE(si.email, si.data->>'email') AS student_email,
             c.name AS class_name,
             sec.name AS section_name,
             ret.id AS return_id,
             ret.return_date AS actual_return_date,
             ret.fine_amount,
             ret.fine_status,
             ret.condition_note,
             ret.received_by_name,
             ret.received_by_type,
             CASE
               WHEN i.status = 'issued' AND i.due_date < CURRENT_DATE THEN 'overdue'
               ELSE i.status
             END AS computed_status,
             CASE
               WHEN i.status = 'issued' AND i.due_date < CURRENT_DATE THEN (CURRENT_DATE - i.due_date)::int
               ELSE 0
             END AS days_overdue,
             CASE
               WHEN i.status = 'issued' AND i.due_date >= CURRENT_DATE THEN (i.due_date - CURRENT_DATE)::int
               ELSE 0
             END AS days_remaining
      FROM website_book_student_issues i
      JOIN website_books b ON b.id = i.book_id AND b.website_id = i.website_id
      JOIN website_students s ON s.id = i.student_id AND s.website_id = i.website_id
      LEFT JOIN website_student_info si ON si.student_id = s.id AND si.website_id = s.website_id
      LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
      LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
      LEFT JOIN website_book_student_returns ret ON ret.issue_id = i.id AND ret.website_id = i.website_id
      WHERE i.website_id = $1
    `;
        const params = [auth.website.id];
            if (search) {
                params.push(`%${search}%`);
                queryText += ` AND (b.title ILIKE $${params.length} OR b.isbn ILIKE $${params.length} OR s.registration_no ILIKE $${params.length} OR s.roll_no ILIKE $${params.length} OR COALESCE(si.name, si.data->>'name') ILIKE $${params.length})`;
            }
        if (studentId) {
            params.push(studentId);
            queryText += ` AND i.student_id = $${params.length}`;
        }
        if (bookId) {
            params.push(bookId);
            queryText += ` AND i.book_id = $${params.length}`;
        }
        if (status === 'issued') {
            queryText += ` AND i.status = 'issued' AND i.due_date >= CURRENT_DATE`;
        }
        else if (status === 'overdue') {
            queryText += ` AND (i.status = 'overdue' OR (i.status = 'issued' AND i.due_date < CURRENT_DATE))`;
        }
        else if (status === 'returned') {
            queryText += ` AND i.status = 'returned'`;
        }
        queryText += ` ORDER BY i.created_at DESC LIMIT $${params.length + 1} OFFSET $${params.length + 2}`;
        params.push(limit, offset);
        const result = await queryDb(queryText, params);
        const countsRes = await queryDb(`SELECT
         COUNT(i.id)::int AS total_issues,
         COALESCE(SUM(CASE WHEN i.status = 'issued' AND i.due_date >= CURRENT_DATE THEN 1 ELSE 0 END), 0)::int AS active_issues,
         COALESCE(SUM(CASE WHEN (i.status = 'overdue' OR (i.status = 'issued' AND i.due_date < CURRENT_DATE)) THEN 1 ELSE 0 END), 0)::int AS overdue_issues,
         COALESCE(SUM(CASE WHEN i.status = 'returned' THEN 1 ELSE 0 END), 0)::int AS returned_count
       FROM website_book_student_issues i
       WHERE i.website_id = $1`, [auth.website.id]);
        const m = countsRes.rows[0] || {};
        return NextResponse.json({
            success: true,
            issues: result.rows,
            metrics: {
                ...m,
                active_issued: m.active_issues ?? 0,
                overdue: m.overdue_issues ?? 0,
                returned: m.returned_count ?? 0,
            }
        });
    }
    catch (err: any) {
        console.error('Error fetching student circulation:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
export async function POST(request: any, context: any) {
    const client = await pool.connect();
    try {
        const body = await request.json();
        const action = body.action || 'issue';
        const requiredPerm = action === 'issue' ? 'create' : 'edit';
        const auth = await verifyLibraryAccess(request, context, requiredPerm);
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        await client.query('BEGIN');
        if (action === 'issue') {
            const { book_id, student_id, due_date, remarks } = body;
            if (!book_id || !student_id || !due_date) {
                await client.query('ROLLBACK');
                return NextResponse.json({
                    success: false,
                    error: 'Book ID, Student ID, and Due Date are required to issue a book.'
                }, { status: 400 });
            }
            const bookRes = await client.query(`SELECT id, title, total_copies, available_copies, is_available
         FROM website_books
         WHERE id = $1 AND website_id = $2
         FOR UPDATE`, [book_id, auth.website.id]);
            if (bookRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Book not found.' }, { status: 404 });
            }
            const book = bookRes.rows[0];
            if (book.available_copies <= 0 || !book.is_available) {
                await client.query('ROLLBACK');
                return NextResponse.json({
                    success: false,
                    error: `Book "${book.title}" is currently out of stock or unavailable for circulation.`
                }, { status: 400 });
            }
            const stuRes = await client.query(`SELECT s.id, s.registration_no, COALESCE(si.name, si.data->>'name') AS name
         FROM website_students s
         LEFT JOIN website_student_info si ON si.student_id = s.id AND si.website_id = s.website_id
         WHERE s.id = $1 AND s.website_id = $2`, [student_id, auth.website.id]);
            if (stuRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Student record not found.' }, { status: 404 });
            }
            const dupIssue = await client.query(`SELECT id FROM website_book_student_issues
         WHERE website_id = $1 AND book_id = $2 AND student_id = $3 AND status IN ('issued', 'overdue')
         LIMIT 1`, [auth.website.id, book_id, student_id]);
            if (dupIssue.rows.length > 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({
                    success: false,
                    error: 'This student already has an active unreturned copy of this book.'
                }, { status: 409 });
            }
            const issueRes = await client.query(`INSERT INTO website_book_student_issues (
           website_id, book_id, student_id,
           issued_by_type, issued_by_id, issued_by_name,
           issue_date, due_date, status, remarks
         )
         VALUES ($1, $2, $3, $4, $5, $6, CURRENT_DATE, $7, 'issued', $8)
         RETURNING *`, [
                auth.website.id,
                book_id,
                student_id,
                auth.actor.type,
                auth.actor.id,
                auth.actor.name,
                due_date,
                remarks ? remarks.trim() : null
            ]);
            const newAvail = book.available_copies - 1;
            const newIsAvailable = newAvail > 0 ? book.is_available : false;
            await client.query(`UPDATE website_books
         SET available_copies = $1,
             is_available = $2,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $3`, [newAvail, newIsAvailable, book_id]);
            await client.query('COMMIT');
            return NextResponse.json({
                success: true,
                issue: issueRes.rows[0],
                updated_stock: { available_copies: newAvail, is_available: newIsAvailable }
            }, { status: 201 });
        }
        if (action === 'return') {
            const { issue_id, fine_amount = 0, fine_status = 'none', condition_note } = body;
            if (!issue_id) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Issue ID is required for return.' }, { status: 400 });
            }
            const issueRes = await client.query(`SELECT * FROM website_book_student_issues
         WHERE id = $1 AND website_id = $2
         FOR UPDATE`, [issue_id, auth.website.id]);
            if (issueRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Issue record not found.' }, { status: 404 });
            }
            const issue = issueRes.rows[0];
            if (issue.status === 'returned') {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'This book has already been marked as returned.' }, { status: 400 });
            }
            const bookRes = await client.query(`SELECT id, total_copies, available_copies, is_available
         FROM website_books
         WHERE id = $1 AND website_id = $2
         FOR UPDATE`, [issue.book_id, auth.website.id]);
            if (bookRes.rows.length === 0) {
                await client.query('ROLLBACK');
                return NextResponse.json({ success: false, error: 'Referenced book not found.' }, { status: 404 });
            }
            const book = bookRes.rows[0];
            const returnRes = await client.query(`INSERT INTO website_book_student_returns (
           website_id, issue_id, book_id, student_id,
           received_by_type, received_by_id, received_by_name,
           return_date, fine_amount, fine_status, condition_note
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_DATE, $8, $9, $10)
         RETURNING *`, [
                auth.website.id,
                issue.id,
                issue.book_id,
                issue.student_id,
                auth.actor.type,
                auth.actor.id,
                auth.actor.name,
                parseFloat(fine_amount) || 0.00,
                fine_status || 'none',
                condition_note ? condition_note.trim() : null
            ]);
            await client.query(`UPDATE website_book_student_issues
         SET status = 'returned',
             return_date = CURRENT_DATE,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1`, [issue.id]);
            const restoredAvail = Math.min(book.total_copies, book.available_copies + 1);
            await client.query(`UPDATE website_books
         SET available_copies = $1,
             is_available = TRUE,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $2`, [restoredAvail, book.id]);
            await client.query('COMMIT');
            return NextResponse.json({
                success: true,
                return_record: returnRes.rows[0],
                updated_stock: { available_copies: restoredAvail, is_available: true }
            });
        }
        await client.query('ROLLBACK');
        return NextResponse.json({ success: false, error: `Invalid action: ${action}` }, { status: 400 });
    }
    catch (err: any) {
        await client.query('ROLLBACK');
        console.error('Error processing student circulation:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
    finally {
        client.release();
    }
}
export async function DELETE(request: any, context: any) {
    const client = await pool.connect();
    try {
        const auth = await verifyLibraryAccess(request, context, 'delete');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const { searchParams } = new URL(request.url);
        const id = searchParams.get('id');
        if (!id) {
            return NextResponse.json({ success: false, error: 'Issue ID is required.' }, { status: 400 });
        }
        await client.query('BEGIN');
        const issueRes = await client.query(`SELECT * FROM website_book_student_issues WHERE id = $1 AND website_id = $2 FOR UPDATE`, [id, auth.website.id]);
        if (issueRes.rows.length === 0) {
            await client.query('ROLLBACK');
            return NextResponse.json({ success: false, error: 'Issue record not found.' }, { status: 404 });
        }
        const issue = issueRes.rows[0];
        if (issue.status === 'issued' || issue.status === 'overdue') {
            await client.query(`UPDATE website_books
         SET available_copies = LEAST(total_copies, available_copies + 1),
             is_available = TRUE,
             updated_at = CURRENT_TIMESTAMP
         WHERE id = $1 AND website_id = $2`, [issue.book_id, auth.website.id]);
        }
        await client.query(`DELETE FROM website_book_student_issues WHERE id = $1 AND website_id = $2`, [id, auth.website.id]);
        await client.query('COMMIT');
        return NextResponse.json({ success: true, message: 'Issue record deleted successfully.' });
    }
    catch (err: any) {
        await client.query('ROLLBACK');
        console.error('Error deleting issue record:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
    finally {
        client.release();
    }
}
