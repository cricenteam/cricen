import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import {
  getActiveWebsiteCommunicationThemes,
  invalidateCommunicationThemesCache,
  listActivePlatformCommunicationThemes,
} from 'src/lib/communications/themeRenderer';

export const dynamic = 'force-dynamic';

const UpdateWebsiteCommThemesSchema = z.object({
  email_theme_id: z.coerce.number().int().positive().nullable().optional(),
  sms_theme_id: z.coerce.number().int().positive().nullable().optional(),
  custom_email_header: z.string().trim().max(300).optional().nullable(),
  custom_email_footer: z.string().trim().max(600).optional().nullable(),
  custom_sms_prefix: z.string().trim().max(100).optional().nullable(),
});

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, ['settings', 'communications', 'general'], 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = Number(auth.website.id);
    const [catalog, activeSettings] = await Promise.all([
      listActivePlatformCommunicationThemes(),
      getActiveWebsiteCommunicationThemes(websiteId),
    ]);

    return NextResponse.json({
      success: true,
      emailThemes: catalog.emailThemes,
      smsThemes: catalog.smsThemes,
      settings: activeSettings,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load communication themes' },
      { status: 500 }
    );
  }
}

export async function PUT(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, ['settings', 'communications', 'general'], 'edit');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = Number(auth.website.id);
    const adminId = auth.adminId ? Number(auth.adminId) : null;
    const body = await request.json().catch(() => ({}));
    const parsed = UpdateWebsiteCommThemesSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { success: false, error: parsed.error.issues[0]?.message || 'Validation failed' },
        { status: 400 }
      );
    }

    const d = parsed.data;
    if (d.email_theme_id) {
      const checkEmail = await queryDb(
        `SELECT id FROM platform_email_themes WHERE id = $1 AND is_active = TRUE LIMIT 1`,
        [d.email_theme_id]
      );
      if (checkEmail.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Selected email theme is invalid or inactive.' }, { status: 400 });
      }
    }
    if (d.sms_theme_id) {
      const checkSms = await queryDb(
        `SELECT id FROM platform_sms_themes WHERE id = $1 AND is_active = TRUE LIMIT 1`,
        [d.sms_theme_id]
      );
      if (checkSms.rows.length === 0) {
        return NextResponse.json({ success: false, error: 'Selected SMS theme is invalid or inactive.' }, { status: 400 });
      }
    }

    await queryDb(
      `INSERT INTO website_communication_theme_settings (
         website_id, email_theme_id, sms_theme_id,
         custom_email_header, custom_email_footer, custom_sms_prefix,
         updated_by_admin_id, created_at, updated_at
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
       ON CONFLICT (website_id) DO UPDATE SET
         email_theme_id = EXCLUDED.email_theme_id,
         sms_theme_id = EXCLUDED.sms_theme_id,
         custom_email_header = EXCLUDED.custom_email_header,
         custom_email_footer = EXCLUDED.custom_email_footer,
         custom_sms_prefix = EXCLUDED.custom_sms_prefix,
         updated_by_admin_id = EXCLUDED.updated_by_admin_id,
         updated_at = CURRENT_TIMESTAMP`,
      [
        websiteId,
        d.email_theme_id ?? null,
        d.sms_theme_id ?? null,
        d.custom_email_header || null,
        d.custom_email_footer || null,
        d.custom_sms_prefix || null,
        adminId,
      ]
    );

    await invalidateCommunicationThemesCache(websiteId);
    const updated = await getActiveWebsiteCommunicationThemes(websiteId);
    return NextResponse.json({
      success: true,
      settings: updated,
      message: 'Communication themes saved for your institution.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save communication themes' },
      { status: 500 }
    );
  }
}
