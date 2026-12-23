import { queryDb } from 'src/lib/database/db';
import {
  BREVO_API_KEY,
  BREVO_SENDER_EMAIL,
  BREVO_SENDER_NAME,
  BREVO_URL,
  ZENDSMS_API_KEY,
  ZENDSMS_SENDER_ID,
  ZENDSMS_URL,
} from 'src/lib/database/secret';
import { checkMailQuota, checkSmsQuota, getWebsiteMonthlyUsageAndLimits } from 'src/lib/database/usageLimiter';
import { normalizePhoneNumber, logSmsAttempt } from 'src/lib/database/smsSender';
import { logEmailAttempt } from 'src/lib/database/mailer';
import { decryptCredentials } from 'src/lib/tenant-gateways/crypto';
import { fetchWithCache, invalidateCache, recordSentMail, recordSentSms } from 'src/lib/redis/redisClient';
import {
  enqueueWebsiteNotificationJob,
  getActiveWebsiteCommunicationThemes,
  renderEmailWithTheme,
  renderSmsWithTheme,
} from './themeRenderer';

export type CommunicationEventPurpose =
  | 'education_fee_due'
  | 'attendance_report'
  | 'hostel_fee'
  | 'new_course_launch'
  | 'absent_report'
  | 'result'
  | 'notice'
  | 'exam';

export const COMMUNICATION_EVENT_PURPOSES: Array<{
  code: CommunicationEventPurpose;
  label: string;
  description: string;
  defaultSubject: string;
  defaultSmsTemplate: string;
}> = [
  {
    code: 'education_fee_due',
    label: 'Education Fee Due & Reminders',
    description: 'Triggered when tuition or education fee dues are generated or remain unpaid.',
    defaultSubject: 'Tuition & Education Fee Invoice Due',
    defaultSmsTemplate: 'Fee Due: {{amount}} for {{title}} (Inv: {{invoice_no}}). Due by {{due_date}}.',
  },
  {
    code: 'attendance_report',
    label: 'Attendance Report',
    description: 'Daily/periodical attendance summary sent to students or guardians.',
    defaultSubject: 'Daily Attendance Report',
    defaultSmsTemplate: 'Attendance update for {{recipient_name}}: {{message}}',
  },
  {
    code: 'hostel_fee',
    label: 'Hostel Fee & Seat Allocation',
    description: 'Triggered on seat booking admission fee, recurring monthly/quarterly/yearly hostel bills.',
    defaultSubject: 'Hostel Fee & Seat Notification',
    defaultSmsTemplate: 'Hostel Notice: {{message}}',
  },
  {
    code: 'new_course_launch',
    label: 'New Course Launch',
    description: 'Announce newly published courses to enrolled learners and students.',
    defaultSubject: 'New Course Available for Enrollment',
    defaultSmsTemplate: 'New Course Launched: {{message}}',
  },
  {
    code: 'absent_report',
    label: 'Absentee Alert Report',
    description: 'Immediate alert when a student is marked absent during rollcall.',
    defaultSubject: 'Student Absence Notification',
    defaultSmsTemplate: 'Absent Alert: {{recipient_name}} was marked absent today. {{message}}',
  },
  {
    code: 'result',
    label: 'Exam & Academic Result Published',
    description: 'Sent when processed exam results and digital mark sheets are published.',
    defaultSubject: 'Academic Result Published',
    defaultSmsTemplate: 'Result Published: {{message}}',
  },
  {
    code: 'notice',
    label: 'Official Notice Published',
    description: 'Broadcast newly published campus circulars and official notices.',
    defaultSubject: 'New Campus Notice Published',
    defaultSmsTemplate: 'Notice: {{message}}',
  },
  {
    code: 'exam',
    label: 'Exam Schedule & Reminder',
    description: 'Sent when exam routines, seat plans, or exam fee deadlines open.',
    defaultSubject: 'Examination Schedule & Fee Notice',
    defaultSmsTemplate: 'Exam Notice: {{message}}',
  },
];

