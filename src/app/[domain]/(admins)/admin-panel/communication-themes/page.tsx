'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { FiCheckCircle, FiMail, FiMessageSquare, FiRefreshCw, FiSave, FiXCircle } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AdminCommunicationThemesPage() {
  const { t } = useTranslation('common');
  const { website, tenantUrl, getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [emailThemes, setEmailThemes] = useState<any[]>([]);
  const [smsThemes, setSmsThemes] = useState<any[]>([]);

  const [selectedEmailId, setSelectedEmailId] = useState<number | null>(null);
  const [selectedSmsId, setSelectedSmsId] = useState<number | null>(null);
  const [customEmailHeader, setCustomEmailHeader] = useState('');
  const [customEmailFooter, setCustomEmailFooter] = useState('');
  const [customSmsPrefix, setCustomSmsPrefix] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/communication-themes'));
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load communication themes.');
      }
      const emails = Array.isArray(data.emailThemes) ? data.emailThemes : [];
      const smss = Array.isArray(data.smsThemes) ? data.smsThemes : [];
      setEmailThemes(emails);
      setSmsThemes(smss);

      const s = data.settings;
      setSelectedEmailId(s?.email_theme_id ? Number(s.email_theme_id) : emails[0]?.id ? Number(emails[0].id) : null);
      setSelectedSmsId(s?.sms_theme_id ? Number(s.sms_theme_id) : smss[0]?.id ? Number(smss[0].id) : null);
      setCustomEmailHeader(String(s?.custom_email_header || ''));
      setCustomEmailFooter(String(s?.custom_email_footer || ''));
      setCustomSmsPrefix(String(s?.custom_sms_prefix || ''));
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Network error loading themes.' });
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSave = async () => {
    setSaving(true);
    setNotice(null);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/communication-themes'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email_theme_id: selectedEmailId,
          sms_theme_id: selectedSmsId,
          custom_email_header: customEmailHeader.trim() || null,
          custom_email_footer: customEmailFooter.trim() || null,
          custom_sms_prefix: customSmsPrefix.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save theme settings.');
      }
      setNotice({ type: 'success', text: data.message || 'Communication themes saved.' });
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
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
      .replace(/\{\{title\}\}/g, 'Admission & Semester Fee Confirmation')
      .replace(/\{\{subject\}\}/g, 'Admission & Semester Fee Confirmation')
      .replace(/\{\{recipient_name\}\}/g, 'Student Name')
      .replace(/\{\{header\}\}/g, customEmailHeader.trim() || 'Official Institutional Communication')
      .replace(/\{\{footer\}\}/g, customEmailFooter.trim() || activeEmailTheme.footer_text || `Sent by ${institutionName}`)
      .replace(/\{\{primary_color\}\}/g, activeEmailTheme.primary_color || '#2457E8')
      .replace(/\{\{accent_color\}\}/g, activeEmailTheme.accent_color || '#16B9F5')
      .replace(/\{\{logo_html\}\}/g, website?.logo_url ? `<img src="${website.logo_url}" alt="${institutionName}" style="height:34px;border-radius:6px;background:#fff;padding:2px;" />` : '')
      .replace(/\{\{logo_align\}\}/g, activeEmailTheme.header_logo_position === 'center' ? 'center' : 'right')
      .replace(/\{\{action_button\}\}/g, `<div style="margin:18px 0;"><a href="#portal" style="display:inline-block;background:${activeEmailTheme.primary_color || '#2457E8'};color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none;font-size:12px;font-weight:600;">Visit Campus Portal</a></div>`)
      .replace(/\{\{body\}\}/g, '<p style="margin:0 0 10px 0;">Your institutional update has been posted. Log in to your portal to view full details and download official documents.</p>')
      .replace(/\{\{content\}\}/g, '<p style="margin:0;">Notice preview.</p>')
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
      .replace(/\{\{message\}\}/g, 'Exam admit card is ready in your student portal.')
      .replace(/\{\{body\}\}/g, 'Exam admit card is ready.');
  }, [activeSmsTheme, customSmsPrefix, institutionName]);

  if (loading && emailThemes.length === 0 && smsThemes.length === 0) {
    return <LoadingScreen />;
  }

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12 text-xs text-fg">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold text-fg tracking-tight">
            {t('Email & SMS Themes')}
          </h1>
          <p className="text-xs text-fg-subtle mt-1">
            {t('Choose how automated emails and SMS notifications sent by your campus look and read.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={tenantUrl('/admin-panel/sms-balance')}
            className="magic-btn-secondary px-3 py-1.5 text-xs"
          >
            {t('SMS Balance')}
          </Link>
          <Link
            href={tenantUrl('/admin-panel/mail-balance')}
            className="magic-btn-secondary px-3 py-1.5 text-xs"
          >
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
          <button
            type="button"
            onClick={handleSave}
            disabled={saving}
            className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
          >
            <FiSave className="w-3.5 h-3.5" />
            {saving ? t('Saving...') : t('Save Theme Settings')}
          </button>
        </div>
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

      {/* Email Theme Selection + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-6 space-y-3">
          <div className="flex items-center gap-2">
            <FiMail className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-fg">{t('Email Template Theme')}</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {emailThemes.map((item) => {
              const selected = Number(selectedEmailId) === Number(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedEmailId(Number(item.id))}
                  className={`text-left magic-card p-3.5 transition-colors cursor-pointer ${
                    selected ? 'border-primary ring-1 ring-primary/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-full border border-border"
                        style={{ backgroundColor: item.primary_color || '#2457E8' }}
                      />
                      <span className="font-semibold text-fg">{item.name}</span>
                    </div>
                    {selected && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Active</span>
                    )}
                  </div>
                  {item.description && (
                    <p className="mt-1.5 text-[11px] text-fg-muted line-clamp-2">{item.description}</p>
                  )}
                </button>
              );
            })}
          </div>

          <div className="magic-card p-4 space-y-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                Custom Email Header Subtitle (Optional)
              </label>
              <input
                type="text"
                value={customEmailHeader}
                onChange={(e) => setCustomEmailHeader(e.target.value)}
                placeholder="e.g. Office of Academic Affairs & Admissions"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                Custom Email Footer Note (Optional)
              </label>
              <textarea
                rows={2}
                value={customEmailFooter}
                onChange={(e) => setCustomEmailFooter(e.target.value)}
                placeholder="e.g. Contact registrar@campus.edu for assistance."
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="magic-card p-4 space-y-2.5">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <span className="font-semibold text-fg">Email Live Preview</span>
              <span className="text-[11px] text-fg-muted">{activeEmailTheme?.name}</span>
            </div>
            <div className="rounded-lg border border-border overflow-hidden">
              <iframe
                title="Admin Email Theme Preview"
                sandbox=""
                srcDoc={previewEmailHtml}
                className="w-full h-[380px] bg-white"
              />
            </div>
          </div>
        </div>
      </div>

      {/* SMS Theme Selection + Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 pt-2 border-t border-border">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center gap-2">
            <FiMessageSquare className="w-4 h-4 text-primary" />
            <h2 className="text-sm font-semibold text-fg">{t('SMS Format Theme')}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {smsThemes.map((item) => {
              const selected = Number(selectedSmsId) === Number(item.id);
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedSmsId(Number(item.id))}
                  className={`text-left magic-card p-3.5 transition-colors cursor-pointer ${
                    selected ? 'border-primary ring-1 ring-primary/30' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-fg">{item.name}</span>
                    {selected && (
                      <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light">Active</span>
                    )}
                  </div>
                  <p className="mt-1.5 font-mono text-[11px] text-fg-muted bg-surface-muted px-2 py-1 rounded border border-border">
                    {item.template_text}
                  </p>
                </button>
              );
            })}
          </div>

          <div className="magic-card p-4">
            <label className="block text-[11px] font-medium text-fg-muted mb-1">
              Custom SMS Institution Prefix / Short Tag (Optional)
            </label>
            <input
              type="text"
              maxLength={40}
              value={customSmsPrefix}
              onChange={(e) => setCustomSmsPrefix(e.target.value)}
              placeholder={website?.name || 'STAR-ACADEMY'}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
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
              <div className="text-[11px] text-fg-muted tabular-nums flex justify-between">
                <span>{previewSmsText.length} characters</span>
                <span>{Math.max(1, Math.ceil(previewSmsText.length / 160))} segment(s)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
