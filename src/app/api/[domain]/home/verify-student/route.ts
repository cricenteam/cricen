import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkRateLimit } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

const VerifyQuerySchema = z.object({
  reg: z.string().trim().min(2, 'Registration or Student ID is required.').max(120),
});

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Educational institution portal not found.' }, { status: 404 });
    }

    const ip =
      String(request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown')
        .split(',')[0]
        .trim() || 'unknown';
    const rl = await checkRateLimit(`website:${website.id}:verify:stu:${ip}`, 25, 300);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many verification requests. Please wait a few minutes.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = VerifyQuerySchema.safeParse({ reg: searchParams.get('reg') || searchParams.get('q') || '' });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid registration query.' }, { status: 400 });
    }
    const q = parsed.data.reg;

    const res = await queryDb(
      `SELECT s.id,
              s.registration_no AS registration_number,
              s.roll_no,
              s.status,
              i.student_unique_id,
              COALESCE(i.name, i.data->>'name', 'Student') AS name,
              c.name AS class_name,
              sec.name AS section_name,
              ses.name AS session_name,
              sem.name AS semester_name,
              (SELECT p.image_url FROM website_student_pictures p WHERE p.student_id = s.id AND p.is_primary = TRUE ORDER BY p.id DESC LIMIT 1) AS image
       FROM website_students s
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = s.class_id AND c.website_id = s.website_id
       LEFT JOIN website_sections sec ON sec.id = s.section_id AND sec.website_id = s.website_id
       LEFT JOIN website_sessions ses ON ses.id = s.session_id AND ses.website_id = s.website_id
       LEFT JOIN website_semesters sem ON sem.id = s.semester_id AND sem.website_id = s.website_id
       WHERE s.website_id = $1
         AND (
           LOWER(COALESCE(s.registration_no, '')) = LOWER($2)
           OR LOWER(COALESCE(i.student_unique_id, '')) = LOWER($2)
         )
       LIMIT 1`,
      [website.id, q]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'No verified student record found.' }, { status: 404 });
    }

    const row = res.rows[0];
    const student = {
      id: row.id,
      name: row.name,
      registration_number: row.registration_number || row.student_unique_id || q,
      student_unique_id: row.student_unique_id || null,
      roll_no: row.roll_no || null,
      class_name: row.class_name || null,
      section_name: row.section_name || null,
      session_name: row.session_name || null,
      semester_name: row.semester_name || null,
      status: row.status || 'active',
      image: row.image ? sanitizeSafeUrl(String(row.image), '', { allowDataImage: true }) : null,
    };

    return NextResponse.json({
      success: true,
      data: [student],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      student,
      payload: student,
    });
  } catch (error) {
    console.error('Error in GET /api/[domain]/home/verify-student:', error);
    return NextResponse.json({ success: false, error: 'Failed to verify student.' }, { status: 500 });
  }
}