export async function ensureWebsiteCommunicationPurposes(websiteId: number): Promise<void> {
  for (const item of COMMUNICATION_EVENT_PURPOSES) {
    await queryDb(
      `INSERT INTO website_communication_purpose_assignments (
         website_id, purpose, dispatch_mode, send_email, send_sms,
         custom_email_subject, custom_sms_template, is_active
       ) VALUES ($1, $2, 'auto', TRUE, FALSE, $3, $4, TRUE)
       ON CONFLICT (website_id, purpose) DO NOTHING`,
      [websiteId, item.code, item.defaultSubject, item.defaultSmsTemplate]
    ).catch(() => {});
  }
}

export async function invalidateWebsitePurposeRoutingCache(websiteId?: number | null): Promise<void> {
  if (websiteId) {
    await invalidateCache(`comm:purpose:${websiteId}:*`).catch(() => {});
    await invalidateCache(`comm:website:${websiteId}:*`).catch(() => {});
  } else {
    await invalidateCache(`comm:purpose:*`).catch(() => {});
  }
}

function interpolateVariables(template: string, variables: Record<string, string>): string {
  let out = String(template || '');
  for (const [k, v] of Object.entries(variables)) {
    const safeKey = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    out = out.replace(new RegExp(`\\{\\{${safeKey}\\}\\}`, 'g'), String(v ?? ''));
  }
  return out;
}

async function resolvePurposeAssignment(websiteId: number, purpose: CommunicationEventPurpose) {
  return fetchWithCache(
    `comm:purpose:${websiteId}:${purpose}`,
    async () => {
      await ensureWebsiteCommunicationPurposes(websiteId);
      const res = await queryDb(
        `SELECT pa.*,
                ma.provider_code AS mailer_provider_code,
                ma.sender_email AS mailer_sender_email,
                ma.sender_name AS mailer_sender_name,
                ma.credentials AS mailer_credentials,
                ma.is_active AS mailer_is_active,
                sa.provider_code AS sms_provider_code,
                sa.sender_id AS sms_sender_id,
                sa.credentials AS sms_credentials,
                sa.is_active AS sms_is_active
         FROM website_communication_purpose_assignments pa
         LEFT JOIN website_mailer_accounts ma ON ma.id = pa.mailer_account_id AND ma.website_id = pa.website_id
         LEFT JOIN website_sms_accounts sa ON sa.id = pa.sms_account_id AND sa.website_id = pa.website_id
         WHERE pa.website_id = $1 AND pa.purpose = $2
         LIMIT 1`,
        [websiteId, purpose]
      );
      if (res.rows[0]) return res.rows[0];
      return null;
    },
    300
  );
}

