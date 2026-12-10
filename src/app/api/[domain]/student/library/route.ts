import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest, hasTenantModuleAllowance } from 'src/lib/middleware/websiteResolver';
import { getStudentSession } from 'src/lib/middleware/students';
import { fetchLibraryCache } from 'src/lib/redis/redisClient';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }

    if (website.is_available_student_panel === false) {
      return NextResponse.json({ success: false, error: 'Student panel is disabled for this institution package.' }, { status: 403 });
    }

    const session = await getStudentSession(request);
    if (!session || !session.isActive || !session.isVerified) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Verified student session required.' }, { status: 401 });
    }
    if (session.website_id && String(session.website_id) !== String(website.id)) {
      return NextResponse.json({ success: false, error: 'Forbidden: Cross-tenant access denied.' }, { status: 403 });
    }

    const hasLibrary = await hasTenantModuleAllowance(website, 'library');
    if (!hasLibrary) {
      return NextResponse.json({
        success: false,
        error: 'The Library module is not active for this institution.',
      }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const categoryId = searchParams.get('category_id') || '';

    const payload = await fetchLibraryCache(
      website.id,
      `portal:student:${session.id}:${categoryId}:${search}`,
      async () => {
        const issuesRes = await queryDb(
          `SELECT i.*,
                  b.title AS book_title,
                  b.isbn AS book_isbn,
                  b.call_number AS book_call_number,
                  COALESCE(sh.shelf_name, b.shelf_location) AS book_shelf,
                  c.name AS category_name,
                  w.name AS writer_name,
                  ret.return_date AS actual_return_date,
                  ret.fine_amount,
                  ret.fine_status,
                  ret.condition_note,
                  CASE
                    WHEN i.status = 'issued' AND i.due_date < CURRENT_DATE THEN 'overdue'
                    ELSE i.status
                  END AS computed_status,
                  CASE
                    WHEN i.status = 'issued' AND i.due_date < CURRENT_DATE THEN (CURRENT_DATE - i.due_date)::int
                    ELSE 0
                  END AS days_overdue
           FROM website_book_student_issues i
           JOIN website_books b ON b.id = i.book_id AND b.website_id = i.website_id
           LEFT JOIN website_book_category c ON c.id = b.category_id AND c.website_id = b.website_id
           LEFT JOIN website_book_writers w ON w.id = b.writer_id AND w.website_id = b.website_id
           LEFT JOIN website_book_shelves sh ON (sh.id = b.shelf_id OR (b.shelf_id IS NULL AND b.shelf_location = sh.shelf_name)) AND sh.website_id = b.website_id
           LEFT JOIN website_book_student_returns ret ON ret.issue_id = i.id AND ret.website_id = i.website_id
           WHERE i.website_id = $1 AND i.student_id = $2
           ORDER BY i.created_at DESC`,
          [website.id, session.id]
        );

        const bookParams: any[] = [website.id];
        let catalogSql = `
          SELECT b.id, b.title, b.isbn, b.edition, b.call_number,
                 COALESCE(sh.shelf_name, b.shelf_location) AS shelf_name,
                 sh.floor AS shelf_floor, sh.room AS shelf_room, sh.section AS shelf_section,
                 b.total_copies, b.available_copies, b.is_available, b.description,
                 c.name AS category_name, w.name AS writer_name, p.name AS publisher_name
          FROM website_books b
          LEFT JOIN website_book_category c ON c.id = b.category_id AND c.website_id = b.website_id
          LEFT JOIN website_book_writers w ON w.id = b.writer_id AND w.website_id = b.website_id
          LEFT JOIN website_book_publishers p ON p.id = b.publisher_id AND p.website_id = b.website_id
          LEFT JOIN website_book_shelves sh ON (sh.id = b.shelf_id OR (b.shelf_id IS NULL AND b.shelf_location = sh.shelf_name)) AND sh.website_id = b.website_id
          WHERE b.website_id = $1
        `;
        if (categoryId) {
          bookParams.push(categoryId);
          catalogSql += ` AND b.category_id = $${bookParams.length}`;
        }
        if (search) {
          bookParams.push(`%${search}%`);
          catalogSql += ` AND (b.title ILIKE $${bookParams.length} OR b.isbn ILIKE $${bookParams.length} OR b.call_number ILIKE $${bookParams.length} OR w.name ILIKE $${bookParams.length})`;
        }
        catalogSql += ` ORDER BY b.title ASC LIMIT 120`;

        const [catalogRes, categoriesRes] = await Promise.all([
          queryDb(catalogSql, bookParams),
          queryDb(
            `SELECT id, name FROM website_book_category WHERE website_id = $1 AND is_active = TRUE ORDER BY name ASC`,
            [website.id]
          ),
        ]);

        const issues = issuesRes.rows;
        const stats = {
          active_loans: issues.filter((r: any) => r.status === 'issued' || r.status === 'overdue').length,
          overdue_loans: issues.filter((r: any) => r.computed_status === 'overdue').length,
          returned_count: issues.filter((r: any) => r.status === 'returned').length,
          pending_fines: issues
            .filter((r: any) => r.fine_status === 'pending')
            .reduce((sum: number, r: any) => sum + parseFloat(r.fine_amount || 0), 0),
        };

        return {
          success: true,
          student: {
            id: session.id,
            name: session.name,
            registration_no: session.registration_no,
            card_number: session.registration_no ? `LIB-${session.registration_no}` : null,
          },
          stats,
          issues,
          books: catalogRes.rows,
          categories: categoriesRes.rows,
        };
      },
      30
    );

    return NextResponse.json(payload);
  } catch (error: any) {
    console.error('Error in GET /student/library:', error);
    return NextResponse.json({ success: false, error: 'Failed to load student library records.' }, { status: 500 });
  }
}
