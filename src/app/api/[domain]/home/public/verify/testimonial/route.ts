import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkRateLimit } from 'src/lib/redis/redisClient';

const VerifyQuerySchema = z.object({
  q: z.string().trim().min(2, 'Testimonial reference or registration number is required.').max(120),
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
    const rl = await checkRateLimit(`website:${website.id}:verify:testimonial:${ip}`, 25, 300);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many verification requests. Please wait a few minutes.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = VerifyQuerySchema.safeParse({ q: searchParams.get('q') || '' });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid testimonial lookup query.' }, { status: 400 });
    }
    const q = parsed.data.q;

    const res = await queryDb(
      `SELECT t.id,
              COALESCE(t.testimonial_no, t.certificate_number) AS testimonial_no,
              t.certificate_number,
              t.certificate_type,
              t.issue_date,
              t.academic_character,
              t.conduct,
              t.passing_year,
              t.gpa,
              t.status,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              s.registration_no AS registration_number
       FROM website_student_testimonials t
       JOIN website_students s ON s.id = t.student_id AND s.website_id = t.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       WHERE t.website_id = $1
         AND t.status IN ('approved', 'issued')
         AND (
           LOWER(COALESCE(t.testimonial_no, '')) = LOWER($2)
           OR LOWER(COALESCE(t.certificate_number, '')) = LOWER($2)
           OR LOWER(COALESCE(s.registration_no, '')) = LOWER($2)
         )
       ORDER BY t.id DESC
       LIMIT 1`,
      [website.id, q]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'No matching issued Testimonial found.' }, { status: 404 });
    }

    const testimonial = res.rows[0];
    return NextResponse.json({
      success: true,
      data: [testimonial],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      testimonial,
      payload: { testimonial },
    });
  } catch (error) {
    console.error('Error in GET /api/[domain]/home/public/verify/testimonial:', error);
    return NextResponse.json({ success: false, error: 'Failed to verify Testimonial.' }, { status: 500 });
  }
}
