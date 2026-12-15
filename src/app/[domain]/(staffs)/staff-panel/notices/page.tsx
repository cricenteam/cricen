'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import {
  FiEdit2,
  FiTrash2,
  FiFileText,
  FiUploadCloud,
  FiExternalLink,
  FiPaperclip,
  FiSearch,
  FiCheckCircle,
  FiPlus,
  FiRefreshCw,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';

const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
  ssr: false,
  loading: () => (
    <div className="h-32 border border-slate-200 dark:border-slate-800 rounded-md flex items-center justify-center bg-slate-50 dark:bg-slate-800/50">
      <div className="loader loader-sm" />
    </div>
  ),
});

const TARGET_AUDIENCES = ['All', 'Students', 'Teachers', 'Officers', 'Parents', 'Staff'];

export default function NoticesStaffPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [notices, setNotices] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({
    canView: true,
    canCreate: true,
    canEdit: true,
    canDelete: true,
  });
  const [meta, setMeta] = useState<any>({ departments: [], sessions: [], classes: [], sections: [] });

  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedAudience, setSelectedAudience] = useState<string>('all');

  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingNotice, setEditingNotice] = useState<any>(null);
  const [noticeToDelete, setNoticeToDelete] = useState<any>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const [formTitle, setFormTitle] = useState<string>('');
  const [formAudience, setFormAudience] = useState<string>('All');
  const [formDepartmentId, setFormDepartmentId] = useState<string>('');
  const [formSessionId, setFormSessionId] = useState<string>('');
  const [formClassId, setFormClassId] = useState<string>('');
  const [formSectionId, setFormSectionId] = useState<string>('');
  const [formPublishedDate, setFormPublishedDate] = useState<string>('');
  const [formExpiryDate, setFormExpiryDate] = useState<string>('');
  const [formDriveUrl, setFormDriveUrl] = useState<string>('');
  const [formDescription, setFormDescription] = useState<string>('');
  const [formIsPinned, setFormIsPinned] = useState<boolean>(false);
  const [formIsActive, setFormIsActive] = useState<boolean>(true);
  const [selectedPdfFile, setSelectedPdfFile] = useState<any>(null);
  const [existingPdfUrl, setExistingPdfUrl] = useState<string>('');
  const [existingFileName, setExistingFileName] = useState<string>('');
  const [existingFileSize, setExistingFileSize] = useState<number>(0);
  const [removeExistingPdf, setRemoveExistingPdf] = useState<boolean>(false);

  const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/notices'), [getApiEndpoint]);

  const formatBytes = (bytes: any) => {
    if (!bytes || bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return `${parseFloat((bytes / Math.pow(k, i)).toFixed(1))} ${sizes[i]}`;
  };

  const fetchNotices = useCallback(
    async (showFeedback: boolean = false) => {
      if (!apiEndpoint) return;
      try {
        if (showFeedback) setRefreshing(true);
        const params = new URLSearchParams();
        if (selectedStatus !== 'all') params.append('status', selectedStatus);
        if (selectedAudience !== 'all') params.append('audience', selectedAudience);
        if (searchTerm.trim()) params.append('search', searchTerm.trim());

        const queryUrl = `${apiEndpoint}${params.toString() ? `?${params.toString()}` : ''}`;
        const res = await axios.get(queryUrl);
        if (res.data?.success) {
          setNotices(res.data.notices || []);
          if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
          if (res.data.permissions) setPermissions(res.data.permissions);
          if (res.data.meta) setMeta(res.data.meta);
          if (showFeedback) toast.success('Notices refreshed.');
        } else {
          toast.error(res.data?.error || 'Failed to load notices.');
        }
      } catch (err: any) {
        console.error('Fetch notices error:', err);
        toast.error(err.response?.data?.error || 'Failed to connect to notices server.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [apiEndpoint, selectedStatus, selectedAudience, searchTerm]
  );

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const labels = academicConfig?.labels || {};
  const deptLabel = labels.department || 'Department';
  const sessionLabel = labels.session || 'Academic Year';
  const classLabel = labels.class || 'Class';
  const sectionLabel = labels.section || 'Section';

  const handleOpenCreate = () => {
    setEditingNotice(null);
    setFormTitle('');
    setFormAudience('All');
    setFormDepartmentId('');
    setFormSessionId('');
    setFormClassId('');
    setFormSectionId('');
    setFormPublishedDate(new Date().toISOString().split('T')[0]);
    setFormExpiryDate('');
    setFormDriveUrl('');
    setFormDescription('');
    setFormIsPinned(false);
    setFormIsActive(true);
    setSelectedPdfFile(null);
    setExistingPdfUrl('');
    setExistingFileName('');
    setExistingFileSize(0);
    setRemoveExistingPdf(false);
    setNoticeToDelete(null);
    setIsFormOpen(true);
  };

  const handleOpenEdit = (notice: any) => {
    setEditingNotice(notice);
    setFormTitle(notice.title || '');
    setFormAudience(notice.target_audience || 'All');
    setFormDepartmentId(notice.department_id ? String(notice.department_id) : '');
    setFormSessionId(notice.session_id ? String(notice.session_id) : '');
    setFormClassId(notice.class_id ? String(notice.class_id) : '');
    setFormSectionId(notice.section_id ? String(notice.section_id) : '');
    setFormPublishedDate(
      notice.published_date
        ? new Date(notice.published_date).toISOString().split('T')[0]
        : new Date().toISOString().split('T')[0]
    );
    setFormExpiryDate(notice.expiry_date ? new Date(notice.expiry_date).toISOString().split('T')[0] : '');
    setFormDriveUrl(notice.drive_url || '');
    setFormDescription(notice.description || '');
    setFormIsPinned(Boolean(notice.is_pinned));
    setFormIsActive(Boolean(notice.is_active));
    setSelectedPdfFile(null);
    setExistingPdfUrl(notice.pdf_url || '');
    setExistingFileName(notice.file_name || '');
    setExistingFileSize(notice.file_size || 0);
    setRemoveExistingPdf(false);
    setNoticeToDelete(null);
    setIsFormOpen(true);
  };

  const handleCloseForm = () => {
    setIsFormOpen(false);
    setEditingNotice(null);
    setSelectedPdfFile(null);
  };

  const handleFileChange = (e: any) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
        toast.error('Please select a valid PDF document (.pdf).');
        e.target.value = '';
        return;
      }
      if (file.size > 25 * 1024 * 1024) {
        toast.error('File size exceeds the 25MB limit.');
        e.target.value = '';
        return;
      }
      setSelectedPdfFile(file);
      setRemoveExistingPdf(false);
    }
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formTitle.trim()) {
      toast.error('Notice title is required.');
      return;
    }
    setSubmitting(true);
    try {
      let res;
      if (selectedPdfFile || removeExistingPdf) {
        const formData = new FormData();
        if (editingNotice) formData.append('id', String(editingNotice.id));
        formData.append('title', formTitle.trim());
        formData.append('target_audience', formAudience);
        formData.append('published_date', formPublishedDate);
        formData.append('expiry_date', formExpiryDate || '');
        formData.append('drive_url', formDriveUrl.trim());
        formData.append('description', formDescription || '');
        formData.append('is_pinned', formIsPinned ? 'true' : 'false');
        formData.append('is_active', formIsActive ? 'true' : 'false');
        formData.append('department_id', formDepartmentId || '');
        formData.append('session_id', formSessionId || '');
        formData.append('class_id', formClassId || '');
        formData.append('section_id', formSectionId || '');
        if (selectedPdfFile) formData.append('pdf', selectedPdfFile);
        if (removeExistingPdf) formData.append('remove_pdf', 'true');

        const config = { headers: { 'Content-Type': 'multipart/form-data' } };
        res = editingNotice
          ? await axios.put(apiEndpoint, formData, config)
          : await axios.post(apiEndpoint, formData, config);
      } else {
        const payload: any = {
          title: formTitle.trim(),
          target_audience: formAudience,
          published_date: formPublishedDate,
          expiry_date: formExpiryDate || null,
          drive_url: formDriveUrl.trim() || null,
          description: formDescription,
          is_pinned: formIsPinned,
          is_active: formIsActive,
          department_id: formDepartmentId || null,
          session_id: formSessionId || null,
          class_id: formClassId || null,
          section_id: formSectionId || null,
        };
        if (editingNotice) {
          payload.id = editingNotice.id;
          res = await axios.put(apiEndpoint, payload);
        } else {
          res = await axios.post(apiEndpoint, payload);
        }
      }

      if (res.data?.success) {
        toast.success(editingNotice ? 'Notice updated successfully.' : 'Notice published successfully.');
        setIsFormOpen(false);
        setEditingNotice(null);
        setSelectedPdfFile(null);
        fetchNotices();
      } else {
        toast.error(res.data?.error || 'Failed to save notice.');
      }
    } catch (err: any) {
      console.error('Save notice error:', err);
      toast.error(err.response?.data?.error || 'Error saving notice to server.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!noticeToDelete) return;
    setDeleting(true);
    try {
      const res = await axios.delete(`${apiEndpoint}?id=${noticeToDelete.id}`);
      if (res.data?.success) {
        toast.success(`Notice "${noticeToDelete.title}" deleted.`);
        setNoticeToDelete(null);
        fetchNotices();
      } else {
        toast.error(res.data?.error || 'Failed to delete notice.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.error || 'Failed to delete notice record.');
    } finally {
      setDeleting(false);
    }
  };

  const handleToggleStatus = async (notice: any) => {
    if (!permissions.canEdit) return;
    try {
      const res = await axios.put(apiEndpoint, {
        id: notice.id,
        is_active: !notice.is_active,
      });
      if (res.data?.success) {
        toast.success(`Notice status changed to ${!notice.is_active ? 'Live' : 'Hidden'}.`);
        fetchNotices();
      } else {
        toast.error(res.data?.error || 'Failed to update status.');
      }
    } catch (err: any) {
      toast.error('Network error updating status.');
    }
  };

  const totalCount = notices.length;
  const activeCount = notices.filter((n: any) => n.is_active).length;
  const pinnedCount = notices.filter((n: any) => n.is_pinned).length;
  const pdfCount = notices.filter((n: any) => n.pdf_url).length;

  return (
    <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800 gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
            <FiFileText className="text-primary w-4 h-4" />
            {t("Notices & Circulars")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Publish institutional notices, circulars, and audience-scoped bulletins.")}</p>
        </div>

        <div className="flex items-center gap-2">
          {permissions.canCreate && !isFormOpen && (
            <button
              type="button"
              onClick={handleOpenCreate}
              className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition flex items-center gap-1.5"
            >
              <FiPlus className="w-3.5 h-3.5" />
              <span>{t("New Notice")}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => fetchNotices(true)}
            disabled={refreshing}
            className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
          >
            <FiRefreshCw className={`w-3 h-3 ${refreshing ? 'animate-spin' : ''}`} />
            <span>{refreshing ? 'Refreshing...' : 'Refresh'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {t("Total Notices")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{totalCount}</span>
            <span className="text-[10px] text-slate-400">{t("All Bulletins")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {t("Live / Published")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">
              {activeCount}
            </span>
            <span className="text-[10px] text-secondary dark:text-secondary-light">{t("Active")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {t("Pinned Circulars")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {pinnedCount}
            </span>
            <span className="text-[10px] text-primary dark:text-primary-light">{t("Featured")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
            {t("PDF Documents")}</span>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary font-mono">{pdfCount}</span>
            <span className="text-[10px] text-primary">{t("CDN Hosted")}</span>
          </div>
        </div>
      </div>

      {noticeToDelete && (
        <div className="w-full bg-primary/5 border border-primary/25 rounded-md p-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                {t("Confirm Deletion")}{": \""}{noticeToDelete.title}&quot;
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {t("Permanently delete this notice record and its uploaded PDF file?")}</p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setNoticeToDelete(null)}
                disabled={deleting}
                className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 text-xs font-medium hover:bg-slate-50 transition cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleting}
                className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingNotice ? `Edit Notice: ${editingNotice.title}` : 'Publish New Notice'}
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Upload PDF documents to Cloudinary or attach a Google Drive URL.")}</p>
            </div>
            <button
              type="button"
              onClick={handleCloseForm}
              className="text-xs text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSaveNotice} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Notice Title")}{" *"}</label>
              <input
                type="text"
                required
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                placeholder={t("Enter notice title or subject...")}
                className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Target Audience")}</label>
                <select
                  value={formAudience}
                  onChange={(e) => setFormAudience(e.target.value)}
                  className="w-full px-2.5 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  {TARGET_AUDIENCES.map((aud) => (
                    <option key={aud} value={aud}>
                      {aud}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Publish Date")}</label>
                <input
                  type="date"
                  value={formPublishedDate}
                  onChange={(e) => setFormPublishedDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={formExpiryDate}
                  onChange={(e) => setFormExpiryDate(e.target.value)}
                  className="w-full px-3 py-2 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                />
              </div>
            </div>

            {(academicConfig?.use_department ||
              academicConfig?.use_session ||
              academicConfig?.use_class ||
              academicConfig?.use_section) && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
                {academicConfig?.use_department && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {deptLabel} Scope (Optional)
                    </label>
                    <select
                      value={formDepartmentId}
                      onChange={(e) => setFormDepartmentId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">{t("All")}{' '}{deptLabel}s</option>
                      {(meta.departments || []).map((d: any) => (
                        <option key={d.id} value={d.id}>
                          {d.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {academicConfig?.use_session && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {sessionLabel} {"("}{t("Optional")}{")"}</label>
                    <select
                      value={formSessionId}
                      onChange={(e) => setFormSessionId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">{t("All")}{' '}{sessionLabel}s</option>
                      {(meta.sessions || []).map((s: any) => (
                        <option key={s.id} value={s.id}>
                          {s.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {academicConfig?.use_class && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {classLabel} {"("}{t("Optional")}{")"}</label>
                    <select
                      value={formClassId}
                      onChange={(e) => setFormClassId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">{t("All")}{' '}{classLabel}{t("es")}</option>
                      {(meta.classes || []).map((c: any) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {academicConfig?.use_section && (
                  <div className="space-y-1">
                    <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400">
                      {sectionLabel} {"("}{t("Optional")}{")"}</label>
                    <select
                      value={formSectionId}
                      onChange={(e) => setFormSectionId(e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white cursor-pointer"
                    >
                      <option value="">{t("All")}{' '}{sectionLabel}s</option>
                      {(meta.sections || []).map((sec: any) => (
                        <option key={sec.id} value={sec.id}>
                          {sec.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            )}

            <div className="border border-slate-200 dark:border-slate-800 rounded-md p-3.5 bg-slate-50/50 dark:bg-slate-800/30 space-y-3">
              <div className="flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <FiUploadCloud className="text-primary w-4 h-4" />
                  <span>Attach Official PDF Document (Uploaded to Cloudinary CDN)</span>
                </label>
                <span className="text-[10px] text-slate-400">{t("PDF up to 25MB")}</span>
              </div>

              {existingPdfUrl && !removeExistingPdf && (
                <div className="flex items-center justify-between p-2.5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-md text-xs">
                  <div className="flex items-center gap-2 overflow-hidden">
                    <FiPaperclip className="w-4 h-4 text-primary shrink-0" />
                    <div className="truncate">
                      <span className="font-medium text-slate-800 dark:text-slate-200 truncate block">
                        {existingFileName || 'Attached Notice Document.pdf'}
                      </span>
                      <span className="text-[10px] text-slate-400">
                        {existingFileSize > 0 ? formatBytes(existingFileSize) : 'Cloudinary Stored'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <a
                      href={existingPdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary hover:underline font-medium text-xs flex items-center gap-1"
                    >
                      <FiExternalLink className="w-3 h-3" />
                      <span>{t("View PDF")}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setRemoveExistingPdf(true)}
                      className="px-2 py-1 text-[11px] rounded bg-primary/10 text-primary-dark dark:text-primary-light hover:bg-primary/20 transition cursor-pointer"
                    >
                      {t("Remove")}</button>
                  </div>
                </div>
              )}

              {removeExistingPdf && (
                <div className="flex items-center justify-between p-2 bg-primary/10 border border-primary/25 rounded-md text-xs text-primary-dark dark:text-primary-light">
                  <span>{t("Current PDF will be removed upon saving.")}</span>
                  <button type="button" onClick={() => setRemoveExistingPdf(false)} className="text-xs font-medium underline cursor-pointer">
                    {t("Undo")}</button>
                </div>
              )}

              <div className="space-y-1">
                <input
                  type="file"
                  accept="application/pdf"
                  onChange={handleFileChange}
                  className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:text-xs file:font-medium file:bg-primary/10 file:text-primary hover:file:bg-primary/20 cursor-pointer"
                />
                {selectedPdfFile && (
                  <p className="text-[11px] text-secondary-dark dark:text-secondary-light flex items-center gap-1 mt-1">
                    <FiCheckCircle className="w-3.5 h-3.5" />
                    <span>
                      {t("Selected")}{":"}{' '}{selectedPdfFile.name} ({formatBytes(selectedPdfFile.size)})
                    </span>
                  </p>
                )}
              </div>

              <div className="pt-2 border-t border-slate-200/60 dark:border-slate-800">
                <label className="text-[11px] font-medium text-slate-600 dark:text-slate-400 block mb-1">
                  {t("Optional External Document / Google Drive Link")}</label>
                <input
                  type="url"
                  value={formDriveUrl}
                  onChange={(e) => setFormDriveUrl(e.target.value)}
                  placeholder={t("https://drive.google.com/file/...")}
                  className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-medium text-slate-700 dark:text-slate-300 flex items-center justify-between">
                <span>{t("Notice Briefing & Text Content")}</span>
                <span className="text-[10px] text-slate-400">{t("Rich Text Formatted")}</span>
              </label>
              <TiptapEditor value={formDescription} onChange={(html: string) => setFormDescription(html)} minHeight="160px" />
            </div>

            <div className="flex flex-wrap items-center gap-6 pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={formIsPinned}
                  onChange={(e) => setFormIsPinned(e.target.checked)}
                  className="w-4 h-4 rounded-sm border-slate-300 text-primary focus:ring-primary cursor-pointer"
                />
                <span>{t("Pin notice to top of bulletin")}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={formIsActive}
                  onChange={(e) => setFormIsActive(e.target.checked)}
                  className="w-4 h-4 rounded-sm border-slate-300 text-primary focus:ring-primary cursor-pointer"
                />
                <span>{t("Publish notice immediately as Active / Live")}</span>
              </label>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={handleCloseForm}
                className="px-3.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50"
              >
                {submitting ? 'Saving...' : editingNotice ? 'Update Notice' : 'Save Notice'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3 flex flex-col md:flex-row items-center justify-between gap-3 shadow-2xs">
        <div className="relative w-full md:w-72">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={t("Search notice title or content...")}
            className="w-full pl-9 pr-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto overflow-x-auto">
          <div className="flex items-center rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/60 p-0.5 text-xs">
            {['all', 'active', 'inactive'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setSelectedStatus(st)}
                className={`px-2.5 py-1 rounded text-[11px] font-medium capitalize transition cursor-pointer ${
                  selectedStatus === st
                    ? 'bg-white dark:bg-slate-900 text-primary shadow-2xs font-semibold'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {st}
              </button>
            ))}
          </div>

          <select
            value={selectedAudience}
            onChange={(e) => setSelectedAudience(e.target.value)}
            className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
          >
            <option value="all">{t("All Audiences")}</option>
            {TARGET_AUDIENCES.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden shadow-2xs">
        {loading ? (
          <div className="py-16 flex items-center justify-center">
            <Loader size="md" />
          </div>
        ) : notices.length === 0 ? (
          <div className="py-16 text-center space-y-2">
            <FiFileText className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-sm font-medium text-slate-700 dark:text-slate-300">{t("No notices found.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{t("Notice Title & Details")}</th>
                  <th className="py-2.5 px-3">{t("Audience / Scope")}</th>
                  <th className="py-2.5 px-3">{t("Attachment / Link")}</th>
                  <th className="py-2.5 px-3">{t("Published / Expiry")}</th>
                  <th className="py-2.5 px-3">{t("Views")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                {notices.map((n: any) => {
                  const effectivePdf = n.pdf_url;
                  const effectiveDrive = n.drive_url;
                  const isPinned = Boolean(n.is_pinned);
                  return (
                    <tr key={n.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition">
                      <td className="py-3 px-3 max-w-xs sm:max-w-sm">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {isPinned && (
                              <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25 uppercase tracking-wider">
                                {t("Pinned")}</span>
                            )}
                            <span className="font-medium text-slate-900 dark:text-white line-clamp-2">
                              {n.title}
                            </span>
                          </div>
                          {n.description && (
                            <p className="text-[11px] text-slate-400 line-clamp-1">
                              {n.description.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim()}
                            </p>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="flex flex-col gap-0.5">
                          <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                            {n.target_audience || 'All'}
                          </span>
                          {(n.department_name || n.class_name || n.session_name) && (
                            <span className="text-[10px] text-slate-400">
                              {[n.department_name, n.class_name, n.session_name].filter(Boolean).join(' / ')}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {effectivePdf ? (
                          <div className="flex items-center gap-1.5">
                            <a
                              href={effectivePdf}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-primary/10 text-primary border border-primary/20 text-[11px] font-medium hover:bg-primary/20 transition"
                            >
                              <FiPaperclip className="w-3 h-3" />
                              <span className="max-w-[100px] truncate">{n.file_name || 'View PDF'}</span>
                            </a>
                            {n.file_size > 0 && (
                              <span className="text-[10px] text-slate-400">{formatBytes(n.file_size)}</span>
                            )}
                          </div>
                        ) : effectiveDrive ? (
                          <a
                            href={effectiveDrive}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-[11px] text-secondary-dark dark:text-secondary-light hover:underline"
                          >
                            <FiExternalLink className="w-3 h-3" />
                            <span>{t("External Drive")}</span>
                          </a>
                        ) : (
                          <span className="text-[10px] text-slate-400">{t("Text Only")}</span>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap text-slate-500 dark:text-slate-400">
                        <div>{n.published_date ? new Date(n.published_date).toLocaleDateString() : '—'}</div>
                        {n.expiry_date && (
                          <div className="text-[10px] text-slate-400">
                            {t("Exp")}{":"}{' '}{new Date(n.expiry_date).toLocaleDateString()}
                          </div>
                        )}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <span className="font-mono text-slate-600 dark:text-slate-400">{n.views_count || 0}</span>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <button
                          type="button"
                          disabled={!permissions.canEdit}
                          onClick={() => handleToggleStatus(n)}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium transition ${
                            permissions.canEdit ? 'cursor-pointer' : 'cursor-default opacity-75'
                          } ${
                            n.is_active
                              ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light border border-secondary/25'
                              : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {n.is_active ? 'Live' : 'Hidden'}
                        </button>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1.5">
                          {permissions.canEdit && (
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(n)}
                              className="p-1.5 text-slate-500 hover:text-primary dark:text-slate-400 dark:hover:text-primary rounded-md hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                              title={t("Edit Notice")}
                            >
                              <FiEdit2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {permissions.canDelete && (
                            <button
                              type="button"
                              onClick={() => setNoticeToDelete(n)}
                              className="p-1.5 text-slate-500 hover:text-primary-dark dark:text-slate-400 rounded-md hover:bg-primary/10 transition cursor-pointer"
                              title={t("Delete Notice")}
                            >
                              <FiTrash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
