'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import {
  FiCheckCircle,
  FiCode,
  FiEdit2,
  FiEye,
  FiMail,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiStar,
  FiTrash2,
  FiX,
  FiXCircle,
} from 'react-icons/fi';
import LoadingScreen from 'src/component/common/LoadingScreen';

const COMM_TABS = [
  { key: 'creators', label: 'Creators', href: '/developer/email-creators' },
  { key: 'subscribers', label: 'Subscribers', href: '/developer/email-subscribers' },
  { key: 'developers', label: 'Developers', href: '/developer/email-developers' },
  { key: 'leads', label: 'Leads', href: '/developer/email-leads' },
  { key: 'custom-email', label: 'Custom Email', href: '/developer/custom-email' },
  { key: 'email-themes', label: 'Email Themes', href: '/developer/email-themes' },
  { key: 'sms-themes', label: 'SMS Themes', href: '/developer/sms-themes' },
];

const DEFAULT_HTML_TEMPLATE = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" /></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0f172a;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
    <tr>
      <td style="padding:20px 28px;background-color:{{primary_color}};color:#ffffff;">
        <div style="font-size:16px;font-weight:700;">{{institution_name}}</div>
        <div style="font-size:12px;opacity:0.9;margin-top:2px;">{{header}}</div>
      </td>
    </tr>
    <tr>
      <td style="padding:28px;font-size:14px;line-height:1.65;color:#1e293b;">
        <h2 style="margin:0 0 12px 0;font-size:18px;font-weight:700;color:#0f172a;">{{title}}</h2>
        <p style="margin:0 0 14px 0;color:#475569;">Hello {{recipient_name}},</p>
        <div>{{body}}</div>
        {{action_button}}
      </td>
    </tr>
    <tr>
      <td style="padding:16px 28px;background-color:#f8fafc;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">
        {{footer}}
      </td>
    </tr>
  </table>
