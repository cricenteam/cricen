import { NextResponse } from 'next/server';
import { z } from 'zod';
import { queryDb } from 'src/lib/database/db';
import { verifyAdminModuleAccess } from 'src/lib/middleware/admin';
import {
  getActiveWebsiteCommunicationThemes,
  invalidateCommunicationThemesCache,
  listActivePlatformCommunicationThemes,
} from 'src/lib/communications/themeRenderer';
import {
  COMMUNICATION_EVENT_PURPOSES,
  ensureWebsiteCommunicationPurposes,
  invalidateWebsitePurposeRoutingCache,
} from 'src/lib/communications/purposeDispatcher';
import {
  decryptCredentials,
  encryptCredentials,
  maskCredentials,
  mergeCredentials,
} from 'src/lib/tenant-gateways/crypto';

export const dynamic = 'force-dynamic';

const UpdateWebsiteCommThemesSchema = z.object({
  email_theme_id: z.coerce.number().int().positive().nullable().optional(),
  sms_theme_id: z.coerce.number().int().positive().nullable().optional(),
  custom_email_header: z.string().trim().max(300).optional().nullable(),
  custom_email_footer: z.string().trim().max(600).optional().nullable(),
  custom_sms_prefix: z.string().trim().max(100).optional().nullable(),
});

const MailerAccountSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  provider_code: z.enum(['platform_brevo', 'brevo', 'smtp', 'resend', 'sendgrid', 'mailgun']),
  account_name: z.string().trim().min(2).max(150),
  sender_email: z.string().trim().email('Valid sender email is required').max(255),
  sender_name: z.string().trim().min(1).max(150),
  credentials: z.record(z.string(), z.any()).optional().default({}),
  is_active: z.boolean().optional().default(true),
  is_default: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional().nullable(),
});

const SmsAccountSchema = z.object({
  id: z.coerce.number().int().positive().optional(),
  provider_code: z.enum(['platform_zendsms', 'zendsms', 'bulksmsbd', 'sslwireless', 'twilio', 'custom_http']),
  account_name: z.string().trim().min(2).max(150),
  sender_id: z.string().trim().max(100).optional().nullable(),
  credentials: z.record(z.string(), z.any()).optional().default({}),
  is_active: z.boolean().optional().default(true),
  is_default: z.boolean().optional().default(false),
  notes: z.string().trim().max(500).optional().nullable(),
});

const PurposeAssignmentSchema = z.object({
  purpose: z.enum([
    'education_fee_due',
    'attendance_report',
    'hostel_fee',
    'new_course_launch',
    'absent_report',
    'result',
    'notice',
    'exam',
  ]),
  dispatch_mode: z.enum(['auto', 'manual']).default('auto'),
  send_email: z.boolean().default(true),
  send_sms: z.boolean().default(false),
  mailer_account_id: z.coerce.number().int().positive().nullable().optional(),
  sms_account_id: z.coerce.number().int().positive().nullable().optional(),
  email_theme_id: z.coerce.number().int().positive().nullable().optional(),
  sms_theme_id: z.coerce.number().int().positive().nullable().optional(),
  custom_email_subject: z.string().trim().max(255).optional().nullable(),
  custom_email_body: z.string().trim().max(4000).optional().nullable(),
  custom_sms_template: z.string().trim().max(640).optional().nullable(),
  is_active: z.boolean().optional().default(true),
});

