'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
export default function DepartmentsPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [departments, setDepartments] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [viewMode, setViewMode] = useState<any>('cards');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [formMode, setFormMode] = useState<any>('create');
    const [editingDept, setEditingDept] = useState<any>(null);
    const [formName, setFormName] = useState<any>('');
    const [formCode, setFormCode] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formOrderNo, setFormOrderNo] = useState<any>(0);
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const editorSectionRef = useRef<any>(null);
    const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/departments'), [getApiEndpoint]);
    const fetchData = useCallback(async (silent: any = false) => {
        if (!silent)
            setLoading(true);
        else
            setRefreshing(true);
        try {
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setDepartments(res.data.departments || []);
                if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                if (res.data.permissions) setPermissions(res.data.permissions);
            }
            else {
                if (res.data?.locked) setLocked(true);
                toast.error(res.data?.error || 'Failed to fetch departments.');
            }
        }
        catch (err: any) {
            console.error('Error fetching departments:', err);
            if (err.response?.data?.locked) setLocked(true);
            toast.error(err.response?.data?.error || 'Failed to connect to department server.');
        }
        finally {
            setHasFetched(true);
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEndpoint]);
    useEffect(() => {
        let ignore = false;
        const init = async () => {
            setLoading(true);
            try {
                const res = await axios.get(apiEndpoint);
                if (!ignore && res.data?.success) {
                    setDepartments(res.data.departments || []);
                    if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                    if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                    if (res.data.permissions) setPermissions(res.data.permissions);
                }
            }
            catch (err: any) {
                if (!ignore) {
                    console.error('Error loading departments:', err);
                    if (err.response?.data?.locked) setLocked(true);
                    toast.error(err.response?.data?.error || 'Failed to load departments.');
                }
            }
            finally {
                if (!ignore) {
                    setHasFetched(true);
                    setLoading(false);
                }
            }
        };
        init();
        return () => {
            ignore = true;
        };
    }, [apiEndpoint]);
    const openCreateForm = () => {
        setFormMode('create');
        setEditingDept(null);
        setFormName('');
        setFormCode('');
        setFormDescription('');
        setFormOrderNo(departments.length > 0 ? departments.length + 1 : 1);
        setFormIsActive(true);
        setIsFormOpen(true);
        setTimeout(() => {
            editorSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const openEditForm = (dept: any) => {
        setFormMode('edit');
        setEditingDept(dept);
        setFormName(dept.name || '');
        setFormCode(dept.code || '');
        setFormDescription(dept.description || '');
        setFormOrderNo(dept.order_no ?? 0);
        setFormIsActive(Boolean(dept.is_active));
        setIsFormOpen(true);
        setTimeout(() => {
            editorSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const handleCloseForm = () => {
        if (submitting)
            return;
        setIsFormOpen(false);
        setEditingDept(null);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formName.trim()) {
            toast.error('Department name is required.');
            return;
        }
        setSubmitting(true);
        const toastId = toast.loading(formMode === 'create' ? 'Creating department...' : 'Updating department...');
        try {
            const payload: any = {
                name: formName.trim(),
                code: formCode.trim().toUpperCase(),
                description: formDescription.trim(),
                order_no: parseInt(formOrderNo, 10) || 0,
                is_active: formIsActive
            };
            if (formMode === 'create') {
                const res = await axios.post(apiEndpoint, payload);
                if (res.data?.success) {
                    toast.success(res.data.message || 'Department created successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to create department.', {
                        id: toastId
                    });
                }
            }
            else {
                const updatePayload: any = {
                    ...payload,
                    id: editingDept?.id
                };
                const res = await axios.put(apiEndpoint, updatePayload);
                if (res.data?.success) {
                    toast.success(res.data.message || 'Department updated successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to update department.', {
                        id: toastId
                    });
                }
            }
        }
        catch (err: any) {
            console.error('Submit department error:', err);
            toast.error(err.response?.data?.error || 'Error saving department.', {
                id: toastId
            });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleInlineDeleteConfirm = async (id: any) => {
        setDeletingId(id);
        const toastId = toast.loading('Deleting department...');
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${id}`);
            if (res.data?.success) {
                toast.success(res.data.message || 'Department deleted successfully.', {
                    id: toastId
                });
                setDeleteConfirmId(null);
                if (editingDept?.id === id) {
                    setIsFormOpen(false);
                    setEditingDept(null);
                }
                await fetchData(true);
            }
            else {
                toast.error(res.data?.error || 'Failed to delete department.', {
                    id: toastId
                });
            }
        }
        catch (err: any) {
            console.error('Delete department error:', err);
            toast.error(err.response?.data?.error || 'Error deleting department.', {
                id: toastId
            });
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredDepartments = useMemo(() => {
        return departments.filter((d: any) => {
            if (statusFilter === 'active' && !d.is_active)
                return false;
            if (statusFilter === 'inactive' && d.is_active)
                return false;
            if (!searchTerm.trim())
                return true;
            const q = searchTerm.toLowerCase();
            const name = (d.name || '').toLowerCase();
            const code = (d.code || '').toLowerCase();
            const desc = (d.description || '').toLowerCase();
            return name.includes(q) || code.includes(q) || desc.includes(q);
        });
    }, [departments, statusFilter, searchTerm]);
    const metrics = useMemo(() => {
        const total = departments.length;
        const active = departments.filter((d: any) => d.is_active).length;
        const totalSubjects = departments.reduce((acc: any, d: any) => acc + (d.subject_count || 0), 0);
        const documented = departments.filter((d: any) => d.has_information).length;
        return {
            total,
            active,
            totalSubjects,
            documented
        };
    }, [departments]);
    const deptLabel = academicConfig?.labels?.department || 'Department';
    const sessionLabel = academicConfig?.labels?.session || 'Academic Year';
    const isLocked = locked || Boolean(academicConfig && !academicConfig.use_department);

    if (loading && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    if (isLocked) {
        return <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{deptLabel} {t("Module Disabled")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("The")}{' '}{deptLabel} dimension is currently turned off in your institution&apos;s Education System settings.
          </p>
          <Link href={tenantUrl('/staff-panel/system')} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium">
            {t("Configure Education System")}</Link>
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Academic")}{' '}{deptLabel}s
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
            {t("Configure foundational institutional departments, faculties, and academic disciplines.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => fetchData(true)} disabled={refreshing || loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60" title={t("Refresh list")}>
            {t("Refresh")}</button>

          <Link href={tenantUrl('/staff-panel/department-information')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors">
            {deptLabel} {t("Profiles")}</Link>

          <Link href={tenantUrl('/staff-panel/department-head')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors">
            {deptLabel} {t("Heads")}</Link>

          {academicConfig?.use_session && <Link href={tenantUrl('/staff-panel/academic-year')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors">
            {sessionLabel}s
          </Link>}

          {permissions.canCreate && (!isFormOpen ? <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer">
              {t("Add")}{' '}{deptLabel}
            </button> : <button type="button" onClick={handleCloseForm} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              {t("Close Editor")}</button>)}
        </div>
      </div>

      {deleteConfirmId && <div className="p-4 rounded bg-primary/10 border border-primary/30 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-fade-in">
          <div className="flex items-start gap-2.5">
            <div>
              <p className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                {t("Confirm Deleting")}{' '}{deptLabel}: {departments.find((d: any) => d.id === deleteConfirmId)?.name || `#${deleteConfirmId}`}?
              </p>
              <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                {t("Deleting this")}{' '}{deptLabel.toLowerCase()} will remove its profile and unassign related academic mappings.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
            <button type="button" onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer">
              {t("Cancel")}</button>
            <button type="button" onClick={() => handleInlineDeleteConfirm(deleteConfirmId)} disabled={deletingId === deleteConfirmId} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 flex items-center gap-1.5">
              {deletingId === deleteConfirmId ? <span>{t("Deleting...")}</span> : <span>{t("Confirm Delete")}</span>}
            </button>
          </div>
        </div>}

      {isFormOpen && <div ref={editorSectionRef} className="bg-white dark:bg-slate-900 rounded border border-primary/30 p-4 shadow-2xs space-y-4 animate-fade-in">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {formMode === 'create' ? `Create New ${deptLabel}` : `Edit ${deptLabel}: ${editingDept?.name}`}
              </h3>
              <p className="text-[11px] text-slate-400">
                {t("Foundational discipline record for academic tracking.")}</p>
            </div>
            <button type="button" onClick={handleCloseForm} className="px-2 py-0.5 rounded text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {deptLabel} {t("Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={formName} onChange={(e: any) => setFormName(e.target.value)} aria-label={t("Department Name")} className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {deptLabel} {t("Code")}</label>
                <input type="text" value={formCode} onChange={(e: any) => setFormCode(e.target.value)} aria-label={t("Department Code")} className="w-full px-3 py-2 text-xs font-mono uppercase rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary"/>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Display Sequence Order")}</label>
                <input type="number" min="0" value={formOrderNo} onChange={(e: any) => setFormOrderNo(e.target.value)} className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Operational Status")}</label>
                <div className="flex items-center gap-3 pt-2">
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input type="checkbox" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="sr-only peer"/>
                    <div className="w-10 h-5 bg-slate-200 peer-focus:outline-none rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-secondary"/>
                  </label>
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {formIsActive ? `Active ${deptLabel}` : 'Inactive'}
                  </span>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {deptLabel} {t("Overview / Remarks")}</label>
              <textarea rows={2} value={formDescription} onChange={(e: any) => setFormDescription(e.target.value)} aria-label={t("Department Overview")} className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button type="button" onClick={handleCloseForm} disabled={submitting} className="px-3.5 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-60">
                {formMode === 'create' ? `Save ${deptLabel}` : `Update ${deptLabel}`}
              </button>
            </div>
          </form>
        </div>}

      <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5 flex-wrap">
          <div className="relative flex-1 min-w-[200px] max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} aria-label={t("Search by department name, code")} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary transition-all"/>
            {searchTerm && <button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                {t("Close")}</button>}
          </div>

          <div className="w-36">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end md:self-auto">
          <div className="flex items-center p-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
            <button type="button" onClick={() => setViewMode('cards')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${viewMode === 'cards' ? 'bg-white dark:bg-slate-900 text-primary font-medium shadow-2xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`} title={t("Card View")}>
              {t("Cards")}</button>
            <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-primary font-medium shadow-2xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`} title={t("Table View")}>
              {t("Table")}</button>
          </div>
        </div>
      </div>

      {loading ? <div className="py-12 flex items-center justify-center">
          <div className="loader loader-sm" />
        </div> : filteredDepartments.length === 0 ? <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3">
          <div className="max-w-md mx-auto space-y-1">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("No academic")}{' '}{deptLabel.toLowerCase()}{t("s found")}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {searchTerm || statusFilter !== 'all' ? 'No records match your current filter criteria.' : `Get started by creating your first academic ${deptLabel.toLowerCase()}.`}
            </p>
          </div>
          {permissions.canCreate && <div>
            <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer">
              {t("Add")}{' '}{deptLabel}
            </button>
          </div>}
        </div> : viewMode === 'cards' ? (<div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
          {filteredDepartments.map((dept: any) => <div key={dept.id} className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-4 shadow-2xs hover:border-primary/40 transition-all flex flex-col justify-between group">
              <div>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center font-semibold text-xs border border-primary/20 shrink-0">
                      {dept.code?.slice(0, 3) || dept.name?.slice(0, 2).toUpperCase() || 'DEP'}
                    </div>
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white line-clamp-1">
                        {dept.name}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        {dept.code && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {dept.code}
                          </span>}
                        <span className="text-[10px] text-slate-400">{t("Order")}{":"}{' '}{dept.order_no}</span>
                      </div>
                    </div>
                  </div>

                  <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${dept.is_active ? 'bg-secondary/10 text-secondary dark:text-secondary-light border-secondary/20' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                    {dept.is_active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                {dept.description && <p className="text-xs text-slate-500 dark:text-slate-400 mt-3 line-clamp-2">
                    {dept.description}
                  </p>}

                <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-100 dark:border-slate-800/80 text-xs">
                  <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                    {dept.dept_head?.name ? (
                      <span className="truncate max-w-[160px]" title={dept.dept_head.name}>{t("Head")}{":"}{' '}{dept.dept_head.name}</span>
                    ) : (
                      <span>{dept.subject_count || 0} {t("Subject")}{(dept.subject_count || 0) === 1 ? '' : 's'}</span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">
                    {dept.student_count || 0} {t("Student")}{(dept.student_count || 0) === 1 ? '' : 's'}
                  </div>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                <div>
                  {dept.has_information ? <span className="inline-flex items-center gap-1 text-[11px] font-medium text-secondary dark:text-secondary-light">
                       {t("Profile Configured")}</span> : <Link href={tenantUrl('/staff-panel/department-information')} className="text-[11px] text-primary dark:text-primary-light hover:underline inline-flex items-center gap-1">
                       {t("Setup Profile")}</Link>}
                </div>

                <div className="flex items-center gap-1.5">
                  {permissions.canEdit && <button type="button" onClick={() => openEditForm(dept)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs transition-colors cursor-pointer" title={t("Edit")}>
                    {t("Edit")}</button>}
                  {permissions.canDelete && <button type="button" onClick={() => setDeleteConfirmId(dept.id)} className="px-2 py-1 rounded border border-primary/30 hover:bg-primary/10 text-primary dark:text-primary-light text-xs transition-colors cursor-pointer" title={t("Delete")}>
                    {t("Delete")}</button>}
                </div>
              </div>
            </div>)}
        </div>) : (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/75 dark:bg-slate-800/60 border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 uppercase text-[10px] tracking-wider font-semibold">
                <tr>
                  <th className="py-2.5 px-3">{deptLabel} {"/ "}{t("Discipline")}</th>
                  <th className="py-2.5 px-3">{t("Code")}</th>
                  <th className="py-2.5 px-3">{t("Order")}</th>
                  <th className="py-2.5 px-3">{t("Head")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                  <th className="py-2.5 px-3">{t("Profile")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredDepartments.map((dept: any) => <tr key={dept.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-3 px-3 font-semibold text-slate-900 dark:text-white">
                      <div>
                        <div>{dept.name}</div>
                        {dept.description && <div className="text-[11px] text-slate-400 font-normal truncate max-w-xs">
                            {dept.description}
                          </div>}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-mono">
                      {dept.code ? <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {dept.code}
                        </span> : '—'}
                    </td>
                    <td className="py-3 px-3 font-mono text-slate-500">#{dept.order_no}</td>
                    <td className="py-3 px-3">
                      <span className="text-slate-700 dark:text-slate-300">
                        {dept.dept_head?.name || '—'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border ${dept.is_active ? 'bg-secondary/10 text-secondary dark:text-secondary-light border-secondary/20' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400 border-slate-200 dark:border-slate-700'}`}>
                        {dept.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3 px-3">
                      {dept.has_information ? <span className="text-[11px] text-secondary dark:text-secondary-light font-medium">{t("Ready")}</span> : <span className="text-[11px] text-slate-400 italic">{t("None")}</span>}
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && <button type="button" onClick={() => openEditForm(dept)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 transition-colors cursor-pointer" title={t("Edit")}>
                          {t("Edit")}</button>}
                        {permissions.canDelete && <button type="button" onClick={() => setDeleteConfirmId(dept.id)} className="px-2 py-1 rounded border border-primary/30 hover:bg-primary/10 text-primary dark:text-primary-light transition-colors cursor-pointer" title={t("Delete")}>
                          {t("Delete")}</button>}
                      </div>
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>
        </div>)}
    </div>;
}
