import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { getLearnerSession } from 'src/lib/middleware/learners';
import { fetchDocumentsCache } from 'src/lib/redis/redisClient';
import { generateStarterIdCardPuckData } from 'src/lib/templates/idCardPuckStarter';

export const dynamic = 'force-dynamic';

export async function GET(request: any, context: any) {
  try {
    const website = await resolveWebsiteFromRequest(request, context);
    if (!website) {
      return NextResponse.json({ success: false, error: 'Institution portal not found.' }, { status: 404 });
    }
    const session = await getLearnerSession(request);
    if (!session || !session.id || (session.website_id && String(session.website_id) !== String(website.id))) {
      return NextResponse.json({ success: false, error: 'Unauthorized: Learner login required.' }, { status: 401 });
    }

    const data = await fetchDocumentsCache(
      website.id,
      `learner:card:${session.id}`,
      async () => {
        const [learnerRes, cardsRes, tplRes] = await Promise.all([
          queryDb(
            `SELECT id, website_id, student_id, enrollment_uid, name, email, phone, photo_url
             FROM website_course_learners
             WHERE id = $1 AND website_id = $2
             LIMIT 1`,
            [session.id, website.id]
          ),
          queryDb(
            `SELECT lc.*, e.enrollment_code, e.enrolled_at,
                    c.title AS course_title, c.level AS course_level, c.slug AS course_slug
             FROM website_learner_cards lc
             LEFT JOIN website_course_enrollments e ON e.id = lc.enrollment_id
             LEFT JOIN website_courses c ON c.id = lc.course_id
             WHERE lc.website_id = $1 AND lc.learner_id = $2
             ORDER BY CASE WHEN lc.card_status = 'active' THEN 0 ELSE 1 END, lc.id DESC`,
            [website.id, session.id]
          ),
          queryDb(
            `SELECT * FROM website_learner_card_templates
             WHERE website_id = $1 AND is_active = TRUE
             ORDER BY is_default DESC, id DESC LIMIT 1`,
            [website.id]
          ),
        ]);

        const learner = learnerRes.rows[0] || null;
        if (!learner) return { notFound: true };

        const cards = cardsRes.rows || [];
        const activeCard = cards.find((c: any) => c.card_status === 'active') || cards[0] || null;
        const isProvided = Boolean(activeCard && activeCard.card_status === 'active');

        const rawTpl = tplRes.rows[0] || null;
        const cfg = rawTpl?.design_config && typeof rawTpl.design_config === 'object' ? rawTpl.design_config : {};
        const dimW = Number(cfg.dimension_width) || 85.6;
        const dimH = Number(cfg.dimension_height) || 53.98;
        const dimU = cfg.dimension_unit || 'mm';
        const front =
          cfg.custom_puck_data ||
          cfg.puck_data ||
          generateStarterIdCardPuckData('learner_card', 'front', { width: dimW, height: dimH, unit: dimU });
        const back =
          cfg.custom_puck_back_data ||
          cfg.puck_back_data ||
          generateStarterIdCardPuckData('learner_card', 'back', { width: dimW, height: dimH, unit: dimU });

        return {
          success: true,
          learner,
          cards,
          activeCard,
          isProvided,
          template: {
            id: rawTpl?.id || null,
            name: rawTpl?.name || 'Official Learner ID Card (CR80)',
            dimension_width: dimW,
            dimension_height: dimH,
            dimension_unit: dimU,
            puck_data: front,
            puck_back_data: back,
            custom_puck_data: front,
            custom_puck_back_data: back,
          },
          institution: {
            name: website.name || 'Course Academy',
            address: website.address || 'Main Campus',
            logo_url: website.logo_url || website.logo || '/school-logo.png',
            phone: website.phone || '',
            email: website.email || '',
          },
        };
      },
      60
    );

    if ((data as any)?.notFound) {
      return NextResponse.json({ success: false, error: 'Learner account not found.' }, { status: 404 });
    }
    return NextResponse.json(data);
  } catch (err: any) {
    console.error('GET /learner/card error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load learner card.' }, { status: 500 });
  }
}