export async function GET(request: any, context: any) {
  try {
    const auth = await verifyAdminModuleAccess(request, context, ['settings', 'communications', 'general'], 'view');
    if (auth.error) {
      return NextResponse.json({ success: false, error: auth.error }, { status: auth.status });
    }
    const websiteId = Number(auth.website.id);
    await ensureWebsiteCommunicationPurposes(websiteId);

    const [catalog, activeSettings, mailersRes, smssRes, purposesRes, triggersRes] = await Promise.all([
      listActivePlatformCommunicationThemes(),
      getActiveWebsiteCommunicationThemes(websiteId),
      queryDb(
        `SELECT id, website_id, provider_code, account_name, sender_email, sender_name,
                credentials, is_active, is_default, notes, created_at, updated_at
         FROM website_mailer_accounts
         WHERE website_id = $1
         ORDER BY is_default DESC, id ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT id, website_id, provider_code, account_name, sender_id,
                credentials, is_active, is_default, notes, created_at, updated_at
         FROM website_sms_accounts
         WHERE website_id = $1
         ORDER BY is_default DESC, id ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT pa.*,
                ma.account_name AS mailer_account_name, ma.provider_code AS mailer_provider_code,
                sa.account_name AS sms_account_name, sa.provider_code AS sms_provider_code
         FROM website_communication_purpose_assignments pa
         LEFT JOIN website_mailer_accounts ma ON ma.id = pa.mailer_account_id AND ma.website_id = pa.website_id
         LEFT JOIN website_sms_accounts sa ON sa.id = pa.sms_account_id AND sa.website_id = pa.website_id
         WHERE pa.website_id = $1
         ORDER BY pa.id ASC`,
        [websiteId]
      ),
      queryDb(
        `SELECT * FROM website_fee_trigger_configs WHERE website_id = $1 ORDER BY fee_domain ASC`,
        [websiteId]
      ),
    ]);

    const maskedMailers = (mailersRes.rows || []).map((m: any) => ({
      ...m,
      credentials: maskCredentials(m.credentials),
    }));
    const maskedSms = (smssRes.rows || []).map((s: any) => ({
      ...s,
      credentials: maskCredentials(s.credentials),
    }));

    return NextResponse.json({
      success: true,
      emailThemes: catalog.emailThemes,
      smsThemes: catalog.smsThemes,
      settings: activeSettings,
      mailerAccounts: maskedMailers,
      smsAccounts: maskedSms,
      purposeAssignments: purposesRes.rows,
      eventPurposes: COMMUNICATION_EVENT_PURPOSES,
      feeTriggers: triggersRes.rows,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to load communication settings' },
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
    const action = String(body.action || 'save_global_themes').trim();

    if (action === 'save_mailer_account') {
      const parsed = MailerAccountSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid mailer payload' }, { status: 400 });
      }
      const d = parsed.data;
      if (d.is_default) {
        await queryDb(`UPDATE website_mailer_accounts SET is_default = FALSE WHERE website_id = $1`, [websiteId]);
      }

      if (d.id) {
        const ex = await queryDb(`SELECT * FROM website_mailer_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`, [d.id, websiteId]);
        if (ex.rows.length === 0) return NextResponse.json({ success: false, error: 'Mailer account not found.' }, { status: 404 });
        const mergedPlain = mergeCredentials(decryptCredentials(ex.rows[0].credentials), d.credentials);
        const encrypted = encryptCredentials(mergedPlain);
        const upd = await queryDb(
          `UPDATE website_mailer_accounts
           SET provider_code = $1, account_name = $2, sender_email = $3, sender_name = $4,
               credentials = $5, is_active = $6, is_default = $7, notes = $8, updated_at = CURRENT_TIMESTAMP
           WHERE id = $9 AND website_id = $10
           RETURNING *`,
          [d.provider_code, d.account_name, d.sender_email, d.sender_name, JSON.stringify(encrypted), d.is_active, d.is_default, d.notes || null, d.id, websiteId]
        );
        await invalidateWebsitePurposeRoutingCache(websiteId);
        return NextResponse.json({
          success: true,
          message: 'Mailer account updated.',
          mailerAccount: { ...upd.rows[0], credentials: maskCredentials(mergedPlain) },
        });
      }

      const encrypted = encryptCredentials(d.credentials || {});
      const ins = await queryDb(
        `INSERT INTO website_mailer_accounts (
           website_id, provider_code, account_name, sender_email, sender_name,
           credentials, is_active, is_default, notes, created_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         RETURNING *`,
        [websiteId, d.provider_code, d.account_name, d.sender_email, d.sender_name, JSON.stringify(encrypted), d.is_active, d.is_default, d.notes || null, adminId]
      );
      await invalidateWebsitePurposeRoutingCache(websiteId);
      return NextResponse.json({
        success: true,
        message: 'Mailer account saved.',
        mailerAccount: { ...ins.rows[0], credentials: maskCredentials(d.credentials || {}) },
      });
    }

    if (action === 'delete_mailer_account') {
      const id = Number(body.id);
      if (!Number.isFinite(id) || id <= 0) return NextResponse.json({ success: false, error: 'Valid account ID required.' }, { status: 400 });
      await queryDb(`DELETE FROM website_mailer_accounts WHERE id = $1 AND website_id = $2`, [id, websiteId]);
      await invalidateWebsitePurposeRoutingCache(websiteId);
      return NextResponse.json({ success: true, message: 'Mailer account removed.' });
    }

    if (action === 'save_sms_account') {
      const parsed = SmsAccountSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid SMS provider payload' }, { status: 400 });
      }
      const d = parsed.data;
      if (d.is_default) {
        await queryDb(`UPDATE website_sms_accounts SET is_default = FALSE WHERE website_id = $1`, [websiteId]);
      }

      if (d.id) {
        const ex = await queryDb(`SELECT * FROM website_sms_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`, [d.id, websiteId]);
        if (ex.rows.length === 0) return NextResponse.json({ success: false, error: 'SMS account not found.' }, { status: 404 });
        const mergedPlain = mergeCredentials(decryptCredentials(ex.rows[0].credentials), d.credentials);
        const encrypted = encryptCredentials(mergedPlain);
        const upd = await queryDb(
          `UPDATE website_sms_accounts
           SET provider_code = $1, account_name = $2, sender_id = $3,
               credentials = $4, is_active = $5, is_default = $6, notes = $7, updated_at = CURRENT_TIMESTAMP
           WHERE id = $8 AND website_id = $9
           RETURNING *`,
          [d.provider_code, d.account_name, d.sender_id || null, JSON.stringify(encrypted), d.is_active, d.is_default, d.notes || null, d.id, websiteId]
        );
        await invalidateWebsitePurposeRoutingCache(websiteId);
        return NextResponse.json({
          success: true,
          message: 'SMS sender account updated.',
          smsAccount: { ...upd.rows[0], credentials: maskCredentials(mergedPlain) },
        });
      }

      const encrypted = encryptCredentials(d.credentials || {});
      const ins = await queryDb(
        `INSERT INTO website_sms_accounts (
           website_id, provider_code, account_name, sender_id,
           credentials, is_active, is_default, notes, created_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
         RETURNING *`,
        [websiteId, d.provider_code, d.account_name, d.sender_id || null, JSON.stringify(encrypted), d.is_active, d.is_default, d.notes || null, adminId]
      );
      await invalidateWebsitePurposeRoutingCache(websiteId);
      return NextResponse.json({
        success: true,
        message: 'SMS sender account saved.',
        smsAccount: { ...ins.rows[0], credentials: maskCredentials(d.credentials || {}) },
      });
    }

    if (action === 'delete_sms_account') {
      const id = Number(body.id);
      if (!Number.isFinite(id) || id <= 0) return NextResponse.json({ success: false, error: 'Valid SMS account ID required.' }, { status: 400 });
      await queryDb(`DELETE FROM website_sms_accounts WHERE id = $1 AND website_id = $2`, [id, websiteId]);
      await invalidateWebsitePurposeRoutingCache(websiteId);
      return NextResponse.json({ success: true, message: 'SMS sender removed.' });
    }

    if (action === 'save_purpose_assignment') {
      const parsed = PurposeAssignmentSchema.safeParse(body);
      if (!parsed.success) {
        return NextResponse.json({ success: false, error: parsed.error.issues[0]?.message || 'Invalid purpose assignment' }, { status: 400 });
      }
      const d = parsed.data;
      if (d.mailer_account_id) {
        const m = await queryDb(`SELECT id FROM website_mailer_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`, [d.mailer_account_id, websiteId]);
        if (m.rows.length === 0) return NextResponse.json({ success: false, error: 'Invalid mailer account selected.' }, { status: 400 });
      }
      if (d.sms_account_id) {
        const s = await queryDb(`SELECT id FROM website_sms_accounts WHERE id = $1 AND website_id = $2 LIMIT 1`, [d.sms_account_id, websiteId]);
        if (s.rows.length === 0) return NextResponse.json({ success: false, error: 'Invalid SMS account selected.' }, { status: 400 });
      }

      const up = await queryDb(
        `INSERT INTO website_communication_purpose_assignments (
           website_id, purpose, dispatch_mode, send_email, send_sms,
           mailer_account_id, sms_account_id, email_theme_id, sms_theme_id,
           custom_email_subject, custom_email_body, custom_sms_template,
           is_active, updated_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14)
         ON CONFLICT (website_id, purpose) DO UPDATE SET
           dispatch_mode = EXCLUDED.dispatch_mode,
           send_email = EXCLUDED.send_email,
           send_sms = EXCLUDED.send_sms,
           mailer_account_id = EXCLUDED.mailer_account_id,
           sms_account_id = EXCLUDED.sms_account_id,
           email_theme_id = EXCLUDED.email_theme_id,
           sms_theme_id = EXCLUDED.sms_theme_id,
           custom_email_subject = EXCLUDED.custom_email_subject,
           custom_email_body = EXCLUDED.custom_email_body,
           custom_sms_template = EXCLUDED.custom_sms_template,
           is_active = EXCLUDED.is_active,
           updated_by_admin_id = EXCLUDED.updated_by_admin_id,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          websiteId,
          d.purpose,
          d.dispatch_mode,
          d.send_email,
          d.send_sms,
          d.mailer_account_id ?? null,
          d.sms_account_id ?? null,
          d.email_theme_id ?? null,
          d.sms_theme_id ?? null,
          d.custom_email_subject || null,
          d.custom_email_body || null,
          d.custom_sms_template || null,
          d.is_active,
          adminId,
        ]
      );
      await invalidateWebsitePurposeRoutingCache(websiteId);
      return NextResponse.json({ success: true, message: `Routing updated for ${d.purpose}.`, assignment: up.rows[0] });
    }

    if (action === 'save_fee_trigger') {
      const feeDomain = body.fee_domain === 'hostel_fees' ? 'hostel_fees' : 'education_fees';
      const triggerMode = body.trigger_mode === 'auto' ? 'auto' : 'manual';
      const up = await queryDb(
        `INSERT INTO website_fee_trigger_configs (
           website_id, fee_domain, trigger_mode, auto_notify_email, auto_notify_sms, default_due_day, updated_by_admin_id
         ) VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (website_id, fee_domain) DO UPDATE SET
           trigger_mode = EXCLUDED.trigger_mode,
           auto_notify_email = EXCLUDED.auto_notify_email,
           auto_notify_sms = EXCLUDED.auto_notify_sms,
           default_due_day = EXCLUDED.default_due_day,
           updated_by_admin_id = EXCLUDED.updated_by_admin_id,
           updated_at = CURRENT_TIMESTAMP
         RETURNING *`,
        [
          websiteId,
          feeDomain,
          triggerMode,
          body.auto_notify_email !== undefined ? Boolean(body.auto_notify_email) : true,
          body.auto_notify_sms !== undefined ? Boolean(body.auto_notify_sms) : true,
          Math.min(Math.max(parseInt(String(body.default_due_day || 10), 10) || 10, 1), 31),
          adminId,
        ]
      );
      return NextResponse.json({
        success: true,
        message: `${feeDomain === 'hostel_fees' ? 'Hostel' : 'Education'} fee trigger set to ${triggerMode.toUpperCase()}.`,
        triggerConfig: up.rows[0],
      });
    }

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
      message: 'Default communication themes saved for your institution.',
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Failed to save communication settings' },
      { status: 500 }
    );
  }
}
