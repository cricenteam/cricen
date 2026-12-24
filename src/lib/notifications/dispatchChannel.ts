import { sendSms, normalizePhoneNumber } from '../database/smsSender';
import { sendEmail, buildStyledEmail } from '../database/mailer';
import { getWebsiteMonthlyUsageAndLimits } from '../database/usageLimiter';
import { getActiveWebsiteCommunicationThemes, renderEmailWithTheme } from '../communications/themeRenderer';
import { ZENDSMS_API_KEY } from '../database/secret';

export interface SmartNotifyParams {
  websiteId: number | string;
  websiteName?: string;
  phone?: string | null;
  email?: string | null;
  recipientName?: string | null;
  recipientType?: 'student' | 'applicant' | 'teacher' | 'officer' | 'admin' | 'other';
  recipientId?: number | string | null;
  purpose: string;
  smsMessage: string;
  emailSubject: string;
  emailParagraphs: string[];
  emailHtml?: string;
  steps?: string[];
  code?: string;
  codeLabel?: string;
  expiryText?: string;
  actionUrl?: string;
  actionText?: string;
  ip?: string | null;
}

export interface SmartNotifyResult {
  channel: 'sms' | 'email' | 'none';
  smsAttempted: boolean;
  smsSent: boolean;
  emailSent: boolean;
  fallbackUsed: boolean;
  reason?: string;
}

/**
 * Send notification via SMS when package allowance, quota, gateway config, and phone permit;
 * otherwise automatically fall back to Mailer so notifications are reliably delivered.
 */
export async function notifyRecipientWithSmsFallback(
  params: SmartNotifyParams
): Promise<SmartNotifyResult> {
  const {
    websiteId,
    websiteName = 'Campus Portal',
    phone,
    email,
    recipientName = 'Recipient',
    recipientType = 'student',
    recipientId = null,
    purpose,
    smsMessage,
    emailSubject,
    emailParagraphs,
    emailHtml = '',
    steps,
    code,
    codeLabel,
    expiryText,
    actionUrl,
    actionText,
    ip = null,
  } = params;

  const cleanPhone = normalizePhoneNumber(phone || '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const hasSmsGateway = Boolean(ZENDSMS_API_KEY || process.env.ZENDSMS_API_KEY || process.env.SMS_API_KEY);

  let fallbackReason = '';
  let smsAttempted = false;

  if (cleanPhone && hasSmsGateway) {
    try {
      const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
      if (!limits.isSmsAllowed || limits.monthlySms <= 0) {
        fallbackReason = 'SMS not included in current package';
      } else if (!limits.canSendSms) {
        fallbackReason = `Monthly SMS limit reached (${limits.smsCount}/${limits.monthlySms})`;
      } else {
        smsAttempted = true;
        await sendSms({
          to: cleanPhone,
          message: smsMessage,
          purpose,
          userId: recipientId,
          userType: recipientType,
          recipientName,
          ip,
          websiteId,
        });
        return {
          channel: 'sms',
          smsAttempted: true,
          smsSent: true,
          emailSent: false,
          fallbackUsed: false,
        };
      }
    } catch (smsErr: any) {
      fallbackReason = smsErr?.message || 'SMS dispatch failed';
    }
  } else if (!cleanPhone) {
    fallbackReason = 'No phone number provided';
  } else {
    fallbackReason = 'SMS gateway not configured';
  }

  if (cleanEmail && cleanEmail.includes('@')) {
    try {
      let html = emailHtml || '';
      let renderedText = emailParagraphs.map((p) => p.replace(/<[^>]+>/g, '')).join('\n\n');
      if (!html) {
        try {
          const commThemes = await getActiveWebsiteCommunicationThemes(websiteId);
          if (commThemes?.email_theme) {
            const extraParagraphs: string[] = [...emailParagraphs];
            if (code) {
              extraParagraphs.push(`<strong>${codeLabel || 'Verification Code'}:</strong> <code style="font-family:monospace;font-size:16px;font-weight:700;">${code}</code>`);
            }
            if (Array.isArray(steps) && steps.length > 0) {
              extraParagraphs.push(`<strong>Instructions:</strong><br/>${steps.map((s, i) => `${i + 1}. ${s}`).join('<br/>')}`);
            }
            if (expiryText) {
              extraParagraphs.push(`<em>Time Limit: ${expiryText}</em>`);
            }
            const rendered = renderEmailWithTheme({
              theme: commThemes.email_theme,
              institutionName: commThemes.website_name || websiteName,
              logoUrl: commThemes.website_logo_url,
              subject: emailSubject,
              recipientName: recipientName || 'Student / Applicant',
              bodyParagraphs: extraParagraphs,
              actionUrl,
              actionText,
              customHeader: commThemes.custom_email_header,
              customFooter: commThemes.custom_email_footer,
            });
            html = rendered.html;
            renderedText = rendered.text;
          }
        } catch {
          html = '';
        }
      }
      if (!html) {
        html = buildStyledEmail({
          title: emailSubject,
          subtitle: websiteName,
          institutionName: websiteName,
          recipientName: recipientName || 'Student / Applicant',
          bodyParagraphs: emailParagraphs,
          steps,
          code,
          codeLabel,
          expiryText,
          actionUrl,
          actionText,
          footerNote: `Sent automatically by ${websiteName}.`,
        });
      }
      await sendEmail({
        to: cleanEmail,
        toName: recipientName || cleanEmail,
        subject: emailSubject,
        html,
        text: renderedText,
        websiteId,
        recipientType,
        recipientId,
        purpose,
        ip,
      });
      return {
        channel: 'email',
        smsAttempted,
        smsSent: false,
        emailSent: true,
        fallbackUsed: true,
        reason: fallbackReason,
      };
    } catch (mailErr: any) {
      return {
        channel: 'none',
        smsAttempted,
        smsSent: false,
        emailSent: false,
        fallbackUsed: true,
        reason: `${fallbackReason}; email fallback failed: ${mailErr?.message || 'error'}`,
      };
    }
  }

  return {
    channel: 'none',
    smsAttempted,
    smsSent: false,
    emailSent: false,
    fallbackUsed: false,
    reason: fallbackReason || 'No valid phone or email available',
  };
}
