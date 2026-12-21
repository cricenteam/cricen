import { NextResponse } from 'next/server';
import { queryDb } from 'src/lib/database/db';
import { getCreatorSession } from 'src/lib/middleware/creator';

export async function GET(request: any) {
  try {
    const sessionCreator = await getCreatorSession(request);
    if (!sessionCreator?.id) {
      return NextResponse.json(
        { success: false, error: 'Unauthorized: Valid creator session required' },
        { status: 401 }
      );
    }

    const creatorId = Number(sessionCreator.id);

    const [addonsRes, websitesRes] = await Promise.all([
      queryDb(
        `SELECT id, name, slug, addon_type, quantity,
                bdt_price, usd_price, eur_price, gbp_price, aud_price, cad_price,
                validity_days, is_active, created_at
         FROM addon_packages
         WHERE is_active = TRUE
         ORDER BY addon_type ASC, quantity ASC, id ASC`
      ),
      queryDb(
        `SELECT w.id, w.name, w.slug, w.status, w.is_active, w.subscription_id,
                COALESCE((SELECT wd.domain FROM website_domains wd WHERE wd.website_id = w.id AND wd.is_primary = TRUE LIMIT 1), w.slug) AS primary_domain,
                COALESCE(q.addon_sms_balance, 0) AS addon_sms_balance,
                COALESCE(q.addon_mail_balance, 0) AS addon_mail_balance,
                COALESCE(q.max_students, 500) AS max_students,
                COALESCE(q.max_storage_bytes, 5368709120) AS max_storage_bytes
         FROM websites w
         LEFT JOIN website_usage_quotas q ON q.website_id = w.id
         WHERE w.creator_id = $1
         ORDER BY w.id DESC`,
        [creatorId]
      ),
    ]);

    return NextResponse.json({
      success: true,
      addons: addonsRes.rows || [],
      websites: websitesRes.rows || [],
    });
  } catch (error: any) {
    console.error('Creator Addons GET API error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Failed to load add-on packages.' },
      { status: 500 }
    );
  }
}