async function resolveMailerAccountForWebsite(websiteId: number, preferredMailerId?: number | null) {
  if (preferredMailerId) {
    const r = await queryDb(
      `SELECT * FROM website_mailer_accounts WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
      [preferredMailerId, websiteId]
    );
    if (r.rows[0]) return r.rows[0];
  }
  const def = await queryDb(
    `SELECT * FROM website_mailer_accounts WHERE website_id = $1 AND is_active = TRUE ORDER BY is_default DESC, id ASC LIMIT 1`,
    [websiteId]
  );
  return def.rows[0] || null;
}

async function resolveSmsAccountForWebsite(websiteId: number, preferredSmsId?: number | null) {
  if (preferredSmsId) {
    const r = await queryDb(
      `SELECT * FROM website_sms_accounts WHERE id = $1 AND website_id = $2 AND is_active = TRUE LIMIT 1`,
      [preferredSmsId, websiteId]
    );
    if (r.rows[0]) return r.rows[0];
  }
  const def = await queryDb(
    `SELECT * FROM website_sms_accounts WHERE website_id = $1 AND is_active = TRUE ORDER BY is_default DESC, id ASC LIMIT 1`,
    [websiteId]
  );
  return def.rows[0] || null;
}

async function executeEmailProviderSend(params: {
  websiteId: number;
  mailerAccount: any | null;
  to: string;
  toName: string;
  subject: string;
  html: string;
  text: string;
  purpose: string;
  recipientType: string;
  recipientId: number | null;
}) {
  const { websiteId, mailerAccount, to, toName, subject, html, text, purpose, recipientType, recipientId } = params;
  await checkMailQuota(websiteId, 1);

  const providerCode = String(mailerAccount?.provider_code || 'platform_brevo').toLowerCase();
  const creds = mailerAccount?.credentials ? decryptCredentials(mailerAccount.credentials) : {};
  const fromEmail = mailerAccount?.sender_email || creds.sender_email || BREVO_SENDER_EMAIL || 'contact@disibin.com';
  const fromName = mailerAccount?.sender_name || creds.sender_name || BREVO_SENDER_NAME || 'Cricen Campus';

  let delivered = false;
  let messageId: string | null = null;
  let status = 'Sent';
  let failureReason: string | null = null;

  try {
    if (providerCode === 'resend') {
      const key = String(creds.api_key || '');
      if (!key) throw new Error('Resend API key missing on assigned mailer account.');
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [to], subject, html, text }),
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok || !json?.id) throw new Error(json?.message || `Resend status ${res.status}`);
      delivered = true;
      messageId = String(json.id);
    } else if (providerCode === 'sendgrid') {
      const key = String(creds.api_key || '');
      if (!key) throw new Error('SendGrid API key missing on assigned mailer account.');
      const res = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to, name: toName }] }],
          from: { email: fromEmail, name: fromName },
          subject,
          content: [{ type: 'text/plain', value: text }, { type: 'text/html', value: html }],
        }),
      });
      if (!res.ok) {
        const txt = await res.text().catch(() => '');
        throw new Error(`SendGrid status ${res.status}: ${txt.slice(0, 120)}`);
      }
      delivered = true;
      messageId = res.headers.get('x-message-id') || `sg_${Date.now()}`;
    } else if (providerCode === 'mailgun') {
      const key = String(creds.api_key || '');
      const domain = String(creds.domain || '');
      if (!key || !domain) throw new Error('Mailgun api_key and domain are required.');
      const form = new URLSearchParams({ from: `${fromName} <${fromEmail}>`, to, subject, text, html });
      const res = await fetch(`https://api.mailgun.net/v3/${encodeURIComponent(domain)}/messages`, {
        method: 'POST',
        headers: { Authorization: `Basic ${Buffer.from(`api:${key}`).toString('base64')}` },
        body: form,
      });
      const json: any = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.message || `Mailgun status ${res.status}`);
      delivered = true;
      messageId = String(json?.id || `mg_${Date.now()}`);
    } else if (providerCode === 'smtp') {
      const relayUrl = String(creds.relay_url || '');
      if (!relayUrl) {
        throw new Error('HTTP SMTP relay_url missing; switch mailer to Brevo/Resend/SendGrid or supply relay_url.');
      }
      const res = await fetch(relayUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(creds.api_key ? { Authorization: `Bearer ${creds.api_key}` } : {}),
        },
        body: JSON.stringify({ fromEmail, fromName, to, toName, subject, html, text, smtp: { host: creds.host, port: creds.port } }),
      });
      if (!res.ok) throw new Error(`SMTP relay failed (${res.status})`);
      delivered = true;
      messageId = `smtp_${Date.now()}`;
    } else {
      // platform_brevo or custom brevo
      const key = providerCode === 'brevo' ? String(creds.api_key || '') : String(BREVO_API_KEY || process.env.BREVO_API_KEY || '');
      if (!key) {
        status = 'Simulated';
        messageId = `sim_brevo_${Date.now()}`;
        delivered = true;
      } else {
        const res = await fetch(BREVO_URL || 'https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { accept: 'application/json', 'api-key': key, 'content-type': 'application/json' },
          body: JSON.stringify({
            sender: { name: fromName, email: fromEmail },
            to: [{ email: to, name: toName }],
            subject,
            htmlContent: html,
            textContent: text,
          }),
        });
        const json: any = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(json?.message || `Brevo status ${res.status}`);
        delivered = true;
        messageId = String(json?.messageId || `brevo_${Date.now()}`);
      }
    }
  } catch (err: any) {
    status = 'Failed';
    failureReason = err?.message || 'Mailer error';
  }

  await logEmailAttempt({
    websiteId,
    recipient: to,
    recipientName: toName,
    userType: recipientType,
    userId: recipientId,
    purpose,
    subject,
    content: text,
    channel: 'email',
    provider: providerCode,
    senderEmail: fromEmail,
    senderName: fromName,
    status,
    messageId,
    failureReason,
  });

  await recordSentMail({
    websiteId,
    recipientType,
    recipientId,
    recipientIdentifier: to,
    recipientName: toName,
    type: purpose,
    subject,
    content: text,
    status,
    failureReason,
    provider: providerCode,
  });

  return { delivered, status, messageId, failureReason, provider: providerCode };
}

