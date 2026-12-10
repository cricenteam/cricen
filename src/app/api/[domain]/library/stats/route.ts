import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { verifyLibraryAccess } from 'src/lib/middleware/library_auth';
import { fetchLibraryCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
    try {
        const auth = await verifyLibraryAccess(request, context, 'view');
        if (!auth.allowed) {
            return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
        }
        const stats = await fetchLibraryCache(auth.website.id, 'stats', async () => {
            const res = await queryDb(`SELECT
         (SELECT COUNT(*)::int FROM website_books WHERE website_id = $1) AS total_titles,
         (SELECT COALESCE(SUM(total_copies), 0)::int FROM website_books WHERE website_id = $1) AS total_inventory_copies,
         (SELECT COALESCE(SUM(available_copies), 0)::int FROM website_books WHERE website_id = $1) AS total_available_copies,
         (SELECT COUNT(*)::int FROM website_books WHERE website_id = $1 AND available_copies = 0) AS out_of_stock_titles,
         (SELECT COUNT(*)::int FROM website_book_category WHERE website_id = $1) AS total_categories,
         (SELECT COUNT(*)::int FROM website_book_writers WHERE website_id = $1) AS total_writers,
         (SELECT COUNT(*)::int FROM website_book_publishers WHERE website_id = $1) AS total_publishers,
         (SELECT COUNT(*)::int FROM website_book_shelves WHERE website_id = $1) AS total_shelves,
         (SELECT COALESCE(SUM(capacity), 0)::int FROM website_book_shelves WHERE website_id = $1) AS total_shelf_capacity,
         (SELECT COUNT(*)::int FROM website_book_student_issues WHERE website_id = $1 AND status IN ('issued', 'overdue')) AS active_student_loans,
         (SELECT COUNT(*)::int FROM website_book_student_issues WHERE website_id = $1 AND (status = 'overdue' OR (status = 'issued' AND due_date < CURRENT_DATE))) AS overdue_student_loans,
         (SELECT COUNT(*)::int FROM website_book_teacher_issues WHERE website_id = $1 AND status IN ('issued', 'overdue')) AS active_teacher_loans,
         (SELECT COUNT(*)::int FROM website_book_teacher_issues WHERE website_id = $1 AND (status = 'overdue' OR (status = 'issued' AND due_date < CURRENT_DATE))) AS overdue_teacher_loans,
         (SELECT COUNT(*)::int FROM website_book_student_returns WHERE website_id = $1) AS student_return_logs,
         (SELECT COUNT(*)::int FROM website_book_teacher_returns WHERE website_id = $1) AS teacher_return_logs,
         (SELECT COALESCE(SUM(fine_amount), 0)::numeric FROM website_book_student_returns WHERE website_id = $1) AS student_fines_collected,
         (SELECT COALESCE(SUM(fine_amount), 0)::numeric FROM website_book_teacher_returns WHERE website_id = $1) AS teacher_fines_collected
      `, [auth.website.id]);
            const row = res.rows[0] || {};
            const borrowedCopies = Math.max(0, Number(row.total_inventory_copies || 0) - Number(row.total_available_copies || 0));
            return {
                ...row,
                borrowed_copies: borrowedCopies,
                total_books: row.total_titles ?? 0,
                total_copies: row.total_inventory_copies ?? 0,
                available_copies: row.total_available_copies ?? 0,
                student_overdue_issues: row.overdue_student_loans ?? 0,
                teacher_overdue_issues: row.overdue_teacher_loans ?? 0,
                active_student_issues: row.active_student_loans ?? 0,
                active_teacher_issues: row.active_teacher_loans ?? 0,
            };
        }, 60);
        return NextResponse.json({
            success: true,
            stats,
        });
    }
    catch (err: any) {
        console.error('Error fetching library stats:', err);
        return NextResponse.json({ success: false, error: err.message }, { status: 500 });
    }
}
