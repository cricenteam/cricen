import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess, getAdminModuleActionPermissions } from 'src/lib/middleware/admin';
import { fetchDocumentsCache, invalidateDocumentsCache } from 'src/lib/redis/redisClient';
import { generateStarterIdCardPuckData, toCardPixels } from 'src/lib/templates/idCardPuckStarter';

const LEARNER_CARD_MODULES = [
  'documents',
  'lms-courses',
  'courses',
  'learner-cards',
  'student-id-card-download',
];

const IssueCardsSchema = z.object({
  items: z
    .array(
      z.object({
        learner_id: z.coerce.number().int().positive(),
        enrollment_id: z.coerce.number().int().positive().nullable().optional(),
        course_id: z.coerce.number().int().positive().nullable().optional(),
      })
    )
    .min(1)
    .max(200),
  template_id: z.coerce.number().int().positive().nullable().optional(),
  valid_upto: z.string().trim().max(50).optional(),
  expiry_date: z.string().trim().max(30).nullable().optional(),
});

function buildDefaultLearnerTemplate(websiteName?: string) {
  const front = generateStarterIdCardPuckData('learner_card', 'front', {
    width: 85.6,
    height: 53.98,
    unit: 'mm',
  });
  const back = generateStarterIdCardPuckData('learner_card', 'back', {
    width: 85.6,
    height: 53.98,
    unit: 'mm',
  });
  return {
    id: null,
    name: `${websiteName || 'Course'} Learner Card (CR80)`,
    template_type: 'learner_card',
    dimension_width: 85.6,
    dimension_height: 53.98,
    dimension_unit: 'mm',
    puck_data: front,
    puck_back_data: back,
    custom_puck_data: front,
    custom_puck_back_data: back,
    is_default: true,
  };
}

function hydrateTemplateRow(row: any) {
  if (!row) return null;
  const cfg = row.design_config && typeof row.design_config === 'object' ? row.design_config : {};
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
    ...row,
    dimension_width: dimW,
    dimension_height: dimH,
    dimension_unit: dimU,
    puck_data: front,
    puck_back_data: back,
    custom_puck_data: front,
    custom_puck_back_data: back,
  };
}

async function verifyLearnerCardAdmin(request: any, context: any, action: string = 'view') {
  const auth = await verifyAdminModuleAccess(request, context, LEARNER_CARD_MODULES, action);
  if (auth.error) return auth;
  return {
    ...auth,
    permissions: getAdminModuleActionPermissions(auth, LEARNER_CARD_MODULES),
    adminId: auth.admin?.id || auth.adminSession?.admin?.id || auth.adminSession?.user?.id || null,
  };
}

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyLearnerCardAdmin(request, context, 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const { searchParams } = new URL(request.url);
    const search = (searchParams.get('search') || '').trim();
    const status = (searchParams.get('status') || '').trim();
    const courseId = searchParams.get('course_id');

    const [enrollRes, cardsRes, tplRes, coursesRes] = await Promise.all([
      queryDb(
        `SELECT e.id AS enrollment_id, e.learner_id, e.course_id, e.enrollment_code, e.status AS enrollment_status,
                e.enrolled_at,
                l.enrollment_uid, l.name AS learner_name, l.email AS learner_email, l.phone AS learner_phone,
                l.photo_url AS learner_photo_url,
                c.title AS course_title, c.level AS course_level
         FROM website_course_enrollments e
         JOIN website_course_learners l ON l.id = e.learner_id AND l.website_id = e.website_id
         LEFT JOIN website_courses c ON c.id = e.course_id
         WHERE e.website_id = $1 AND l.is_active = TRUE
         ORDER BY e.enrolled_at DESC, e.id DESC
         LIMIT 300`,
        [website.id]
      ),
      fetchDocumentsCache(
        website.id,
        `learner_cards:list:${status}:${courseId || 'all'}:${search}`,
        async () => {
          const conds = ['lc.website_id = $1'];
          const vals: any[] = [website.id];
          if (status && status !== 'all') {
            vals.push(status);
            conds.push(`lc.card_status = $${vals.length}`);
          }
          if (courseId && courseId !== 'all') {
            vals.push(Number(courseId));
            conds.push(`lc.course_id = $${vals.length}`);
          }
          if (search) {
            vals.push(`%${search}%`);
            conds.push(
              `(lc.card_number ILIKE $${vals.length} OR l.name ILIKE $${vals.length} OR l.enrollment_uid ILIKE $${vals.length} OR COALESCE(c.title, '') ILIKE $${vals.length})`
            );
          }
          const res = await queryDb(
            `SELECT lc.*, l.name AS learner_name, l.email AS learner_email, l.phone AS learner_phone,
                    l.enrollment_uid, l.photo_url AS learner_photo_url,
                    e.enrollment_code, c.title AS course_title, c.level AS course_level,
                    adm.name AS issued_by_admin_name
             FROM website_learner_cards lc
             JOIN website_course_learners l ON l.id = lc.learner_id
             LEFT JOIN website_course_enrollments e ON e.id = lc.enrollment_id
             LEFT JOIN website_courses c ON c.id = lc.course_id
             LEFT JOIN website_admins adm ON adm.id = lc.issued_by_admin_id
             WHERE ${conds.join(' AND ')}
             ORDER BY lc.id DESC
             LIMIT 250`,
            vals
          );
          return res.rows || [];
        },
        60
      ),
      queryDb(
        `SELECT * FROM website_learner_card_templates WHERE website_id = $1 AND is_active = TRUE ORDER BY is_default DESC, id DESC LIMIT 10`,
        [website.id]
      ),
      queryDb(`SELECT id, title FROM website_courses WHERE website_id = $1 ORDER BY title ASC`, [website.id]),
    ]);

    const templates = (tplRes.rows || []).map(hydrateTemplateRow);
    const activeTemplate = templates[0] || buildDefaultLearnerTemplate(website.name);

    return NextResponse.json({
      success: true,
      permissions: auth.permissions,
      enrollments: enrollRes.rows || [],
      cards: cardsRes || [],
      courses: coursesRes.rows || [],
      templates,
      active_template: activeTemplate,
    });
  } catch (err: any) {
    console.error('GET /admin-panel/learner-cards error:', err);
    return NextResponse.json({ success: false, error: 'Failed to load learner cards.' }, { status: 500 });
  }
}

