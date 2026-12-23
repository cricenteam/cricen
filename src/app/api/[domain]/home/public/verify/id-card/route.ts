import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { checkRateLimit } from 'src/lib/redis/redisClient';

const VerifyQuerySchema = z.object({
  q: z.string().trim().min(2, 'ID Card number or Registration number is required.').max(120),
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
    const rl = await checkRateLimit(`website:${website.id}:verify:idcard:${ip}`, 25, 300);
    if (!rl.allowed) {
      return NextResponse.json({ success: false, error: 'Too many verification requests. Please wait a few minutes.' }, { status: 429 });
    }

    const { searchParams } = new URL(request.url);
    const parsed = VerifyQuerySchema.safeParse({ q: searchParams.get('q') || '' });
    if (!parsed.success) {
      return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid ID card lookup query.' }, { status: 400 });
    }
    const q = parsed.data.q;

    const res = await queryDb(
      `SELECT sid.id,
              sid.card_number AS id_card_no,
              sid.issue_date,
              COALESCE(sid.expiry_date, sid.valid_upto) AS expiry_date,
              sid.card_status AS status,
              COALESCE(i.name, i.data->>'name', 'Student') AS student_name,
              s.roll_no AS roll,
              s.registration_no AS registration_number,
              c.name AS class_name,
              sec.name AS section_name
       FROM website_student_ids sid
       JOIN website_students s ON s.id = sid.student_id AND s.website_id = sid.website_id
       LEFT JOIN website_student_info i ON i.student_id = s.id
       LEFT JOIN website_classes c ON c.id = COALESCE(sid.class_id, s.class_id) AND c.website_id = sid.website_id
       LEFT JOIN website_sections sec ON sec.id = COALESCE(sid.section_id, s.section_id) AND sec.website_id = sid.website_id
       WHERE sid.website_id = $1
         AND COALESCE(sid.card_status, 'active') <> 'revoked'
         AND (
           LOWER(COALESCE(sid.card_number, '')) = LOWER($2)
           OR LOWER(COALESCE(s.registration_no, '')) = LOWER($2)
         )
       ORDER BY sid.id DESC
       LIMIT 1`,
      [website.id, q]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'No active issued student ID card found.' }, { status: 404 });
    }

    const idCard = res.rows[0];
    return NextResponse.json({
      success: true,
      data: [idCard],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      idCard,
      payload: { idCard },
    });
  } catch (error) {
    console.error('Error in GET /api/[domain]/home/public/verify/id-card:', error);
    return NextResponse.json({ success: false, error: 'Failed to verify student ID card.' }, { status: 500 });
  }
}
