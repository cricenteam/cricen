'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => <div className="h-44 w-full rounded-xl border border-border bg-surface flex items-center justify-center text-xs text-fg-subtle">
      Loading Tiptap Rich Text Editor...
    </div>
});
export default function DepartmentInformationPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [deptInfoList, setDeptInfoList] = useState<any>([]);
    const [availableDepartments, setAvailableDepartments] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedDeptFilter, setSelectedDeptFilter] = useState<any>('all');
    const [viewMode, setViewMode] = useState<any>('cards');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [formMode, setFormMode] = useState<any>('create');
    const [editingRecord, setEditingRecord] = useState<any>(null);
    const [formDeptId, setFormDeptId] = useState<any>('');
    const [formMotto, setFormMotto] = useState<any>('');
    const [formSummary, setFormSummary] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formExpectedCost, setFormExpectedCost] = useState<any>('');
    const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const editorSectionRef = useRef<any>(null);
    const apiEndpoint = useMemo(() => getApiEndpoint('admin-panel/department-information'), [getApiEndpoint]);
    const fetchData = useCallback(async (silent: any = false) => {
        if (!silent)
            setLoading(true);
        else
            setRefreshing(true);
        try {
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setDeptInfoList(res.data.department_information || []);
                setAvailableDepartments(res.data.available_departments || []);
                if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                if (res.data.permissions) setPermissions(res.data.permissions);
            }
            else {
                if (res.data?.locked) setLocked(true);
                toast.error(res.data?.error || 'Failed to load department information.');
            }
        }
        catch (err: any) {
            console.error('Error fetching department information:', err);
            if (err.response?.data?.locked) setLocked(true);
            toast.error(err.response?.data?.error || 'Failed to connect to department information server.');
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
                    setDeptInfoList(res.data.department_information || []);
                    setAvailableDepartments(res.data.available_departments || []);
                    if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                    if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                    if (res.data.permissions) setPermissions(res.data.permissions);
                }
            }
            catch (err: any) {
                if (!ignore) {
                    console.error('Error initializing department information:', err);
                    if (err.response?.data?.locked) setLocked(true);
                    toast.error(err.response?.data?.error || 'Failed to load department information.');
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
    const configuredDeptIds = useMemo(() => {
        return new Set(deptInfoList.map((item: any) => String(item.department_id)));
    }, [deptInfoList]);
    const openCreateForm = () => {
        setFormMode('create');
        setEditingRecord(null);
        const firstUnconfigured = availableDepartments.find((d: any) => !configuredDeptIds.has(String(d.id)));
        setFormDeptId(firstUnconfigured ? String(firstUnconfigured.id) : availableDepartments[0] ? String(availableDepartments[0].id) : '');
        setFormMotto('');
        setFormSummary('');
        setFormDescription('');
        setFormExpectedCost('');
        setIsFormOpen(true);
        setTimeout(() => {
            editorSectionRef.current?.scrollIntoView({
                behavior: 'smooth',
                block: 'start'
            });
        }, 100);
    };
    const openEditForm = (record: any) => {
        setFormMode('edit');
        setEditingRecord(record);
        setFormDeptId(String(record.department_id));
        setFormMotto(record.motto || '');
        setFormSummary(record.summary || '');
        setFormDescription(record.description || '');
        setFormExpectedCost(record.expected_cost !== null && record.expected_cost !== undefined ? String(record.expected_cost) : '');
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
        setEditingRecord(null);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formDeptId) {
            toast.error('Please select an academic department.');
            return;
        }
        setSubmitting(true);
        const toastId = toast.loading(formMode === 'create' ? 'Saving department profile...' : 'Updating department profile...');
        try {
            const payload: any = {
                department_id: parseInt(formDeptId, 10),
                motto: formMotto.trim(),
                summary: formSummary.trim(),
                description: formDescription,
                expected_cost: formExpectedCost !== '' ? parseFloat(formExpectedCost) || 0 : 0
            };
            if (formMode === 'create') {
                const res = await axios.post(apiEndpoint, payload);
                if (res.data?.success) {
                    toast.success(res.data.message || 'Department profile created successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to save department profile.', {
                        id: toastId
                    });
                }
            }
            else {
                const updatePayload: any = {
                    ...payload,
                    id: editingRecord?.id
                };
                const res = await axios.put(apiEndpoint, updatePayload);
                if (res.data?.success) {
                    toast.success(res.data.message || 'Department profile updated successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to update department profile.', {
                        id: toastId
                    });
                }
            }
        }
        catch (err: any) {
            console.error('Submit department information error:', err);
            toast.error(err.response?.data?.error || 'An unexpected error occurred while saving.', {
                id: toastId
            });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleInlineDeleteConfirm = async (id: any) => {
        setDeletingId(id);
        const toastId = toast.loading('Removing department profile record...');
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${id}`);
            if (res.data?.success) {
                toast.success(res.data.message || 'Department profile removed successfully.', {
                    id: toastId
                });
                setDeleteConfirmId(null);
                if (editingRecord?.id === id) {
                    setIsFormOpen(false);
                    setEditingRecord(null);
                }
                await fetchData(true);
            }
            else {
                toast.error(res.data?.error || 'Failed to delete record.', {
                    id: toastId
                });
            }
        }
        catch (err: any) {
            console.error('Delete department info error:', err);
            toast.error(err.response?.data?.error || 'Error deleting department information.', {
                id: toastId
            });
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredList = useMemo(() => {
        return deptInfoList.filter((item: any) => {
            if (selectedDeptFilter !== 'all' && String(item.department_id) !== String(selectedDeptFilter)) {
                return false;
            }
            if (!searchTerm.trim())
                return true;
            const q = searchTerm.toLowerCase();
            const name = (item.department_name || '').toLowerCase();
            const code = (item.department_code || '').toLowerCase();
            const motto = (item.motto || '').toLowerCase();
            const summary = (item.summary || '').toLowerCase();
            const desc = (item.description || '').toLowerCase();
            const session = (item.session_name || '').toLowerCase();
            return name.includes(q) || code.includes(q) || motto.includes(q) || summary.includes(q) || desc.includes(q) || session.includes(q);
        });
    }, [deptInfoList, selectedDeptFilter, searchTerm]);
    const metrics = useMemo(() => {
        const totalProfiles = deptInfoList.length;
        const totalDepts = availableDepartments.length;
        const unconfigured = Math.max(0, totalDepts - totalProfiles);
        const totalCost = deptInfoList.reduce((acc: any, c: any) => acc + (parseFloat(c.expected_cost) || 0), 0);
        const avgCost = totalProfiles > 0 ? Math.round(totalCost / totalProfiles) : 0;
        return {
            totalProfiles,
            totalDepts,
            unconfigured,
            avgCost
        };
    }, [deptInfoList, availableDepartments]);
    const deptLabel = academicConfig?.labels?.department || 'Department';
    const isLocked = locked || Boolean(academicConfig && !academicConfig.use_department);

    if (loading && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    if (isLocked) {
        return <div className="w-full max-w-xl mx-auto my-8 p-6 bg-surface border border-border rounded text-center space-y-3">
          <h2 className="text-sm font-semibold text-fg">{deptLabel} {t("Information Disabled")}</h2>
          <p className="text-xs text-fg-subtle">
            {t("The")}{' '}{deptLabel} dimension is currently turned off in your institution&apos;s Education System settings.
          </p>
          <Link href={tenantUrl('/admin-panel/system')} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-medium">
            {t("Configure Education System")}</Link>
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {deptLabel} {t("Information")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5 max-w-2xl">
            {t("Manage")}{' '}{deptLabel.toLowerCase()} profiles, motto, executive overview, syllabus descriptions, and expected annual costs.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => fetchData(true)} disabled={refreshing || loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-surface hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-fg transition-colors cursor-pointer disabled:opacity-60" title={t("Refresh record list")}>
            {t("Refresh")}</button>

          <Link href={tenantUrl('/admin-panel/departments')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-surface hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-fg transition-colors">
            {deptLabel}{t("s Setup")}</Link>

          <Link href={tenantUrl('/admin-panel/department-head')} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-surface hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-fg transition-colors">
            {t("Academic Heads")}</Link>

          {permissions.canCreate && (!isFormOpen ? <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer">
              {t("Add")}{' '}{deptLabel} {t("Profile")}</button> : <button type="button" onClick={handleCloseForm} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-border bg-surface hover:bg-surface-muted hover:bg-surface-hover text-fg-muted text-fg transition-colors cursor-pointer">
              {t("Close Editor")}</button>)}
        </div>
      </div>

      {isFormOpen && <div ref={editorSectionRef} className="bg-surface rounded border border-primary/30 p-4 space-y-4 transition-all">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary dark:text-primary-light">
                {formMode === 'create' ? `New ${deptLabel} Profile` : `Editing: ${editingRecord?.department_name}`}
              </span>
              <h2 className="text-sm font-semibold text-fg mt-0.5">
                {formMode === 'create' ? `Add ${deptLabel} Information Profile` : `Update Information for ${editingRecord?.department_name}`}
              </h2>
            </div>
            <button type="button" onClick={handleCloseForm} className="px-2 py-0.5 rounded text-xs text-fg-subtle hover:text-fg-muted hover:text-fg hover:bg-surface-muted hover:bg-surface-hover transition-colors cursor-pointer" title={t("Close editor")}>
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                {t("Academic")}{' '}{deptLabel} <span className="text-primary">*</span>
              </label>
              {formMode === 'create' ? <select value={formDeptId} onChange={(e: any) => setFormDeptId(e.target.value)} required className="w-full px-3 py-2 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="" disabled>{t("Select an academic")}{' '}{deptLabel.toLowerCase()}...</option>
                  {availableDepartments.map((d: any) => {
                    const isConfigured = configuredDeptIds.has(String(d.id));
                    return <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ''} {isConfigured ? '— [Profile Exists]' : '— [Ready]'}
                      </option>;
                })}
                </select> : <div className="px-3 py-2 rounded border border-border bg-surface-hover text-xs font-medium text-fg flex items-center justify-between">
                  <span>
                    {editingRecord?.department_name} {editingRecord?.department_code ? `(${editingRecord?.department_code})` : ''}
                  </span>
                  <span className="text-[10px] font-mono text-fg-subtle">{t("ID")}{":"}{' '}{formDeptId}</span>
                </div>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  {deptLabel} {t("Motto")}</label>
                <input type="text" value={formMotto} onChange={(e: any) => setFormMotto(e.target.value)} maxLength={255} className="w-full px-3 py-2 text-xs rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                  Expected Cost per Academic Year (৳)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-fg-subtle pointer-events-none">
                    ৳
                  </span>
                  <input type="number" step="0.01" min="0" value={formExpectedCost} onChange={(e: any) => setFormExpectedCost(e.target.value)} className="w-full pl-9 pr-3 py-2 text-xs rounded border border-border bg-surface text-fg placeholder:text-fg-subtle focus:outline-hidden focus:border-primary font-mono"/>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                {t("Executive Summary / Short Synopsis")}</label>
              <textarea rows={2} value={formSummary} onChange={(e: any) => setFormSummary(e.target.value)} className="w-full px-3 py-2 text-xs rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:border-primary"/>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-fg-muted">
                  {t("Comprehensive Description & Curriculum Specifications")}</label>
              </div>
              <div className="rounded border border-border overflow-hidden bg-surface">
                <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="200px"/>
              </div>
            </div>

            <div className="pt-3 border-t border-border flex items-center justify-end gap-2">
              <button type="button" onClick={handleCloseForm} disabled={submitting} className="px-3.5 py-1.5 text-xs font-medium rounded border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted transition-colors cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer disabled:opacity-60">
                {formMode === 'create' ? `Save ${deptLabel} Profile` : 'Update Profile'}
              </button>
            </div>
          </form>
        </div>}

      <div className="bg-surface rounded border border-border p-3.5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5">
          <div className="relative flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:border-primary transition-all"/>
            {searchTerm && <button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer">
                {t("Close")}</button>}
          </div>

          <div className="w-52">
            <select value={selectedDeptFilter} onChange={(e: any) => setSelectedDeptFilter(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
              <option value="all">{t("All")}{' '}{deptLabel}s</option>
              {availableDepartments.map((d: any) => <option key={d.id} value={d.id}>
                  {d.name} {d.code ? `(${d.code})` : ''}
                </option>)}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 self-end md:self-auto p-0.5 rounded border border-border bg-surface-muted bg-surface-hover">
          <button type="button" onClick={() => setViewMode('cards')} className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${viewMode === 'cards' ? 'bg-surface text-primary font-medium' : 'text-fg-subtle hover:text-fg-muted'}`} title={t("Card View")}>
            {t("Cards")}</button>
          <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${viewMode === 'table' ? 'bg-surface text-primary font-medium' : 'text-fg-subtle hover:text-fg-muted'}`} title={t("Table View")}>
            {t("Table")}</button>
        </div>
      </div>

      {loading ? <div className="w-full py-12 flex items-center justify-center">
          <div className="loader loader-sm" />
        </div> : filteredList.length === 0 ? <div className="bg-surface rounded border border-border p-10 text-center space-y-3">
          <div>
            <h3 className="text-sm font-semibold text-fg">
              {searchTerm || selectedDeptFilter !== 'all' ? 'No Matching Profiles' : `No ${deptLabel} Profiles Created Yet`}
            </h3>
            <p className="text-xs text-fg-subtle mt-1 leading-relaxed">
              {searchTerm || selectedDeptFilter !== 'all' ? 'Try broadening your search term or clearing filters.' : `Establish ${deptLabel.toLowerCase()} mottos, executive summaries, syllabus overviews, and expected annual cost.`}
            </p>
          </div>
          {permissions.canCreate && !isFormOpen && <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer">
              {t("Add First")}{' '}{deptLabel} {t("Profile")}</button>}
        </div> : viewMode === 'cards' ? (<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredList.map((item: any) => <div key={item.id} className={`bg-surface rounded border ${editingRecord?.id === item.id ? 'border-primary ring-1 ring-primary/20' : 'border-border'}overflow-hidden transition-all flex flex-col justify-between group`}>
              <div>
                <div className="p-4 border-b border-border bg-surface-hover">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        {item.department_code && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted border border-border font-semibold">
                            {item.department_code}
                          </span>}
                      </div>
                      <h3 className="text-sm font-semibold text-fg mt-1">
                        {item.department_name}
                      </h3>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block">
                        {t("Annual Cost")}</span>
                      <span className="text-sm font-semibold text-secondary dark:text-secondary-light font-mono">
                        ৳{parseFloat(item.expected_cost || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-fg-subtle block">{t("per academic year")}</span>
                    </div>
                  </div>

                  {item.motto ? <div className="mt-3 px-3 py-1.5 rounded bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light text-xs italic flex items-center gap-2">
                      <span className="line-clamp-2">{t("&ldquo")}{";"}{item.motto}{t("&rdquo")}{";"}</span>
                    </div> : <div className="mt-3 text-[11px] text-fg-subtle italic">
                      {t("No motto defined yet")}</div>}
                </div>

                <div className="p-4 space-y-3 text-xs text-fg-muted">
                  {item.summary ? <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block mb-1">
                        {t("Executive Summary")}</span>
                      <p className="line-clamp-3 leading-relaxed text-fg-muted">
                        {item.summary}
                      </p>
                    </div> : null}

                  {item.description ? <div className="pt-2 border-t border-border">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block mb-1">
                        {t("Curriculum Specifications")}</span>
                      <div className="line-clamp-3 text-[11px] leading-relaxed text-fg-subtle prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{
                        __html: item.description
                    }}/>
                    </div> : <div className="pt-2 border-t border-border text-[11px] text-fg-subtle italic">
                      {t("Detailed specifications not configured")}</div>}
                </div>
              </div>

              {deleteConfirmId === item.id ? <div className="p-3.5 border-t border-primary/30 bg-primary/10 flex items-center justify-between text-xs">
                  <div className="text-primary-dark dark:text-primary-light font-medium">
                    <span>{t("Delete")}{' '}{item.department_name} {t("profile?")}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setDeleteConfirmId(null)} disabled={deletingId === item.id} className="px-2.5 py-1 rounded text-[11px] border border-border bg-surface text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">
                      {t("Cancel")}</button>
                    <button type="button" onClick={() => handleInlineDeleteConfirm(item.id)} disabled={deletingId === item.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-60">
                      {t("Confirm")}</button>
                  </div>
                </div> : <div className="p-3.5 border-t border-border bg-surface flex items-center justify-between text-xs">
                  <div className="text-[10px] text-fg-subtle">
                    {item.created_by_admin_name && <span>{t("By")}{":"}{' '}{item.created_by_admin_name}</span>}
                  </div>

                  <div className="flex items-center gap-1.5">
                    {permissions.canEdit && <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover transition-colors cursor-pointer" title={t("Edit Profile")}>
                      {t("Edit")}</button>}

                    {permissions.canDelete && <button type="button" onClick={() => setDeleteConfirmId(item.id)} className="px-2 py-1 rounded border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 transition-colors cursor-pointer" title={t("Delete Profile")}>
                      {t("Delete")}</button>}
                  </div>
                </div>}
            </div>)}
        </div>) : (<div className="bg-surface rounded border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-hover text-fg-subtle font-semibold border-b border-border uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">{deptLabel}</th>
                  <th className="py-2.5 px-3">{t("Motto")}</th>
                  <th className="py-2.5 px-3">{t("Expected Cost")}</th>
                  <th className="py-2.5 px-3">{t("Executive Summary")}</th>
                  <th className="py-2.5 px-3">{t("Description")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredList.map((item: any) => <tr key={item.id} className={`hover:bg-bg-subtle hover:bg-surface-hover transition-colors ${editingRecord?.id === item.id ? 'bg-primary/5' : ''}`}>
                    <td className="py-3 px-3 font-medium text-fg whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{item.department_name}</span>
                        {item.department_code && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-subtle border border-border">
                            {item.department_code}
                          </span>}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-fg-muted max-w-xs">
                      {item.motto ? <span className="italic text-secondary dark:text-secondary-light line-clamp-1">
                          {t("&ldquo")}{";"}{item.motto}{t("&rdquo")}{";"}</span> : <span className="text-fg-subtle italic">—</span>}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-semibold text-secondary dark:text-secondary-light font-mono">
                        ৳{parseFloat(item.expected_cost || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-fg-subtle block">{"/ "}{t("academic year")}</span>
                    </td>

                    <td className="py-3 px-3 max-w-sm text-fg-muted">
                      <p className="line-clamp-2">{item.summary || '—'}</p>
                    </td>

                    <td className="py-3 px-3 max-w-sm text-fg-subtle">
                      {item.description ? <span className="inline-flex items-center gap-1 text-[11px] text-secondary dark:text-secondary-light font-medium">
                          {t("Formatted")}</span> : <span className="text-fg-subtle italic">{t("None")}</span>}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {deleteConfirmId === item.id ? <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-primary font-semibold mr-1">{t("Delete?")}</span>
                          <button type="button" onClick={() => setDeleteConfirmId(null)} disabled={deletingId === item.id} className="px-2 py-1 text-[10px] rounded border border-border bg-surface bg-surface-hover text-fg-muted cursor-pointer">
                            {t("Cancel")}</button>
                          <button type="button" onClick={() => handleInlineDeleteConfirm(item.id)} disabled={deletingId === item.id} className="px-2 py-1 text-[10px] rounded bg-primary text-light font-semibold cursor-pointer disabled:opacity-60">
                            {deletingId === item.id ? 'Deleting...' : 'Yes'}
                          </button>
                        </div> : <div className="flex items-center justify-end gap-1.5">
                          {permissions.canEdit && <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover transition-colors cursor-pointer" title={t("Edit")}>
                            {t("Edit")}</button>}
                          {permissions.canDelete && <button type="button" onClick={() => setDeleteConfirmId(item.id)} className="px-2 py-1 rounded border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 transition-colors cursor-pointer" title={t("Delete")}>
                            {t("Delete")}</button>}
                        </div>}
                    </td>
                  </tr>)}
              </tbody>
            </table>
          </div>
        </div>)}
    </div>;
}
