'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { FiShield, FiPlus, FiRefreshCw, FiX, FiCheck, FiTrash2, FiPower, FiLock } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function AdminPanelAdminsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [admins, setAdmins] = useState<any[]>([]);
  const [modules, setModules] = useState<any[]>([]);
  const [payScales, setPayScales] = useState<any[]>([]);
  const [devCaps, setDevCaps] = useState({
    isDeveloper: false,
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
  });

  const [editingAdmin, setEditingAdmin] = useState<any>(null);
  const [permMatrix, setPermMatrix] = useState<Record<string, { can_view: boolean; can_create: boolean; can_edit: boolean; can_delete: boolean }>>({});
  const [modFilter, setModFilter] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/admins'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load admin directory.');
      setAdmins(data.admins || []);
      setModules(data.modules || []);
      setPayScales(data.payScales || []);
      if (data.developerCapabilities) setDevCaps(data.developerCapabilities);
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const groupedModules = useMemo(() => {
    const q = modFilter.trim().toLowerCase();
    const map: Record<string, any[]> = {};
    for (const m of modules) {
      if (q && !String(m.name || '').toLowerCase().includes(q) && !String(m.slug || '').toLowerCase().includes(q)) continue;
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
    setEditingAdmin(adm);
  };

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/admins'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(addForm),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Operation denied.');
      setFeedback({ type: 'success', text: json.message });
      setAddOpen(false);
      setAddForm({ name: '', email: '', number: '', address: '', gradeId: '', password: '', markAsRegistered: false });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleSavePermissions = async () => {
    if (!editingAdmin) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/admins'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'update_permissions',
          adminId: editingAdmin.id,
          permissions: permMatrix,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to update permissions.');
      setFeedback({ type: 'success', text: json.message });
      setEditingAdmin(null);
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (adm: any) => {
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/admins'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'toggle_active', adminId: adm.id }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Update denied.');
      setFeedback({ type: 'success', text: json.message });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAdmin = async (adm: any) => {
    if (!confirm(`Remove admin "${adm.name}"?`)) return;
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/admins?adminId=${adm.id}`), {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Delete denied.');
      setFeedback({ type: 'success', text: json.message });
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiShield className="text-primary" /> {t('Admin Management & Module Permissions')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Review institution administrators and their assigned control module permissions.')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={loadData} className="magic-btn-secondary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
          </button>
          {devCaps.canAddAdmin && (
            <button type="button" onClick={() => setAddOpen((v) => !v)} className="magic-btn-primary py-1.5 px-3 text-xs inline-flex items-center gap-1.5 cursor-pointer">
              <FiPlus className="w-3.5 h-3.5" /> {t('Add Admin')}
            </button>
          )}
        </div>
      </div>

      {!devCaps.canAddAdmin && !devCaps.canManageAdmins && (
        <div className="magic-card border-border bg-surface-muted p-3 flex items-center gap-2.5 text-xs text-fg-muted">
          <FiLock className="w-4 h-4 text-secondary shrink-0" />
          <span>
            {t('Creating new Admin accounts or modifying admin permissions is restricted strictly to authorized platform Developers (add_admin / manage_admins).')}
          </span>
        </div>
      )}

      {feedback && (
        <div className={`px-3.5 py-2.5 rounded-lg border text-xs font-medium ${feedback.type === 'success' ? 'bg-primary-soft text-primary border-primary-border' : 'bg-secondary-soft text-secondary border-secondary-border'}`}>
          {feedback.text}
        </div>
      )}

      {addOpen && devCaps.canAddAdmin && (
        <form onSubmit={handleCreateAdmin} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">{t('Add Admin Account')}</h2>
            <button type="button" onClick={() => setAddOpen(false)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input required value={addForm.name} onChange={(e) => setAddForm((p) => ({ ...p, name: e.target.value }))} placeholder={t('Full Name *')} className="input-style py-1.5 text-xs" />
            <input required type="email" value={addForm.email} onChange={(e) => setAddForm((p) => ({ ...p, email: e.target.value }))} placeholder={t('Email *')} className="input-style py-1.5 text-xs" />
            <input required value={addForm.number} onChange={(e) => setAddForm((p) => ({ ...p, number: e.target.value }))} placeholder={t('Phone Number *')} className="input-style py-1.5 text-xs" />
            <select value={addForm.gradeId} onChange={(e) => setAddForm((p) => ({ ...p, gradeId: e.target.value }))} className="input-style py-1.5 text-xs">
              <option value="">{t('Pay Scale (Optional)')}</option>
              {payScales.map((g) => (<option key={g.id} value={g.id}>{g.name}</option>))}
            </select>
            <input type="password" value={addForm.password} onChange={(e) => setAddForm((p) => ({ ...p, password: e.target.value }))} placeholder={t('Password (>=6 chars, optional)')} className="input-style py-1.5 text-xs" />
            <label className="flex items-center gap-2 text-xs text-fg">
              <input type="checkbox" checked={addForm.markAsRegistered} onChange={(e) => setAddForm((p) => ({ ...p, markAsRegistered: e.target.checked }))} />
              {t('Verified Immediately')}
            </label>
          </div>
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setAddOpen(false)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">{t('Cancel')}</button>
            <button type="submit" disabled={saving} className="magic-btn-primary py-1.5 px-4 text-xs cursor-pointer">{saving ? t('Creating...') : t('Create Admin')}</button>
          </div>
        </form>
      )}

      {editingAdmin && devCaps.canManageAdmins && (
        <div className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">
              {t('Edit Permissions')}: {editingAdmin.name}
            </h2>
            <div className="flex items-center gap-2">
              <input value={modFilter} onChange={(e) => setModFilter(e.target.value)} placeholder={t('Filter modules...')} className="input-style py-1 px-2 text-xs w-40" />
              <button type="button" onClick={() => setEditingAdmin(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
            </div>
          </div>
          <div className="max-h-96 overflow-y-auto space-y-3">
            {groupedModules.map(([cat, list]) => (
              <div key={cat} className="border border-border rounded overflow-hidden">
                <div className="bg-surface-muted px-3 py-1 text-[10px] font-semibold uppercase text-fg-muted border-b border-border">{cat}</div>
                <div className="divide-y divide-border">
                  {list.map((m: any) => {
                    const p = permMatrix[m.slug] || { can_view: false, can_create: false, can_edit: false, can_delete: false };
                    const setFlag = (field: 'can_view' | 'can_create' | 'can_edit' | 'can_delete', val: boolean) =>
                      setPermMatrix((prev) => ({
                        ...prev,
                        [m.slug]: { ...p, [field]: val, ...(field !== 'can_view' && val ? { can_view: true } : {}) },
                      }));
                    return (
                      <div key={m.slug} className="px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                        <span className="font-medium text-fg">{m.name}</span>
                        <div className="flex items-center gap-3">
                          {(['can_view', 'can_create', 'can_edit', 'can_delete'] as const).map((f) => (
                            <label key={f} className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                              <input type="checkbox" checked={Boolean(p[f])} onChange={(e) => setFlag(f, e.target.checked)} />
                              <span>{f.replace('can_', '')}</span>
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
          <div className="flex justify-end gap-2">
            <button type="button" onClick={() => setEditingAdmin(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">{t('Cancel')}</button>
            <button type="button" disabled={saving} onClick={handleSavePermissions} className="magic-btn-primary py-1.5 px-4 text-xs inline-flex items-center gap-1 cursor-pointer">
              <FiCheck /> {saving ? t('Saving...') : t('Save Permissions')}
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Admin')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3">{t('Granted Modules')}</th>
                <th className="py-2.5 px-3">{t('Sessions')}</th>
                {devCaps.canManageAdmins && <th className="py-2.5 px-3 text-right">{t('Actions')}</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {admins.map((adm) => {
                const grantedCount = Object.values(adm.permissions || {}).filter((p: any) => p.can_view).length;
                return (
                  <tr key={adm.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{adm.name}</div>
                      <div className="text-[11px] text-fg-muted">{adm.email} &bull; {adm.phone || adm.number}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-[10px] uppercase ${adm.is_active ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>
                        {adm.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-mono">{grantedCount} {t('modules')}</td>
                    <td className="py-2.5 px-3 font-mono">{adm.activeSessions || 0}</td>
                    {devCaps.canManageAdmins && (
                      <td className="py-2.5 px-3 text-right space-x-2">
                        <button type="button" onClick={() => openPermEditor(adm)} className="magic-btn-secondary py-1 px-2 text-[11px] cursor-pointer">
                          {t('Permissions')}
                        </button>
                        <button type="button" onClick={() => handleToggleActive(adm)} className="text-primary cursor-pointer">
                          <FiPower className="inline w-3.5 h-3.5" />
                        </button>
                        {devCaps.canDeleteAdmin && (
                          <button type="button" onClick={() => handleDeleteAdmin(adm)} className="text-secondary cursor-pointer">
                            <FiTrash2 className="inline w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
