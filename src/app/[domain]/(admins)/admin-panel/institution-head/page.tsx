'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function InstitutionHeadAdminPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [heads, setHeads] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);
  const [saving, setSaving] = useState(false);

  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);

  const [form, setForm] = useState({
    teacher_id: '',
    title: 'Principal',
    message: '',
    start_date: '',
    end_date: '',
    is_active: true,
    photo_url: '',
    clear_photo_override: false,
  });
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/institution-head'));
      const data = await res.json();
      if (res.ok && data.success) {
        setHeads(data.heads || []);
        setTeachers(data.teachers || []);
      } else {
        toast.error(data.error || t('Failed to load institution heads'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const resetForm = () => {
    setEditingId(null);
    setPhotoFile(null);
    setForm({
      teacher_id: teachers[0] ? String(teachers[0].id) : '',
      title: 'Principal',
      message: '',
      start_date: '',
      end_date: '',
      is_active: true,
      photo_url: '',
      clear_photo_override: false,
    });
  };

  const openEdit = (row: any) => {
    setEditingId(row.id);
    setPhotoFile(null);
    setForm({
      teacher_id: String(row.teacher_id || ''),
      title: row.title || 'Principal',
      message: row.message || '',
      start_date: row.start_date ? String(row.start_date).slice(0, 10) : '',
      end_date: row.end_date ? String(row.end_date).slice(0, 10) : '',
      is_active: Boolean(row.is_active),
      photo_url: row.photo_url || '',
      clear_photo_override: false,
    });
    setShowForm(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.teacher_id) {
      toast.error(t('Please select a teacher'));
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      if (editingId) fd.append('id', String(editingId));
      fd.append('teacher_id', form.teacher_id);
      fd.append('title', form.title);
      fd.append('message', form.message);
      if (form.start_date) fd.append('start_date', form.start_date);
      if (form.end_date) fd.append('end_date', form.end_date);
      fd.append('is_active', String(form.is_active));
      fd.append('clear_photo_override', String(form.clear_photo_override));
      if (photoFile) {
        fd.append('image', photoFile);
      } else if (form.photo_url && !form.clear_photo_override) {
        fd.append('photo_url', form.photo_url);
      }

      const res = await fetch(getApiEndpoint('admin-panel/institution-head'), {
        method: editingId ? 'PUT' : 'POST',
        body: fd,
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || t('Institution head saved'));
        setShowForm(false);
        resetForm();
        await loadData();
      } else {
        toast.error(data.error || t('Failed to save institution head'));
      }
    } catch {
      toast.error(t('Network error'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('admin-panel/institution-head')}?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(t('Record removed'));
        setConfirmDeleteId(null);
        await loadData();
      } else {
        toast.error(data.error || t('Failed to remove record'));
      }
    } catch {
      toast.error(t('Network error'));
    }
  };

  const activeHead = heads.find((h) => h.is_active);

  return (
    <div className="p-4 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-fg">
            {t('Institution Head / Principal')}
          </h1>
          <p className="text-sm text-fg-muted mt-0.5">
            {t('Assign the active Head/Principal linked to an institutional teacher profile. Only one active head per institution.')}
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
          {showForm && !editingId ? t('Close Form') : `+ ${t('Assign Institution Head')}`}
        </button>
      </div>

      {activeHead && (
        <div className="bg-surface border border-primary/30 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            {activeHead.effective_photo_url ? (
              <img
                src={activeHead.effective_photo_url}
                alt={activeHead.teacher_name}
                className="w-16 h-16 rounded-full object-cover border border-border"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-surface-muted border border-border flex items-center justify-center font-bold text-primary text-lg">
                {String(activeHead.teacher_name || 'H').charAt(0)}
              </div>
            )}
            <div>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary">
                {t('Active Head')} • {activeHead.title}
              </span>
              <h2 className="text-base font-bold text-fg mt-1">{activeHead.teacher_name}</h2>
              <p className="text-xs text-fg-subtle">
                {activeHead.teacher_designation} • {activeHead.teacher_email}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => openEdit(activeHead)}
            className="px-3.5 py-2 rounded-md text-xs font-semibold border border-border bg-surface hover:bg-surface-hover text-fg"
          >
            {t('Edit Active Head')}
          </button>
        </div>
      )}

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="bg-surface border border-primary/40 rounded-xl p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-sm font-bold text-fg">
              {editingId ? t('Edit Institution Head') : t('Assign Institution Head')}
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Select Faculty / Teacher')} *
              </label>
              <select
                required
                value={form.teacher_id}
                onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              >
                <option value="">{t('-- Choose Teacher --')}</option>
                {teachers.map((tr: any) => (
                  <option key={tr.id} value={tr.id}>
                    {tr.name} ({tr.designation} • {tr.email})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Role Title')} *
              </label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Principal / Headmaster / Rector"
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Photo Override (300×300 Auto Crop)')}
              </label>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={(e) => setPhotoFile(e.target.files?.[0] || null)}
                className="w-full px-2 py-1.5 text-xs border border-border rounded-md bg-surface text-fg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('Start Date')}
              </label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-fg-muted mb-1">
                {t('End Date (Optional)')}
              </label>
              <input
                type="date"
                value={form.end_date}
                onChange={(e) => setForm({ ...form, end_date: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg font-mono"
              />
            </div>
            <div className="sm:col-span-2 flex items-end gap-4 pb-1">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg-muted cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.is_active}
                  onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
                />
                <span>{t('Set as Active Institution Head')}</span>
              </label>
              {editingId && form.photo_url && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-fg-muted cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.clear_photo_override}
                    onChange={(e) =>
                      setForm({ ...form, clear_photo_override: e.target.checked })
                    }
                  />
                  <span>{t('Use Teacher Profile Photo Instead')}</span>
                </label>
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-fg-muted mb-1">
              {t('Leadership Message')}
            </label>
            <textarea
              rows={4}
              value={form.message}
              onChange={(e) => setForm({ ...form, message: e.target.value })}
              placeholder={t('Message from the Principal / Head of Institution...')}
              className="w-full px-3 py-2 text-sm border border-border rounded-md bg-surface text-fg"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-md text-xs font-semibold bg-primary text-light disabled:opacity-50"
            >
              {saving ? t('Saving...') : editingId ? t('Update Record') : t('Save Institution Head')}
            </button>
          </div>
        </form>
      )}

      <div className="bg-surface border border-border rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-muted text-[11px] uppercase font-semibold text-fg-subtle">
                <th className="px-4 py-3">{t('Teacher')}</th>
                <th className="px-4 py-3">{t('Title')}</th>
                <th className="px-4 py-3">{t('Tenure')}</th>
                <th className="px-4 py-3">{t('Status')}</th>
                <th className="px-4 py-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-fg-subtle">
                    {t('Loading institution heads...')}
                  </td>
                </tr>
              ) : heads.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-fg-subtle">
                    {t('No institution head assigned yet.')}
                  </td>
                </tr>
              ) : (
                heads.map((h) => (
                  <tr key={h.id} className="hover:bg-surface-hover">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {h.effective_photo_url ? (
                          <img
                            src={h.effective_photo_url}
                            alt={h.teacher_name}
                            className="w-9 h-9 rounded-full object-cover border border-border"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-surface-muted border border-border flex items-center justify-center text-xs font-bold text-primary">
                            {String(h.teacher_name || 'H').charAt(0)}
                          </div>
                        )}
                        <div>
                          <div className="font-semibold text-fg">{h.teacher_name}</div>
                          <div className="text-xs text-fg-subtle">{h.teacher_email}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-fg">{h.title}</td>
                    <td className="px-4 py-3 text-xs font-mono text-fg-muted">
                      {h.start_date ? String(h.start_date).slice(0, 10) : '-'} {'→'}{' '}
                      {h.end_date ? String(h.end_date).slice(0, 10) : t('Present')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          h.is_active
                            ? 'bg-primary/10 text-primary'
                            : 'bg-surface-muted text-fg-subtle'
                        }`}
                      >
                        {h.is_active ? t('Active') : t('Inactive')}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      {confirmDeleteId === h.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleDelete(h.id)}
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
                            onClick={() => openEdit(h)}
                            className="px-2.5 py-1 rounded text-xs font-semibold border border-border text-fg hover:bg-surface-hover"
                          >
                            {t('Edit')}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(h.id)}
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
