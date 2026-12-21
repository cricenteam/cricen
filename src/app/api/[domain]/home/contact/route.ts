import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { notifyAdminAllowed } from 'src/lib/notifications/service';
import { ensureRedisReady, isRedisConnected } from 'src/lib/redis/redisClient';

const ContactSubmissionSchema = z.object({
  name: z.string().trim().min(1, 'Full name is required.').max(255),
  email: z.string().trim().toLowerCase().email('Please provide a valid email address.').max(255),
  phone: z.string().trim().max(50).nullable().optional(),
  subject: z.string().trim().max(255).optional().default('General Inquiry'),
  message: z.string().trim().min(1, 'Message content is required.').max(5000),
  website_hp: z.string().optional(),
  honeypot: z.string().optional(),
  company_url: z.string().optional(),
});

const memRateBucket = new Map<string, { count: number; resetAt: number }>();

async function isContactRateLimited(key: string, maxRequests = 5, windowSeconds = 900): Promise<boolean> {
  try {
    const client = await ensureRedisReady();
    if (client && isRedisConnected()) {
      const count = await client.incr(key);
      if (count === 1) {
        await client.expire(key, windowSeconds);
      }
      return count > maxRequests;
    }
  } catch {}

  const now = Date.now();
  const entry = memRateBucket.get(key);
  if (!entry || now > entry.resetAt) {
    memRateBucket.set(key, { count: 1, resetAt: now + windowSeconds * 1000 });
    return false;
  }
  entry.count += 1;
  return entry.count > maxRequests;
}

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, message: 'Educational institution portal not found.' }, { status: 404 });
    }
    const institution = {
      id: website.id,
      name: website.name,
      email: website.email || null,
      phone: website.phone || null,
      address: website.address || null,
      eiin: website.eiin || null,
    };
    return NextResponse.json({
      success: true,
      data: [institution],
      meta: { total: 1, limit: 1, offset: 0, hasMore: false },
      institution,
    });
  } catch (err) {
    console.error('Error in GET /api/[domain]/home/contact:', err);
    return NextResponse.json({ success: false, message: 'Failed to retrieve institution contact information.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, message: 'Educational institution portal not found.' }, { status: 404 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json({ success: false, message: 'Invalid JSON request payload.' }, { status: 400 });
    }

    // Honeypot bot guard
    if (
      String(body.website_hp || '').trim() ||
      String(body.honeypot || '').trim() ||
      String(body.company_url || '').trim()
    ) {
      return NextResponse.json({ success: false, message: 'Submission rejected.' }, { status: 400 });
    }

    const parsed = ContactSubmissionSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, message: parsed.error.issues[0]?.message || 'Invalid contact submission.' },
        { status: 400 }
      );
    }

    const ip =
      String(request.headers.get('x-forwarded-for') || request.headers.get('x-real-ip') || 'unknown')
        .split(',')[0]
        .trim() || 'unknown';
    const limited = await isContactRateLimited(`website:${website.id}:rl:contact:${ip}`, 5, 900);
    if (limited) {
      return NextResponse.json(
        { success: false, message: 'Too many messages sent. Please wait a few minutes before trying again.' },
        { status: 429 }
      );
    }

    const { name, email, phone, subject, message } = parsed.data;
    const finalSubject = subject || 'General Inquiry';

    const insertRes = await queryDb(
      `INSERT INTO website_contacts (website_id, name, email, phone, subject, message, status, is_starred)
       VALUES ($1, $2, $3, $4, $5, $6, 'new', FALSE)
       RETURNING id, website_id, name, email, phone, subject, status, created_at`,
      [website.id, name, email, phone || null, finalSubject, message]
    );
    const newInquiry = insertRes.rows[0];

    await notifyAdminAllowed({
      websiteId: website.id,
      moduleSlugs: ['contacts', 'communications'],
      type: 'support_message',
      title: `New Contact Message: ${finalSubject}`,
      message: `${name} (${email}): ${message.slice(0, 180)}`,
      link: '/admin-panel/contacts',
      referenceType: 'website_contact',
      referenceId: newInquiry?.id,
    }).catch(() => {});

    return NextResponse.json(
      {
        success: true,
        message: 'Thank you! Your message has been received. Our office will respond to you shortly.',
        inquiry: newInquiry,
      },
      { status: 201 }
    );
  } catch (err) {
    console.error('Error submitting contact message in /api/[domain]/home/contact:', err);
    return NextResponse.json(
      { success: false, message: 'Failed to record your message. Please try again later.' },
      { status: 500 }
    );
  }
}
