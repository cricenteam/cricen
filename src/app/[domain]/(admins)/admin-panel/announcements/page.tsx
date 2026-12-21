'use client';

import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  FiBell,
  FiEdit2,
  FiImage,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSearch,
  FiSliders,
  FiTrash2,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';

const DEFAULT_STYLE = {
  backgroundColor: '#ffffff',
  textColor: '#0f172a',
  accentColor: '#2457E8',
  borderRadius: '14px',
  maxWidth: '520px',
  buttonLabel: '',
  buttonUrl: '',
};

export default function AdminAnnouncementsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const endpoint = useMemo(() => getApiEndpoint('admin-panel/announcements'), [getApiEndpoint]);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
  const [themeDefaultCard, setThemeDefaultCard] = useState<any>({});

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [styleEditorId, setStyleEditorId] = useState<number | null>(null);

  // Content form state
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expireDate, setExpireDate] = useState('');
  const [showTitle, setShowTitle] = useState(true);
  const [showDescription, setShowDescription] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [existingImage, setExistingImage] = useState<string>('');
  const [removeImage, setRemoveImage] = useState(false);
  const [styleConfig, setStyleConfig] = useState<any>({ ...DEFAULT_STYLE });

  // Dedicated post-creation card style state
  const [editStyleTarget, setEditStyleTarget] = useState<any>({ ...DEFAULT_STYLE });

  const loadAnnouncements = useCallback(async () => {
    if (!endpoint) return;
    try {
      setLoading(true);
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());
      const res = await fetch(`${endpoint}${qs.toString() ? `?${qs.toString()}` : ''}`);
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to load announcements.');
        return;
      }
      setAnnouncements(Array.isArray(data.announcements) ? data.announcements : []);
      if (data.permissions) setPermissions(data.permissions);
      if (data.theme_announcement_card) setThemeDefaultCard(data.theme_announcement_card);
    } catch {
      toast.error('Network error loading announcements.');
    } finally {
      setLoading(false);
    }
  }, [endpoint, statusFilter, searchTerm]);

  useEffect(() => {
    loadAnnouncements();
  }, [loadAnnouncements]);

  const openCreateForm = () => {
    setEditingId(null);
    setTitle('');
    setDescription('');
    setExpireDate('');
    setShowTitle(true);
    setShowDescription(true);
    setIsActive(true);
    setImageFile(null);
    setExistingImage('');
    setRemoveImage(false);
    setStyleConfig({ ...DEFAULT_STYLE, ...(themeDefaultCard || {}) });
    setShowForm(true);
  };

  const openEditForm = (item: any) => {
    setEditingId(Number(item.id));
    setTitle(String(item.title || ''));
    setDescription(String(item.description || ''));
    setExpireDate(item.expire_date ? String(item.expire_date).slice(0, 16) : '');
    setShowTitle(item.show_title !== false);
    setShowDescription(item.show_description !== false);
    setIsActive(item.is_active !== false);
    setImageFile(null);
    setExistingImage(String(item.image || ''));
    setRemoveImage(false);
    setStyleConfig({ ...DEFAULT_STYLE, ...(themeDefaultCard || {}), ...(item.style_config || {}) });
    setShowForm(true);
  };

  const openStyleEditor = (item: any) => {
    setStyleEditorId(Number(item.id));
    setEditStyleTarget({ ...DEFAULT_STYLE, ...(themeDefaultCard || {}), ...(item.style_config || {}) });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      if (editingId) fd.append('id', String(editingId));
      fd.append('title', title.trim());
      fd.append('description', description);
      fd.append('expire_date', expireDate);
      fd.append('show_title', String(showTitle));
      fd.append('show_description', String(showDescription));
      fd.append('is_active', String(isActive));
      fd.append('remove_image', String(removeImage));
      fd.append('style_config', JSON.stringify(styleConfig));
      if (imageFile) fd.append('imageFile', imageFile);

      const res = await fetch(endpoint, {
        method: editingId ? 'PATCH' : 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to save announcement.');
        return;
      }
      toast.success(editingId ? 'Announcement updated.' : 'Announcement created.');
      setShowForm(false);
      await loadAnnouncements();
    } catch {
      toast.error('Error saving announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveCardStyleOnly = async (item: any) => {
    setSubmitting(true);
    try {
      const res = await fetch(endpoint, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          style_config: editStyleTarget,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to update card style.');
        return;
      }
      toast.success('Popup card style updated.');
      setStyleEditorId(null);
      await loadAnnouncements();
    } catch {
      toast.error('Network error updating card style.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setSubmitting(true);
    try {
      const res = await fetch(`${endpoint}?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to delete announcement.');
        return;
      }
      toast.success('Announcement deleted.');
      setDeleteConfirmId(null);
      await loadAnnouncements();
    } catch {
      toast.error('Network error deleting announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 text-xs text-fg">
      <div className="magic-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <FiSearch className="w-3.5 h-3.5 text-fg-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={t('Search announcements...')}
              className="w-full pl-9 pr-3 py-1.5 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
          >
            <option value="all">{t('All Statuses')}</option>
            <option value="active">{t('Active (Live)')}</option>
            <option value="inactive">{t('Inactive')}</option>
            <option value="expired">{t('Expired')}</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadAnnouncements}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t('Refresh')}</span>
          </button>
          {permissions.canCreate && (
            <button
              type="button"
              onClick={openCreateForm}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90"
            >
              <FiPlus className="w-3.5 h-3.5" />
              <span>{t('New Announcement')}</span>
            </button>
          )}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="magic-card p-4 space-y-4 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5">
              <FiBell className="text-primary" />
              <span>{editingId ? t('Update Announcement') : t('Create Announcement')}</span>
            </h2>
            <button type="button" onClick={() => setShowForm(false)} className="text-fg-muted hover:text-fg">
              {t('Close')}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Title')} *</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                required
                className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Expire Date & Time (Optional)')}</label>
              <input
                type="datetime-local"
                value={expireDate}
                onChange={(e) => setExpireDate(e.target.value)}
                className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Description (Optional)')}</label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={t('Optional announcement message. Leave hidden or blank for an image-only popup.')}
              className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-fg-muted">{t('Popup Image (Optional, Cloudinary)')}</label>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => {
                  const f = e.target.files?.[0] || null;
                  setImageFile(f);
                  if (f) setRemoveImage(false);
                }}
                className="w-full text-[11px] file:mr-3 file:px-3 file:py-1.5 file:rounded file:border file:border-border file:bg-surface-muted file:text-fg"
              />
              {existingImage && !removeImage && !imageFile && (
                <div className="flex items-center gap-3 p-2 rounded border border-border bg-surface-muted/40">
                  <img src={existingImage} alt="Current announcement" className="w-12 h-12 rounded object-cover border border-border" />
                  <button
                    type="button"
                    onClick={() => setRemoveImage(true)}
                    className="text-danger hover:underline text-[11px]"
                  >
                    {t('Remove current image')}
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-1">
              <label className="block text-[11px] font-medium text-fg-muted">{t('Popup Visibility Options')}</label>
              <div className="flex flex-wrap gap-4">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showTitle} onChange={(e) => setShowTitle(e.target.checked)} />
                  <span>{t('Show Title')}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={showDescription} onChange={(e) => setShowDescription(e.target.checked)} />
                  <span>{t('Show Description')}</span>
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                  <span>{t('Active')}</span>
                </label>
              </div>
              <p className="text-[11px] text-fg-subtle">
                {t('Tip: Uncheck both Show Title and Show Description with an uploaded image to show an image-only popup.')}
              </p>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover"
            >
              {t('Cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
            >
              <FiSave className="w-3.5 h-3.5" />
              <span>{submitting ? t('Saving...') : t('Save Announcement')}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <Loader size="sm" />
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3">
          {announcements.map((item) => {
            const isExpired = item.expire_date && new Date(item.expire_date).getTime() <= Date.now();
            const isStyleEditing = styleEditorId === item.id;
            return (
              <div key={item.id} className="magic-card p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    {item.image ? (
                      <img src={item.image} alt={item.title} className="w-16 h-16 rounded-md object-cover border border-border shrink-0" />
                    ) : (
                      <div className="w-16 h-16 rounded-md border border-border bg-surface-muted flex items-center justify-center shrink-0 text-fg-muted">
                        <FiImage className="w-5 h-5" />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-fg truncate">{item.title}</h3>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                            item.is_active && !isExpired
                              ? 'bg-secondary-soft text-secondary border-secondary-border'
                              : 'bg-surface-muted text-fg-muted border-border'
                          }`}
                        >
                          {!item.is_active ? 'Inactive' : isExpired ? 'Expired' : 'Active'}
                        </span>
                        {item.created_by_role === 'academic_head' && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-surface-muted border border-border text-fg-muted">
                            Academic Head ({item.scope_column})
                          </span>
                        )}
                        {!item.show_title && !item.show_description && item.image && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] bg-primary/10 text-primary border border-primary/25">
                            Image-Only Popup
                          </span>
                        )}
                      </div>
                      {item.description && (
                        <p className="text-fg-muted line-clamp-2">{item.description}</p>
                      )}
                      <div className="text-[11px] text-fg-subtle flex flex-wrap gap-3">
                        <span>Expires: {item.expire_date ? new Date(item.expire_date).toLocaleString() : 'Never'}</span>
                        <span>Show Title: {item.show_title !== false ? 'Yes' : 'No'}</span>
                        <span>Show Description: {item.show_description !== false ? 'Yes' : 'No'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {permissions.canEdit && (
                      <>
                        <button
                          type="button"
                          onClick={() => (isStyleEditing ? setStyleEditorId(null) : openStyleEditor(item))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-fg"
                        >
                          <FiSliders className="w-3 h-3" />
                          <span>{isStyleEditing ? t('Close Style') : t('Edit Card Style')}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditForm(item)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-fg"
                        >
                          <FiEdit2 className="w-3 h-3" />
                          <span>{t('Edit')}</span>
                        </button>
                      </>
                    )}
                    {permissions.canDelete && (
                      deleteConfirmId === item.id ? (
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleDelete(Number(item.id))}
                          className="px-2.5 py-1 rounded bg-danger text-light font-medium"
                        >
                          {t('Confirm Delete')}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(Number(item.id))}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover text-danger"
                        >
                          <FiTrash2 className="w-3 h-3" />
                        </button>
                      )
                    )}
                  </div>
                </div>

                {isStyleEditing && (
                  <div className="pt-3 border-t border-border bg-surface-muted/30 p-3 rounded-md space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-fg">{t('Post-Creation Popup Card Style Editor')}</span>
                      <button
                        type="button"
                        disabled={submitting}
                        onClick={() => handleSaveCardStyleOnly(item)}
                        className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
                      >
                        <FiSave className="w-3 h-3" />
                        <span>{t('Save Style')}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('Background')}</label>
                        <input
                          type="color"
                          value={editStyleTarget.backgroundColor || '#ffffff'}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, backgroundColor: e.target.value }))}
                          className="w-full h-8 rounded border border-border bg-surface"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('Text Color')}</label>
                        <input
                          type="color"
                          value={editStyleTarget.textColor || '#0f172a'}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, textColor: e.target.value }))}
                          className="w-full h-8 rounded border border-border bg-surface"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('Accent / Button')}</label>
                        <input
                          type="color"
                          value={editStyleTarget.accentColor || '#2457E8'}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, accentColor: e.target.value }))}
                          className="w-full h-8 rounded border border-border bg-surface"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('Border Radius')}</label>
                        <input
                          type="text"
                          value={editStyleTarget.borderRadius || '14px'}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, borderRadius: e.target.value }))}
                          className="w-full px-2 py-1.5 rounded border border-border bg-surface text-fg font-mono"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('CTA Label')}</label>
                        <input
                          type="text"
                          value={editStyleTarget.buttonLabel || ''}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, buttonLabel: e.target.value }))}
                          placeholder="Learn more"
                          className="w-full px-2 py-1.5 rounded border border-border bg-surface text-fg"
                        />
                      </div>
                      <div>
                        <label className="block text-[10px] text-fg-muted mb-1">{t('CTA URL')}</label>
                        <input
                          type="text"
                          value={editStyleTarget.buttonUrl || ''}
                          onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, buttonUrl: e.target.value }))}
                          placeholder="/admissions"
                          className="w-full px-2 py-1.5 rounded border border-border bg-surface text-fg font-mono"
                        />
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}

          {announcements.length === 0 && (
            <div className="magic-card p-8 text-center text-fg-muted">
              {t('No announcements found. Create one to broadcast a campus home popup.')}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
