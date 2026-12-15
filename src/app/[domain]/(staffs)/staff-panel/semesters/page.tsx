'use client';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';

export default function SemestersPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';
  const [semesters, setSemesters] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [locked, setLocked] = useState<boolean>(false);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [hasFetched, setHasFetched] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [editingSemester, setEditingSemester] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    name: '',
    code: '',
    order_no: '1',
    description: '',
    status: 'active',
  });
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successMsg, setSuccessMsg] = useState<string>('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<any>(null);
  const formSectionRef = useRef<any>(null);

  const fetchSemesters = useCallback(async (silent = false) => {
    try {
      if (!silent) setLoading(true);
      const res = await fetch(`/api/${domain}/staff/panel/semesters`);
      const data = await res.json();
      if (data.success) {
        setSemesters(data.semesters || []);
        if (data.academicConfig) setAcademicConfig(data.academicConfig);
        if (data.locked !== undefined) setLocked(Boolean(data.locked));
        if (data.permissions) setPermissions(data.permissions);
      } else {
        if (data.locked) setLocked(true);
        setErrorMsg(data.error || 'Failed to fetch semesters.');
      }
    } catch {
      setErrorMsg('Network error fetching semesters.');
    } finally {
      setHasFetched(true);
      setLoading(false);
    }
  }, [domain]);

  useEffect(() => {
    if (domain) fetchSemesters();
  }, [domain, fetchSemesters]);

  const filteredSemesters = useMemo(() => {
    return semesters.filter((s: any) => {
      const q = searchTerm.toLowerCase();
      const matchesSearch =
        (s.name || '').toLowerCase().includes(q) ||
        (s.code || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [semesters, searchTerm, statusFilter]);

  const openCreateForm = () => {
    setEditingSemester(null);
    setFormData({
      name: '',
      code: '',
      order_no: String((semesters?.length || 0) + 1),
      description: '',
      status: 'active',
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const openEditForm = (sem: any) => {
    setEditingSemester(sem);
    setFormData({
      name: sem.name || '',
      code: sem.code || '',
      order_no: String(sem.order_no ?? 1),
      description: sem.description || '',
      status: sem.status || 'active',
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 80);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    setEditingSemester(null);
    setErrorMsg('');
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      setErrorMsg('Semester name is required (e.g., 1st Semester, Spring 2026).');
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      const res = await fetch(`/api/${domain}/staff/panel/semesters`, {
        method: editingSemester ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingSemester ? { ...formData, id: editingSemester.id } : formData),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Semester saved successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        closeForm();
        fetchSemesters(true);
      } else {
        setErrorMsg(data.error || 'Failed to save semester.');
      }
    } catch {
      setErrorMsg('Network error saving semester.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: any) => {
    try {
      setDeletingId(id);
      const res = await fetch(`/api/${domain}/staff/panel/semesters?id=${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (data.success) {
        setDeleteConfirmId(null);
        setSuccessMsg(data.message || 'Semester deleted successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        fetchSemesters(true);
      } else {
        setErrorMsg(data.error || 'Failed to delete semester.');
      }
    } catch {
      setErrorMsg('Network error deleting semester.');
    } finally {
      setDeletingId(null);
    }
  };

  const semesterLabel = academicConfig?.labels?.semester || 'Semester';
  const isLocked = locked || Boolean(academicConfig && !academicConfig.use_semester);

  if (loading && !hasFetched) {
    return (
      <div className="w-full min-h-[50vh] flex items-center justify-center">
        <div className="loader loader-sm" />
      </div>
    );
  }

  if (isLocked) {
    return (
      <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3 shadow-2xs">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{semesterLabel} {t("Module Disabled")}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("The")}{' '}{semesterLabel} dimension is currently turned off in Education System settings. Enable it in Academic Hierarchy to manage semesters.
        </p>
        <Link
          href={`/${domain}/staff-panel/system`}
          className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium"
        >
          {t("Configure Education System")}</Link>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white">
            {t("Academic")}{' '}{semesterLabel}s
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Configure academic semesters and term cycles used across subjects, admissions, students, exams, and education fees.")}</p>
        </div>
        {permissions.canCreate && !isFormOpen && (
          <button
            onClick={openCreateForm}
            className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer shadow-2xs self-start sm:self-center"
          >
            {t("Create")}{' '}{semesterLabel}
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total")}{' '}{semesterLabel}s
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{semesters.length}</span>
            <span className="text-[11px] font-medium text-slate-500">{t("Configured Terms")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">
              {semesters.filter((s: any) => s.status === 'active').length}
            </span>
            <span className="text-[11px] font-medium text-primary">{t("In Operation")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Upcoming / Archived")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary font-mono">
              {semesters.filter((s: any) => s.status !== 'active').length}
            </span>
            <span className="text-[11px] font-medium text-slate-500">{t("Other Cycles")}</span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-primary/10 border border-primary/30 text-primary flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">
            {t("DISMISS")}</button>
        </div>
      )}
      {errorMsg && (
        <div className="px-3.5 py-2.5 rounded-lg text-xs font-medium bg-secondary/10 border border-secondary/30 text-secondary flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">
            {t("DISMISS")}</button>
        </div>
      )}

      {deleteConfirmId && (
        <div className="p-4 rounded-xl bg-secondary/10 border border-secondary/30 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-secondary">
              {t("Confirm Deleting")}{' '}{semesterLabel}: {semesters.find((s: any) => s.id === deleteConfirmId)?.name || `#${deleteConfirmId}`}?
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
              {t("Students, subjects, and fee rules linked to this")}{' '}{semesterLabel.toLowerCase()} will have their semester reference cleared.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => setDeleteConfirmId(null)}
              className="px-3 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("Cancel")}</button>
            <button
              onClick={() => handleDelete(deleteConfirmId)}
              disabled={deletingId === deleteConfirmId}
              className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-secondary hover:bg-secondary-dark text-white cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center"
            >
              {deletingId === deleteConfirmId ? <div className="loader loader-xs loader-white" /> : 'Confirm Delete'}
            </button>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div ref={formSectionRef} className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 shadow-2xs space-y-4">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingSemester ? `Edit ${semesterLabel}: ${editingSemester.name}` : `Create New ${semesterLabel}`}
            </h3>
            <button
              onClick={closeForm}
              className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {t("Close")}</button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {semesterLabel} {t("Name")}{' '}<span className="text-secondary">*</span>
                </label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="e.g. 1st Semester / Fall 2026"
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                  required
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  Code (Optional)
                </label>
                <input
                  type="text"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder={t("e.g. SEM-01")}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {t("Order No")}</label>
                <input
                  type="number"
                  min="1"
                  value={formData.order_no}
                  onChange={(e) => setFormData({ ...formData, order_no: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                  {t("Status")}</label>
                <select
                  value={formData.status}
                  onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                >
                  <option value="active">{t("Active")}</option>
                  <option value="upcoming">{t("Upcoming")}</option>
                  <option value="archived">{t("Archived")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                {t("Description / Remarks")}</label>
              <input
                type="text"
                value={formData.description}
                onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={closeForm}
                className="px-3.5 py-1.5 rounded-lg text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="submit"
                disabled={submitting}
                className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[110px] flex items-center justify-center"
              >
                {submitting ? <div className="loader loader-xs loader-white" /> : editingSemester ? `Update ${semesterLabel}` : `Save ${semesterLabel}`}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex flex-wrap items-center gap-2 w-full md:w-auto">
            <input
              type="text"
              aria-label={`Search ${semesterLabel}`}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={`Search ${semesterLabel.toLowerCase()} name or code...`}
              className="w-full sm:w-64 text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
            />
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden cursor-pointer"
            >
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="upcoming">{t("Upcoming")}</option>
              <option value="archived">{t("Archived")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
          </div>
          <button
            onClick={() => fetchSemesters(false)}
            className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-end md:self-auto"
          >
            {t("Refresh")}</button>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-bold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("Order")}</th>
                <th className="py-2.5 px-3">{semesterLabel} {t("Name")}</th>
                <th className="py-2.5 px-3">{t("Code")}</th>
                <th className="py-2.5 px-3">{t("Students")}</th>
                <th className="py-2.5 px-3">{t("Subjects")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center">
                    <div className="flex justify-center"><div className="loader loader-sm" /></div>
                  </td>
                </tr>
              ) : filteredSemesters.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-400">
                    {t("No")}{' '}{semesterLabel.toLowerCase()} {t("records found.")}</td>
                </tr>
              ) : (
                filteredSemesters.map((sem: any) => (
                  <tr key={sem.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-mono text-slate-500">#{sem.order_no ?? 1}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      {sem.name}
                      {sem.description && (
                        <p className="text-[11px] font-normal text-slate-400 truncate max-w-xs">{sem.description}</p>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">{sem.code || '—'}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">{sem.student_count || 0}</td>
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">{sem.subject_count || 0}</td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          sem.status === 'active'
                            ? 'bg-primary/10 text-primary border-primary/25'
                            : 'bg-secondary/10 text-secondary border-secondary/25'
                        }`}
                      >
                        {sem.status || 'active'}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (
                          <button
                            onClick={() => openEditForm(sem)}
                            className="px-2 py-1 rounded text-slate-600 hover:text-primary hover:bg-primary/10 cursor-pointer"
                          >
                            {t("Edit")}</button>
                        )}
                        {permissions.canDelete && (
                          <button
                            onClick={() => setDeleteConfirmId(sem.id)}
                            className="px-2 py-1 rounded text-secondary hover:bg-secondary/10 cursor-pointer"
                          >
                            {t("Delete")}</button>
                        )}
                      </div>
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