export async function POST(request: any, context: any) {
  try {
    const auth = await verifyLearnerCardAdmin(request, context, 'create');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { website } = auth;
    const body = await request.json().catch(() => ({}));

    if (body.action === 'save_template') {
      const name = String(body.name || 'Learner ID Card').trim();
      const dimW = Number(body.dimension_width) || 85.6;
      const dimH = Number(body.dimension_height) || 53.98;
      const dimU = ['mm', 'px', 'in'].includes(String(body.dimension_unit)) ? String(body.dimension_unit) : 'mm';
      const { pxW, pxH } = toCardPixels(dimW, dimH, dimU);
      const orientation = dimW >= dimH ? 'landscape' : 'portrait';
      const designConfig = {
        dimension_width: dimW,
        dimension_height: dimH,
        dimension_unit: dimU,
        puck_data: body.custom_puck_data || body.puck_data || null,
        puck_back_data: body.custom_puck_back_data || body.puck_back_data || null,
      };

      const tplId = body.template_id ? Number(body.template_id) : null;
      let savedRow: any;
      if (tplId && Number.isInteger(tplId) && tplId > 0) {
        const upd = await queryDb(
          `UPDATE website_learner_card_templates
           SET name = $1,
               description = $2,
               design_config = $3::jsonb,
               canvas_width = $4,
               canvas_height = $5,
               orientation = $6,
               is_default = TRUE,
               updated_at = CURRENT_TIMESTAMP
           WHERE id = $7 AND website_id = $8
           RETURNING *`,
          [name, String(body.description || ''), JSON.stringify(designConfig), pxW, pxH, orientation, tplId, website.id]
        );
        savedRow = upd.rows[0];
      }
      if (!savedRow) {
        await queryDb(`UPDATE website_learner_card_templates SET is_default = FALSE WHERE website_id = $1`, [website.id]);
        const ins = await queryDb(
          `INSERT INTO website_learner_card_templates (
             website_id, name, template_type, description, design_config, canvas_width, canvas_height, orientation, is_default, is_active
           ) VALUES ($1, $2, 'learner_card', $3, $4::jsonb, $5, $6, $7, TRUE, TRUE)
           RETURNING *`,
          [website.id, name, String(body.description || ''), JSON.stringify(designConfig), pxW, pxH, orientation]
        );
        savedRow = ins.rows[0];
      }

      await invalidateDocumentsCache(website.id);
      return NextResponse.json({
        success: true,
        message: 'Learner card template saved.',
        template: hydrateTemplateRow(savedRow),
      });
    }

    const parsed = IssueCardsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Select at least one enrolled learner.' },
        { status: 400 }
      );
    }

    const { items, template_id, valid_upto, expiry_date } = parsed.data;
    const learnerIds = Array.from(new Set(items.map((i) => i.learner_id)));
    const validLearners = await queryDb(
      `SELECT id, enrollment_uid, name FROM website_course_learners WHERE website_id = $1 AND id = ANY($2::bigint[])`,
      [website.id, learnerIds]
    );
    const learnerMap = new Map<number, any>(validLearners.rows.map((r: any) => [Number(r.id), r]));

    let resolvedTplId: number | null = template_id ?? null;
    if (resolvedTplId) {
      const tplChk = await queryDb(
        `SELECT id FROM website_learner_card_templates WHERE id = $1 AND website_id = $2 LIMIT 1`,
        [resolvedTplId, website.id]
      );
      if (tplChk.rows.length === 0) resolvedTplId = null;
    } else {
      const defTpl = await queryDb(
        `SELECT id FROM website_learner_card_templates WHERE website_id = $1 AND is_default = TRUE ORDER BY id DESC LIMIT 1`,
        [website.id]
      );
      resolvedTplId = defTpl.rows[0]?.id ? Number(defTpl.rows[0].id) : null;
    }

    const year = new Date().getFullYear();
    const createdCards: any[] = [];

    for (const item of items) {
      const learner = learnerMap.get(item.learner_id);
      if (!learner) continue;

      let verifiedEnrollmentId: number | null = null;
      let verifiedCourseId: number | null = null;
      if (item.enrollment_id) {
        const enrRes = await queryDb(
          `SELECT id, course_id FROM website_course_enrollments WHERE id = $1 AND learner_id = $2 AND website_id = $3 LIMIT 1`,
          [item.enrollment_id, item.learner_id, website.id]
        );
        if (enrRes.rows[0]) {
          verifiedEnrollmentId = Number(enrRes.rows[0].id);
          verifiedCourseId = enrRes.rows[0].course_id ? Number(enrRes.rows[0].course_id) : null;
        }
      } else if (item.course_id) {
        const cRes = await queryDb(
          `SELECT id FROM website_courses WHERE id = $1 AND website_id = $2 LIMIT 1`,
          [item.course_id, website.id]
        );
        if (cRes.rows[0]) verifiedCourseId = Number(cRes.rows[0].id);
      }

      if (verifiedEnrollmentId) {
        await queryDb(
          `UPDATE website_learner_cards
           SET card_status = 'reissued', updated_at = CURRENT_TIMESTAMP
           WHERE website_id = $1 AND learner_id = $2 AND enrollment_id = $3 AND card_status = 'active'`,
          [website.id, item.learner_id, verifiedEnrollmentId]
        );
      }

      const randSuffix = Math.floor(10000 + Math.random() * 90000);
      const cardNumber = `LC-${year}-${item.learner_id}-${randSuffix}`;
      const barcodeData = `*${cardNumber.replace(/[^A-Z0-9]/gi, '')}*`;

      const ins = await queryDb(
        `INSERT INTO website_learner_cards (
           website_id, learner_id, enrollment_id, course_id, card_number, template_id,
           issue_date, expiry_date, valid_upto, barcode_data, card_status, issued_by_admin_id
         ) VALUES (
           $1, $2, $3, $4, $5, $6,
           CURRENT_DATE, $7::date, $8, $9, 'active', $10
         ) RETURNING *`,
        [
          website.id,
          item.learner_id,
          verifiedEnrollmentId,
          verifiedCourseId,
          cardNumber,
          resolvedTplId,
          expiry_date || null,
          valid_upto || 'Dec 2027',
          barcodeData,
          auth.adminId,
        ]
      );
      if (ins.rows[0]) createdCards.push(ins.rows[0]);
    }

    await invalidateDocumentsCache(website.id);
    return NextResponse.json(
      {
        success: true,
        message: `Issued ${createdCards.length} learner ID card(s).`,
        cards: createdCards,
      },
      { status: 201 }
    );
  } catch (err: any) {
    console.error('POST /admin-panel/learner-cards error:', err);
    return NextResponse.json({ success: false, error: err.message || 'Failed to issue learner cards.' }, { status: 500 });
  }
}

