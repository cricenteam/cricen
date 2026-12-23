'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import {
  FiCheckCircle,
  FiMail,
  FiMessageSquare,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSliders,
  FiTrash2,
  FiXCircle,
} from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AdminCommunicationThemesPage() {
  const { t } = useTranslation('common');
  const { website, tenantUrl, getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'purposes' | 'mailers' | 'sms' | 'themes'>('purposes');

  const [emailThemes, setEmailThemes] = useState<any[]>([]);
  const [smsThemes, setSmsThemes] = useState<any[]>([]);
  const [mailerAccounts, setMailerAccounts] = useState<any[]>([]);
  const [smsAccounts, setSmsAccounts] = useState<any[]>([]);
  const [purposeAssignments, setPurposeAssignments] = useState<any[]>([]);
  const [eventPurposes, setEventPurposes] = useState<any[]>([]);
  const [feeTriggers, setFeeTriggers] = useState<any[]>([]);

  const [selectedEmailId, setSelectedEmailId] = useState<number | null>(null);
  const [selectedSmsId, setSelectedSmsId] = useState<number | null>(null);
  const [customEmailHeader, setCustomEmailHeader] = useState('');
  const [customEmailFooter, setCustomEmailFooter] = useState('');
  const [customSmsPrefix, setCustomSmsPrefix] = useState('');

  // Inline Mailer form
  const [mailerForm, setMailerForm] = useState({
    id: undefined as number | undefined,
    provider_code: 'platform_brevo',
    account_name: '',
    sender_email: '',
    sender_name: '',
    api_key: '',
    domain: '',
    host: '',
    port: '',
    relay_url: '',
    is_default: false,
    is_active: true,
  });

  // Inline SMS form
  const [smsForm, setSmsForm] = useState({
    id: undefined as number | undefined,
    provider_code: 'platform_zendsms',
    account_name: '',
    sender_id: '',
    api_key: '',
    api_token: '',
    sid: '',
    account_sid: '',
    auth_token: '',
    from_number: '',
    endpoint_url: '',
    is_default: false,
    is_active: true,
  });

  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/communication-themes'));
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load communication settings.');
      }
      const emails = Array.isArray(data.emailThemes) ? data.emailThemes : [];
      const smss = Array.isArray(data.smsThemes) ? data.smsThemes : [];
      setEmailThemes(emails);
      setSmsThemes(smss);
      setMailerAccounts(Array.isArray(data.mailerAccounts) ? data.mailerAccounts : []);
      setSmsAccounts(Array.isArray(data.smsAccounts) ? data.smsAccounts : []);
      setPurposeAssignments(Array.isArray(data.purposeAssignments) ? data.purposeAssignments : []);
      setEventPurposes(Array.isArray(data.eventPurposes) ? data.eventPurposes : []);
      setFeeTriggers(Array.isArray(data.feeTriggers) ? data.feeTriggers : []);

      const s = data.settings;
      setSelectedEmailId(s?.email_theme_id ? Number(s.email_theme_id) : emails[0]?.id ? Number(emails[0].id) : null);
      setSelectedSmsId(s?.sms_theme_id ? Number(s.sms_theme_id) : smss[0]?.id ? Number(smss[0].id) : null);
      setCustomEmailHeader(String(s?.custom_email_header || ''));
      setCustomEmailFooter(String(s?.custom_email_footer || ''));
      setCustomSmsPrefix(String(s?.custom_sms_prefix || ''));
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Network error loading settings.' });
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const callUpdate = async (payload: Record<string, any>) => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/communication-themes'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Action failed.');
      setNotice({ type: 'success', text: data.message || 'Saved successfully.' });
      await loadData();
      return true;
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Save failed.' });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleSaveGlobalThemes = () => {
    callUpdate({
      action: 'save_global_themes',
      email_theme_id: selectedEmailId,
      sms_theme_id: selectedSmsId,
      custom_email_header: customEmailHeader.trim() || null,
      custom_email_footer: customEmailFooter.trim() || null,
      custom_sms_prefix: customSmsPrefix.trim() || null,
    });
  };

  const handleSaveMailer = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callUpdate({
      action: 'save_mailer_account',
      id: mailerForm.id,
      provider_code: mailerForm.provider_code,
      account_name: mailerForm.account_name,
      sender_email: mailerForm.sender_email,
      sender_name: mailerForm.sender_name,
      is_default: mailerForm.is_default,
      is_active: mailerForm.is_active,
      credentials: {
        api_key: mailerForm.api_key || undefined,
        domain: mailerForm.domain || undefined,
        host: mailerForm.host || undefined,
        port: mailerForm.port || undefined,
        relay_url: mailerForm.relay_url || undefined,
      },
    });
    if (ok) {
      setMailerForm({
        id: undefined,
        provider_code: 'platform_brevo',
        account_name: '',
        sender_email: '',
        sender_name: '',
        api_key: '',
        domain: '',
        host: '',
        port: '',
        relay_url: '',
        is_default: false,
        is_active: true,
      });
    }
  };

  const handleSaveSms = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await callUpdate({
      action: 'save_sms_account',
      id: smsForm.id,
      provider_code: smsForm.provider_code,
      account_name: smsForm.account_name,
      sender_id: smsForm.sender_id || null,
      is_default: smsForm.is_default,
      is_active: smsForm.is_active,
      credentials: {
        api_key: smsForm.api_key || undefined,
        api_token: smsForm.api_token || undefined,
        sid: smsForm.sid || undefined,
        account_sid: smsForm.account_sid || undefined,
        auth_token: smsForm.auth_token || undefined,
        from_number: smsForm.from_number || undefined,
        endpoint_url: smsForm.endpoint_url || undefined,
      },
    });
    if (ok) {
      setSmsForm({
        id: undefined,
        provider_code: 'platform_zendsms',
        account_name: '',
        sender_id: '',
        api_key: '',
        api_token: '',
        sid: '',
        account_sid: '',
        auth_token: '',
        from_number: '',
        endpoint_url: '',
        is_default: false,
        is_active: true,
      });
    }
  };

  const updatePurposeState = (purposeCode: string, patch: Record<string, any>) => {
    setPurposeAssignments((prev) =>
      prev.map((row) => (row.purpose === purposeCode ? { ...row, ...patch } : row))
    );
  };

  const activeEmailTheme = useMemo(
    () => emailThemes.find((e) => Number(e.id) === Number(selectedEmailId)) || emailThemes[0] || null,
    [emailThemes, selectedEmailId]
  );

  const activeSmsTheme = useMemo(
    () => smsThemes.find((s) => Number(s.id) === Number(selectedSmsId)) || smsThemes[0] || null,
    [smsThemes, selectedSmsId]
  );

  const institutionName = website?.name || 'Your Institution';

  const previewEmailHtml = useMemo(() => {
    if (!activeEmailTheme?.html_template) return '';
    return String(activeEmailTheme.html_template)
      .replace(/\{\{institution_name\}\}/g, institutionName)
      .replace(/\{\{website_name\}\}/g, institutionName)
      .replace(/\{\{title\}\}/g, 'Tuition & Hostel Fee Notification')
      .replace(/\{\{subject\}\}/g, 'Tuition & Hostel Fee Notification')
      .replace(/\{\{recipient_name\}\}/g, 'Student Name')
      .replace(/\{\{header\}\}/g, customEmailHeader.trim() || 'Official Institutional Communication')
      .replace(/\{\{footer\}\}/g, customEmailFooter.trim() || activeEmailTheme.footer_text || `Sent by ${institutionName}`)
      .replace(/\{\{primary_color\}\}/g, activeEmailTheme.primary_color || '#2457E8')
      .replace(/\{\{accent_color\}\}/g, activeEmailTheme.accent_color || '#16B9F5')
      .replace(/\{\{logo_html\}\}/g, website?.logo_url ? `<img src="${website.logo_url}" alt="${institutionName}" style="height:34px;border-radius:6px;background:#fff;padding:2px;" />` : '')
      .replace(/\{\{logo_align\}\}/g, activeEmailTheme.header_logo_position === 'center' ? 'center' : 'right')
      .replace(/\{\{action_button\}\}/g, `<div style="margin:18px 0;"><a href="#portal" style="display:inline-block;background:${activeEmailTheme.primary_color || '#2457E8'};color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">Open Portal</a></div>`)
      .replace(/\{\{body\}\}/g, '<p style="margin:0 0 10px 0;">Your campus fee invoice or official report is now available in your portal.</p>')
      .replace(/\{\{content\}\}/g, '<p style="margin:0;">Preview</p>')
      .replace(/\{\{year\}\}/g, String(new Date().getFullYear()));
  }, [activeEmailTheme, institutionName, website?.logo_url, customEmailHeader, customEmailFooter]);

  const previewSmsText = useMemo(() => {
    if (!activeSmsTheme?.template_text) return '';
    const prefix = customSmsPrefix.trim() || activeSmsTheme.sender_header || institutionName;
    return String(activeSmsTheme.template_text)
      .replace(/\{\{prefix\}\}/g, prefix)
      .replace(/\{\{sender_header\}\}/g, prefix)
      .replace(/\{\{institution_name\}\}/g, institutionName)
      .replace(/\{\{recipient_name\}\}/g, 'Tanvir')
      .replace(/\{\{message\}\}/g, 'Fee invoice due on 10th. Log in to portal to pay.');
  }, [activeSmsTheme, customSmsPrefix, institutionName]);

  if (loading && purposeAssignments.length === 0) {
    return <LoadingScreen />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 text-xs text-fg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fg tracking-tight">
            {t('Communications, Senders & Themes')}
          </h1>
          <p className="text-xs text-fg-subtle mt-1">
            {t('Configure Mailer & SMS accounts, assign senders and themes per event purpose, and toggle automatic vs manual fee triggers.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link href={tenantUrl('/admin-panel/sms-balance')} className="magic-btn-secondary px-3 py-1.5 text-xs">
            {t('SMS Balance')}
          </Link>
          <Link href={tenantUrl('/admin-panel/mail-balance')} className="magic-btn-secondary px-3 py-1.5 text-xs">
            {t('Mail Balance')}
          </Link>
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1.5"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('Refresh')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {[
          { key: 'purposes', label: 'Purpose Routing (8 Events)' },
          { key: 'mailers', label: `Mailer Accounts (${mailerAccounts.length})` },
          { key: 'sms', label: `SMS Senders (${smsAccounts.length})` },
          { key: 'themes', label: 'Default Themes & Fee Triggers' },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-3 py-1.5 rounded-md text-xs font-medium cursor-pointer transition-colors ${
              activeTab === tab.key ? 'bg-primary text-light' : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border text-xs ${
            notice.type === 'success'
              ? 'bg-secondary-soft border-secondary-border text-secondary'
              : 'bg-primary-soft border-primary-border text-primary'
          }`}
        >
          {notice.type === 'success' ? <FiCheckCircle className="w-4 h-4" /> : <FiXCircle className="w-4 h-4" />}
          <span>{notice.text}</span>
        </div>
      )}

      {activeTab === 'purposes' && (
        <div className="space-y-3">
          {eventPurposes.map((meta) => {
            const row = purposeAssignments.find((p) => p.purpose === meta.code) || {
              purpose: meta.code,
              dispatch_mode: 'auto',
              send_email: true,
              send_sms: false,
              mailer_account_id: '',
              sms_account_id: '',
              email_theme_id: '',
              sms_theme_id: '',
              custom_email_subject: meta.defaultSubject,
              custom_sms_template: meta.defaultSmsTemplate,
              is_active: true,
            };

            return (
              <div key={meta.code} className="magic-card p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-semibold text-fg">{meta.label}</h3>
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-surface-muted border border-border text-fg-muted">
                        {meta.code}
                      </span>
                    </div>
                    <p className="text-[11px] text-fg-muted mt-0.5">{meta.description}</p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={row.dispatch_mode || 'auto'}
                      onChange={(e) => updatePurposeState(meta.code, { dispatch_mode: e.target.value })}
                      className="px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    >
                      <option value="auto">Auto Dispatch</option>
                      <option value="manual">Manual Only</option>
                    </select>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() =>
                        callUpdate({
                          action: 'save_purpose_assignment',
                          purpose: meta.code,
                          dispatch_mode: row.dispatch_mode || 'auto',
                          send_email: Boolean(row.send_email),
                          send_sms: Boolean(row.send_sms),
                          mailer_account_id: row.mailer_account_id ? Number(row.mailer_account_id) : null,
                          sms_account_id: row.sms_account_id ? Number(row.sms_account_id) : null,
                          email_theme_id: row.email_theme_id ? Number(row.email_theme_id) : null,
                          sms_theme_id: row.sms_theme_id ? Number(row.sms_theme_id) : null,
                          custom_email_subject: row.custom_email_subject || meta.defaultSubject,
                          custom_email_body: row.custom_email_body || null,
                          custom_sms_template: row.custom_sms_template || meta.defaultSmsTemplate,
                          is_active: row.is_active !== false,
                        })
                      }
                      className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1"
                    >
                      <FiSave className="w-3.5 h-3.5" /> Save
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-[11px] text-fg-muted mb-1">Assigned Mailer</label>
                    <select
                      value={row.mailer_account_id || ''}
                      onChange={(e) => updatePurposeState(meta.code, { mailer_account_id: e.target.value || null })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    >
                      <option value="">Default / Platform Mailer</option>
                      {mailerAccounts.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.account_name} ({m.provider_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-fg-muted mb-1">Assigned Email Theme</label>
                    <select
                      value={row.email_theme_id || ''}
                      onChange={(e) => updatePurposeState(meta.code, { email_theme_id: e.target.value || null })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    >
                      <option value="">Use Default Website Email Theme</option>
                      {emailThemes.map((et) => (
                        <option key={et.id} value={et.id}>
                          {et.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-fg-muted mb-1">Assigned SMS Sender</label>
                    <select
                      value={row.sms_account_id || ''}
                      onChange={(e) => updatePurposeState(meta.code, { sms_account_id: e.target.value || null })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    >
                      <option value="">Default / Platform SMS</option>
                      {smsAccounts.map((sa) => (
                        <option key={sa.id} value={sa.id}>
                          {sa.account_name} ({sa.provider_code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-fg-muted mb-1">Assigned SMS Theme</label>
                    <select
                      value={row.sms_theme_id || ''}
                      onChange={(e) => updatePurposeState(meta.code, { sms_theme_id: e.target.value || null })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    >
                      <option value="">Use Default Website SMS Theme</option>
                      {smsThemes.map((st) => (
                        <option key={st.id} value={st.id}>
                          {st.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-fg-muted">Email Subject</label>
                      <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(row.send_email)}
                          onChange={(e) => updatePurposeState(meta.code, { send_email: e.target.checked })}
                        />
                        Send Email
                      </label>
                    </div>
                    <input
                      type="text"
                      value={row.custom_email_subject || ''}
                      onChange={(e) => updatePurposeState(meta.code, { custom_email_subject: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] text-fg-muted">SMS Template</label>
                      <label className="flex items-center gap-1.5 text-[11px] cursor-pointer">
                        <input
                          type="checkbox"
                          checked={Boolean(row.send_sms)}
                          onChange={(e) => updatePurposeState(meta.code, { send_sms: e.target.checked })}
                        />
                        Send SMS
                      </label>
                    </div>
                    <input
                      type="text"
                      value={row.custom_sms_template || ''}
                      onChange={(e) => updatePurposeState(meta.code, { custom_sms_template: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-md border border-border bg-surface text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTab === 'mailers' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveMailer} className="lg:col-span-5 magic-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-fg flex items-center gap-2 border-b border-border pb-2">
              <FiPlus className="w-4 h-4 text-primary" /> {mailerForm.id ? 'Edit Mailer Account' : 'Add Mailer Provider'}
            </h2>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Provider</label>
              <select
                value={mailerForm.provider_code}
                onChange={(e) => setMailerForm((s) => ({ ...s, provider_code: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="platform_brevo">Platform Managed Brevo</option>
                <option value="brevo">Custom Brevo Account</option>
                <option value="resend">Resend API</option>
                <option value="sendgrid">SendGrid API</option>
                <option value="mailgun">Mailgun HTTP API</option>
                <option value="smtp">Custom SMTP HTTP Relay</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-fg-muted mb-1">Account Label</label>
                <input
                  type="text"
                  required
                  value={mailerForm.account_name}
                  onChange={(e) => setMailerForm((s) => ({ ...s, account_name: e.target.value }))}
                  placeholder="Primary Accounts Mailer"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-fg-muted mb-1">Sender Name</label>
                <input
                  type="text"
                  required
                  value={mailerForm.sender_name}
                  onChange={(e) => setMailerForm((s) => ({ ...s, sender_name: e.target.value }))}
                  placeholder={institutionName}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Sender Email</label>
              <input
                type="email"
                required
                value={mailerForm.sender_email}
                onChange={(e) => setMailerForm((s) => ({ ...s, sender_email: e.target.value }))}
                placeholder="noreply@campus.edu"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              />
            </div>
            {mailerForm.provider_code !== 'platform_brevo' && (
              <div className="space-y-2.5">
                <div>
                  <label className="block text-[11px] text-fg-muted mb-1">API Key (Encrypted with AES-256-GCM)</label>
                  <input
                    type="password"
                    value={mailerForm.api_key}
                    onChange={(e) => setMailerForm((s) => ({ ...s, api_key: e.target.value }))}
                    placeholder="Leave blank on edit to preserve secret"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                  />
                </div>
                {mailerForm.provider_code === 'mailgun' && (
                  <input
                    type="text"
                    value={mailerForm.domain}
                    onChange={(e) => setMailerForm((s) => ({ ...s, domain: e.target.value }))}
                    placeholder="mg.yourdomain.com"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                  />
                )}
                {mailerForm.provider_code === 'smtp' && (
                  <input
                    type="url"
                    value={mailerForm.relay_url}
                    onChange={(e) => setMailerForm((s) => ({ ...s, relay_url: e.target.value }))}
                    placeholder="https://relay.yourdomain.com/send"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                  />
                )}
              </div>
            )}
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={mailerForm.is_default}
                  onChange={(e) => setMailerForm((s) => ({ ...s, is_default: e.target.checked }))}
                />
                Default Mailer
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={mailerForm.is_active}
                  onChange={(e) => setMailerForm((s) => ({ ...s, is_active: e.target.checked }))}
                />
                Active
              </label>
            </div>
            <button type="submit" disabled={saving} className="magic-btn-primary w-full py-2 text-xs cursor-pointer">
              {saving ? 'Encrypting & Saving...' : mailerForm.id ? 'Update Mailer Account' : 'Save Mailer Account'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {mailerAccounts.length === 0 ? (
              <div className="magic-card p-6 text-center text-fg-muted">
                No custom mailer accounts yet. Platform Managed Brevo is active by default.
              </div>
            ) : (
              mailerAccounts.map((m) => (
                <div key={m.id} className="magic-card p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-fg">{m.account_name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] border border-border bg-surface-muted">{m.provider_code}</span>
                      {m.is_default && <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Default</span>}
                    </div>
                    <p className="text-[11px] text-fg-muted mt-0.5">
                      {m.sender_name} &lt;{m.sender_email}&gt;
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setMailerForm({
                          id: m.id,
                          provider_code: m.provider_code,
                          account_name: m.account_name,
                          sender_email: m.sender_email,
                          sender_name: m.sender_name,
                          api_key: '',
                          domain: m.credentials?.domain || '',
                          host: m.credentials?.host || '',
                          port: m.credentials?.port || '',
                          relay_url: m.credentials?.relay_url || '',
                          is_default: Boolean(m.is_default),
                          is_active: m.is_active !== false,
                        })
                      }
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => callUpdate({ action: 'delete_mailer_account', id: m.id })}
                      className="p-1.5 text-fg-muted hover:text-fg cursor-pointer"
                    >
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'sms' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form onSubmit={handleSaveSms} className="lg:col-span-5 magic-card p-4 space-y-3">
            <h2 className="text-sm font-semibold text-fg flex items-center gap-2 border-b border-border pb-2">
              <FiMessageSquare className="w-4 h-4 text-primary" /> {smsForm.id ? 'Edit SMS Sender' : 'Add SMS Gateway'}
            </h2>
            <div>
              <label className="block text-[11px] text-fg-muted mb-1">Provider</label>
              <select
                value={smsForm.provider_code}
                onChange={(e) => setSmsForm((s) => ({ ...s, provider_code: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
              >
                <option value="platform_zendsms">Platform Managed ZendSMS</option>
                <option value="zendsms">Custom ZendSMS Account</option>
                <option value="bulksmsbd">BulkSMSBD</option>
                <option value="sslwireless">SSLWireless</option>
                <option value="twilio">Twilio</option>
                <option value="custom_http">Custom HTTP SMS Endpoint</option>
              </select>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-[11px] text-fg-muted mb-1">Account Name</label>
                <input
                  type="text"
                  required
                  value={smsForm.account_name}
                  onChange={(e) => setSmsForm((s) => ({ ...s, account_name: e.target.value }))}
                  placeholder="Exam Alert Sender"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
              <div>
                <label className="block text-[11px] text-fg-muted mb-1">Sender ID / Header</label>
                <input
                  type="text"
                  value={smsForm.sender_id}
                  onChange={(e) => setSmsForm((s) => ({ ...s, sender_id: e.target.value }))}
                  placeholder="CAMPUS"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
            </div>
            {smsForm.provider_code !== 'platform_zendsms' && (
              <div className="space-y-2.5">
                <input
                  type="password"
                  value={smsForm.api_key}
                  onChange={(e) => setSmsForm((s) => ({ ...s, api_key: e.target.value }))}
                  placeholder="API Key / Token (AES-256-GCM Encrypted)"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
                {smsForm.provider_code === 'sslwireless' && (
                  <input
                    type="text"
                    value={smsForm.sid}
                    onChange={(e) => setSmsForm((s) => ({ ...s, sid: e.target.value }))}
                    placeholder="SSLWireless SID"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                  />
                )}
                {smsForm.provider_code === 'twilio' && (
                  <>
                    <input
                      type="text"
                      value={smsForm.account_sid}
                      onChange={(e) => setSmsForm((s) => ({ ...s, account_sid: e.target.value }))}
                      placeholder="Twilio Account SID"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                    />
                    <input
                      type="password"
                      value={smsForm.auth_token}
                      onChange={(e) => setSmsForm((s) => ({ ...s, auth_token: e.target.value }))}
                      placeholder="Twilio Auth Token"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                    />
                    <input
                      type="text"
                      value={smsForm.from_number}
                      onChange={(e) => setSmsForm((s) => ({ ...s, from_number: e.target.value }))}
                      placeholder="Twilio From Number"
                      className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                    />
                  </>
                )}
                {smsForm.provider_code === 'custom_http' && (
                  <input
                    type="url"
                    value={smsForm.endpoint_url}
                    onChange={(e) => setSmsForm((s) => ({ ...s, endpoint_url: e.target.value }))}
                    placeholder="https://sms-gateway.example.com/send"
                    className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                  />
                )}
              </div>
            )}
            <div className="flex items-center gap-4">
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsForm.is_default}
                  onChange={(e) => setSmsForm((s) => ({ ...s, is_default: e.target.checked }))}
                />
                Default SMS Sender
              </label>
              <label className="flex items-center gap-1.5 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={smsForm.is_active}
                  onChange={(e) => setSmsForm((s) => ({ ...s, is_active: e.target.checked }))}
                />
                Active
              </label>
            </div>
            <button type="submit" disabled={saving} className="magic-btn-primary w-full py-2 text-xs cursor-pointer">
              {saving ? 'Encrypting & Saving...' : smsForm.id ? 'Update SMS Sender' : 'Save SMS Sender'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {smsAccounts.length === 0 ? (
              <div className="magic-card p-6 text-center text-fg-muted">
                No custom SMS providers configured. Platform Managed ZendSMS is used when package permits.
              </div>
            ) : (
              smsAccounts.map((sa) => (
                <div key={sa.id} className="magic-card p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-fg">{sa.account_name}</span>
                      <span className="px-2 py-0.5 rounded-full text-[10px] border border-border bg-surface-muted">{sa.provider_code}</span>
                      {sa.is_default && <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Default</span>}
                    </div>
                    <p className="text-[11px] text-fg-muted mt-0.5">Sender ID: {sa.sender_id || 'Default'}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setSmsForm({
                          id: sa.id,
                          provider_code: sa.provider_code,
                          account_name: sa.account_name,
                          sender_id: sa.sender_id || '',
                          api_key: '',
                          api_token: '',
                          sid: sa.credentials?.sid || '',
                          account_sid: sa.credentials?.account_sid || '',
                          auth_token: '',
                          from_number: sa.credentials?.from_number || '',
                          endpoint_url: sa.credentials?.endpoint_url || '',
                          is_default: Boolean(sa.is_default),
                          is_active: sa.is_active !== false,
                        })
                      }
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => callUpdate({ action: 'delete_sms_account', id: sa.id })}
                      className="p-1.5 text-fg-muted hover:text-fg cursor-pointer"
                    >
                      <FiTrash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {activeTab === 'themes' && (
        <div className="space-y-6">
          {/* Fee Triggers Config */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(['education_fees', 'hostel_fees'] as const).map((domainKey) => {
              const cfg = feeTriggers.find((f) => f.fee_domain === domainKey) || {
                fee_domain: domainKey,
                trigger_mode: 'manual',
                auto_notify_email: true,
                auto_notify_sms: true,
                default_due_day: 10,
              };
              const isAuto = cfg.trigger_mode === 'auto';
              return (
                <div key={domainKey} className="magic-card p-4 flex items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <FiSliders className="w-4 h-4 text-primary" />
                      <h3 className="text-sm font-semibold text-fg">
                        {domainKey === 'hostel_fees' ? 'Hostel Fees Auto/Manual Trigger' : 'Academic / Education Fees Auto/Manual Trigger'}
                      </h3>
                    </div>
                    <p className="text-[11px] text-fg-muted mt-1">
                      When switched to Auto, unpaid bills generate automatically by schedule and dispatch notifications via assigned Email/SMS themes.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      callUpdate({
                        action: 'save_fee_trigger',
                        fee_domain: domainKey,
                        trigger_mode: isAuto ? 'manual' : 'auto',
                        auto_notify_email: cfg.auto_notify_email !== false,
                        auto_notify_sms: cfg.auto_notify_sms !== false,
                        default_due_day: cfg.default_due_day || 10,
                      })
                    }
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold cursor-pointer ${
                      isAuto ? 'bg-primary text-light' : 'border border-border bg-surface-muted text-fg'
                    }`}
                  >
                    {isAuto ? 'AUTO ENABLED' : 'MANUAL ONLY'}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Default Email Theme Picker + Preview */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <FiMail className="w-4 h-4 text-primary" />
                  <h2 className="text-sm font-semibold text-fg">Default Website Email Theme</h2>
                </div>
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveGlobalThemes}
                  className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1"
                >
                  <FiSave className="w-3.5 h-3.5" /> Save Default Themes
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {emailThemes.map((item) => {
                  const selected = Number(selectedEmailId) === Number(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedEmailId(Number(item.id))}
                      className={`text-left magic-card p-3.5 cursor-pointer ${selected ? 'border-primary ring-1 ring-primary/30' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-fg">{item.name}</span>
                        {selected && <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Active</span>}
                      </div>
                      {item.description && <p className="mt-1 text-[11px] text-fg-muted line-clamp-2">{item.description}</p>}
                    </button>
                  );
                })}
              </div>
              <div className="magic-card p-4 space-y-3">
                <input
                  type="text"
                  value={customEmailHeader}
                  onChange={(e) => setCustomEmailHeader(e.target.value)}
                  placeholder="Custom Email Header Subtitle"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
                <textarea
                  rows={2}
                  value={customEmailFooter}
                  onChange={(e) => setCustomEmailFooter(e.target.value)}
                  placeholder="Custom Email Footer Note"
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="magic-card p-4 space-y-2.5">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="font-semibold text-fg">Email Live Preview</span>
                  <span className="text-[11px] text-fg-muted">{activeEmailTheme?.name}</span>
                </div>
                <div className="rounded-lg border border-border overflow-hidden">
                  <iframe title="Admin Email Theme Preview" sandbox="" srcDoc={previewEmailHtml} className="w-full h-[340px] bg-white" />
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-border">
            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center gap-2">
                <FiMessageSquare className="w-4 h-4 text-primary" />
                <h2 className="text-sm font-semibold text-fg">Default Website SMS Theme</h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {smsThemes.map((item) => {
                  const selected = Number(selectedSmsId) === Number(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setSelectedSmsId(Number(item.id))}
                      className={`text-left magic-card p-3.5 cursor-pointer ${selected ? 'border-primary ring-1 ring-primary/30' : ''}`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-fg">{item.name}</span>
                        {selected && <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Active</span>}
                      </div>
                      <p className="mt-1.5 font-mono text-[11px] text-fg-muted bg-surface-muted px-2 py-1 rounded border border-border">
                        {item.template_text}
                      </p>
                    </button>
                  );
                })}
              </div>
              <div className="magic-card p-4">
                <input
                  type="text"
                  maxLength={40}
                  value={customSmsPrefix}
                  onChange={(e) => setCustomSmsPrefix(e.target.value)}
                  placeholder={`Default SMS Prefix (${institutionName})`}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-xs"
                />
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="magic-card p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-border pb-2">
                  <span className="font-semibold text-fg">SMS Handset Preview</span>
                  <span className="text-[11px] text-fg-muted">{activeSmsTheme?.name}</span>
                </div>
                <div className="rounded-xl border border-border bg-surface-muted p-4 space-y-2.5">
                  <div className="rounded-2xl rounded-tl-sm bg-surface border border-border p-3 text-xs text-fg leading-relaxed">
                    {previewSmsText}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
