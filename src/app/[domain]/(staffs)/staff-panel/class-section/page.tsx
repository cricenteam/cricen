'use client';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';

export default function ClassSectionPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';
  const [sections, setSections] = useState<any>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [locked, setLocked] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [hasFetched, setHasFetched] = useState<boolean>(false);
  const [loading, setLoading] = useState<any>(true);
  const [searchTerm, setSearchTerm] = useState<any>('');
  const [isFormOpen, setIsFormOpen] = useState<any>(false);
  const [editingSection, setEditingSection] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    name: '',
    capacity: 40,
    room_number: ''
  });
  const [submitting, setSubmitting] = useState<any>(false);
  const [errorMsg, setErrorMsg] = useState<any>('');
  const [successMsg, setSuccessMsg] = useState<any>('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<any>(null);
  const formSectionRef = useRef<any>(null);

  const fetchData = useCallback(async (silent: any = false) => {
    try {
      if (!silent)
        setLoading(true);
      const res = await fetch(`/api/${domain}/staff/panel/sections`);
      const secData = await res.json();
      if (secData.success) {
        setSections(secData.sections || []);
        if (secData.academicConfig) setAcademicConfig(secData.academicConfig);
        if (secData.locked !== undefined) setLocked(Boolean(secData.locked));
        if (secData.permissions) setPermissions(secData.permissions);
      }
      else {
        if (secData.locked) setLocked(true);
        setErrorMsg(secData.error || 'Failed to fetch sections.');
      }
    }
    catch {
      setErrorMsg('Network error fetching sections data.');
    }
    finally {
      setHasFetched(true);
      setLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const filteredSections = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return sections.filter((s: any) =>
      s.name.toLowerCase().includes(q) ||
      (s.room_number && s.room_number.toLowerCase().includes(q))
    );
  }, [sections, searchTerm]);

  const openCreateForm = () => {
    setEditingSection(null);
    setFormData({
      name: '',
      capacity: 40,
      room_number: ''
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const openEditForm = (sec: any) => {
    setEditingSection(sec);
    setFormData({
      name: sec.name,
      capacity: sec.capacity || 40,
      room_number: sec.room_number || ''
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingSection(null);
    setErrorMsg('');
  };

  const handleFormSubmit = async (e: any) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMsg('Section name is required.');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      const url = `/api/${domain}/staff/panel/sections`;
      const method = editingSection ? 'PUT' : 'POST';
      const body = editingSection ? { ...formData, id: editingSection.id } : formData;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Section saved successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setIsFormOpen(false);
        setEditingSection(null);
        fetchData(true);
      }
      else {
        setErrorMsg(data.error || 'Failed to save section.');
      }
    }
    catch {
      setErrorMsg('Network error saving section.');
    }
    finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: any) => {
    try {
      setDeletingId(id);
      const res = await fetch(`/api/${domain}/staff/panel/sections?id=${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Section deleted successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setDeleteConfirmId(null);
        fetchData(true);
      }
      else {
        setErrorMsg(data.error || 'Failed to delete section.');
      }
    }
    catch {
      setErrorMsg('Network error deleting section.');
    }
    finally {
      setDeletingId(null);
    }
  };

  const sectionLabel = academicConfig?.labels?.section || 'Section';
  const isLocked = locked || Boolean(academicConfig && !academicConfig.use_section);

  if (loading && !hasFetched) {
    return (
      <div className="w-full min-h-[50vh] flex items-center justify-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  if (isLocked) {
    return (
      <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">{sectionLabel} {t("Module Disabled")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("The")}{' '}{sectionLabel} dimension is currently turned off in Education System settings.
        </p>
        <Link
          href={`/${domain}/staff-panel/system`}
          className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium transition"
        >
          {t("Configure Education System")}</Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">{sectionLabel} {t("Management")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Manage")}{' '}{sectionLabel.toLowerCase()} capacities, assigned rooms, and enrollments.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fetchData(false)}
            className="px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer text-xs font-medium"
          >
            {t("Refresh")}</button>
          {permissions.canCreate && (
            <button
              type="button"
              onClick={openCreateForm}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer"
            >
              <span>{"+ "}{t("Add")}{' '}{sectionLabel}</span>
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total")}{' '}{sectionLabel}s</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{sections.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Independent Units")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{sectionLabel} {t("Capacity")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">
              {sections.reduce((sum: any, s: any) => sum + (parseInt(s.capacity, 10) || 0), 0)}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Total Seats")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Assigned Students")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {sections.reduce((sum: any, s: any) => sum + (parseInt(s.student_count, 10) || 0), 0)}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Enrolled")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Rooms Assigned")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-800 dark:text-slate-200 font-mono">
              {sections.filter((s: any) => Boolean(s.room_number)).length}
            </span>
            <span className="text-[10px] font-medium text-slate-400">{t("Venues Set")}</span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded text-xs bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>
      )}

      {deleteConfirmId && (
        <div className="p-4 rounded bg-primary/5 border border-primary/25 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-primary-dark dark:text-primary-light">
              {t("Confirm Deleting")}{' '}{sectionLabel}: {sections.find((s: any) => s.id === deleteConfirmId)?.name || `#${deleteConfirmId}`}?
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              {t("This will unassign students and routine schedules registered in this section.")}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button type="button" onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer">
              {t("Cancel")}</button>
            <button type="button" onClick={() => handleDelete(deleteConfirmId)} disabled={deletingId === deleteConfirmId} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
              {deletingId === deleteConfirmId ? <span>{t("Deleting...")}</span> : <span>{t("Confirm Delete")}</span>}
            </button>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div ref={formSectionRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary" />
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingSection ? `Edit ${sectionLabel}: ${editingSection.name}` : `Create New ${sectionLabel} / Batch`}
              </h3>
            </div>
            <button type="button" onClick={closeForm} className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Close form")}>
              {t("Close")}</button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {sectionLabel} {t("Name / Title")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" aria-label={t("Section Name")} value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Max Student Capacity (Seats)
                </label>
                <input type="number" aria-label={t("Max Student Capacity")} min="1" max="1000" value={formData.capacity} onChange={(e: any) => setFormData({ ...formData, capacity: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono" />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Assigned Room / Venue Number")}</label>
                <input type="text" aria-label={t("Assigned Room or Venue Number")} value={formData.room_number} onChange={(e: any) => setFormData({ ...formData, room_number: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeForm} className="px-3.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[110px] flex items-center justify-center gap-1.5">
                {submitting ? <span>{t("Saving...")}</span> : editingSection ? <span>{t("Update")}{' '}{sectionLabel}</span> : <span>{t("Create")}{' '}{sectionLabel}</span>}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input
              type="text"
              aria-label={t("Search section or room")}
              placeholder={`Search ${sectionLabel.toLowerCase()} or room...`}
              value={searchTerm}
              onChange={(e: any) => setSearchTerm(e.target.value)}
              className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 flex justify-center items-center">
              <div className="loader loader-sm" />
            </div>
          ) : filteredSections.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No")}{' '}{sectionLabel.toLowerCase()}{t("s found.")}</p>
              {permissions.canCreate && (
                <button type="button" onClick={openCreateForm} className="text-xs text-primary dark:text-primary-light hover:underline cursor-pointer">
                  {t("Create your first")}{' '}{sectionLabel.toLowerCase()}
                </button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">{sectionLabel} {t("Name")}</th>
                  <th className="py-2.5 px-3">{t("Max Capacity")}</th>
                  <th className="py-2.5 px-3">{t("Assigned Room")}</th>
                  <th className="py-2.5 px-3">{t("Students")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                {filteredSections.map((sec: any) => (
                  <tr key={sec.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      <span>{sec.name}</span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {sec.capacity} {t("seats")}</td>
                    <td className="py-3 px-3">
                      {sec.room_number ? (
                        <span className="text-[11px] font-medium text-slate-700 dark:text-slate-300">
                          {sec.room_number}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">{t("Not set")}</span>
                      )}
                    </td>
                    <td className="py-3 px-3 font-mono text-primary dark:text-primary-light">
                      {sec.student_count || 0}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (
                          <button type="button" onClick={() => openEditForm(sec)} className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Edit")}>
                            {t("Edit")}</button>
                        )}
                        {permissions.canDelete && (
                          <button type="button" onClick={() => setDeleteConfirmId(sec.id)} className="px-2 py-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer" title={t("Delete")}>
                            {t("Delete")}</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
