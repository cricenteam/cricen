import { queryDb } from 'src/lib/database/db';
import { ensureRedisReady, fetchWithCache, getRedisClient, invalidateCache, isRedisConnected } from 'src/lib/redis/redisClient';
import { sanitizeSafeUrl } from 'src/lib/themes/validation';

export interface PlatformEmailThemeRecord {
  id: number;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  html_template: string;
  text_template: string | null;
  primary_color: string;
  accent_color: string;
  header_logo_position: string;
  footer_text: string | null;
  thumbnail_url: string | null;
  is_default: boolean;
  is_active: boolean;
}

export interface PlatformSmsThemeRecord {
  id: number;
  name: string;
  slug: string;
  category: string;
  description: string | null;
  template_text: string;
  max_length: number;
  sender_header: string | null;
  is_default: boolean;
  is_active: boolean;
}

export interface WebsiteCommunicationThemeSettings {
  website_id: number;
  website_name: string;
  website_domain: string | null;
  website_logo_url: string | null;
  email_theme_id: number | null;
  sms_theme_id: number | null;
  custom_email_header: string | null;
  custom_email_footer: string | null;
  custom_sms_prefix: string | null;
  email_theme: PlatformEmailThemeRecord | null;
  sms_theme: PlatformSmsThemeRecord | null;
}

export const STARTER_EMAIL_THEMES = [
  {
    name: 'Academic Clean',
    slug: 'academic-clean',
    category: 'academic',
    description: 'Clean single-column institutional email layout with top brand bar and readable typography.',
    primary_color: '#2457E8',
    accent_color: '#16B9F5',
    header_logo_position: 'left',
    footer_text: 'This message was sent from the official campus communications portal.',
    is_default: true,
    html_template: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 28px;border-bottom:1px solid #e2e8f0;background-color:{{primary_color}};color:#ffffff;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
          <tr>
            <td style="vertical-align:middle;">{{logo_html}}</td>
            <td style="vertical-align:middle;text-align:{{logo_align}};">
              <div style="font-size:16px;font-weight:700;letter-spacing:-0.01em;">{{institution_name}}</div>
              <div style="font-size:12px;opacity:0.9;margin-top:2px;">{{header}}</div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.65;color:#1e293b;">
        <h2 style="margin:0 0 12px 0;font-size:18px;font-weight:700;color:#0f172a;">{{title}}</h2>
        <p style="margin:0 0 14px 0;color:#475569;">Hello {{recipient_name}},</p>
        <div style="margin:0 0 18px 0;">{{body}}</div>
        {{action_button}}
      </td>
    </tr>
    <tr>
      <td style="padding:18px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        <div style="margin-bottom:4px;font-weight:600;color:#334155;">{{institution_name}}</div>
        <div>{{footer}}</div>
      </td>
    </tr>
  </table>
</body>
</html>`,
    text_template: `[{{institution_name}}] {{title}}\n\nHello {{recipient_name}},\n\n{{body}}\n\n{{footer}}`,
  },
  {
    name: 'Royal Heritage',
    slug: 'royal-heritage',
    category: 'official',
    description: 'Formal circular and exam notice email theme with navy header, gold accent rule, and crest alignment.',
    primary_color: '#101B3F',
    accent_color: '#D97706',
    header_logo_position: 'center',
    footer_text: 'Official Electronic Correspondence — Please retain for your academic records.',
    is_default: false,
    html_template: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background-color:#f1f5f9;font-family:Georgia,'Times New Roman',serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:620px;margin:0 auto;background:#ffffff;border:1px solid #cbd5e1;border-top:5px solid {{accent_color}};border-radius:8px;overflow:hidden;">
    <tr>
      <td style="padding:24px 32px;background-color:{{primary_color}};color:#ffffff;text-align:center;">
        {{logo_html}}
        <div style="font-size:19px;font-weight:700;letter-spacing:0.02em;margin-top:8px;">{{institution_name}}</div>
        <div style="font-size:12px;color:#cbd5e1;margin-top:4px;font-family:-apple-system,sans-serif;">{{header}}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:30px 32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:14px;line-height:1.7;color:#1e293b;">
        <div style="font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:{{accent_color}};font-weight:700;margin-bottom:6px;">Official Notification</div>
        <h2 style="margin:0 0 14px 0;font-size:20px;font-weight:700;color:#0f172a;">{{title}}</h2>
        <p style="margin:0 0 14px 0;">Dear {{recipient_name}},</p>
        <div>{{body}}</div>
        {{action_button}}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 32px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-family:-apple-system,sans-serif;font-size:12px;color:#64748b;text-align:center;">
        {{footer}} &copy; {{year}} {{institution_name}}
      </td>
    </tr>
  </table>
</body>
</html>`,
    text_template: `OFFICIAL NOTIFICATION - {{institution_name}}\n{{title}}\n\nDear {{recipient_name}},\n\n{{body}}\n\n{{footer}}`,
  },
  {
    name: 'Compact Alert Slate',
    slug: 'compact-alert-slate',
    category: 'alert',
    description: 'High-contrast compact notification card for instant OTPs, admission confirmations, and fee receipts.',
    primary_color: '#0F172A',
    accent_color: '#10B981',
    header_logo_position: 'left',
    footer_text: 'Automated campus system alert. Do not share sensitive codes.',
    is_default: false,
    html_template: `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:20px;background-color:#ffffff;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;margin:0 auto;border:1px solid #e2e8f0;border-radius:10px;overflow:hidden;">
    <tr>
      <td style="padding:16px 22px;border-bottom:1px solid #e2e8f0;background-color:#f8fafc;">
        <span style="display:inline-block;width:8px;height:8px;border-radius:9999px;background-color:{{accent_color}};margin-right:8px;"></span>
        <strong style="font-size:14px;color:{{primary_color}};">{{institution_name}}</strong>
      </td>
    </tr>
    <tr>
      <td style="padding:22px;font-size:14px;line-height:1.6;color:#334155;">
        <div style="font-size:16px;font-weight:700;color:#0f172a;margin-bottom:10px;">{{title}}</div>
        <p style="margin:0 0 12px 0;">Hi {{recipient_name}},</p>
        <div>{{body}}</div>
        {{action_button}}
      </td>
    </tr>
    <tr>
      <td style="padding:12px 22px;border-top:1px solid #e2e8f0;font-size:11px;color:#64748b;">
        {{footer}}
      </td>
    </tr>
  </table>
</body>
</html>`,
    text_template: `[{{institution_name}}] {{title}} - {{body}}`,
  },
];

