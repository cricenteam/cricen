import { queryDb } from './db';
import {
  BREVO_API_KEY,
  BREVO_SENDER_EMAIL,
  BREVO_SENDER_NAME,
  BREVO_URL,
} from './secret';
import { checkMailQuota } from './usageLimiter';
import { recordSentMail } from '../redis/redisClient';
import { getActiveWebsiteCommunicationThemes, renderEmailWithTheme } from '../communications/themeRenderer';
import { sanitizeSafeUrl } from '../themes/validation';

function escapeEmailHtml(val: string): string {
  return String(val || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isValidHttpUrl(url: string | null | undefined): string {
  if (!url) return '';
  const cleaned = sanitizeSafeUrl(String(url).trim(), '');
  if (!cleaned) return '';
  if (/^https?:\/\/[^/\s]+/i.test(cleaned)) {
    return cleaned;
  }
  return '';
}

export function maskApiKey(key: string | null | undefined): string {
  if (!key) return '';
  const str = String(key).trim();
  if (str.length <= 10) return '••••••••';
  return str.slice(0, 8) + '••••••••••••••••' + str.slice(-4);
}

export interface BuildStyledEmailParams {
  title?: string;
  subtitle?: string;
  recipientName?: string;
  bodyParagraphs?: string[];
  steps?: string[];
  expiryText?: string;
  code?: string;
  codeLabel?: string;
  previewText?: string;
  bodyHtml?: string;
  bodyContent?: string;
  actionUrl?: string | null;
  actionText?: string | null;
  ctaButton?: { label?: string; url?: string } | null;
  footerNote?: string;
  extraHtml?: string;
  institutionName?: string | null;
  senderName?: string | null;
  websiteName?: string | null;
}

export function buildStyledEmail({
  title,
  subtitle,
  recipientName,
  bodyParagraphs,
  steps,
  expiryText,
  code,
  codeLabel,
  previewText = '',
  bodyHtml = '',
  bodyContent = '',
  actionUrl = null,
  actionText = null,
  ctaButton = null,
  footerNote = '',
  extraHtml = '',
  institutionName = null,
  senderName = null,
  websiteName = null
}: BuildStyledEmailParams): string {
  const rawBrand = institutionName || senderName || websiteName || BREVO_SENDER_NAME || 'Cricen Ltd';
  const brandName = escapeEmailHtml(rawBrand);
  const safeTitle = title ? escapeEmailHtml(title) : '';
  const safeSubtitle = subtitle ? escapeEmailHtml(subtitle) : '';
  const safeRecipient = recipientName ? escapeEmailHtml(recipientName) : '';
  const safeCode = code ? escapeEmailHtml(code) : '';
  const safeCodeLabel = escapeEmailHtml(codeLabel || 'Security Verification Code');
  const safeExpiry = expiryText ? escapeEmailHtml(expiryText) : '';
  const safeFooterNote = footerNote ? escapeEmailHtml(footerNote) : '';

  const stepsHtml = Array.isArray(steps) && steps.length > 0
    ? `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 20px 0; background-color: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px;">
        <tr>
          <td style="padding: 16px 20px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #2457E8; margin-bottom: 10px;">Step-by-Step Instructions</div>
            <ol style="margin: 0; padding-left: 18px; color: #1e293b; font-size: 13px; line-height: 1.65;">
              ${steps.filter((s) => String(s || '').trim().length > 0).map((s) => `<li style="margin-bottom: 6px;">${escapeEmailHtml(s)}</li>`).join('')}
            </ol>
          </td>
        </tr>
      </table>
    `
    : '';

  const expiryBadgeHtml = safeExpiry
    ? `
      <div style="margin: 14px 0; padding: 10px 14px; background-color: #eff6ff; border-left: 4px solid #2457E8; border-radius: 4px; font-size: 12px; font-weight: 600; color: #101B3F;">
        Time Limit: ${safeExpiry}
      </div>
    `
    : '';

  const codeBoxHtml = safeCode
    ? `
      <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 22px 0; background-color: #f1f5f9; border: 1px solid #94a3b8; border-radius: 10px;">
        <tr>
          <td align="center" style="padding: 20px 16px;">
            <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: #334155; margin-bottom: 8px;">${safeCodeLabel}</div>
            <div style="font-family: 'Courier New', Courier, monospace; font-size: 30px; font-weight: 700; letter-spacing: 0.24em; color: #101B3F; background-color: #ffffff; display: inline-block; padding: 10px 18px; border: 1px solid #cbd5e1; border-radius: 6px;">${safeCode}</div>
          </td>
        </tr>
      </table>
    `
    : '';

  let computedHtml = bodyHtml || bodyContent;
  if (!computedHtml) {
    const parts: string[] = [];
    if (safeRecipient) {
      parts.push(`<p style="margin: 0 0 14px 0; color: #0f172a; font-weight: 600;">Hello ${safeRecipient},</p>`);
    }
    if (safeSubtitle) {
      parts.push(`<p style="margin: 0 0 14px 0; font-size: 13px; font-weight: 600; color: #475569;">${safeSubtitle}</p>`);
    }
    if (bodyParagraphs && bodyParagraphs.length > 0) {
      for (const p of bodyParagraphs) {
        parts.push(`<p style="margin: 0 0 14px 0; color: #1e293b;">${p}</p>`);
      }
    }
    computedHtml = parts.join('');
  }

  const finalActionUrl = isValidHttpUrl(actionUrl || ctaButton?.url || null);
  const finalActionText = actionText || ctaButton?.label || '';
  const actionButton = finalActionUrl && finalActionText ? `
    <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="margin: 24px 0 16px 0;">
      <tr>
        <td align="left">
          <a href="${escapeEmailHtml(finalActionUrl)}" target="_blank" rel="noopener noreferrer" style="display: inline-block; background-color: #2457E8; color: #ffffff; text-decoration: none; padding: 13px 24px; border-radius: 8px; font-weight: 600; font-size: 14px; letter-spacing: 0.01em;">
            ${escapeEmailHtml(finalActionText)}
          </a>
        </td>
      </tr>
      <tr>
        <td style="padding-top: 10px; font-size: 11px; color: #475569; word-break: break-all;">
          If the button does not open, copy and paste this verified link into your browser:<br />
          <a href="${escapeEmailHtml(finalActionUrl)}" target="_blank" rel="noopener noreferrer" style="color: #2457E8; text-decoration: underline;">${escapeEmailHtml(finalActionUrl)}</a>
        </td>
      </tr>
    </table>
  ` : '';

  const preheader = previewText ? `
    <div style="display: none; max-height: 0px; overflow: hidden;">
      ${escapeEmailHtml(previewText)}
    </div>
  ` : '';

  const footer = safeFooterNote ? `
    <p style="margin: 22px 0 0 0; font-size: 12px; color: #475569; line-height: 1.6; border-top: 1px solid #e2e8f0; padding-top: 16px;">
      ${safeFooterNote}
    </p>
  ` : '';

  return `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${safeTitle || brandName}</title>
</head>
<body style="margin: 0; padding: 0; background-color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; color: #0f172a;">
  ${preheader}
  <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color: #f8fafc; padding: 28px 14px;">
    <tr>
      <td align="center">
        <table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width: 600px; background-color: #ffffff; border: 1px solid #cbd5e1; border-top: 4px solid #2457E8; border-radius: 10px; overflow: hidden;">
          <tr>
            <td style="padding: 22px 28px; background-color: #101B3F;">
              <div style="font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.1em; color: #16B9F5; margin-bottom: 4px;">Official Notification</div>
              <h2 style="margin: 0; color: #ffffff; font-size: 18px; font-weight: 700; letter-spacing: -0.01em;">
                ${brandName}
              </h2>
            </td>
          </tr>
          <tr>
            <td style="padding: 28px;">
              ${safeTitle ? `<h1 style="margin: 0 0 18px 0; font-size: 20px; font-weight: 700; color: #101B3F; line-height: 1.3;">${safeTitle}</h1>` : ''}
              <div style="font-size: 14px; line-height: 1.65; color: #1e293b;">
                ${computedHtml}
                ${codeBoxHtml}
                ${stepsHtml}
                ${expiryBadgeHtml}
                ${extraHtml}
              </div>
              ${actionButton}
              ${footer}
            </td>
          </tr>
          <tr>
            <td style="padding: 20px 32px; background-color: #f1f5f9; border-top: 1px solid #e2e8f0; text-align: center;">
              <p style="margin: 0; font-size: 12px; color: #64748b;">
                © ${new Date().getFullYear()} ${brandName}. All rights reserved.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();
}

export interface LogEmailAttemptParams {
  websiteId?: string | number | null;
  recipient: string;
  recipientName?: string | null;
  userType?: string;
  userId?: string | number | null;
  purpose?: string;
  subject: string;
  content?: string | null;
  channel?: string;
  provider?: string;
  senderEmail?: string | null;
  senderName?: string | null;
  status?: string;
  messageId?: string | null;
  failureReason?: string | null;
  ip?: string | null;
}

export async function logEmailAttempt({
  websiteId = null,
  recipient,
  recipientName = null,
  userType = 'system',
  userId = null,
  purpose = 'general',
  subject,
  content = null,
  channel = 'email',
  provider = 'brevo',
  senderEmail = null,
  senderName = null,
  status = 'Sent',
  messageId = null,
  failureReason = null,
  ip = null
}: LogEmailAttemptParams): Promise<void> {
  try {
    await queryDb(
      `INSERT INTO email_logs (
        website_id, recipient, recipient_name, user_type, user_id,
        purpose, subject, content, channel, provider,
        sender_email, sender_name, status, message_id, failure_reason, ip_address
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
      [
        websiteId ? Number(websiteId) : null,
        String(recipient || '').trim(),
        recipientName ? String(recipientName).trim() : null,
        String(userType || 'system').trim(),
        userId ? Number(userId) : null,
        String(purpose || 'general').trim(),
        String(subject || 'System Notification').trim(),
        content ? String(content).trim() : null,
        String(channel || 'email').trim(),
        String(provider || 'brevo').trim(),
        senderEmail ? String(senderEmail).trim() : null,
        senderName ? String(senderName).trim() : null,
        String(status || 'Sent').trim(),
        messageId ? String(messageId).trim() : null,
        failureReason ? String(failureReason).trim() : null,
        ip ? String(ip).trim() : null
      ]
    );
  } catch (err: any) {
    console.error('Failed to log email dispatch:', err.message);
  }
}

export interface EmailAttachment {
  name: string;
  content?: string;
  url?: string;
  type?: string;
  size?: number;
}

export interface SendEmailParams {
  to: string;
  toName?: string | null;
  subject: string;
  html?: string | null;
  text?: string | null;
  attachments?: EmailAttachment[] | null;
  fromEmail?: string | null;
  fromName?: string | null;
  websiteId?: string | number | null;
  recipientType?: string;
  recipientId?: string | number | null;
  purpose?: string;
  ip?: string | null;
}

export async function sendEmail({
  to,
  toName,
  subject,
  html,
  text,
  attachments = null,
  fromEmail,
  fromName,
  websiteId = null,
  recipientType = 'system',
  recipientId = null,
  purpose = 'general',
  ip = null
}: SendEmailParams): Promise<any> {
  const recipientEmail = String(to || '').trim().toLowerCase();
  if (!recipientEmail || !recipientEmail.includes('@')) {
    throw new Error('Invalid recipient email address.');
  }

  const emailSubject = String(subject || 'Notification').trim();
  const effectiveFromName = fromName || BREVO_SENDER_NAME || 'Disibin';
  const effectiveFromEmail = fromEmail || BREVO_SENDER_EMAIL || 'contact@disibin.com';
  const fromFormatted = `"${effectiveFromName.replace(/"/g, '')}" <${effectiveFromEmail}>`;

  let finalHtml = html || (text ? `<p style="font-family: sans-serif; font-size: 14px; line-height: 1.6; color: #0f172a;">${text.replace(/\n/g, '<br/>')}</p>` : '');
  let finalText = text || (html ? html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim() : '');

  if (websiteId) {
    await checkMailQuota(websiteId, 1);
    if (!html && finalText) {
      try {
        const commThemes = await getActiveWebsiteCommunicationThemes(websiteId);
        if (commThemes?.email_theme) {
          const themed = renderEmailWithTheme({
            theme: commThemes.email_theme,
            institutionName: commThemes.website_name,
            logoUrl: commThemes.website_logo_url,
            subject: emailSubject,
            recipientName: toName || 'Recipient',
            bodyParagraphs: finalText.split(/\n{2,}/).filter(Boolean),
            customHeader: commThemes.custom_email_header,
            customFooter: commThemes.custom_email_footer,
          });
          finalHtml = themed.html;
          finalText = themed.text;
        }
      } catch {
        // Fallback to plain wrapped HTML
      }
    }
  }

  const apiKey = BREVO_API_KEY || process.env.BREVO_API_KEY || '';
  const brevoEndpoint = BREVO_URL || 'https://api.brevo.com/v3/smtp/email';

  if (!apiKey) {
    const simulatedId = `sim_brevo_${Date.now()}_${Math.random().toString(36).substring(2, 8)}`;

    await logEmailAttempt({
      websiteId,
      recipient: recipientEmail,
      recipientName: toName || null,
      userType: recipientType,
      userId: recipientId,
      purpose,
      subject: emailSubject,
      content: finalText || emailSubject,
      channel: 'email',
      provider: 'brevo',
      senderEmail: effectiveFromEmail,
      senderName: effectiveFromName,
      status: 'Simulated',
      messageId: simulatedId,
      failureReason: null,
      ip
    });

    if (websiteId) {
      await recordSentMail({
        websiteId,
        recipientType: recipientType || 'student',
        recipientId,
        recipientIdentifier: recipientEmail,
        recipientName: toName || null,
        type: purpose || 'general',
        subject: emailSubject,
        content: finalText || emailSubject,
        status: 'Simulated',
        failureReason: null,
        provider: 'brevo'
      });
    }

    return {
      success: true,
      simulated: true,
      id: simulatedId,
      provider: 'brevo',
      from: fromFormatted,
      to: recipientEmail,
      subject: emailSubject,
      dispatchedAt: new Date().toISOString()
    };
  }

  try {
    const brevoAttachments = Array.isArray(attachments)
      ? attachments
          .filter((a) => a && a.name && (a.content || a.url))
          .map((a) => (a.content ? { name: String(a.name), content: String(a.content) } : { name: String(a.name), url: String(a.url) }))
      : [];

    const payload: any = {
      sender: {
        name: effectiveFromName,
        email: effectiveFromEmail
      },
      to: [
        {
          email: recipientEmail,
          name: toName ? String(toName).trim() : recipientEmail
        }
      ],
      subject: emailSubject,
      htmlContent: finalHtml
    };
    if (finalText) {
      payload.textContent = finalText;
    }
    if (brevoAttachments.length > 0) {
      payload.attachment = brevoAttachments;
    }

    const res = await fetch(brevoEndpoint, {
      method: 'POST',
      headers: {
        'accept': 'application/json',
        'api-key': apiKey,
        'content-type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    const data: any = await res.json().catch(() => ({}));
    const messageId = data?.messageId || data?.id || (Array.isArray(data?.messageIds) ? data.messageIds[0] : null);

    if (res.ok && messageId) {
      const finalMsgId = String(messageId);
      await logEmailAttempt({
        websiteId,
        recipient: recipientEmail,
        recipientName: toName || null,
        userType: recipientType,
        userId: recipientId,
        purpose,
        subject: emailSubject,
        content: finalText || emailSubject,
        channel: 'email',
        provider: 'brevo',
        senderEmail: effectiveFromEmail,
        senderName: effectiveFromName,
        status: 'Sent',
        messageId: finalMsgId,
        failureReason: null,
        ip
      });

      if (websiteId) {
        await recordSentMail({
          websiteId,
          recipientType: recipientType || 'student',
          recipientId,
          recipientIdentifier: recipientEmail,
          recipientName: toName || null,
          type: purpose || 'general',
          subject: emailSubject,
          content: finalText || emailSubject,
          status: 'Sent',
          failureReason: null,
          provider: 'brevo'
        });
      }

      return {
        success: true,
        id: finalMsgId,
        provider: 'brevo',
        from: fromFormatted,
        to: recipientEmail,
        subject: emailSubject,
        dispatchedAt: new Date().toISOString()
      };
    } else {
      const errMsg = data?.message || data?.error || (data?.code ? `${data.code}: ${data.message || 'Error'}` : null) || `Brevo delivery failed with status ${res.status}`;

      await logEmailAttempt({
        websiteId,
        recipient: recipientEmail,
        recipientName: toName || null,
        userType: recipientType,
        userId: recipientId,
        purpose,
        subject: emailSubject,
        content: finalText || emailSubject,
        channel: 'email',
        provider: 'brevo',
        senderEmail: effectiveFromEmail,
        senderName: effectiveFromName,
        status: 'Failed',
        messageId: null,
        failureReason: errMsg,
        ip
      });

      if (websiteId) {
        await recordSentMail({
          websiteId,
          recipientType: recipientType || 'student',
          recipientId,
          recipientIdentifier: recipientEmail,
          recipientName: toName || null,
          type: purpose || 'general',
          subject: emailSubject,
          content: finalText || emailSubject,
          status: 'Failed',
          failureReason: errMsg,
          provider: 'brevo'
        });
      }

      throw new Error(errMsg);
    }
  } catch (err: any) {
    await logEmailAttempt({
      websiteId,
      recipient: recipientEmail,
      recipientName: toName || null,
      userType: recipientType,
      userId: recipientId,
      purpose,
      subject: emailSubject,
      content: finalText || emailSubject,
      channel: 'email',
      provider: 'brevo',
      senderEmail: effectiveFromEmail,
      senderName: effectiveFromName,
      status: 'Failed',
      messageId: null,
      failureReason: err.message,
      ip
    });

    if (websiteId) {
      await recordSentMail({
        websiteId,
        recipientType: recipientType || 'student',
        recipientId,
        recipientIdentifier: recipientEmail,
        recipientName: toName || null,
        type: purpose || 'general',
        subject: emailSubject,
        content: finalText || emailSubject,
        status: 'Failed',
        failureReason: err.message,
        provider: 'brevo'
      });
    }

    throw err;
  }
}

const Mailer = {
  sendEmail,
  buildStyledEmail,
  logEmailAttempt,
  maskApiKey
};

export default Mailer;