export async function PATCH(request: any, context: any) {
  try {
    const auth = await verifyLearnerCardAdmin(request, context, 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const body = await request.json().catch(() => ({}));
    const id = Number(body.id);
    const cardStatus = String(body.card_status || '').trim();
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid card ID is required.' }, { status: 400 });
    }
    if (!['active', 'expired', 'lost', 'revoked', 'reissued'].includes(cardStatus)) {
      return NextResponse.json({ success: false, error: 'Invalid card status.' }, { status: 400 });
    }

    const upd = await queryDb(
      `UPDATE website_learner_cards
       SET card_status = $1,
           updated_at = CURRENT_TIMESTAMP
       WHERE id = $2 AND website_id = $3
       RETURNING *`,
      [cardStatus, id, auth.website.id]
    );
    if (upd.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Learner card not found.' }, { status: 404 });
    }
    await invalidateDocumentsCache(auth.website.id);
    return NextResponse.json({ success: true, card: upd.rows[0] });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: 'Failed to update learner card.' }, { status: 500 });
  }
}

export async function DELETE(request: any, context: any) {
  try {
    const auth = await verifyLearnerCardAdmin(request, context, 'delete');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const { searchParams } = new URL(request.url);
    const id = Number(searchParams.get('id'));
    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json({ success: false, error: 'Valid card ID is required.' }, { status: 400 });
    }
    const del = await queryDb(
      `DELETE FROM website_learner_cards WHERE id = $1 AND website_id = $2 RETURNING id`,
      [id, auth.website.id]
    );
    if (del.rows.length === 0) {
      return NextResponse.json({ success: false, error: 'Learner card not found.' }, { status: 404 });
    }
    await invalidateDocumentsCache(auth.website.id);
    return NextResponse.json({ success: true, deletedId: id });
  } catch (err: any) {
    return NextResponse.json({ success: false, error: 'Failed to delete learner card.' }, { status: 500 });
  }
}
