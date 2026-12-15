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
    loading: () => <div className="h-44 w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/50 flex items-center justify-center text-xs text-slate-400">
      Loading Tiptap Rich Text Editor...
    </div>
});
export default function ClassInformationPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [classInfoList, setClassInfoList] = useState<any>([]);
    const [availableClasses, setAvailableClasses] = useState<any>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedClassFilter, setSelectedClassFilter] = useState<any>('all');
    const [viewMode, setViewMode] = useState<any>('cards');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [formMode, setFormMode] = useState<any>('create');
    const [editingRecord, setEditingRecord] = useState<any>(null);
    const [formClassId, setFormClassId] = useState<any>('');
    const [formMotto, setFormMotto] = useState<any>('');
    const [formSummary, setFormSummary] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formExpectedCost, setFormExpectedCost] = useState<any>('');
    const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
    const [deletingId, setDeletingId] = useState<any>(null);
    const editorSectionRef = useRef<any>(null);
    const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/class-information'), [getApiEndpoint]);
    const fetchData = useCallback(async (silent: any = false) => {
        if (!silent)
            setLoading(true);
        else
            setRefreshing(true);
        try {
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setClassInfoList(res.data.class_information || []);
                setAvailableClasses(res.data.available_classes || []);
                if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                if (res.data.permissions) setPermissions(res.data.permissions);
            }
            else {
                if (res.data?.locked) setLocked(true);
                toast.error(res.data?.error || 'Failed to load class information.');
            }
        }
        catch (err: any) {
            console.error('Error fetching class information:', err);
            if (err.response?.data?.locked) setLocked(true);
            toast.error(err.response?.data?.error || 'Failed to connect to class information server.');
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
                    setClassInfoList(res.data.class_information || []);
                    setAvailableClasses(res.data.available_classes || []);
                    if (res.data.academicConfig) setAcademicConfig(res.data.academicConfig);
                    if (res.data.locked !== undefined) setLocked(Boolean(res.data.locked));
                    if (res.data.permissions) setPermissions(res.data.permissions);
                }
            }
            catch (err: any) {
                if (!ignore) {
                    console.error('Error initializing class information:', err);
                    if (err.response?.data?.locked) setLocked(true);
                    toast.error(err.response?.data?.error || 'Failed to load class information.');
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
    const configuredClassIds = useMemo(() => {
        return new Set(classInfoList.map((item: any) => String(item.class_id)));
    }, [classInfoList]);
    const openCreateForm = () => {
        setFormMode('create');
        setEditingRecord(null);
        const firstUnconfigured = availableClasses.find((c: any) => !configuredClassIds.has(String(c.id)));
        setFormClassId(firstUnconfigured ? String(firstUnconfigured.id) : availableClasses[0] ? String(availableClasses[0].id) : '');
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
        setFormClassId(String(record.class_id));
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
        if (!formClassId) {
            toast.error('Please select an academic class.');
            return;
        }
        setSubmitting(true);
        const toastId = toast.loading(formMode === 'create' ? 'Saving class profile...' : 'Updating class profile...');
        try {
            const payload: any = {
                class_id: parseInt(formClassId, 10),
                motto: formMotto.trim(),
                summary: formSummary.trim(),
                description: formDescription,
                expected_cost: formExpectedCost !== '' ? parseFloat(formExpectedCost) || 0 : 0
            };
            if (formMode === 'create') {
                const res = await axios.post(apiEndpoint, payload);
                if (res.data?.success) {
                    toast.success(res.data.message || 'Class information profile created successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to save class profile.', {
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
                    toast.success(res.data.message || 'Class profile updated successfully!', {
                        id: toastId
                    });
                    setIsFormOpen(false);
                    await fetchData(true);
                }
                else {
                    toast.error(res.data?.error || 'Failed to update class profile.', {
                        id: toastId
                    });
                }
            }
        }
        catch (err: any) {
            console.error('Submit class information error:', err);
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
        const toastId = toast.loading('Removing class information record...');
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${id}`);
            if (res.data?.success) {
                toast.success(res.data.message || 'Class information removed successfully.', {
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
            console.error('Delete class info error:', err);
            toast.error(err.response?.data?.error || 'Error deleting class information.', {
                id: toastId
            });
        }
        finally {
            setDeletingId(null);
        }
    };
    const filteredList = useMemo(() => {
        return classInfoList.filter((item: any) => {
            if (selectedClassFilter !== 'all' && String(item.class_id) !== String(selectedClassFilter)) {
                return false;
            }
            if (!searchTerm.trim())
                return true;
            const q = searchTerm.toLowerCase();
            const name = (item.class_name || '').toLowerCase();
            const code = (item.class_code || '').toLowerCase();
            const motto = (item.motto || '').toLowerCase();
            const summary = (item.summary || '').toLowerCase();
            const desc = (item.description || '').toLowerCase();
            return name.includes(q) || code.includes(q) || motto.includes(q) || summary.includes(q) || desc.includes(q);
        });
    }, [classInfoList, selectedClassFilter, searchTerm]);
    const metrics = useMemo(() => {
        const totalProfiles = classInfoList.length;
        const totalClasses = availableClasses.length;
        const unconfigured = Math.max(0, totalClasses - totalProfiles);
        const totalCost = classInfoList.reduce((acc: any, c: any) => acc + (parseFloat(c.expected_cost) || 0), 0);
        const avgCost = totalProfiles > 0 ? Math.round(totalCost / totalProfiles) : 0;
        return {
            totalProfiles,
            totalClasses,
            unconfigured,
            avgCost
        };
    }, [classInfoList, availableClasses]);
    const classLabel = academicConfig?.labels?.class || 'Class';
    const isLocked = locked || Boolean(academicConfig && !academicConfig.use_class);

    if (loading && !hasFetched) {
        return <div className="w-full min-h-[50vh] flex items-center justify-center">
          <div className="loader loader-sm" />
        </div>;
    }

    if (isLocked) {
        return <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded text-center space-y-3 shadow-2xs">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{classLabel} {t("Information Disabled")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("The")}{' '}{classLabel} dimension is currently turned off in your institution&apos;s Education System settings.
          </p>
          <Link href={tenantUrl('/staff-panel/system')} className="inline-flex items-center px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium">
            {t("Configure Education System")}</Link>
        </div>;
    }

    return <div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {classLabel} {t("Information & Profiles")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 max-w-2xl">
            {t("Manage")}{' '}{classLabel.toLowerCase()} profiles, motto, executive overview, syllabus descriptions, and expected annual costs.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={() => fetchData(true)} disabled={refreshing || loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer disabled:opacity-60" title={t("Refresh record list")}>
            {t("Refresh")}</button>

          <Link href={tenantUrl('/classes')} target="_blank" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors">
            {t("Public")}{' '}{classLabel}{t("es")}</Link>

          {permissions.canCreate && (!isFormOpen ? <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer">
              {t("Add")}{' '}{classLabel} {t("Profile")}</button> : <button type="button" onClick={handleCloseForm} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors cursor-pointer">
              {t("Close Editor")}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs">
          <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{classLabel} {t("Profiles")}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">
              {metrics.totalProfiles}
            </span>
            <span className="text-[10px] text-secondary dark:text-secondary-light font-medium">
              {metrics.totalClasses > 0 ? Math.round(metrics.totalProfiles / metrics.totalClasses * 100) : 0}{"% "}{t("documented")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs">
          <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Academic Levels")}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">
              {metrics.totalClasses}
            </span>
            <span className="text-[10px] text-slate-500">{t("Total Levels")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs">
          <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Avg. Annual Cost")}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">
              ৳{metrics.avgCost.toLocaleString()}
            </span>
            <span className="text-[10px] text-slate-400">{"/ "}{t("yr")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs">
          <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Pending Profiles")}</span>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.unconfigured}
            </span>
            <span className="text-[10px] text-slate-500">{t("Pending")}</span>
          </div>
        </div>
      </div>

      {isFormOpen && <div ref={editorSectionRef} className="bg-white dark:bg-slate-900 rounded border border-primary/30 shadow-2xs p-4 space-y-4 transition-all">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary dark:text-primary-light">
                {formMode === 'create' ? `New ${classLabel} Profile` : `Editing: ${editingRecord?.class_name}`}
              </span>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white mt-0.5">
                {formMode === 'create' ? `Add Academic ${classLabel} Profile` : `Update Information for ${editingRecord?.class_name}`}
              </h2>
            </div>
            <button type="button" onClick={handleCloseForm} className="px-2 py-0.5 rounded text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title={t("Close editor")}>
              {t("Close")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Academic")}{' '}{classLabel} <span className="text-primary">*</span>
              </label>
              {formMode === 'create' ? <select value={formClassId} onChange={(e: any) => setFormClassId(e.target.value)} required className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="" disabled>{t("Select an academic")}{' '}{classLabel.toLowerCase()}...</option>
                  {availableClasses.map((c: any) => {
                    const isConfigured = configuredClassIds.has(String(c.id));
                    return <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''} {isConfigured ? '— [Profile Exists]' : '— [Ready]'}
                      </option>;
                })}
                </select> : <div className="px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-medium text-slate-800 dark:text-slate-200 flex items-center justify-between">
                  <span>
                    {editingRecord?.class_name} {editingRecord?.class_code ? `(${editingRecord?.class_code})` : ''}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400">{t("ID")}{":"}{' '}{formClassId}</span>
                </div>}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {classLabel} {t("Motto")}</label>
                <input type="text" value={formMotto} onChange={(e: any) => setFormMotto(e.target.value)} maxLength={255} className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  Expected Cost per Academic Year (৳)
                </label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                    ৳
                  </span>
                  <input type="number" step="0.01" min="0" value={formExpectedCost} onChange={(e: any) => setFormExpectedCost(e.target.value)} className="w-full pl-7 pr-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-primary font-mono"/>
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Executive Summary / Short Synopsis")}</label>
              <textarea rows={2} value={formSummary} onChange={(e: any) => setFormSummary(e.target.value)} className="w-full px-3 py-2 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-primary"/>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                  {t("Comprehensive Description & Syllabus")}</label>
              </div>
              <div className="rounded border border-slate-300 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900">
                <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="200px"/>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button type="button" onClick={handleCloseForm} disabled={submitting} className="px-3.5 py-1.5 text-xs font-medium rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition-colors cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer disabled:opacity-60">
                {formMode === 'create' ? `Save ${classLabel} Profile` : 'Update Profile'}
              </button>
            </div>
          </form>
        </div>}

      <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-2.5">
          <div className="relative flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-hidden focus:border-primary transition-all"/>
            {searchTerm && <button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                {t("Close")}</button>}
          </div>

          <div className="w-48">
            <select value={selectedClassFilter} onChange={(e: any) => setSelectedClassFilter(e.target.value)} className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 focus:outline-hidden focus:border-primary cursor-pointer">
              <option value="all">{t("All Academic")}{' '}{classLabel}{t("es")}</option>
              {availableClasses.map((c: any) => <option key={c.id} value={c.id}>
                  {c.name} {c.code ? `(${c.code})` : ''}
                </option>)}
            </select>
          </div>
        </div>

        <div className="flex items-center gap-1 self-end md:self-auto p-0.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800">
          <button type="button" onClick={() => setViewMode('cards')} className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${viewMode === 'cards' ? 'bg-white dark:bg-slate-900 text-primary font-medium shadow-2xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`} title={t("Card View")}>
            {t("Cards")}</button>
          <button type="button" onClick={() => setViewMode('table')} className={`px-2.5 py-1 rounded text-xs cursor-pointer transition-colors ${viewMode === 'table' ? 'bg-white dark:bg-slate-900 text-primary font-medium shadow-2xs' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`} title={t("Table View")}>
            {t("Table")}</button>
        </div>
      </div>

      {loading ? <div className="w-full py-12 flex items-center justify-center">
          <div className="loader loader-sm" />
        </div> : filteredList.length === 0 ? <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-10 text-center space-y-3 shadow-2xs">
          <div>
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {searchTerm || selectedClassFilter !== 'all' ? 'No Matching Profiles' : `No ${classLabel} Profiles Created Yet`}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
              {searchTerm || selectedClassFilter !== 'all' ? 'Try broadening your search term or clearing filters.' : `Establish academic mottos, executive summaries, syllabus overviews, and expected annual cost.`}
            </p>
          </div>
          {permissions.canCreate && !isFormOpen && <button type="button" onClick={openCreateForm} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white shadow-2xs transition-colors cursor-pointer">
              {t("Add First")}{' '}{classLabel} {t("Profile")}</button>}
        </div> : viewMode === 'cards' ? (<div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filteredList.map((item: any) => <div key={item.id} className={`bg-white dark:bg-slate-900 rounded border ${editingRecord?.id === item.id ? 'border-primary ring-1 ring-primary/20' : 'border-slate-200 dark:border-slate-800'} overflow-hidden shadow-2xs transition-all flex flex-col justify-between group`}>
              <div>
                <div className="p-4 border-b border-slate-100 dark:border-slate-800/80 bg-slate-50/50 dark:bg-slate-800/30">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {item.class_code || `CLS-${item.class_id}`}
                        </span>
                        {item.max_seats && <span className="text-[10px] text-slate-400">
                            {t("Cap")}{":"}{' '}{item.max_seats} {t("seats")}</span>}
                      </div>
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-white mt-1">
                        {item.class_name}
                      </h3>
                    </div>

                    <div className="text-right">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block">
                        {t("Annual Cost")}</span>
                      <span className="text-sm font-semibold text-secondary dark:text-secondary-light font-mono">
                        ৳{parseFloat(item.expected_cost || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{t("per academic year")}</span>
                    </div>
                  </div>

                  {item.motto ? <div className="mt-3 px-3 py-1.5 rounded bg-secondary/10 border border-secondary/20 text-secondary-dark dark:text-secondary-light text-xs italic flex items-center gap-2">
                      <span className="line-clamp-2">{t("&ldquo")}{";"}{item.motto}{t("&rdquo")}{";"}</span>
                    </div> : <div className="mt-3 text-[11px] text-slate-400 italic">
                      {t("No motto defined yet")}</div>}
                </div>

                <div className="p-5 space-y-3.5 text-xs text-slate-600 dark:text-slate-300">
                  {item.summary ? <div>
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                        {t("Executive Summary")}</span>
                      <p className="line-clamp-3 leading-relaxed text-slate-700 dark:text-slate-300">
                        {item.summary}
                      </p>
                    </div> : null}

                  {item.description ? <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                        Curriculum Syllabus (Tiptap Content)
                      </span>
                      <div className="line-clamp-3 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400 prose dark:prose-invert max-w-none" dangerouslySetInnerHTML={{
                        __html: item.description
                    }}/>
                    </div> : <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 text-[11px] text-slate-400 italic flex items-center gap-1.5">

                      {t("Detailed syllabus description not configured")}</div>}
                </div>
              </div>

              {deleteConfirmId === item.id ? <div className="p-3.5 border-t border-primary/30 bg-primary/10 flex items-center justify-between text-xs">
                  <div className="text-primary-dark dark:text-primary-light font-medium">
                    {t("Confirm deletion?")}</div>
                  <div className="flex items-center gap-1.5">
                    <button type="button" onClick={() => setDeleteConfirmId(null)} disabled={deletingId === item.id} className="px-2.5 py-1 rounded text-[11px] border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                      {t("Cancel")}</button>
                    <button type="button" onClick={() => handleInlineDeleteConfirm(item.id)} disabled={deletingId === item.id} className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] bg-primary hover:bg-primary-dark text-white font-semibold cursor-pointer disabled:opacity-60">
                      {t("Confirm")}</button>
                  </div>
                </div> : <div className="p-3.5 border-t border-slate-100 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/50 flex items-center justify-between text-xs">
                  <div className="text-[10px] text-slate-400">
                    {item.created_by_staff_name && <span>{t("By")}{":"}{' '}{item.created_by_staff_name}</span>}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <Link href={tenantUrl(`/classes/${item.class_code || item.class_id}`)} target="_blank" className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors" title="View Public Class Page">
                      {t("View")}</Link>

                    {permissions.canEdit && <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title={t("Edit Profile")}>
                      {t("Edit")}</button>}

                    {permissions.canDelete && <button type="button" onClick={() => setDeleteConfirmId(item.id)} className="px-2 py-1 rounded border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 transition-colors cursor-pointer" title={t("Delete Profile")}>
                      {t("Delete")}</button>}
                  </div>
                </div>}
            </div>)}
        </div>) : (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50/75 dark:bg-slate-800/60 text-slate-500 dark:text-slate-400 font-semibold border-b border-slate-200 dark:border-slate-800 uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="py-2.5 px-3">{classLabel} {t("Level")}</th>
                  <th className="py-2.5 px-3">{t("Motto")}</th>
                  <th className="py-2.5 px-3">{t("Expected Cost")}</th>
                  <th className="py-2.5 px-3">{t("Executive Summary")}</th>
                  <th className="py-2.5 px-3">{t("Description")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredList.map((item: any) => <tr key={item.id} className={`hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors ${editingRecord?.id === item.id ? 'bg-primary/5' : ''}`}>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-white whitespace-nowrap">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold">{item.class_name}</span>
                        {item.class_code && <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                            {item.class_code}
                          </span>}
                      </div>
                    </td>

                    <td className="py-3 px-3 text-slate-700 dark:text-slate-300 max-w-xs">
                      {item.motto ? <span className="italic text-secondary dark:text-secondary-light line-clamp-1">
                          {t("&ldquo")}{";"}{item.motto}{t("&rdquo")}{";"}</span> : <span className="text-slate-400 italic">—</span>}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">
                      <span className="font-semibold text-secondary dark:text-secondary-light font-mono">
                        ৳{parseFloat(item.expected_cost || 0).toLocaleString()}
                      </span>
                      <span className="text-[10px] text-slate-400 block">{"/ "}{t("academic year")}</span>
                    </td>

                    <td className="py-3 px-3 max-w-sm text-slate-600 dark:text-slate-300">
                      <p className="line-clamp-2">{item.summary || '—'}</p>
                    </td>

                    <td className="py-3 px-3 max-w-sm text-slate-500 dark:text-slate-400">
                      {item.description ? <span className="inline-flex items-center gap-1 text-[11px] text-secondary dark:text-secondary-light font-medium">
                          {t("Formatted")}</span> : <span className="text-slate-400 italic">{t("None")}</span>}
                    </td>

                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      {deleteConfirmId === item.id ? <div className="inline-flex items-center gap-1.5">
                          <span className="text-[11px] text-primary font-semibold mr-1">{t("Delete?")}</span>
                          <button type="button" onClick={() => setDeleteConfirmId(null)} disabled={deletingId === item.id} className="px-2 py-1 text-[10px] rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 cursor-pointer">
                            {t("Cancel")}</button>
                          <button type="button" onClick={() => handleInlineDeleteConfirm(item.id)} disabled={deletingId === item.id} className="px-2 py-1 text-[10px] rounded bg-primary text-white font-semibold cursor-pointer disabled:opacity-60">
                            {deletingId === item.id ? 'Deleting...' : 'Yes'}
                          </button>
                        </div> : <div className="flex items-center justify-end gap-1.5">
                          <Link href={tenantUrl(`/classes/${item.class_code || item.class_id}`)} target="_blank" className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white transition-colors" title="View Public Page">
                            {t("View")}</Link>
                          {permissions.canEdit && <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title={t("Edit Inline")}>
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
