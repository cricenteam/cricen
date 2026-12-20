'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
export default function LibrarySetupWorkstation({ initialTab = 'categories', isOfficer = false }: any) {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const libPrefix = isOfficer ? 'officer/library' : 'staff-panel/library';
    const [activeTab, setActiveTab] = useState<any>(initialTab);
    const [items, setItems] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('add');
    const [currentItem, setCurrentItem] = useState<any>(null);
    const [formData, setFormData] = useState<any>({});
    const [submitting, setSubmitting] = useState<any>(false);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const endpointMap = {
        categories: '/api/library/categories',
        writers: '/api/library/writers',
        publishers: '/api/library/publishers',
    };
    const getApiUrl = useCallback(() => {
        return getApiEndpoint(`${libPrefix}/${activeTab}?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
    }, [getApiEndpoint, libPrefix, activeTab, searchTerm, statusFilter]);
    const loadData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(getApiUrl());
            const data = await res.json();
            if (data.success) {
                setItems(data[activeTab] || []);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while fetching library records.' });
        }
        finally {
            setLoading(false);
        }
    }, [activeTab, getApiUrl]);
    useEffect(() => {
        loadData();
    }, [loadData]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, activeTab, pageSize]);
    const totalItems = items.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedItems = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return items.slice(start, start + pageSize);
    }, [items, currentPage, pageSize]);
    const handleOpenAdd = () => {
        setModalMode('add');
        setCurrentItem(null);
        if (activeTab === 'categories') {
            setFormData({ name: '', code: '', description: '', is_active: true });
        }
        else if (activeTab === 'writers') {
            setFormData({ name: '', email: '', phone: '', bio: '', country: '', is_active: true });
        }
        else if (activeTab === 'publishers') {
            setFormData({ name: '', contact_person: '', email: '', phone: '', address: '', is_active: true });
        }
        setModalOpen(true);
    };
    const handleOpenEdit = (item: any) => {
        setModalMode('edit');
        setCurrentItem(item);
        setFormData({ ...item });
        setModalOpen(true);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        const method = modalMode === 'add' ? 'POST' : 'PUT';
        const url = getApiEndpoint(`${libPrefix}/${activeTab}`);
        try {
            const res = await fetch(url, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `${activeTab.slice(0, -1)} ${modalMode === 'add' ? 'created' : 'updated'} successfully.`
                });
                setModalOpen(false);
                loadData();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save record.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred while saving.' });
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
            const res = await fetch(getApiEndpoint(`${libPrefix}/${activeTab}?id=${deleteTarget.id}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Record deleted successfully.' });
                setDeleteTarget(null);
                loadData();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete record.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred during deletion.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="flex border-b border-slate-200 dark:border-slate-800 text-xs font-medium space-x-4">
        {[
            { key: 'categories', label: 'Categories' },
            { key: 'writers', label: 'Writers / Authors' },
            { key: 'publishers', label: 'Publishers' },
        ].map((tab: any) => (<button key={tab.key} onClick={() => {
                setActiveTab(tab.key);
                setSearchTerm('');
                setStatusFilter('all');
            }} className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${activeTab === tab.key
                ? 'border-slate-900 text-slate-900 dark:border-white dark:text-white font-semibold'
                : 'border-transparent text-slate-500 hover:text-slate-700 dark:hover:text-slate-300'}`}>
            {tab.label}
          </button>))}
      </div>

      {feedback && (<div className={`p-3 rounded text-xs border flex items-center justify-between ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] uppercase font-mono font-bold hover:underline cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>

            <button onClick={handleOpenAdd} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors cursor-pointer">
              {"+ "}{t("Add")}{' '}{activeTab === 'categories' ? 'Category' : activeTab === 'writers' ? 'Writer' : 'Publisher'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">{t("Name")}</th>
                {activeTab === 'categories' && <th className="px-3 py-2.5">{t("Code")}</th>}
                {activeTab === 'writers' && <th className="px-3 py-2.5">{t("Country / Contact")}</th>}
                {activeTab === 'publishers' && <th className="px-3 py-2.5">{t("Contact Person / Email")}</th>}
                <th className="px-3 py-2.5">{t("Catalogued Books")}</th>
                <th className="px-3 py-2.5">{t("Status")}</th>
                <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={6} className="text-center py-12">
                    <div className="flex justify-center items-center py-2">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : items.length === 0 ? (<tr>
                  <td colSpan={6} className="text-center py-8 text-slate-400">
                    {t("No")}{' '}{activeTab} found. Click &quot;+ Add&quot; to create one.
                  </td>
                </tr>) : (paginatedItems.map((row: any) => (<tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5 font-medium text-slate-900 dark:text-white">
                      <div>{row.name}</div>
                      {row.description && (<div className="text-[10px] text-slate-400 line-clamp-1">{row.description}</div>)}
                      {row.bio && (<div className="text-[10px] text-slate-400 line-clamp-1">{row.bio}</div>)}
                    </td>

                    {activeTab === 'categories' && (<td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {row.code || '—'}
                      </td>)}

                    {activeTab === 'writers' && (<td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                        <div>{row.country || 'International'}</div>
                        {(row.email || row.phone) && (<div className="text-[10px] font-mono text-slate-400">
                            {row.email} {row.phone ? `(${row.phone})` : ''}
                          </div>)}
                      </td>)}

                    {activeTab === 'publishers' && (<td className="px-3 py-2.5 text-slate-600 dark:text-slate-400">
                        <div>{row.contact_person || '—'}</div>
                        {(row.email || row.phone) && (<div className="text-[10px] font-mono text-slate-400">
                            {row.email} {row.phone ? `(${row.phone})` : ''}
                          </div>)}
                      </td>)}

                    <td className="px-3 py-2.5 font-mono text-slate-700 dark:text-slate-300">
                      {row.books_count || 0}
                    </td>

                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${row.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700'}`}>
                        {row.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right space-x-1.5">
                      <button onClick={() => handleOpenEdit(row)} className="px-2 py-0.5 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
                        {t("Edit")}</button>
                      <button onClick={() => setDeleteTarget(row)} className="px-2 py-0.5 rounded text-[11px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Delete")}</button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 text-xs text-slate-500">
          <div>
            {t("Showing")}{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> {t("to")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{Math.min(currentPage * pageSize, totalItems)}</span> {t("of")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems}</span> {activeTab}
          </div>

          <div className="flex items-center gap-2">
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-slate-800 dark:text-slate-200">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>

            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage <= 1} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {t("Previous")}</button>
            <span className="px-2 font-medium text-slate-700 dark:text-slate-300">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {modalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-md w-full p-4 shadow-lg space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {modalMode === 'add' ? 'Create' : 'Update'}{' '}
                {activeTab === 'categories' ? 'Category' : activeTab === 'writers' ? 'Writer' : 'Publisher'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Name")}{" *"}</label>
                <input type="text" required value={formData.name || ''} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>

              {activeTab === 'categories' && (<>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Category Code")}</label>
                    <input type="text" value={formData.code || ''} onChange={(e: any) => setFormData({ ...formData, code: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Description")}</label>
                    <textarea rows={2} value={formData.description || ''} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </>)}

              {activeTab === 'writers' && (<>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {t("Country")}</label>
                      <input type="text" value={formData.country || ''} onChange={(e: any) => setFormData({ ...formData, country: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {t("Phone")}</label>
                      <input type="text" value={formData.phone || ''} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Email")}</label>
                    <input type="email" value={formData.email || ''} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Biography / Notes")}</label>
                    <textarea rows={2} value={formData.bio || ''} onChange={(e: any) => setFormData({ ...formData, bio: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </>)}

              {activeTab === 'publishers' && (<>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {t("Contact Person")}</label>
                      <input type="text" value={formData.contact_person || ''} onChange={(e: any) => setFormData({ ...formData, contact_person: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                        {t("Phone")}</label>
                      <input type="text" value={formData.phone || ''} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Email")}</label>
                    <input type="email" value={formData.email || ''} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                      {t("Address / Distribution Office")}</label>
                    <textarea rows={2} value={formData.address || ''} onChange={(e: any) => setFormData({ ...formData, address: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                  </div>
                </>)}

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="modal_is_active" checked={formData.is_active !== false} onChange={(e: any) => setFormData({ ...formData, is_active: e.target.checked })} className="rounded border-slate-300 text-slate-900"/>
                <label htmlFor="modal_is_active" className="text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  {t("Active in Catalogue")}</label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer disabled:opacity-50 min-w-[90px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Save Record')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-lg space-y-3">
            <h3 className="text-sm font-semibold text-primary dark:text-primary-light">
              {t("Confirm Deletion")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t("Are you sure you want to delete")}{' '}<strong>{deleteTarget.name}</strong>{t("? This action cannot be undone.")}</p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={submitting} onClick={handleDelete} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 min-w-[65px] flex items-center justify-center">
                {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Delete')}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
