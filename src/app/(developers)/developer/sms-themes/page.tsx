'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import {
  FiCheckCircle,
  FiEdit2,
  FiEye,
  FiMessageSquare,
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

export default function DeveloperSmsThemesPage() {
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
    category: 'general',
    description: '',
    sender_header: 'CAMPUS',
    max_length: 160,
    template_text: '[{{prefix}}] {{message}}',
    is_default: false,
    is_active: true,
  });

  const loadThemes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/developer/sms-themes');
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to load SMS themes.');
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
      setNotice({ type: 'error', text: err.message || 'Network error loading SMS themes.' });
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
      category: 'general',
      description: '',
      sender_header: 'CAMPUS',
      max_length: 160,
      template_text: '[{{prefix}}] {{message}}',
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
      sender_header: String(item.sender_header || 'CAMPUS'),
      max_length: Number(item.max_length || 160),
      template_text: String(item.template_text || '[{{prefix}}] {{message}}'),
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
      const res = await fetch('/api/developer/sms-themes', {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to save SMS theme.');
      }
      setNotice({
        type: 'success',
        text: editingId ? 'SMS theme updated successfully.' : 'SMS theme created successfully.',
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
      const res = await fetch('/api/developer/sms-themes', {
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
        text: action === 'set_default' ? 'Default SMS theme updated.' : 'SMS theme visibility toggled.',
      });
      await loadThemes();
    } catch (err: any) {
      setNotice({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async (id: number) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/developer/sms-themes?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Delete failed.');
      }
      setConfirmDeleteId(null);
      setNotice({ type: 'success', text: 'SMS theme deleted.' });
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
        String(x.template_text || '').toLowerCase().includes(q)
    );
  }, [themes, searchQuery]);

  const previewText = useMemo(() => {
    const active = showForm ? formState : selectedPreviewTheme;
    if (!active?.template_text) return '';
    return String(active.template_text)
      .replace(/\{\{prefix\}\}/g, active.sender_header || 'STAR-ACADEMY')
      .replace(/\{\{sender_header\}\}/g, active.sender_header || 'STAR-ACADEMY')
      .replace(/\{\{institution_name\}\}/g, 'Star Academy')
      .replace(/\{\{recipient_name\}\}/g, 'Ayesha Rahman')
      .replace(/\{\{message\}\}/g, 'Final exam routine has been published. Check your student portal.')
      .replace(/\{\{body\}\}/g, 'Final exam routine has been published.');
  }, [showForm, formState, selectedPreviewTheme]);

  if (loading && themes.length === 0) {
    return <LoadingScreen />;
  }

  const smsSegments = Math.max(1, Math.ceil(previewText.length / 160));

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-surface-muted border border-border text-fg">
            <FiMessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-medium text-fg tracking-tight">
              {t('Platform SMS Themes')}
            </h1>
            <p className="text-xs text-fg-muted">
              {t('Define reusable SMS formatting rules, prefixes, and character budgets for tenant alerts and fallback messages.')}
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
            {showForm ? t('Close Editor') : t('New SMS Theme')}
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-2">
        {COMM_TABS.map((tab) => (
          <Link
            key={tab.href}
            href={tab.href}
            className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors ${
              tab.key === 'sms-themes'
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
            <h2 className="text-sm font-semibold text-fg">
              {editingId ? t('Edit SMS Theme') : t('Create SMS Theme')}
            </h2>
            <span className="text-[11px] text-fg-muted font-mono">
              Placeholders: {'{{prefix}} {{institution_name}} {{recipient_name}} {{message}}'}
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
                placeholder="e.g. Institution Standard"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Audience Target</label>
              <select
                value={formState.audience_scope}
                onChange={(e) => setFormState((s) => ({ ...s, audience_scope: e.target.value as any }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              >
                <option value="all">All Audiences</option>
                <option value="creators">Creators (Onboarding / Alerts)</option>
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
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              >
                <option value="general">General</option>
                <option value="academic">Academic Notice</option>
                <option value="student">Student / Guardian</option>
                <option value="alert">OTP / Alert</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Default Sender Header</label>
              <input
                type="text"
                value={formState.sender_header}
                onChange={(e) => setFormState((s) => ({ ...s, sender_header: e.target.value }))}
                placeholder="CAMPUS"
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">Max Characters</label>
              <input
                type="number"
                min={60}
                max={640}
                value={formState.max_length}
                onChange={(e) => setFormState((s) => ({ ...s, max_length: Number(e.target.value) || 160 }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">SMS Format Pattern</label>
              <textarea
                rows={3}
                required
                value={formState.template_text}
                onChange={(e) => setFormState((s) => ({ ...s, template_text: e.target.value }))}
                className="w-full px-3 py-2 rounded-lg border border-border bg-surface-muted text-fg font-mono text-xs"
              />
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">Description</label>
                <input
                  type="text"
                  value={formState.description}
                  onChange={(e) => setFormState((s) => ({ ...s, description: e.target.value }))}
                  className="w-full px-3 py-2 rounded-lg border border-border bg-surface text-fg text-xs"
                />
              </div>
              <div className="flex items-center gap-5 pt-1">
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
              {saving ? 'Saving...' : editingId ? 'Update SMS Theme' : 'Save SMS Theme'}
            </button>
          </div>
        </form>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 space-y-3">
          <div className="magic-card p-3 flex items-center gap-2">
            <FiSearch className="w-4 h-4 text-fg-muted" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search SMS themes..."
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
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold text-fg">{item.name}</h3>
                    <span className="px-2 py-0.5 rounded-full text-[10px] border border-border bg-surface-muted text-fg-muted">
                      {item.category}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[10px] border border-border text-fg-muted font-mono">
                      Header: {item.sender_header || 'CAMPUS'}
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
                  <p className="mt-1.5 font-mono text-[11px] bg-surface-muted px-2.5 py-1.5 rounded border border-border text-fg">
                    {item.template_text}
                  </p>
                  {item.description && (
                    <p className="mt-1.5 text-[11px] text-fg-muted">{item.description}</p>
                  )}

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
                        title="Delete SMS theme"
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

        <div className="lg:col-span-5">
          <div className="magic-card p-4 space-y-3 lg:sticky lg:top-4">
            <div className="border-b border-border pb-2.5">
              <h3 className="text-sm font-semibold text-fg">Live Mobile SMS Preview</h3>
              <p className="text-[11px] text-fg-muted">
                {showForm ? formState.name || 'Draft SMS Theme' : selectedPreviewTheme?.name || 'Select a theme'}
              </p>
            </div>
            <div className="rounded-xl border border-border bg-surface-muted p-4 space-y-3">
              <div className="text-[11px] text-fg-muted font-medium">Sender: Star Academy</div>
              <div className="rounded-2xl rounded-tl-sm bg-surface border border-border p-3.5 text-xs text-fg leading-relaxed">
                {previewText || 'Select or edit a theme to preview formatted SMS output.'}
              </div>
              <div className="flex items-center justify-between text-[11px] text-fg-muted tabular-nums">
                <span>{previewText.length} characters</span>
                <span>{smsSegments} SMS segment(s)</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
