'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerLibrarySetupPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<any>('categories');
    const [data, setData] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('add');
    const [currentItem, setCurrentItem] = useState<any>(null);
    const [formData, setFormData] = useState<any>({});
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const apiEndpoint = useMemo(() => {
        switch (activeTab) {
            case 'categories': return getApiEndpoint('library/categories');
            case 'writers': return getApiEndpoint('library/writers');
            case 'publishers': return getApiEndpoint('library/publishers');
            default: return getApiEndpoint('library/categories');
        }
    }, [activeTab, getApiEndpoint]);
    const dataKey = useMemo(() => {
        switch (activeTab) {
            case 'categories': return 'categories';
            case 'writers': return 'writers';
            case 'publishers': return 'publishers';
            default: return 'categories';
        }
    }, [activeTab]);
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`${apiEndpoint}?search=${encodeURIComponent(searchTerm)}`);
            const result = await res.json();
            if (result.success) {
                setData(result[dataKey] || []);
            }
            else {
                setFeedback({ type: 'error', message: result.error || 'Failed to load records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while fetching records.' });
        }
        finally {
            setLoading(false);
        }
    }, [apiEndpoint, dataKey, searchTerm]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    useEffect(() => {
        setCurrentPage(1);
    }, [activeTab, searchTerm, pageSize]);
    const filteredData = useMemo(() => {
        if (!searchTerm)
            return data;
        const term = searchTerm.toLowerCase();
        return data.filter((item: any) => item.name?.toLowerCase().includes(term) ||
            item.code?.toLowerCase().includes(term) ||
            item.description?.toLowerCase().includes(term));
    }, [data, searchTerm]);
    const totalItems = filteredData.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedData = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredData.slice(start, start + pageSize);
    }, [filteredData, currentPage, pageSize]);
    const handleOpenAdd = () => {
        setModalMode('add');
        setCurrentItem(null);
        setFormData({
            name: '',
            code: '',
            description: '',
            is_active: true,
            bio: '',
            country: '',
            email: '',
            phone: '',
            contact_person: '',
            address: '',
        });
        setModalOpen(true);
    };
    const handleOpenEdit = (item: any) => {
        setModalMode('edit');
        setCurrentItem(item);
        setFormData({
            ...item,
            is_active: item.is_active ?? (item.status ? item.status === 'active' : true),
        });
        setModalOpen(true);
    };
    const handleSave = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const method = modalMode === 'add' ? 'POST' : 'PUT';
            const res = await fetch(apiEndpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const result = await res.json();
            if (result.success) {
                setFeedback({
                    type: 'success',
                    message: modalMode === 'add' ? 'Record created successfully.' : 'Record updated successfully.',
                });
                setModalOpen(false);
                loadData();
            }
            else {
                setFeedback({ type: 'error', message: result.error || 'Operation failed.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error during save.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`${apiEndpoint}?id=${deleteTarget.id}`, { method: 'DELETE' });
            const result = await res.json();
            if (result.success) {
                setFeedback({ type: 'success', message: 'Record deleted successfully.' });
                setDeleteTarget(null);
                loadData();
            }
            else {
                setFeedback({ type: 'error', message: result.error || 'Failed to delete record.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error deleting record.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Link href={tenantUrl('/officer/library')} className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              {"← "}{t("Officer Library")}</Link>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">{t("Classification Setup")}</span>
          </div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
            {t("Officer Library Classifications Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Configure book categories, author registries, and publication houses for seamless catalog indexing.")}</p>
        </div>
        <button onClick={handleOpenAdd} className="px-3.5 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition cursor-pointer self-start sm:self-auto shadow-2xs">
          {"+ "}{t("Add")}{' '}{activeTab === 'categories' ? 'Category' : activeTab === 'writers' ? 'Author' : 'Publisher'}
        </button>
      </div>

      <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium space-x-6">
        {[
            { key: 'categories', label: 'Book Categories' },
            { key: 'writers', label: 'Writers & Authors' },
            { key: 'publishers', label: 'Publishers & Presses' },
        ].map((tab: any) => (<button key={tab.key} onClick={() => {
                setActiveTab(tab.key);
                setSearchTerm('');
            }} className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${activeTab === tab.key
                ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
            {tab.label}
          </button>))}
      </div>

      {feedback && (<div className={`p-2.5 rounded text-xs flex items-center justify-between border ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] font-semibold underline ml-2 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"/>
          </div>

          <div className="flex items-center gap-2">
            <button onClick={loadData} className="px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("Name")}</th>
                <th className="px-3 py-2">{activeTab === 'categories' ? 'Code' : activeTab === 'writers' ? 'Designation / Bio' : 'Contact / Location'}</th>
                <th className="px-3 py-2 text-center">{t("Books")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={5} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedData.length === 0 ? (<tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-xs text-slate-400">
                    {t("No records found. Click \"+ Add\" to create your first entry.")}</td>
                </tr>) : (paginatedData.map((item: any) => (<tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{item.name}</div>
                      {item.description && <div className="text-[10px] text-slate-400 truncate max-w-xs">{item.description}</div>}
                    </td>

                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-300">
                      {activeTab === 'categories' ? (<span className="font-mono text-[11px]">{item.code || '—'}</span>) : activeTab === 'writers' ? (<span>{item.country ? `${item.country} • ` : ''}{item.bio || item.email || '—'}</span>) : (<span>{item.contact_person ? `${item.contact_person} • ` : ''}{item.address || item.phone || item.email || '—'}</span>)}
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono font-medium">
                      {item.books_count || 0}
                    </td>

                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${item.status === 'active' || item.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-slate-50 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                        {item.status || (item.is_active ? 'active' : 'inactive')}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      <button onClick={() => handleOpenEdit(item)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                        {t("Edit")}</button>
                      <button onClick={() => setDeleteTarget(item)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Delete")}</button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("entries")}</div>
          <div className="flex items-center gap-1.5 font-mono">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded font-semibold text-slate-900 dark:text-white">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Next")}</button>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="ml-2 text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {modalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {modalMode === 'add' ? 'Add Entry' : 'Edit Entry'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSave} className="space-y-2.5">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Name")}{" *"}</label>
                <input type="text" required value={formData.name || ''} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>

              {activeTab === 'categories' && (<div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Category Code")}</label>
                  <input type="text" value={formData.code || ''} onChange={(e: any) => setFormData({ ...formData, code: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mt-2 mb-0.5">{t("Description")}</label>
                  <textarea rows={2} value={formData.description || ''} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>)}

              {activeTab === 'writers' && (<div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Country")}</label>
                      <input type="text" placeholder={t("e.g. Bangladesh")} value={formData.country || ''} onChange={(e: any) => setFormData({ ...formData, country: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Phone")}</label>
                      <input type="text" placeholder="+880..." value={formData.phone || ''} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Email")}</label>
                    <input type="email" placeholder={t("author@example.com")} value={formData.email || ''} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Biography / Notes")}</label>
                    <textarea rows={2} value={formData.bio || ''} onChange={(e: any) => setFormData({ ...formData, bio: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </div>)}

              {activeTab === 'publishers' && (<div className="space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Contact Person")}</label>
                      <input type="text" placeholder={t("Representative name")} value={formData.contact_person || ''} onChange={(e: any) => setFormData({ ...formData, contact_person: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Phone")}</label>
                      <input type="text" placeholder="+880..." value={formData.phone || ''} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Email")}</label>
                    <input type="email" placeholder={t("contact@publisher.com")} value={formData.email || ''} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Address / City")}</label>
                    <input type="text" placeholder={t("Office address or city")} value={formData.address || ''} onChange={(e: any) => setFormData({ ...formData, address: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </div>)}

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-0.5">{t("Status")}</label>
                <select value={formData.is_active === false ? 'inactive' : 'active'} onChange={(e: any) => setFormData({ ...formData, is_active: e.target.value === 'active' })} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                  <option value="active">{t("Active")}</option>
                  <option value="inactive">{t("Inactive")}</option>
                </select>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">{t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium cursor-pointer">
                  {submitting ? 'Saving...' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-xl space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete Entry?")}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t("Are you sure you want to delete")}{' '}<strong>{deleteTarget.name}</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">{t("Cancel")}</button>
              <button onClick={handleDelete} disabled={submitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
