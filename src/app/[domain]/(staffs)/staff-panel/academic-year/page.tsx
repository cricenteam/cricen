'use client';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function AcademicYearPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [sessions, setSessions] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [editingSession, setEditingSession] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        name: '',
        status: 'active'
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [errorMsg, setErrorMsg] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const formSectionRef = useRef<any>(null);
    const fetchSessions = useCallback(async (silent: any = false) => {
        try {
            if (!silent)
                setLoading(true);
            const res = await fetch(`/api/${domain}/staff/panel/sessions`);
            const data = await res.json();
            if (data.success) {
                setSessions(data.sessions || []);
                if (data.academicConfig) setAcademicConfig(data.academicConfig);
                if (data.locked !== undefined) setLocked(Boolean(data.locked));
                if (data.permissions) setPermissions(data.permissions);
            }
            else {
                if (data.locked) setLocked(true);
                setErrorMsg(data.error || 'Failed to fetch academic sessions');
            }
        }
        catch {
            setErrorMsg('Network error fetching academic sessions.');
        }
        finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain]);
    useEffect(() => {
        let ignore = false;
        const load = async () => {
            try {
                const res = await fetch(`/api/${domain}/staff/panel/sessions`);
                const data = await res.json();
                if (!ignore) {
                    if (data.success) {
                        setSessions(data.sessions || []);
                        if (data.academicConfig) setAcademicConfig(data.academicConfig);
                        if (data.locked !== undefined) setLocked(Boolean(data.locked));
                        if (data.permissions) setPermissions(data.permissions);
                    }
                    else {
                        if (data.locked) setLocked(true);
                        setErrorMsg(data.error || 'Failed to fetch academic sessions');
                    }
                }
            }
            catch {
                if (!ignore)
                    setErrorMsg('Network error fetching academic sessions.');
            }
            finally {
                if (!ignore) {
                    setHasFetched(true);
                    setLoading(false);
                }
            }
        };
        load();
        return () => {
            ignore = true;
        };
    }, [domain]);
    const filteredSessions = useMemo(() => {
        return sessions.filter((s: any) => {
            const q = searchTerm.toLowerCase();
            const matchesSearch = s.name.toLowerCase().includes(q);
            const matchesStatus = statusFilter === 'all' || s.status === statusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [sessions, searchTerm, statusFilter]);
    const openCreateForm = () => {
        setEditingSession(null);
        setFormData({
            name: '',
            status: 'active'
        });
        setErrorMsg('');
        setIsFormOpen(true);
        setDeleteConfirmId(null);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const openEditForm = (session: any) => {
        setEditingSession(session);
        setFormData({
            name: session.name,
            status: session.status || 'active'
        });
        setErrorMsg('');
        setIsFormOpen(true);
        setDeleteConfirmId(null);
        setTimeout(() => {
            formSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const closeForm = () => {
        setIsFormOpen(false);
        setEditingSession(null);
        setErrorMsg('');
    };
    const handleFormSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.name.trim()) {
            setErrorMsg('Academic session name is required (e.g. 2025-2026).');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const url = `/api/${domain}/staff/panel/sessions`;
            const method = editingSession ? 'PUT' : 'POST';
            const body = editingSession
                ? {
                    ...formData,
                    id: editingSession.id
                }
                : formData;
            const res = await fetch(url, {
                method,
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify(body)
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg(data.message || 'Academic session saved successfully.');
                setTimeout(() => setSuccessMsg(''), 4000);
                setIsFormOpen(false);
                setEditingSession(null);
                fetchSessions(true);
            }
            else {
                setErrorMsg(data.error || 'Failed to save academic session.');
            }
        }
        catch {
            setErrorMsg('Network error saving academic session.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async (id: any) => {
        try {
            setDeletingId(id);
            const res = await fetch(`/api/${domain}/staff/panel/sessions?id=${id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg('Academic session deleted successfully.');
                setTimeout(() => setSuccessMsg(''), 4000);
                setDeleteConfirmId(null);
                fetchSessions(true);
            }
            else {
                setErrorMsg(data.error || 'Failed to delete academic session.');
            }
        }
        catch {
            setErrorMsg('Network error deleting academic session.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const sessionLabel = academicConfig?.labels?.session || 'Academic Session';
    const isLocked = locked || Boolean(academicConfig && !academicConfig.use_session);

    if (loading && !hasFetched) {
        return (<div className="w-full min-h-[50vh] flex items-center justify-center">
            <div className="loader loader-sm"/>
          </div>);
    }

    if (isLocked) {
        return (<div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3 shadow-2xs">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{sessionLabel} {t("Module Disabled")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("The")}{' '}{sessionLabel} dimension is currently turned off in Education System settings.
            </p>
            <Link href={`/${domain}/staff-panel/system`} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium">
              {t("Configure Education System")}</Link>
          </div>);
    }

    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Sessions")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{sessions.length}</span>
            <span className="text-[10px] font-medium text-slate-500">{t("Academic Batches")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Status")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
              {sessions.filter((s: any) => s.status === 'active').length}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("In Operation")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Academic Architecture")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t("Modular Sessions")}</span>
            <span className="text-[10px] font-medium text-slate-400">{t("Batches & Years")}</span>
          </div>
        </div>
      </div>

      {successMsg && (<div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span className="flex items-center gap-1.5">{successMsg}</span>
          <button onClick={() => setSuccessMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>)}
      {errorMsg && (<div className="p-3 rounded text-xs bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span className="flex items-center gap-1.5">{errorMsg}</span>
          <button onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{t("DISMISS")}</button>
        </div>)}

      {deleteConfirmId && (<div className="p-4 rounded bg-primary/10 border border-primary/30 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <div>
              <p className="text-xs font-bold text-primary-dark dark:text-primary-light">
                {t("Confirm Deleting Academic Session")}{":"}{' '}{sessions.find((s: any) => s.id === deleteConfirmId)?.name || `#${deleteConfirmId}`}?
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t("This will unassign all classrooms, exams, and class mappings registered under this session.")}</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer">
              {t("Cancel")}</button>
            <button onClick={() => handleDelete(deleteConfirmId)} disabled={deletingId === deleteConfirmId} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
              {deletingId === deleteConfirmId ? (<>
                  <div className="loader loader-xs loader-white"/>
                  <span>{t("Deleting...")}</span>
                </>) : (<span>{t("Confirm Delete")}</span>)}
            </button>
          </div>
        </div>)}

      {isFormOpen && (<div ref={formSectionRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary"/>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingSession ? `Edit ${sessionLabel}: ${editingSession.name}` : `Create New ${sessionLabel}`}
              </h3>
            </div>
            <button onClick={closeForm} className="text-xs text-slate-400 hover:text-slate-700 dark:hover:text-white px-2 py-0.5 rounded hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Close form")}>
              {t("Close")}</button>
          </div>

          <form onSubmit={handleFormSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Session Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary" autoFocus/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Status")}</label>
                <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full text-xs px-3 py-2 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="active">Active (Currently Operational)</option>
                  <option value="upcoming">Upcoming (Future Enrollment)</option>
                  <option value="archived">Archived (Completed Term)</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={closeForm} className="px-3.5 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50 min-w-[110px] flex items-center justify-center gap-1.5">
                {submitting ? (<>
                    <div className="loader loader-xs loader-white"/>
                    <span>{t("Saving...")}</span>
                  </>) : editingSession ? (<span>{t("Update Session")}</span>) : (<span>{t("Create Session")}</span>)}
              </button>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs flex flex-col md:flex-row items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <input type="text" aria-label={t("Search session")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
          </div>

          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer">
            <option value="all">{t("All Status")}</option>
            <option value="active">{t("Active")}</option>
            <option value="upcoming">{t("Upcoming")}</option>
            <option value="archived">{t("Archived")}</option>
            <option value="inactive">{t("Inactive")}</option>
          </select>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto justify-end">
          <button onClick={() => fetchSessions(false)} title={t("Refresh list")} className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
            {t("Refresh")}</button>

          {permissions.canCreate && !isFormOpen && (<button onClick={openCreateForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition flex items-center gap-1.5 shadow-2xs cursor-pointer">
              <span>{t("Create Session")}</span>
            </button>)}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 font-semibold uppercase text-[10px] tracking-wider">
                <th className="py-2.5 px-3">{t("Session Name")}</th>
                <th className="py-2.5 px-3">{t("Students Enrolled")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading ? (<tr>
                  <td colSpan={4} className="py-12 text-center">
                    <div className="flex justify-center"><div className="loader loader-sm"/></div>
                  </td>
                </tr>) : filteredSessions.length === 0 ? (<tr>
                  <td colSpan={4} className="py-12 text-center text-slate-400">
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-xs font-medium text-slate-600 dark:text-slate-400">{t("No academic sessions found")}</span>
                      <span className="text-[11px] text-slate-400">{t("Create academic sessions independently for batches and enrollments")}</span>
                    </div>
                  </td>
                </tr>) : (filteredSessions.map((session: any) => (<tr key={session.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs">{session.name}</span>
                      </div>
                    </td>

                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 font-mono">
                      {session.student_count || 0} {t("students")}</td>

                    <td className="py-2.5 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider border ${session.status === 'active' ? 'bg-secondary/10 text-secondary dark:text-secondary-light border-secondary/20' : session.status === 'upcoming' ? 'bg-primary/10 text-primary dark:text-primary-light border-primary/20' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                        {session.status || 'active'}
                      </span>
                    </td>

                    <td className="py-2.5 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && <button onClick={() => openEditForm(session)} title={t("Edit Session")} className="px-2 py-1 rounded text-slate-500 hover:text-primary hover:bg-primary/10 transition cursor-pointer">
                          {t("Edit")}</button>}
                        {permissions.canDelete && <button onClick={() => setDeleteConfirmId(session.id)} title={t("Delete Session")} className="px-2 py-1 rounded text-primary hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                          {t("Delete")}</button>}
                      </div>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