async function executeSmsProviderSend(params: {
  websiteId: number;
  smsAccount: any | null;
  to: string;
  message: string;
  purpose: string;
  recipientType: string;
  recipientId: number | null;
  recipientName: string;
}) {
  const { websiteId, smsAccount, to, message, purpose, recipientType, recipientId, recipientName } = params;
  const recipient = normalizePhoneNumber(to);
  if (!recipient) throw new Error('Invalid phone number.');
  await checkSmsQuota(websiteId, 1);

  const providerCode = String(smsAccount?.provider_code || 'platform_zendsms').toLowerCase();
  const creds = smsAccount?.credentials ? decryptCredentials(smsAccount.credentials) : {};
  const senderId = String(smsAccount?.sender_id || creds.sender_id || ZENDSMS_SENDER_ID || 'ZendSMS');
  const smsParts = Math.max(1, Math.ceil(message.length / 160));

  let delivered = false;
  let status = 'Sent';
  let failureReason: string | null = null;
  let responseCode = '200';
  let responseBody: any = {};

  try {
    if (providerCode === 'bulksmsbd') {
      const apiKey = String(creds.api_key || '');
      if (!apiKey) throw new Error('BulkSMSBD API key missing.');
      const u = `http://bulksmsbd.net/api/smsapi?api_key=${encodeURIComponent(apiKey)}&type=text&number=${encodeURIComponent(recipient)}&senderid=${encodeURIComponent(senderId)}&message=${encodeURIComponent(message)}`;
      const res = await fetch(u);
      responseBody = await res.json().catch(() => ({}));
      if (!res.ok || Number(responseBody?.response_code) !== 202 && !responseBody?.success) {
        throw new Error(responseBody?.error_message || `BulkSMSBD error (${res.status})`);
      }
      delivered = true;
    } else if (providerCode === 'sslwireless') {
      const apiToken = String(creds.api_token || creds.api_key || '');
      const sid = String(creds.sid || senderId);
      if (!apiToken || !sid) throw new Error('SSLWireless api_token and sid are required.');
      const res = await fetch('https://smsplus.sslwireless.com/api/v3/send-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ api_token: apiToken, sid, msisdn: recipient, sms: message, csms_id: `sms_${Date.now()}` }),
      });
      responseBody = await res.json().catch(() => ({}));
      if (!res.ok || responseBody?.status_code !== 200) {
        throw new Error(responseBody?.error_message || `SSLWireless error (${res.status})`);
      }
      delivered = true;
    } else if (providerCode === 'twilio') {
      const sid = String(creds.account_sid || '');
      const token = String(creds.auth_token || '');
      const fromNumber = String(creds.from_number || senderId);
      if (!sid || !token || !fromNumber) throw new Error('Twilio credentials missing.');
      const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams({ To: recipient, From: fromNumber, Body: message }),
      });
      responseBody = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(responseBody?.message || `Twilio error (${res.status})`);
      delivered = true;
    } else if (providerCode === 'custom_http') {
      const endpointUrl = String(creds.endpoint_url || '');
      if (!endpointUrl) throw new Error('Custom HTTP SMS endpoint URL missing.');
      const res = await fetch(endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(creds.api_key ? { Authorization: `Bearer ${creds.api_key}` } : {}),
        },
        body: JSON.stringify({ to: recipient, sender_id: senderId, message }),
      });
      responseBody = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(responseBody?.error || `Custom SMS gateway error (${res.status})`);
      delivered = true;
    } else {
      // platform_zendsms or custom zendsms
      const apiKey =
        providerCode === 'zendsms'
          ? String(creds.api_key || '')
          : String(ZENDSMS_API_KEY || process.env.ZENDSMS_API_KEY || process.env.SMS_API_KEY || '');
      const targetUrl = String(creds.url || ZENDSMS_URL || 'https://api.zendsms.com/api/v1/send-sms');
      if (!apiKey) throw new Error('SMS gateway API key is not configured.');
      const res = await fetch(targetUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', Authorization: `Bearer ${apiKey}` },
        body: JSON.stringify({ recipient, sender_id: senderId, message, client_ref: `sms_${Date.now()}` }),
      });
      responseBody = await res.json().catch(() => ({}));
      if (!res.ok || (responseBody.success !== true && responseBody.code !== 200 && !responseBody.data?.message_id)) {
        throw new Error(responseBody?.message || responseBody?.error || `ZendSMS error (${res.status})`);
      }
      delivered = true;
    }
  } catch (err: any) {
    status = 'Failed';
    failureReason = err?.message || 'SMS provider error';
    responseCode = '500';
  }

  await logSmsAttempt({
    recipient,
    userType: recipientType,
    userId: recipientId,
    purpose,
    channel: 'sms',
    provider: providerCode,
    senderId,
    message,
    status: delivered ? 'sent' : 'failed',
    responseCode,
    responseBody,
  });

  await recordSentSms({
    websiteId,
    recipientType,
    recipientId,
    recipientIdentifier: recipient,
    recipientName,
    type: purpose,
    message,
    status,
    failureReason,
    provider: providerCode,
    partsCount: smsParts,
  });

  return { delivered, status, failureReason, provider: providerCode };
}