export const STARTER_SMS_THEMES = [
  {
    name: 'Institution Standard Header',
    slug: 'sms-institution-standard',
    category: 'general',
    description: 'Prefixes outgoing SMS with your institution short header cleanly for clear caller trust.',
    template_text: '[{{prefix}}] {{message}}',
    max_length: 160,
    sender_header: 'CAMPUS',
    is_default: true,
  },
  {
    name: 'Urgent Exam & Notice Format',
    slug: 'sms-urgent-notice',
    category: 'academic',
    description: 'Highlights urgent academic notices and exam schedules with a formal institution sign-off.',
    template_text: 'NOTICE ({{prefix}}): {{message}} - {{institution_name}}',
    max_length: 160,
    sender_header: 'NOTICE',
    is_default: false,
  },
  {
    name: 'Direct Personal Greeting',
    slug: 'sms-personal-greeting',
    category: 'student',
    description: 'Addresses students or guardians directly before delivering the core alert.',
    template_text: 'Dear {{recipient_name}}, {{message}} [{{prefix}}]',
    max_length: 160,
    sender_header: 'PORTAL',
    is_default: false,
  },
];

export function escapeHtml(input: unknown): string {
  return String(input ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function ensureStarterCommunicationThemes(): Promise<void> {
  try {
    const [emailCountRes, smsCountRes] = await Promise.all([
      queryDb('SELECT COUNT(*)::int AS total FROM platform_email_themes').catch(() => ({ rows: [{ total: 0 }] })),
      queryDb('SELECT COUNT(*)::int AS total FROM platform_sms_themes').catch(() => ({ rows: [{ total: 0 }] })),
    ]);

    if (Number(emailCountRes.rows[0]?.total || 0) === 0) {
      for (const t of STARTER_EMAIL_THEMES) {
        await queryDb(
          `INSERT INTO platform_email_themes (
             name, slug, category, description, html_template, text_template,
             primary_color, accent_color, header_logo_position, footer_text, is_default, is_active
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, TRUE)
           ON CONFLICT (slug) DO NOTHING`,
          [
            t.name,
            t.slug,
            t.category,
            t.description,
            t.html_template,
            t.text_template,
            t.primary_color,
            t.accent_color,
            t.header_logo_position,
            t.footer_text,
            t.is_default,
          ]
        ).catch(() => {});
      }
    }

    if (Number(smsCountRes.rows[0]?.total || 0) === 0) {
      for (const t of STARTER_SMS_THEMES) {
        await queryDb(
          `INSERT INTO platform_sms_themes (
             name, slug, category, description, template_text, max_length, sender_header, is_default, is_active
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)
           ON CONFLICT (slug) DO NOTHING`,
          [t.name, t.slug, t.category, t.description, t.template_text, t.max_length, t.sender_header, t.is_default]
        ).catch(() => {});
      }
    }
  } catch {
    // Non-fatal fallback
  }
}

export async function listActivePlatformCommunicationThemes(): Promise<{
  emailThemes: PlatformEmailThemeRecord[];
  smsThemes: PlatformSmsThemeRecord[];
}> {
  return fetchWithCache(
    'comm:themes:active-catalog',
    async () => {
      await ensureStarterCommunicationThemes();
      const [emailRes, smsRes] = await Promise.all([
        queryDb(
          `SELECT id, name, slug, category, description, html_template, text_template,
                  primary_color, accent_color, header_logo_position, footer_text, thumbnail_url,
                  is_default, is_active
           FROM platform_email_themes
           WHERE is_active = TRUE
           ORDER BY is_default DESC, id ASC`
        ),
        queryDb(
          `SELECT id, name, slug, category, description, template_text, max_length,
                  sender_header, is_default, is_active
           FROM platform_sms_themes
           WHERE is_active = TRUE
           ORDER BY is_default DESC, id ASC`
        ),
      ]);
      return {
        emailThemes: emailRes.rows as PlatformEmailThemeRecord[],
        smsThemes: smsRes.rows as PlatformSmsThemeRecord[],
      };
    },
    600
  );
}

export async function invalidateCommunicationThemesCache(websiteId?: number | string | null): Promise<void> {
  await invalidateCache('comm:themes:*').catch(() => {});
  if (websiteId) {
    await invalidateCache(`comm:website:${websiteId}:*`).catch(() => {});
  } else {
    await invalidateCache('comm:website:*').catch(() => {});
  }
}

export async function getActiveWebsiteCommunicationThemes(
  websiteId: number | string
): Promise<WebsiteCommunicationThemeSettings | null> {
  const numId = Number(websiteId);
  if (!Number.isFinite(numId) || numId <= 0) return null;

  return fetchWithCache(
    `comm:website:${numId}:settings`,
    async () => {
      await ensureStarterCommunicationThemes();
      const [siteRes, settingsRes, catalog] = await Promise.all([
        queryDb(
          `SELECT id, name, domain, logo_url FROM websites WHERE id = $1 LIMIT 1`,
          [numId]
        ),
        queryDb(
          `SELECT website_id, email_theme_id, sms_theme_id,
                  custom_email_header, custom_email_footer, custom_sms_prefix
           FROM website_communication_theme_settings
           WHERE website_id = $1
           LIMIT 1`,
          [numId]
        ).catch(() => ({ rows: [] as any[] })),
        listActivePlatformCommunicationThemes(),
      ]);

      const site = siteRes.rows[0];
      if (!site) return null;

      const s = settingsRes.rows[0] || null;
      const emailTheme =
        catalog.emailThemes.find((t) => Number(t.id) === Number(s?.email_theme_id)) ||
        catalog.emailThemes.find((t) => t.is_default) ||
        catalog.emailThemes[0] ||
        null;
      const smsTheme =
        catalog.smsThemes.find((t) => Number(t.id) === Number(s?.sms_theme_id)) ||
        catalog.smsThemes.find((t) => t.is_default) ||
        catalog.smsThemes[0] ||
        null;

      return {
        website_id: Number(site.id),
        website_name: String(site.name || 'Campus Portal'),
        website_domain: site.domain || null,
        website_logo_url: site.logo_url || null,
        email_theme_id: s?.email_theme_id ? Number(s.email_theme_id) : emailTheme?.id || null,
        sms_theme_id: s?.sms_theme_id ? Number(s.sms_theme_id) : smsTheme?.id || null,
        custom_email_header: s?.custom_email_header || null,
        custom_email_footer: s?.custom_email_footer || null,
        custom_sms_prefix: s?.custom_sms_prefix || null,
        email_theme: emailTheme,
        sms_theme: smsTheme,
      };
    },
    600
  );
}

export interface RenderEmailWithThemeParams {
  theme?: PlatformEmailThemeRecord | null;
  institutionName?: string | null;
  logoUrl?: string | null;
  subject: string;
  recipientName?: string | null;
  bodyParagraphs?: string[];
  bodyHtml?: string | null;
  actionUrl?: string | null;
  actionText?: string | null;
  customHeader?: string | null;
  customFooter?: string | null;
  primaryColorOverride?: string | null;
  accentColorOverride?: string | null;
}

export function renderEmailWithTheme(params: RenderEmailWithThemeParams): {
  html: string;
  text: string;
} {
  const {
    theme,
    institutionName = 'Campus Portal',
    logoUrl = null,
    subject,
    recipientName = 'Recipient',
    bodyParagraphs = [],
    bodyHtml = null,
    actionUrl = null,
    actionText = null,
    customHeader = null,
    customFooter = null,
    primaryColorOverride = null,
    accentColorOverride = null,
  } = params;

  const safeInst = escapeHtml(institutionName || 'Campus Portal');
  const safeSubject = escapeHtml(subject || 'Notification');
  const safeRecipient = escapeHtml(recipientName || 'Recipient');
  const safeHeader = escapeHtml(customHeader || 'Official Institutional Communication');
  const safeFooter = escapeHtml(customFooter || theme?.footer_text || `Sent via ${institutionName || 'Campus Portal'}`);
  const primaryColor = /^#[0-9a-fA-F]{3,8}$/.test(String(primaryColorOverride || theme?.primary_color || ''))
    ? String(primaryColorOverride || theme?.primary_color)
    : '#2457E8';
  const accentColor = /^#[0-9a-fA-F]{3,8}$/.test(String(accentColorOverride || theme?.accent_color || ''))
    ? String(accentColorOverride || theme?.accent_color)
    : '#16B9F5';

  const safeLogo = logoUrl ? sanitizeSafeUrl(logoUrl, '') : '';
  const logoAlign = theme?.header_logo_position === 'right' ? 'left' : theme?.header_logo_position === 'center' ? 'center' : 'right';
  const logoHtml = safeLogo
    ? `<img src="${escapeHtml(safeLogo)}" alt="${safeInst}" style="height:38px;width:auto;max-width:140px;object-fit:contain;border-radius:6px;background:#ffffff;padding:2px;" />`
    : '';

  const cleanedActionUrl = actionUrl ? sanitizeSafeUrl(String(actionUrl).trim(), '') : '';
  const safeActionUrl = /^https?:\/\/[^/\s]+/i.test(cleanedActionUrl) ? cleanedActionUrl : '';
  const actionButton =
    safeActionUrl && actionText
      ? `<div style="margin:22px 0 6px 0;"><a href="${escapeHtml(safeActionUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:${primaryColor};color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:600;font-size:13px;">${escapeHtml(actionText)}</a><div style="margin-top:8px;font-size:11px;color:#64748b;word-break:break-all;">Direct link: ${escapeHtml(safeActionUrl)}</div></div>`
      : '';

  const renderedBodyHtml = bodyHtml
    ? bodyHtml
    : bodyParagraphs
        .filter((p) => String(p || '').trim().length > 0)
        .map((p) => `<p style="margin:0 0 12px 0;">${p}</p>`)
        .join('');

  const plainBody = bodyParagraphs.length > 0
    ? bodyParagraphs.map((p) => p.replace(/<[^>]+>/g, '')).join('\n\n')
    : String(renderedBodyHtml || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  const htmlTpl = theme?.html_template || STARTER_EMAIL_THEMES[0].html_template;
  const html = htmlTpl
    .replace(/\{\{institution_name\}\}/g, safeInst)
    .replace(/\{\{website_name\}\}/g, safeInst)
    .replace(/\{\{subject\}\}/g, safeSubject)
    .replace(/\{\{title\}\}/g, safeSubject)
    .replace(/\{\{recipient_name\}\}/g, safeRecipient)
    .replace(/\{\{header\}\}/g, safeHeader)
    .replace(/\{\{footer\}\}/g, safeFooter)
    .replace(/\{\{primary_color\}\}/g, primaryColor)
    .replace(/\{\{accent_color\}\}/g, accentColor)
    .replace(/\{\{logo_html\}\}/g, logoHtml)
    .replace(/\{\{logo_align\}\}/g, logoAlign)
    .replace(/\{\{action_button\}\}/g, actionButton)
    .replace(/\{\{body\}\}/g, renderedBodyHtml)
    .replace(/\{\{content\}\}/g, renderedBodyHtml)
    .replace(/\{\{year\}\}/g, String(new Date().getFullYear()));

  const textTpl = theme?.text_template || STARTER_EMAIL_THEMES[0].text_template;
  const text = textTpl
    .replace(/\{\{institution_name\}\}/g, String(institutionName || 'Campus Portal'))
    .replace(/\{\{website_name\}\}/g, String(institutionName || 'Campus Portal'))
    .replace(/\{\{subject\}\}/g, String(subject || 'Notification'))
    .replace(/\{\{title\}\}/g, String(subject || 'Notification'))
    .replace(/\{\{recipient_name\}\}/g, String(recipientName || 'Recipient'))
    .replace(/\{\{header\}\}/g, String(customHeader || ''))
    .replace(/\{\{footer\}\}/g, String(customFooter || theme?.footer_text || ''))
    .replace(/\{\{body\}\}/g, plainBody)
    .replace(/\{\{content\}\}/g, plainBody)
    .replace(/\{\{year\}\}/g, String(new Date().getFullYear()));

  return { html, text };
}

export interface RenderSmsWithThemeParams {
  theme?: PlatformSmsThemeRecord | null;
  institutionName?: string | null;
  recipientName?: string | null;
  message: string;
  customPrefix?: string | null;
}

export function renderSmsWithTheme(params: RenderSmsWithThemeParams): string {
  const { theme, institutionName = 'Campus', recipientName = 'Student', message, customPrefix = null } = params;
  const cleanMsg = String(message || '').trim();
  if (!cleanMsg) return '';

  const prefix = String(customPrefix || theme?.sender_header || institutionName || 'CAMPUS')
    .trim()
    .slice(0, 40);

  if (cleanMsg.startsWith(`[${prefix}]`) || cleanMsg.startsWith(`NOTICE (${prefix})`)) {
    return cleanMsg;
  }

  const tpl = theme?.template_text || '{{prefix}}: {{message}}';
  return tpl
    .replace(/\{\{prefix\}\}/g, prefix)
    .replace(/\{\{sender_header\}\}/g, prefix)
    .replace(/\{\{institution_name\}\}/g, String(institutionName || prefix).trim())
    .replace(/\{\{recipient_name\}\}/g, String(recipientName || 'Student').trim())
    .replace(/\{\{message\}\}/g, cleanMsg)
    .replace(/\{\{body\}\}/g, cleanMsg)
    .replace(/\s+/g, ' ')
    .trim();
}

export async function enqueueWebsiteNotificationJob(
  websiteId: number | string,
  channel: 'sms' | 'email',
  jobPayload: Record<string, any>
): Promise<{ queuedInRedis: boolean; queueLength: number }> {
  const numId = Number(websiteId);
  if (!Number.isFinite(numId) || numId <= 0) {
    return { queuedInRedis: false, queueLength: 0 };
  }
  try {
    const client = (await ensureRedisReady()) || getRedisClient();
    if (!client || !isRedisConnected()) {
      return { queuedInRedis: false, queueLength: 0 };
    }
    const key = `comm:queue:${channel}:${numId}`;
    const safeItem = JSON.stringify({
      ...jobPayload,
      queuedAt: new Date().toISOString(),
    });
    const queueLength = await client.rpush(key, safeItem);
    await client.expire(key, 86400);
    return { queuedInRedis: true, queueLength: Number(queueLength || 0) };
  } catch {
    return { queuedInRedis: false, queueLength: 0 };
  }
}

export async function dequeueWebsiteNotificationJob(
  websiteId: number | string,
  channel: 'sms' | 'email'
): Promise<Record<string, any> | null> {
  const numId = Number(websiteId);
  if (!Number.isFinite(numId) || numId <= 0) return null;
  try {
    const client = getRedisClient();
    if (!client || !isRedisConnected()) return null;
    const raw = await client.lpop(`comm:queue:${channel}:${numId}`);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}
