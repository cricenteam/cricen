'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiShield, FiPlus, FiRefreshCw, FiX, FiCheck, FiTrash2, FiPower, FiLock } from 'react-icons/fi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function DeveloperTenantAdminsPage() {
  const { t } = useTranslation('common');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [websites, setWebsites] = useState<any[]>([]);
  const [selectedWebsiteId, setSelectedWebsiteId] = useState('');
  const [selectedWebsite, setSelectedWebsite] = useState<any>(null);
  const [admins, setAdmins] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [payScales, setPayScales] = useState<any[]>([]);
  const [capabilities, setCapabilities] = useState({
    canAddAdmin: false,
    canManageAdmins: false,
    canDeleteAdmin: false,
  });

  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [addForm, setAddForm] = useState({
    name: '',
    email: '',
    number: '',
    address: '',
    gradeId: '',
    password: '',
    markAsRegistered: false,
    bio: '',
  });

  const [editingPermAdmin, setEditingPermAdmin] = useState<any>(null);
  const [permMatrix, setPermMatrix] = useState<Record<string, { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean }>>({});
  const [modFilter, setModFilter] = useState('');

  const loadData = useCallback(async (siteId?: string) => {
    setLoading(true);
    try {
      const targetId = siteId ?? selectedWebsiteId;
      const qs = targetId ? `?websiteId=${encodeURIComponent(targetId)}` : '';
      const res = await fetch(`/api/developer/admins${qs}`, { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load developer admin controls.');
      setWebsites(data.websites || []);
      if (data.capabilities) setCapabilities(data.capabilities);
      if (targetId && data.website) {
        setSelectedWebsite(data.website);
        setAdmins(data.admins || []);
        setModules(data.modules || []);
        setPayScales(data.payScales || []);
      } else if (!targetId && (data.websites || []).length > 0) {
        const firstId = String(data.websites[0].id);
        setSelectedWebsiteId(firstId);
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [selectedWebsiteId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const groupedModules = useMemo(() => {
    const q = modFilter.trim().toLowerCase();
    const map: Record<string, any[]> = {};
    for (const m of modules) {
      if (q && !String(m.name || '').toLowerCase().includes(q) && !String(m.slug || '').toLowerCase().includes(q)) {
        continue;
      }
      const cat = m.category || 'General';
      if (!map[cat]) map[cat] = [];
      map[cat].push(m);
    }
    return Object.entries(map);
  }, [modules, modFilter]);

  const openPermEditor = (adm: any) => {
    const initial: Record<string, any> = {};
    for (const m of modules) {
      const cur = adm.permissions?.[m.slug] || {};
      initial[m.slug] = {
        can_view: Boolean(cur.can_view),
        can_create: Boolean(cur.can_create),
        can_edit: Boolean(cur.can_edit),
        can_delete: Boolean(cur.can_delete),
      };
    }
    setPermMatrix(initial);
    setEditingPermAdmin(adm);
  };

  const toggleAllPerm = (checked: boolean) => {
    const next: Record<string, any> = {};
    for (const m of modules) {
      next[m.slug] = { can_view: checked, can_create: checked, can_edit: checked, can_delete: checked };
    }
    setPermMatrix(next);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedWebsiteId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/developer/admins', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ websiteId: selectedWebsiteId, ...addForm }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to add admin.');
      setFeedback({ type: 'success', text: json.message });
      setAddOpen(false);
      setAddForm({ name: '', email: '', number: '', address: '', gradeId: '', password: '', markAsRegistered: false, bio: '' });
      await loadData(selectedWebsiteId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!editingPermAdmin || !selectedWebsiteId) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch('/api/developer/admins', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_permissions',
          websiteId: selectedWebsiteId,
          adminId: editingPermAdmin.id,
          permissions: permMatrix,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update permissions.');
      setFeedback({ type: 'success', text: json.message });
      setEditingPermAdmin(null);
      await loadData(selectedWebsiteId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (adm: any) => {
    if (!selectedWebsiteId) return;
    setSaving(true);
    try {
      const res = await fetch('/api/developer/admins', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'toggle_active', websiteId: selectedWebsiteId, adminId: adm.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to toggle status.');
      setFeedback({ type: 'success', text: json.message });
      await loadData(selectedWebsiteId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAdmin = async (adm: any) => {
    if (!selectedWebsiteId || !confirm(`Delete admin "${adm.name}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/developer/admins?websiteId=${selectedWebsiteId}&adminId=${adm.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Delete failed.');
      setFeedback({ type: 'success', text: json.message });
      await loadData(selectedWebsiteId);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiShield className="text-primary" /> {t('Developer Guarded Tenant Admins & Permissions')}
          </h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t('Provision tenant admins (requires add_admin) and assign granular module CRUD permissions (requires manage_admins).')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedWebsiteId}
            onChange={(e) => setSelectedWebsiteId(e.target.value)}
            className="input-style py-1.5 px-3 text-xs min-w-[220px]"
          >
            <option value="">{t('Select Website')}</option>
            {websites.map((w) => (
              <option key={w.id} value={w.id}>
                {w.name} ({w.primary_domain || w.slug}) — {w.admin_count} admins
              </option>
            ))}
          </select>
          <button type="button" onClick={() => loadData(selectedWebsiteId)} className="magic-btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          {capabilities.canAddAdmin ? (
            <button type="button" onClick={() => setAddOpen((v) => !v)} className="magic-btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Add Tenant Admin')}
            </button>
          ) : (
            <span className="magic-pill text-[11px] inline-flex items-center gap-1"><FiLock /> add_admin required</span>
          )}
        </div>
      </div>

      {feedback && (
        <div className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium ${feedback.type === 'success' ? 'bg-primary-soft text-primary border-primary-border' : 'bg-secondary-soft text-secondary border-secondary-border'}`}>
          {feedback.text}
        </div>
      )}

      {/* Inline Add Admin Panel */}
      {addOpen && capabilities.canAddAdmin && (
        <form onSubmit={handleCreateAdmin} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">{t('Provision New Admin Account')} ({selectedWebsite?.name})</h2>
            <button type="button" onClick={() => setAddOpen(false)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <input required value={addForm.name} onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))} placeholder={t('Full Name *')} className="input-style py-1.5 text-xs" />
            <input required type="email" value={addForm.email} onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))} placeholder={t('Email *')} className="input-style py-1.5 text-xs" />
            <input required value={addForm.number} onChange={(e) => setAddForm((p) => ({ ...p, number: e.target.value }))} placeholder={t('Phone Number *')} className="input-style py-1.5 text-xs" />
            <select value={addForm.gradeId} onChange={(e) => setAddForm((p) => ({ ...p, gradeId: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Pay Scale (Optional)')}</option>
              {payScales.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
            </select>
            <input type="password" value={addForm.password} onChange={(e) => setAddForm((p) => ({ ...p, password: e.target.value }))} placeholder={t('Initial Password (optional, >= 6 chars)')} className="input-style py-1.5 text-xs" />
            <input value={addForm.address} onChange={(e) => setAddForm((p) => ({ ...p, address: e.target.value }))} placeholder={t('Address')} className="input-style py-1.5 text-xs sm:col-span-2" />
            <label className="flex items-center gap-2 text-xs text-fg">
              <input type="checkbox" checked={addForm.markAsRegistered} onChange={(e) => setAddForm((p) => ({ ...p, markAsRegistered: e.target.checked }))} />
              {t('Mark Verified Immediately')}
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary py-1.5 px-4 text-xs cursor-pointer">{saving ? t('Creating...') : t('Create Admin')}</button>
          </div>
        </form>
      )}

      {/* Inline Permissions Matrix Editor */}
      {editingPermAdmin && capabilities.canManageAdmins && (
        <div className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
            <div>
              <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
                {t('Module Permissions')}: {editingPermAdmin.name} ({editingPermAdmin.email})
              </h2>
              <p className="text-[11px] text-fg-muted">{t('Assign granular View, Create, Edit, and Delete privileges per subscribed control module.')}</p>
            </div>
            <div className="flex items-center gap-2">
              <input value={modFilter} onChange={(e) => setModFilter(e.target.value)} placeholder={t('Filter modules...')} className="input-style py-1 px-2.5 text-xs w-40" />
              <button type="button" onClick={() => toggleAllPerm(true)} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">{t('Grant All')}</button>
              <button type="button" onClick={() => toggleAllPerm(false)} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">{t('Clear All')}</button>
              <button type="button" onClick={() => setEditingPermAdmin(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
            </div>
          </div>

          <div className="max-h-[420px] overflow-y-auto space-y-4 pr-1">
            {groupedModules.map(([cat, list]) => (
              <div key={cat} className="border border-border rounded-lg overflow-hidden">
                <div className="bg-surface-muted px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wider text-fg-muted border-b border-border">
                  {cat} ({list.length})
                </div>
                <div className="divide-y divide-border">
                  {list.map((m: any) => {
                    const p = permMatrix[m.slug] || { can_view: false, can_create: false, can_edit: false, can_delete: false };
                    const setFlag = (field: 'can_view' | 'can_create' | 'can_edit' | 'can_delete', val: boolean) =>
                      setPermMatrix((prev) => ({
                        ...prev,
                        [m.slug]: {
                          ...p,
                          [field]: val,
                          ...(field !== 'can_view' && val ? { can_view: true } : {}),
                        },
                      }));
                    return (
                      <div key={m.slug} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-medium text-fg">{m.name}</div>
                          <div className="text-[10px] font-mono text-fg-subtle">{m.slug}</div>
                        </div>
                        <div className="flex items-center gap-4">
                          {(['can_view', 'can_create', 'can_edit', 'can_delete'] as const).map((field) => (
                            <label key={field} className="inline-flex items-center gap-1.5 text-[11px] cursor-pointer">
                              <input type="checkbox" checked={Boolean(p[field])} onChange={(e) => setFlag(field, e.target.checked)} />
                              <span>{field.replace('can_', '')}</span>
                            </label>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button type="button" onClick={() => setEditingPermAdmin(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">{t('Cancel')}</button>
            <button type="button" disabled={saving} onClick={handleSavePermissions} className="magic-btn-primary py-1.5 px-4 text-xs inline-flex items-center gap-1.5 cursor-pointer">
              <FiCheck className="w-3.5 h-3.5" /> {saving ? t('Saving...') : t('Save Permissions')}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <LoadingScreen />
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Admin')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3">{t('Modules Granted')}</th>
                <th className="py-2.5 px-3">{t('Sessions')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {admins.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-fg-subtle">{t('No admins provisioned for this website.')}</td>
                </tr>
              ) : (
                admins.map((adm) => {
                  const granted = Object.values(adm.permissions || {}).filter((p: any) => p.can_view).length;
                  return (
                    <tr key={adm.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-fg">{adm.name}</div>
                        <div className="text-[11px] text-fg-muted">{adm.email} &bull; {adm.phone || adm.number}</div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`text-[10px] uppercase ${adm.is_active ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>
                          {adm.is_active ? t('Active') : t('Suspended')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono">{granted} {t('modules')}</td>
                      <td className="py-2.5 px-3 font-mono">{adm.activeSessions || 0}</td>
                      <td className="py-2.5 px-3 text-right space-x-2">
                        {capabilities.canManageAdmins && (
                          <>
                            <button type="button" onClick={() => openPermEditor(adm)} className="magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">
                              {t('Permissions')}
                            </button>
                            <button type="button" onClick={() => handleToggleActive(adm)} className="text-primary hover:underline cursor-pointer" title="Toggle Active">
                              <FiPower className="inline w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                        {capabilities.canDeleteAdmin && (
                          <button type="button" onClick={() => handleDeleteAdmin(adm)} className="text-secondary hover:underline cursor-pointer" title="Delete Admin">
                            <FiTrash2 className="inline w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
