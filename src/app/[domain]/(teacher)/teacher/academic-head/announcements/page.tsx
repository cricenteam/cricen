'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import {
  FiBell,
  FiEdit2,
  FiImage,
  FiPlus,
  FiRefreshCw,
  FiSave,
  FiSliders,
  FiTrash2,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

const DEFAULT_HEAD_STYLE = {
  backgroundColor: '#ffffff',
  textColor: '#0f172a',
  accentColor: '#2457E8',
  borderRadius: '14px',
  maxWidth: '520px',
  buttonLabel: '',
  buttonUrl: '',
};

export default function AcademicHeadAnnouncementsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [selectedScopeId, setSelectedScopeId] = useState<string>('');
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [themeDefaultCard, setThemeDefaultCard] = useState<any>({});

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const [styleEditorId, setStyleEditorId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [expireDate, setExpireDate] = useState('');
  const [showTitle, setShowTitle] = useState(true);
  const [showDescription, setShowDescription] = useState(true);
  const [isActive, setIsActive] = useState(true);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [existingImage, setExistingImage] = useState('');
  const [removeImage, setRemoveImage] = useState(false);
  const [styleConfig, setStyleConfig] = useState<any>({ ...DEFAULT_HEAD_STYLE });
  const [editStyleTarget, setEditStyleTarget] = useState<any>({ ...DEFAULT_HEAD_STYLE });

  const loadData = useCallback(async (scopeIdParam?: string) => {
    try {
      setLoading(true);
      setError('');
      const path = scopeIdParam
        ? `teacher/academic-head/announcements?scope_id=${encodeURIComponent(scopeIdParam)}`
        : 'teacher/academic-head/announcements';
      const res = await teacherFetch(getApiEndpoint, path);
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Academic Head access required.');
        return;
      }
      setScope(data.scope);
      if (!selectedScopeId && data.scope?.primaryScopeId) {
        setSelectedScopeId(String(data.scope.primaryScopeId));
      }
      setAnnouncements(Array.isArray(data.announcements) ? data.announcements : []);
      if (data.theme_announcement_card) setThemeDefaultCard(data.theme_announcement_card);
    } catch {
      setError('Failed to load Academic Head announcements.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, selectedScopeId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openCreate = () => {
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
    setStyleConfig({ ...DEFAULT_HEAD_STYLE, ...(themeDefaultCard || {}) });
    setShowForm(true);
  };

  const openEdit = (item: any) => {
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
    setStyleConfig({ ...DEFAULT_HEAD_STYLE, ...(themeDefaultCard || {}), ...(item.style_config || {}) });
    setShowForm(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Title is required.');
      return;
    }

    setSubmitting(true);
    try {
      const fd = new FormData();
      if (editingId) fd.append('id', String(editingId));
      if (selectedScopeId) fd.append('scope_id', selectedScopeId);
      fd.append('title', title.trim());
      fd.append('description', description);
      fd.append('expire_date', expireDate);
      fd.append('show_title', String(showTitle));
      fd.append('show_description', String(showDescription));
      fd.append('is_active', String(isActive));
      fd.append('remove_image', String(removeImage));
      fd.append('style_config', JSON.stringify(styleConfig));
      if (imageFile) fd.append('imageFile', imageFile);

      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/announcements', {
        method: editingId ? 'PATCH' : 'POST',
        body: fd,
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to save announcement.');
        return;
      }
      toast.success(editingId ? 'Announcement updated.' : 'Announcement published.');
      setShowForm(false);
      await loadData(selectedScopeId);
    } catch {
      toast.error('Network error saving announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveStyle = async (item: any) => {
    setSubmitting(true);
    try {
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/announcements', {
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
      toast.success('Popup card style saved.');
      setStyleEditorId(null);
      await loadData(selectedScopeId);
    } catch {
      toast.error('Network error updating card style.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: number) => {
    setSubmitting(true);
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/announcements?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to delete announcement.');
        return;
      }
      toast.success('Announcement deleted.');
      setDeleteConfirmId(null);
      await loadData(selectedScopeId);
    } catch {
      toast.error('Network error deleting announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading announcements...')} />;

  if (error || !scope) {
    return (
      <div className="magic-card p-6 text-center text-xs text-fg space-y-2">
        <h1 className="text-base font-semibold">{t('Academic Head Announcements')}</h1>
        <p className="text-fg-muted">{error || t('You are not assigned as an Academic Head.')}</p>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 magic-grid-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {scope.primaryLabel} {t('Announcements')}
          </h1>
          <p className="text-[11px] text-fg-muted">
            {t('Publish and customize home popup announcements for your assigned academic scope.')}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {Array.isArray(scope.assignedScopes) && scope.assignedScopes.length > 1 && (
            <select
              value={selectedScopeId}
              onChange={(e) => {
                setSelectedScopeId(e.target.value);
                loadData(e.target.value);
              }}
              className="px-3 py-1.5 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
            >
              {scope.assignedScopes.map((sc: any) => (
                <option key={sc.scopeId} value={String(sc.scopeId)}>
                  {sc.scopeName}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => loadData(selectedScopeId)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-fg"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{t('Refresh')}</span>
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90"
          >
            <FiPlus className="w-3.5 h-3.5" />
            <span>{t('Create Announcement')}</span>
          </button>
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleSave} className="magic-card p-4 space-y-4 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold flex items-center gap-1.5">
              <FiBell className="text-primary" />
              <span>{editingId ? t('Edit Scoped Announcement') : t('New Scoped Announcement')}</span>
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
              className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
            <div className="space-y-2">
              <label className="block text-[11px] font-medium text-fg-muted">{t('Image (Optional, Cloudinary)')}</label>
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
                  <img src={existingImage} alt="Announcement preview" className="w-12 h-12 rounded object-cover border border-border" />
                  <button type="button" onClick={() => setRemoveImage(true)} className="text-danger hover:underline">
                    {t('Remove image')}
                  </button>
                </div>
              )}
            </div>
            <div className="flex flex-wrap gap-4 pt-4">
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

      <div className="space-y-3">
        {announcements.map((item) => {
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
                  <div className="space-y-1 min-w-0">
                    <h3 className="text-sm font-semibold text-fg truncate">{item.title}</h3>
                    {item.description && <p className="text-fg-muted line-clamp-2">{item.description}</p>}
                    <p className="text-[11px] text-fg-subtle">
                      Expires: {item.expire_date ? new Date(item.expire_date).toLocaleString() : 'Never'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      if (isStyleEditing) {
                        setStyleEditorId(null);
                      } else {
                        setStyleEditorId(Number(item.id));
                        setEditStyleTarget({ ...DEFAULT_HEAD_STYLE, ...(themeDefaultCard || {}), ...(item.style_config || {}) });
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover"
                  >
                    <FiSliders className="w-3 h-3" />
                    <span>{isStyleEditing ? t('Close Style') : t('Edit Card Style')}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border bg-surface hover:bg-surface-hover"
                  >
                    <FiEdit2 className="w-3 h-3" />
                    <span>{t('Edit')}</span>
                  </button>
                  {deleteConfirmId === item.id ? (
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
                  )}
                </div>
              </div>

              {isStyleEditing && (
                <div className="pt-3 border-t border-border bg-surface-muted/30 p-3 rounded-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-fg">{t('Popup Card Style Editor')}</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => handleSaveStyle(item)}
                      className="inline-flex items-center gap-1 px-3 py-1 rounded bg-primary text-light font-medium"
                    >
                      <FiSave className="w-3 h-3" />
                      <span>{t('Save Style')}</span>
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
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
                      <label className="block text-[10px] text-fg-muted mb-1">{t('Accent Color')}</label>
                      <input
                        type="color"
                        value={editStyleTarget.accentColor || '#2457E8'}
                        onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, accentColor: e.target.value }))}
                        className="w-full h-8 rounded border border-border bg-surface"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-fg-muted mb-1">{t('CTA Label')}</label>
                      <input
                        type="text"
                        value={editStyleTarget.buttonLabel || ''}
                        onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, buttonLabel: e.target.value }))}
                        className="w-full px-2 py-1.5 rounded border border-border bg-surface text-fg"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-fg-muted mb-1">{t('CTA URL')}</label>
                      <input
                        type="text"
                        value={editStyleTarget.buttonUrl || ''}
                        onChange={(e) => setEditStyleTarget((p: any) => ({ ...p, buttonUrl: e.target.value }))}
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
            {t('No announcements published in your academic scope yet.')}
          </div>
        )}
      </div>
    </div>
  );
}
