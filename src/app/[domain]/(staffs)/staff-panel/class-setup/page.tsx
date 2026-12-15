'use client';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';

export default function ClassSetupPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';
  const [classes, setClasses] = useState<any>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [locked, setLocked] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [hasFetched, setHasFetched] = useState<boolean>(false);
  const [loading, setLoading] = useState<any>(true);
  const [searchTerm, setSearchTerm] = useState<any>('');
  const [isFormOpen, setIsFormOpen] = useState<any>(false);
  const [editingClass, setEditingClass] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    name: '',
    code: '',
    max_seats: 40,
    description: ''
  });
  const [submitting, setSubmitting] = useState<any>(false);
  const [errorMsg, setErrorMsg] = useState<any>('');
  const [successMsg, setSuccessMsg] = useState<any>('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<any>(null);
  const formSectionRef = useRef<any>(null);

  const fetchClasses = useCallback(async (silent: any = false) => {
    try {
      if (!silent)
        setLoading(true);
      const res = await fetch(`/api/${domain}/staff/panel/classes`);
      const data = await res.json();
      if (data.success) {
        setClasses(data.classes || []);
        if (data.academicConfig) setAcademicConfig(data.academicConfig);
        if (data.locked !== undefined) setLocked(Boolean(data.locked));
        if (data.permissions) setPermissions(data.permissions);
      }
      else {
        if (data.locked) setLocked(true);
        setErrorMsg(data.error || 'Failed to fetch classes.');
      }
    }
    catch {
      setErrorMsg('Network error fetching classes.');
    }
    finally {
      setHasFetched(true);
      setLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    fetchClasses(false);
  }, [fetchClasses]);

  const filteredClasses = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return classes.filter((c: any) =>
      c.name.toLowerCase().includes(q) ||
      (c.code && c.code.toLowerCase().includes(q)) ||
      (c.description && c.description.toLowerCase().includes(q))
    );
  }, [classes, searchTerm]);

  const totalSeats = useMemo(() => {
    return classes.reduce((sum: any, c: any) => sum + (parseInt(c.max_seats, 10) || 0), 0);
  }, [classes]);

  const totalSubjects = useMemo(() => {
    return classes.reduce((sum: any, c: any) => sum + (parseInt(c.subject_count, 10) || 0), 0);
  }, [classes]);

  const openCreateForm = () => {
    setEditingClass(null);
    setFormData({
      name: '',
      code: `CLS-${classes.length + 1}`,
      max_seats: 40,
      description: ''
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => {
      formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 100);
  };

  const openEditForm = (classItem: any) => {
    setEditingClass(classItem);
    setFormData({
      name: classItem.name,
      code: classItem.code,
      max_seats: classItem.max_seats || 40,
      description: classItem.description || ''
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
    setEditingClass(null);
    setErrorMsg('');
  };

  const handleFormSubmit = async (e: any) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMsg('Class Name is required.');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      const url = `/api/${domain}/staff/panel/classes`;
      const method = editingClass ? 'PUT' : 'POST';
      const body = editingClass ? { ...formData, id: editingClass.id } : formData;
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Class saved successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setIsFormOpen(false);
        setEditingClass(null);
        fetchClasses(true);
      }
      else {
        setErrorMsg(data.error || 'Failed to save class.');
      }
    }
    catch {
      setErrorMsg('Network error saving class.');
    }
    finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: any) => {
    try {
      setDeletingId(id);
      const res = await fetch(`/api/${domain}/staff/panel/classes?id=${id}`, {
        method: 'DELETE'
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Class deleted successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setDeleteConfirmId(null);
        fetchClasses(true);
      }
      else {
        setErrorMsg(data.error || 'Failed to delete class.');
      }
    }
    catch {
      setErrorMsg('Network error deleting class.');
    }
    finally {
      setDeletingId(null);
    }
  };

  const classLabel = academicConfig?.labels?.class || 'Class';
  const isLocked = locked || Boolean(academicConfig && !academicConfig.use_class);

  if (loading && !hasFetched) {
    return (<div className="w-full min-h-[50vh] flex items-center justify-center">
        <div className="loader loader-sm" />
      </div>);
  }

  if (isLocked) {
    return (<div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{classLabel} {t("Setup Disabled")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("The")}{' '}{classLabel} dimension is currently turned off in Education System settings.
        </p>
        <Link href={`/${domain}/staff-panel/system`} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium">
          {t("Configure Education System")}</Link>
      </div>);
  }

  return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total")}{' '}{classLabel}{t("es")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{classes.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Independent Levels")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Capacity")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{totalSeats}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Seats Available")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Mapped Subjects")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">{totalSubjects}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Curriculum Links")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Profiles Configured")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {classes.filter((c: any) => c.has_information).length}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("With Info")}</span>
          </div>
        </div>
      </div>

      {successMsg && (<div className="p-3 bg-secondary/10 border border-secondary/20 rounded text-xs text-secondary-dark dark:text-secondary-light font-medium">
          {successMsg}
        </div>)}

      {errorMsg && (<div className="p-3 bg-primary/10 border border-primary/30 rounded text-xs text-primary-dark dark:text-primary-light font-medium">
          {errorMsg}
        </div>)}

      {isFormOpen && (<div ref={formSectionRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingClass ? `Edit ${classLabel}: ${editingClass.name}` : `Create New ${classLabel}`}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Define independent class level, unique code, and default seat capacity.")}</p>
            </div>
            <button type="button" onClick={closeForm} className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {classLabel} {t("Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" aria-label={t("Class Name")} value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {classLabel} {t("Code / Identifier")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" aria-label={t("Class Code")} value={formData.code} onChange={(e: any) => setFormData({ ...formData, code: e.target.value })} required className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono uppercase"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Maximum Seat Capacity")}</label>
                <input type="number" aria-label={t("Maximum Seat Capacity")} min="1" max="2000" value={formData.max_seats} onChange={(e: any) => setFormData({ ...formData, max_seats: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary font-mono"/>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Description / Remarks")}</label>
              <input type="text" aria-label={t("Description")} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeForm} className="px-3.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[110px] flex items-center justify-center gap-1.5">
                {submitting ? (<span>{t("Saving...")}</span>) : editingClass ? (<span>{t("Update")}{' '}{classLabel}</span>) : (<span>{t("Create")}{' '}{classLabel}</span>)}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" aria-label={t("Search classes")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => fetchClasses(false)} className="px-2.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition cursor-pointer">
              {t("Refresh")}</button>
            {permissions.canCreate && (
              <button type="button" onClick={openCreateForm} className="flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer">
                <span>{"+ "}{t("Add")}{' '}{classLabel}</span>
              </button>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (<div className="py-12 flex justify-center items-center">
              <div className="loader loader-sm" />
            </div>) : filteredClasses.length === 0 ? (<div className="py-12 text-center space-y-2">
              <p className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No")}{' '}{classLabel.toLowerCase()}{t("es configured yet.")}</p>
              {permissions.canCreate && <button type="button" onClick={openCreateForm} className="text-xs text-primary dark:text-primary-light hover:underline cursor-pointer">
                {t("Set up your first school")}{' '}{classLabel.toLowerCase()}
              </button>}
            </div>) : (<table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">{classLabel} {"/ "}{t("Level")}</th>
                  <th className="py-2.5 px-3">{t("Code")}</th>
                  <th className="py-2.5 px-3">{t("Max Seats")}</th>
                  <th className="py-2.5 px-3">{t("Subjects")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                {filteredClasses.map((item: any) => (<tr key={item.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <div className="w-7 h-7 rounded bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center font-semibold text-[11px] border border-primary/20 shrink-0">
                          {item.name?.slice(0, 2).toUpperCase() || 'CL'}
                        </div>
                        <div>
                          <div>{item.name}</div>
                          {item.description && (<div className="text-[10px] text-slate-400 font-normal truncate max-w-xs">{item.description}</div>)}
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span className="font-mono text-[10px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700">
                        {item.code}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {item.max_seats} {t("seats")}</td>
                    <td className="py-3 px-3">
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary dark:text-secondary-light">
                        <span>{item.subject_count || 0} {t("subjects")}</span>
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (
                          <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded text-slate-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer">
                            {t("Edit")}</button>
                        )}
                        {permissions.canDelete && (deleteConfirmId === item.id ? (<div className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleDelete(item.id)} disabled={deletingId === item.id} className="px-2 py-1 rounded bg-primary text-white text-[10px] font-semibold hover:bg-primary-dark cursor-pointer disabled:opacity-50">
                              {deletingId === item.id ? 'Deleting...' : 'Confirm'}
                            </button>
                            <button type="button" onClick={() => setDeleteConfirmId(null)} className="px-1.5 py-1 rounded text-slate-400 hover:text-slate-600 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </div>) : (<button type="button" onClick={() => setDeleteConfirmId(item.id)} className="px-2 py-1 rounded text-primary hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                            {t("Delete")}</button>))}
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>)}
        </div>
      </div>
    </div>);
}
