import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkRateLimit } from 'src/lib/redis/redisClient';

const VerifyQuerySchema = z.object({
  q: z.string().trim().min(2, 'TC reference or registration number is required.').max(120),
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
    const rl = await checkRateLimit(`website:${website.id}:verify:tc:${ip}`, 25, 300);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many verification requests. Please wait a few minutes.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = VerifyQuerySchema.safeParse({ q: searchParams.get('q') || '' });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid TC lookup query.' }, { status: 400 });
    }
    const q = parsed.data.q;

    const res = await queryDb(
      `SELECT tc.id,
              tc.tc_number,
              tc.issue_date,
              tc.leaving_date,
              COALESCE(tc.last_class_passed, lc.name) AS last_class_attended,
              tc.promoted_class AS promoted_to_class,
              tc.reason_for_leaving,
              tc.destination_school,
              tc.conduct,
              tc.status,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              s.registration_no AS registration_number
       FROM website_student_tcs tc
       JOIN website_students s ON s.id = tc.student_id AND s.website_id = tc.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes lc ON lc.id = tc.last_class_id AND lc.website_id = tc.website_id
       WHERE tc.website_id = $1
         AND tc.status IN ('issued', 'verified')
         AND (
           LOWER(tc.tc_number) = LOWER($2)
           OR LOWER(COALESCE(s.registration_no, '')) = LOWER($2)
         )
       ORDER BY tc.id DESC
       LIMIT 1`,
      [website.id, q]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'No matching issued Transfer Certificate found.' }, { status: 404 });
    }

    const certificate = res.rows[0];
    return NextResponse.json({
      success: true,
      data: [certificate],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      certificate,
      payload: { certificate },
    });
  } catch (error) {
    console.error('Error in GET /api/[domain]/home/public/verify/tc:', error);
    return NextResponse.json({ success: false, error: 'Failed to verify Transfer Certificate.' }, { status: 500 });
  }
}