export interface DispatchPurposeParams {
  websiteId: number;
  purpose: CommunicationEventPurpose;
  recipientType?: 'student' | 'teacher' | 'officer' | 'admin' | 'applicant' | 'learner' | 'other';
  recipientId?: number | null;
  recipientName?: string | null;
  email?: string | null;
  phone?: string | null;
  subject?: string;
  message: string;
  variables?: Record<string, string>;
  actionUrl?: string | null;
  actionText?: string | null;
  manualTrigger?: boolean;
}

export async function dispatchCommunicationByPurpose(params: DispatchPurposeParams): Promise<{
  skipped?: boolean;
  reason?: string;
  emailSent: boolean;
  smsSent: boolean;
}> {
  const {
    websiteId,
    purpose,
    recipientType = 'student',
    recipientId = null,
    recipientName = 'Recipient',
    email = null,
    phone = null,
    subject,
    message,
    variables = {},
    actionUrl = null,
    actionText = null,
    manualTrigger = false,
  } = params;

  const assignment = await resolvePurposeAssignment(websiteId, purpose);
  if (assignment && assignment.is_active === false) {
    return { skipped: true, reason: `Purpose '${purpose}' notification is disabled.`, emailSent: false, smsSent: false };
  }
  if (assignment && assignment.dispatch_mode === 'manual' && !manualTrigger) {
    return { skipped: true, reason: `Purpose '${purpose}' is set to manual trigger only.`, emailSent: false, smsSent: false };
  }

  const limits = await getWebsiteMonthlyUsageAndLimits(websiteId);
  const siteThemes = await getActiveWebsiteCommunicationThemes(websiteId);

  const vars: Record<string, string> = {
    institution_name: siteThemes?.website_name || 'Campus Portal',
    recipient_name: recipientName || 'Recipient',
    message,
    title: subject || assignment?.custom_email_subject || 'Notification',
    ...variables,
  };

  let emailSent = false;
  let smsSent = false;

  const wantEmail = assignment ? Boolean(assignment.send_email) : Boolean(email);
  const wantSms = assignment ? Boolean(assignment.send_sms) : Boolean(phone);

  // Queue + send SMS first if enabled and allowed
  const cleanPhone = phone ? normalizePhoneNumber(phone) : '';
  if (wantSms && cleanPhone && limits.isSmsAllowed && limits.canSendSms) {
    try {
      const smsAccount = await resolveSmsAccountForWebsite(websiteId, assignment?.sms_account_id || null);
      let smsTheme = siteThemes?.sms_theme || null;
      if (assignment?.sms_theme_id) {
        const stRes = await queryDb(`SELECT * FROM platform_sms_themes WHERE id = $1 LIMIT 1`, [assignment.sms_theme_id]);
        if (stRes.rows[0]) smsTheme = stRes.rows[0] as any;
      }

      const rawSmsBody = assignment?.custom_sms_template
        ? interpolateVariables(assignment.custom_sms_template, vars)
        : message;
      const finalSmsText = renderSmsWithTheme({
        theme: smsTheme,
        institutionName: siteThemes?.website_name,
        recipientName: recipientName || 'Recipient',
        message: rawSmsBody,
        customPrefix: smsAccount?.sender_id || siteThemes?.custom_sms_prefix,
      });

      await enqueueWebsiteNotificationJob(websiteId, 'sms', {
        purpose,
        recipientType,
        recipientId,
        to: cleanPhone,
      });
      const res = await executeSmsProviderSend({
        websiteId,
        smsAccount,
        to: cleanPhone,
        message: finalSmsText || rawSmsBody,
        purpose,
        recipientType,
        recipientId,
        recipientName: recipientName || 'Recipient',
      });
      smsSent = res.delivered;
    } catch {
      smsSent = false;
    }
  }

  // Queue + send Email if enabled (or fallback if SMS requested but unavailable/failed)
  const cleanEmail = String(email || '').trim().toLowerCase();
  const shouldSendEmail = Boolean(cleanEmail && cleanEmail.includes('@') && (wantEmail || (wantSms && !smsSent)) && limits.canSendMail);
  if (shouldSendEmail) {
    try {
      const mailerAccount = await resolveMailerAccountForWebsite(websiteId, assignment?.mailer_account_id || null);
      let emailTheme = siteThemes?.email_theme || null;
      if (assignment?.email_theme_id) {
        const etRes = await queryDb(`SELECT * FROM platform_email_themes WHERE id = $1 LIMIT 1`, [assignment.email_theme_id]);
        if (etRes.rows[0]) emailTheme = etRes.rows[0] as any;
      }

      const finalSubject = interpolateVariables(subject || assignment?.custom_email_subject || 'Campus Notification', vars);
      const bodyLine = assignment?.custom_email_body
        ? interpolateVariables(assignment.custom_email_body, vars)
        : message;

      const rendered = renderEmailWithTheme({
        theme: emailTheme,
        institutionName: siteThemes?.website_name,
        logoUrl: siteThemes?.website_logo_url,
        subject: finalSubject,
        recipientName: recipientName || 'Recipient',
        bodyParagraphs: bodyLine.split(/\n+/).filter(Boolean),
        actionUrl,
        actionText,
        customHeader: siteThemes?.custom_email_header,
        customFooter: siteThemes?.custom_email_footer,
      });

      await enqueueWebsiteNotificationJob(websiteId, 'email', {
        purpose,
        recipientType,
        recipientId,
        to: cleanEmail,
      });

      const res = await executeEmailProviderSend({
        websiteId,
        mailerAccount,
        to: cleanEmail,
        toName: recipientName || cleanEmail,
        subject: finalSubject,
        html: rendered.html,
        text: rendered.text,
        purpose,
        recipientType,
        recipientId,
      });
      emailSent = res.delivered;
    } catch {
      emailSent = false;
    }
  }

  return { emailSent, smsSent };
}
