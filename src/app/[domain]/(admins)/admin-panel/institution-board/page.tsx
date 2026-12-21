'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function InstitutionBoardAdminPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [members, setMembers] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const [form, setForm] = useState({
    teacher_id: '',
    full_name: '',
    designation: '',
    organization: '',
    email: '',
    phone: '',
    bio: '',
    sort_order: '0',
    is_active: true,
    photo_url: '',
  });

  const loadBoard = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (search.trim()) qs.set('search', search.trim());
      if (statusFilter) qs.set('status', statusFilter);

      const res = await fetch(
        `${getApiEndpoint('admin-panel/institution-board')}?${qs.toString()}`
      );
      const data = await res.json();
      if (res.ok && data.success) {
        setMembers(data.members || []);
        setTeachers(data.teachers || []);
      } else {
        toast.error(data.error || t('Failed to load governing board'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, statusFilter, t]);

  useEffect(() => {
    loadBoard();
  }, [loadBoard]);

  const resetForm = () => {
    setEditingId(null);
    setPhotoFile(null);
    setForm({
      teacher_id: '',
      full_name: '',
      designation: '',
      organization: '',
      email: '',
      phone: '',
      bio: '',
      sort_order: String(members.length + 1),
      is_active: true,
      photo_url: '',
    });
  };

  const openEdit = (m: any) => {
    setEditingId(m.id);
    setPhotoFile(null);
    setForm({
      teacher_id: m.teacher_id ? String(m.teacher_id) : '',
      full_name: m.full_name || '',
      designation: m.designation || '',
      organization: m.organization || '',
      email: m.email || '',
      phone: m.phone || '',
      bio: m.bio || '',
      sort_order: String(m.sort_order ?? 0),
      is_active: Boolean(m.is_active),
      photo_url: m.photo_url || '',
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.teacher_id && !form.full_name.trim()) {
      toast.error(t('Provide full name or link an institutional teacher'));
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      if (editingId) fd.append('id', String(editingId));
      if (form.teacher_id) fd.append('teacher_id', form.teacher_id);
      fd.append('full_name', form.full_name);
      fd.append('designation', form.designation);
      fd.append('organization', form.organization);
      fd.append('email', form.email);
      fd.append('phone', form.phone);
      fd.append('bio', form.bio);
      fd.append('sort_order', form.sort_order || '0');
      fd.append('is_active', String(form.is_active));
      if (photoFile) {
        fd.append('image', photoFile);
      } else if (form.photo_url) {
        fd.append('photo_url', form.photo_url);
      }

      const res = await fetch(getApiEndpoint('admin-panel/institution-board'), {
        method: editingId ? 'PUT' : 'POST',
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Board member saved'));
        setShowForm(false);
        resetForm();
        await loadBoard();
      } else {
        toast.error(data.error || t('Failed to save board member'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSaving(false);
    }
  };

  const moveRow = async (idx: number, dir: -1 | 1) => {
    const swapIdx = idx + dir;
    if (swapIdx < 0 || swapIdx >= members.length) return;
    const copy = [...members];
    const [moved] = copy.splice(idx, 1);
    copy.splice(swapIdx, 0, moved);
    const items = copy.map((m, i) => ({ id: m.id, sort_order: i + 1 }));
    setMembers(copy.map((m, i) => ({ ...m, sort_order: i + 1 })));
    try {
      const res = await fetch(getApiEndpoint('admin-panel/institution-board'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'reorder', items }),
      });
      if (!res.ok) throw new Error();
      toast.success(t('Order updated'));
    } catch {
      toast.error(t('Failed to update order'));
      loadBoard();
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('admin-panel/institution-board')}?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Board member removed'));
        setConfirmDeleteId(null);
        await loadBoard();
      } else {
        toast.error(data.error || t('Failed to delete member'));
      }
    } catch {
      toast.error(t('Network error'));
    }
  };

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Institution Governing Board')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Manage Managing Committee / Board of Trustees directory members. Board entries do not grant portal logins.')}
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (showForm && !editingId) {
              setShowForm(false);
            } else {
              resetForm();
              setShowForm(true);
            }
          }}
          className="px-4 py-2 rounded-md text-xs font-semibold bg-primary text-light self-start"
        >
          {showForm && !editingId ? t('Close Form') : `+ ${t('Add Board Member')}`}
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-fg">
              {editingId ? t('Edit Board Member') : t('Add Board Member')}
            </h2>
            <button
              type="button"
              onClick={() => {
                setShowForm(false);
                resetForm();
              }}
              className="px-3 py-1 rounded-md text-xs border border-border text-fg-muted"
            >
              {t('Cancel')}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Link Existing Teacher (Optional)')}
              </label>
              <select
                value={form.teacher_id}
                onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('External Member (Not Linked)')}</option>
                {teachers.map((tr: any) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name} ({tr.designation})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Full Name')} {!form.teacher_id && '*'}
              </label>
              <input
                required={!form.teacher_id}
                value={form.full_name}
                onChange={(e) => setForm({ ...form, full_name: e.target.value })}
                placeholder={form.teacher_id ? t('Optional name override') : t('Member full name')}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Board Designation')} *
              </label>
              <input
                required
                value={form.designation}
                onChange={(e) => setForm({ ...form, designation: e.target.value })}
                placeholder="Chairman / Secretary / Trustee"
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Organization')}
              </label>
              <input
                value={form.organization}
                onChange={(e) => setForm({ ...form, organization: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Email')}</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Phone')}</label>
              <input
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Sort Order')}
              </label>
              <input
                type="number"
                min="0"
                value={form.sort_order}
                onChange={(e) => setForm({ ...form, sort_order: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Photo (300×300 Auto Crop)')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="w-full px-2 py-1.5 text-xs border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div className="flex items-end pb-2">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                <span>{t('Active on Website')}</span>
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-muted mb-1">{t('Short Bio')}</label>
            <textarea
              rows={3}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {saving ? t('Saving...') : editingId ? t('Update Member') : t('Save Member')}
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface border border-border rounded-xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('Search member name, designation, or organization...')}
          className="sm:col-span-2 px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
        >
          <option value="">{t('All Members')}</option>
          <option value="active">{t('Active Only')}</option>
          <option value="inactive">{t('Inactive Only')}</option>
        </select>
      </div>

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Order')}</th>
                <th className="px-4 py-3">{t('Member')}</th>
                <th className="px-4 py-3">{t('Designation & Org')}</th>
                <th className="px-4 py-3">{t('Source')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading governing board...')}
                  </td>
                </tr>
              ) : members.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No governing board members added yet.')}
                  </td>
                </tr>
              ) : (
                members.map((m, idx) => (
                  <tr key={m.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3 font-mono text-xs whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveRow(idx, -1)}
                          disabled={idx === 0}
                          className="px-1.5 py-0.5 rounded border border-border disabled:opacity-30"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          onClick={() => moveRow(idx, 1)}
                          disabled={idx === members.length - 1}
                          className="px-1.5 py-0.5 rounded border border-border disabled:opacity-30"
                        >
                          ↓
                        </button>
                        <span className="ml-1 text-fg-subtle">#{m.sort_order}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {m.effective_photo_url ? (
                          <img
                            src={m.effective_photo_url}
                            alt={m.display_name}
                            className="w-9 h-9 rounded-full object-cover border border-border"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-surface-muted border border-border flex items-center justify-center text-xs font-bold text-primary">
                            {String(m.display_name || 'B').charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-fg">{m.display_name}</div>
                          {m.effective_email && (
                            <div className="text-xs text-fg-subtle">{m.effective_email}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">
                      <div className="font-semibold text-fg">{m.designation}</div>
                      {m.organization && <div className="text-fg-subtle">{m.organization}</div>}
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {m.teacher_id ? t('Linked Teacher') : t('External')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          m.is_active
                            ? 'bg-primary/10 text-primary'
                            : 'bg-surface-muted text-fg-subtle'
                        }`}
                      >
                        {m.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {confirmDeleteId === m.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(m.id)}
                            className="px-2 py-1 rounded text-xs font-semibold bg-secondary text-light"
                          >
                            {t('Confirm')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="px-2 py-1 rounded text-xs border border-border text-fg-muted"
                          >
                            {t('No')}
                          </button>
                        </div>
                      ) : (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-fg hover:bg-surface-hover"
                          >
                            {t('Edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(m.id)}
                            className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-secondary hover:bg-surface-hover"
                          >
                            {t('Delete')}
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