</body>
</html>`;

export default function DeveloperEmailThemesPage() {
  const { t } = useTranslation('common');
  const [themes, setThemes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [selectedPreviewTheme, setSelectedPreviewTheme] = useState<any | null>(null);

  const [formState, setFormState] = useState({
    name: '',
    audience_scope: 'all' as 'all' | 'creators' | 'subscribers' | 'developers' | 'leads' | 'institutions',
    category: 'academic',
    description: '',
    primary_color: '#2457E8',
    accent_color: '#16B9F5',
    header_logo_position: 'left' as 'left' | 'center' | 'right',
    footer_text: 'Official Electronic Correspondence — Please retain for your academic records.',
    html_template: DEFAULT_HTML_TEMPLATE,
    text_template: '[{{institution_name}}] {{title}}\n\nHello {{recipient_name}},\n\n{{body}}\n\n{{footer}}',
    is_default: false,
    is_active: true,
  });

  const loadThemes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/developer/email-themes');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load email themes.');
      }
      const rows = Array.isArray(data.themes) ? data.themes : [];
      setThemes(rows);
      setSelectedPreviewTheme((prev: any) => {
        if (prev) {
          const match = rows.find((r: any) => Number(r.id) === Number(prev.id));
          if (match) return match;
        }
        return rows[0] || null;
      });
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Network error loading email themes.' });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadThemes();
  }, [loadThemes]);

  const startCreate = () => {
    setEditingId(null);
    setFormState({
      name: '',
      audience_scope: 'all',
      category: 'academic',
      description: '',
      primary_color: '#2457E8',
      accent_color: '#16B9F5',
      header_logo_position: 'left',
      footer_text: 'This message was sent from the official campus communications portal.',
      html_template: DEFAULT_HTML_TEMPLATE,
      text_template: '[{{institution_name}}] {{title}}\n\nHello {{recipient_name}},\n\n{{body}}\n\n{{footer}}',
      is_default: false,
      is_active: true,
    });
    setShowForm(true);
    setNotice(null);
  };

  const startEdit = (item: any) => {
    setEditingId(Number(item.id));
    setFormState({
      name: String(item.name || ''),
      audience_scope: (item.audience_scope || 'all') as 'all' | 'creators' | 'subscribers' | 'developers' | 'leads' | 'institutions',
      category: String(item.category || 'general'),
      description: String(item.description || ''),
      primary_color: String(item.primary_color || '#2457E8'),
      accent_color: String(item.accent_color || '#16B9F5'),
      header_logo_position: (item.header_logo_position || 'left') as 'left' | 'center' | 'right',
      footer_text: String(item.footer_text || ''),
      html_template: String(item.html_template || DEFAULT_HTML_TEMPLATE),
      text_template: String(item.text_template || ''),
      is_default: Boolean(item.is_default),
      is_active: item.is_active !== false,
    });
    setSelectedPreviewTheme(item);
    setShowForm(true);
    setNotice(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      const method = editingId ? 'PUT' : 'POST';
      const payload = editingId ? { ...formState, id: editingId } : formState;
      const res = await fetch('/api/developer/email-themes', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save email theme.');
      }
      setNotice({
        type: 'success',
        text: editingId ? 'Email theme updated successfully.' : 'Email theme created successfully.',
      });
      setShowForm(false);
      setEditingId(null);
      await loadThemes();
      if (data.theme) setSelectedPreviewTheme(data.theme);
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message || 'Save failed.' });
    } finally {
      setSaving(false);
    }
  };

  const handleAction = async (id: number, action: 'set_default' | 'toggle_active') => {
    try {
      const res = await fetch('/api/developer/email-themes', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, action }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to update theme state.');
      }
      setNotice({
        type: 'success',
        text: action === 'set_default' ? 'Default email theme updated.' : 'Email theme visibility toggled.',
      });
      await loadThemes();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/developer/email-themes?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Delete failed.');
      }
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'Email theme deleted.' });
      await loadThemes();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredThemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return themes;
    return themes.filter(
      (x) =>
        String(x.name || '').toLowerCase().includes(q) ||
        String(x.category || '').toLowerCase().includes(q) ||
        String(x.description || '').toLowerCase().includes(q)
    );
  }, [themes, searchQuery]);

  const previewHtml = useMemo(() => {
    const active = showForm ? formState : selectedPreviewTheme;
    if (!active?.html_template) return '';
    return String(active.html_template)
      .replace(/\{\{institution_name\}\}/g, 'Star Academy')
      .replace(/\{\{website_name\}\}/g, 'Star Academy')
      .replace(/\{\{title\}\}/g, 'Semester Final Examination Schedule & Admit Card')
      .replace(/\{\{subject\}\}/g, 'Semester Final Examination Schedule & Admit Card')
      .replace(/\{\{recipient_name\}\}/g, 'Ayesha Rahman')
      .replace(/\{\{header\}\}/g, 'Office of the Controller of Examinations')
      .replace(/\{\{footer\}\}/g, active.footer_text || 'Official Institutional Correspondence')
      .replace(/\{\{primary_color\}\}/g, active.primary_color || '#2457E8')
      .replace(/\{\{accent_color\}\}/g, active.accent_color || '#16B9F5')
      .replace(/\{\{logo_html\}\}/g, '<div style="display:inline-block;width:32px;height:32px;border-radius:8px;background:rgba(255,255,255,0.2);text-align:center;line-height:32px;font-weight:700;">SA</div>')
      .replace(/\{\{logo_align\}\}/g, active.header_logo_position === 'center' ? 'center' : 'right')
      .replace(/\{\{action_button\}\}/g, `<div style="margin:20px 0;"><a href="#preview" style="display:inline-block;background:${active.primary_color || '#2457E8'};color:#fff;padding:10px 20px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600;">Open Student Portal</a></div>`)
      .replace(/\{\{body\}\}/g, '<p style="margin:0 0 12px 0;">Your Fall semester examination routine and downloadable admit card are now live in your student portal. Please verify seat numbers before reporting.</p>')
      .replace(/\{\{content\}\}/g, '<p style="margin:0 0 12px 0;">Examination notice preview.</p>')
      .replace(/\{\{year\}\}/g, String(new Date().getFullYear()));
  }, [showForm, formState, selectedPreviewTheme]);

  if (loading && themes.length === 0) {
    return <LoadingScreen />;
  }

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-surface-muted border border-border text-fg">
            <FiMail className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-medium text-fg tracking-tight">
              {t('Platform Email Themes')}
            </h1>
            <p className="text-xs text-fg-muted">
              {t('Design reusable HTML email templates that institutions can select and customize for transactional alerts.')}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={loadThemes}
            disabled={loading}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1.5"
          >
            <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            {t('Refresh')}
          </button>
          <button
            type="button"
            onClick={showForm ? () => setShowForm(false) : startCreate}
            className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer flex items-center gap-1.5"
          >
            {showForm ? <FiX className="w-3.5 h-3.5" /> : <FiPlus className="w-3.5 h-3.5" />}
            {showForm ? t('Close Editor') : t('New Email Theme')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {COMM_TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab.key === 'email-themes'
                ? 'bg-primary text-light'
                : 'text-fg-muted hover:bg-surface-hover hover:text-fg'
            }`}
          >
            {tab.label}
          </Link>
        ))}
      </div>

      {notice && (
        <div
          className={`flex items-center justify-between gap-2 px-4 py-2.5 rounded-lg border text-xs ${
            notice.type === 'success'
              ? 'bg-secondary-soft border-secondary-border text-secondary'
              : 'bg-primary-soft border-primary-border text-primary'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? <FiCheckCircle className="w-4 h-4" /> : <FiXCircle className="w-4 h-4" />}
            <span>{notice.text}</span>
          </div>
          <button type="button" onClick={() => setNotice(null)} className="cursor-pointer">
            <FiX className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {showForm && (
        <form onSubmit={handleSave} className="magic-card p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div className="flex items-center gap-2">
              <FiCode className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-semibold text-fg">
                {editingId ? t('Edit Email Theme') : t('Create Email Theme')}
              </h2>
            </div>
            <span className="text-[11px] text-fg-muted font-mono">
              Placeholders: {'{{institution_name}} {{title}} {{recipient_name}} {{body}} {{action_button}} {{footer}}'}
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Theme Name</label>
              <input
                type="text"
                required
                value={formState.name}
                onChange={(e) => setFormState((s) => ({ ...s, name: e.target.value }))}
                placeholder="e.g. Academic Clean"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Audience Target</label>
              <select
                value={formState.audience_scope}
                onChange={(e) => setFormState((s) => ({ ...s, audience_scope: e.target.value as any }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
              >
                <option value="all">All Audiences</option>
                <option value="creators">Creators (Onboarding / Invoices / Alerts)</option>
                <option value="subscribers">Newsletter Subscribers</option>
                <option value="institutions">Institutions (Portals)</option>
                <option value="developers">Developers</option>
                <option value="leads">Leads</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Category</label>
              <select
                value={formState.category}
                onChange={(e) => setFormState((s) => ({ ...s, category: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs focus:outline-none focus:border-primary"
              >
                <option value="academic">Academic</option>
                <option value="official">Official Circular</option>
                <option value="alert">Transactional / Alert</option>
                <option value="general">General</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Primary &amp; Accent Colors</label>
              <div className="flex items-center gap-2">
                <input
                  type="color"
                  value={formState.primary_color}
                  onChange={(e) => setFormState((s) => ({ ...s, primary_color: e.target.value }))}
                  className="h-9 w-12 rounded border border-border bg-surface cursor-pointer"
                />
                <input
                  type="color"
                  value={formState.accent_color}
                  onChange={(e) => setFormState((s) => ({ ...s, accent_color: e.target.value }))}
                  className="h-9 w-12 rounded border border-border bg-surface cursor-pointer"
                />
                <select
                  value={formState.header_logo_position}
                  onChange={(e) =>
                    setFormState((s) => ({ ...s, header_logo_position: e.target.value as 'left' | 'center' | 'right' }))
                  }
                  className="flex-1 px-2.5 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
                >
                  <option value="left">Logo Left</option>
                  <option value="center">Logo Center</option>
                  <option value="right">Logo Right</option>
                </select>
              </div>
            </div>
            <div className="flex items-end gap-4 pb-1.5">
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.is_default}
                  onChange={(e) => setFormState((s) => ({ ...s, is_default: e.target.checked }))}
                />
                <span>Platform Default</span>
              </label>
              <label className="flex items-center gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={formState.is_active}
                  onChange={(e) => setFormState((s) => ({ ...s, is_active: e.target.checked }))}
                />
                <span>Active</span>
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Description</label>
              <input
                type="text"
                value={formState.description}
                onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                placeholder="Concise summary shown in Admin theme picker"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Default Footer Text</label>
              <input
                type="text"
                value={formState.footer_text}
                onChange={(e) => setFormState((s) => ({ ...s, footer_text: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-fg-muted mb-1">HTML Template</label>
            <textarea
              rows={9}
              required
              value={formState.html_template}
              onChange={(e) => setFormState((s) => ({ ...s, html_template: e.target.value }))}
              className="w-full px-3 py-2 rounded-lg border border-border bg-surface-muted text-fg font-mono text-[11px] focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                setEditingId(null);
              }}
              className="magic-btn-secondary px-4 py-2 text-xs cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="magic-btn-primary px-4 py-2 text-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-60"
            >
              <FiSave className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : editingId ? 'Update Email Theme' : 'Save Email Theme'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 space-y-3">
          <div className="magic-card p-3 flex items-center gap-2">
            <FiSearch className="w-4 h-4 text-fg-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search email themes..."
              className="w-full bg-transparent text-xs text-fg focus:outline-none"
            />
          </div>

          <div className="space-y-2.5">
            {filteredThemes.map((item) => {
              const isSelected = Number(selectedPreviewTheme?.id) === Number(item.id);
              return (
                <div
                  key={item.id}
                  className={`magic-card p-4 transition-colors ${isSelected ? 'border-primary' : ''}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className="w-3 h-3 rounded-full border border-border inline-block"
                          style={{ backgroundColor: item.primary_color || '#2457E8' }}
                        />
                        <h3 className="text-sm font-semibold text-fg">{item.name}</h3>
                        <span className="px-2 py-0.5 rounded-full text-[10px] border border-border bg-surface-muted text-fg-muted">
                          {item.category}
                        </span>
                        {item.is_default && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary text-light font-medium">
                            Default
                          </span>
                        )}
                        {!item.is_active && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-muted text-fg-muted">
                            Inactive
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-[11px] text-fg-muted leading-relaxed">{item.description}</p>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-border flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedPreviewTheme(item)}
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer flex items-center gap-1"
                    >
                      <FiEye className="w-3 h-3" /> Preview
                    </button>
                    <button
                      type="button"
                      onClick={() => startEdit(item)}
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer flex items-center gap-1"
                    >
                      <FiEdit2 className="w-3 h-3" /> Edit
                    </button>
                    {!item.is_default && (
                      <button
                        type="button"
                        onClick={() => handleAction(item.id, 'set_default')}
                        className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer flex items-center gap-1"
                      >
                        <FiStar className="w-3 h-3" /> Set Default
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => handleAction(item.id, 'toggle_active')}
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      {item.is_active ? 'Disable' : 'Enable'}
                    </button>
                    {confirmDeleteId === item.id ? (
                      <div className="ml-auto flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleDelete(item.id)}
                          disabled={deletingId === item.id}
                          className="px-2.5 py-1 rounded-md bg-primary text-light text-[11px] cursor-pointer"
                        >
                          {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="magic-btn-secondary px-2 py-1 text-[11px] cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(item.id)}
                        className="ml-auto text-fg-muted hover:text-fg p-1 cursor-pointer"
                        title="Delete email theme"
                      >
                        <FiTrash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="magic-card p-4 space-y-3 lg:sticky lg:top-4">
            <div className="flex items-center justify-between border-b border-border pb-2.5">
              <div>
                <h3 className="text-sm font-semibold text-fg">Live Email Render Preview</h3>
                <p className="text-[11px] text-fg-muted">
                  {showForm
                    ? formState.name || 'Draft Email Theme'
                    : selectedPreviewTheme?.name || 'Select a theme to preview'}
                </p>
              </div>
            </div>
            <div className="rounded-lg border border-border overflow-hidden bg-surface-muted">
              <iframe
                title="Email Theme Live Preview"
                sandbox=""
                srcDoc={previewHtml}
                className="w-full h-[520px] bg-white"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
