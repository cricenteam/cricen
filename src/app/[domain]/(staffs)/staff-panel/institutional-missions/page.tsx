'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiTarget, FiPlus, FiEdit2, FiTrash2, FiX, FiSearch, FiRefreshCw, FiAlertCircle, FiHash } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="h-36 border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center text-xs text-slate-400">
      Loading Rich Text Editor...
    </div>),
});
export default function InstitutionalMissionsPage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [missions, setMissions] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('create');
    const [editingMission, setEditingMission] = useState<any>(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<any>(false);
    const [missionToDelete, setMissionToDelete] = useState<any>(null);
    const [formTitle, setFormTitle] = useState<any>('');
    const [formIcon, setFormIcon] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formOrderNo, setFormOrderNo] = useState<any>(0);
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/missions'), [getApiEndpoint]);
    const fetchMissions = useCallback(async (silent: any = false) => {
        if (!silent)
            setLoading(true);
        else
            setRefreshing(true);
        try {
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setMissions(res.data.missions || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching missions:', err);
            toast.error(err.response?.data?.error || 'Failed to load missions.');
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEndpoint]);
    useEffect(() => {
        let ignore = false;
        const load = async () => {
            setLoading(true);
            try {
                const res = await axios.get(apiEndpoint);
                if (!ignore && res.data?.success) {
                    setMissions(res.data.missions || []);
                }
            }
            catch (err: any) {
                if (!ignore) {
                    console.error('Error loading missions:', err);
                    toast.error(err.response?.data?.error || 'Failed to load missions.');
                }
            }
            finally {
                if (!ignore)
                    setLoading(false);
            }
        };
        load();
        return () => {
            ignore = true;
        };
    }, [apiEndpoint]);
    const openCreateModal = () => {
        setModalMode('create');
        setEditingMission(null);
        setFormTitle('');
        setFormIcon('');
        setFormDescription('');
        setFormOrderNo(missions.length > 0 ? missions.length + 1 : 1);
        setFormIsActive(true);
        setIsModalOpen(true);
    };
    const openEditModal = (item: any) => {
        setModalMode('edit');
        setEditingMission(item);
        setFormTitle(item.title || '');
        setFormIcon(item.icon || '');
        setFormDescription(item.description || '');
        setFormOrderNo(item.order_no ?? 0);
        setFormIsActive(Boolean(item.is_active));
        setIsModalOpen(true);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formTitle.trim()) {
            toast.error('Mission title is required.');
            return;
        }
        if (!String(formDescription || '').replace(/<[^>]+>/g, '').trim()) {
            toast.error('Mission description is required.');
            return;
        }
        setSubmitting(true);
        try {
            const payload: any = {
                title: formTitle.trim(),
                icon: formIcon.trim() || null,
                description: formDescription,
                order_no: parseInt(formOrderNo, 10) || 0,
                is_active: Boolean(formIsActive),
            };
            let res;
            if (modalMode === 'create') {
                res = await axios.post(apiEndpoint, payload);
            }
            else {
                payload.id = editingMission.id;
                res = await axios.put(apiEndpoint, payload);
            }
            if (res.data?.success) {
                toast.success(modalMode === 'create'
                    ? 'Mission created successfully!'
                    : 'Mission updated successfully!');
                setIsModalOpen(false);
                fetchMissions(true);
            }
            else {
                toast.error(res.data?.error || 'Failed to save mission.');
            }
        }
        catch (err: any) {
            console.error('Error saving mission:', err);
            toast.error(err.response?.data?.error || 'An error occurred while saving.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleStatus = async (item: any) => {
        try {
            const res = await axios.put(apiEndpoint, {
                id: item.id,
                is_active: !item.is_active,
            });
            if (res.data?.success) {
                toast.success(`Marked as ${!item.is_active ? 'Active' : 'Inactive'}`);
                fetchMissions(true);
            }
            else {
                toast.error(res.data?.error || 'Failed to update status.');
            }
        }
        catch (err: any) {
            console.error('Error updating status:', err);
            toast.error(err.response?.data?.error || 'Could not update status.');
        }
    };
    const handleConfirmDelete = async () => {
        if (!missionToDelete)
            return;
        setSubmitting(true);
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${missionToDelete.id}`);
            if (res.data?.success) {
                toast.success(res.data.message || 'Mission deleted successfully.');
                setDeleteConfirmOpen(false);
                setMissionToDelete(null);
                fetchMissions(true);
            }
            else {
                toast.error(res.data?.error || 'Failed to delete mission.');
            }
        }
        catch (err: any) {
            console.error('Error deleting mission:', err);
            toast.error(err.response?.data?.error || 'Could not delete mission.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const filteredMissions = useMemo(() => {
        return missions.filter((item: any) => {
            if (statusFilter === 'active' && !item.is_active)
                return false;
            if (statusFilter === 'inactive' && item.is_active)
                return false;
            if (searchTerm.trim()) {
                const query = searchTerm.toLowerCase();
                const titleMatch = item.title?.toLowerCase().includes(query);
                const descMatch = item.description?.toLowerCase().includes(query);
                return titleMatch || descMatch;
            }
            return true;
        });
    }, [missions, statusFilter, searchTerm]);
    return (<div className="w-full space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
          <div>
            <div className="flex items-center gap-2">

              <span className="text-xs text-slate-400 font-mono">
                {website?.domain || 'Portal'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">
              {t("Institutional Missions & Commitments")}</h1>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
              {t("Publish educational goals and strategic institutional mission statements. Format descriptions with the Tiptap rich text editor.")}</p>
          </div>

          <div className="flex items-center gap-2.5">
            <button type="button" onClick={() => fetchMissions(true)} disabled={refreshing || loading} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition shadow-xs cursor-pointer disabled:opacity-50" title={t("Refresh Records")}>
              <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`}/>
              <span className="hidden sm:inline">{t("Refresh")}</span>
            </button>

            <button type="button" onClick={openCreateModal} className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg transition shadow-xs cursor-pointer active:scale-[0.98]">
              <FiPlus className="w-4 h-4"/>
              <span>{t("New Mission")}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
          <div className="sm:col-span-8 relative">
            <FiSearch className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4"/>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search mission statements...")} className="w-full pl-9 pr-4 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"/>
            {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
                {t("Clear")}</button>)}
          </div>

          <div className="sm:col-span-4 flex items-center gap-3">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition">
              <option value="all">{t("Status: All Records")}</option>
              <option value="active">{t("Status: Active Only")}</option>
              <option value="inactive">{t("Status: Inactive Only")}</option>
            </select>
          </div>
        </div>

        {loading ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 flex items-center justify-center">
            <Loader size="md" />
          </div>) : filteredMissions.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-slate-400">
              <FiAlertCircle className="w-6 h-6"/>
            </div>
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              {t("No missions found")}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {searchTerm || statusFilter !== 'all'
                ? 'No items match your active search filters.'
                : 'There are currently no institutional missions published. Click "New Mission" to create your first entry.'}
            </p>
            <button type="button" onClick={openCreateModal} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-md transition shadow-xs cursor-pointer">
              <FiPlus className="w-3.5 h-3.5"/>
              <span>{t("Create First Mission")}</span>
            </button>
          </div>) : (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-100/70 dark:bg-slate-800/60 uppercase text-[10px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold tracking-wider">
                  <tr>
                    <th scope="col" className="px-4 py-3.5 w-12 text-center">
                      #
                    </th>
                    <th scope="col" className="px-4 py-3.5">
                      {t("Mission Title & Description")}</th>
                    <th scope="col" className="px-4 py-3.5 w-24 text-center">
                      {t("Order")}</th>
                    <th scope="col" className="px-4 py-3.5 w-24 text-center">
                      {t("Status")}</th>
                    <th scope="col" className="px-4 py-3.5 w-28 text-right">
                      {t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredMissions.map((item: any, idx: any) => (<tr key={item.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-4 py-3.5 text-center font-mono text-[11px] text-slate-400">
                        {item.order_no ?? idx + 1}
                      </td>

                      <td className="px-4 py-3.5 space-y-1 max-w-lg">
                        <div className="font-semibold text-slate-900 dark:text-white text-xs">
                          {item.title}
                        </div>
                        {item.description && (<div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed prose prose-xs dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: item.description }}/>)}
                      </td>

                      <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-500">
                        {item.order_no ?? 0}
                      </td>

                      <td className="px-4 py-3.5 text-center">
                        <button type="button" onClick={() => handleToggleStatus(item)} className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition cursor-pointer ${item.is_active
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-200'}`} title={t("Click to toggle Active status")}>
                          <span className={`w-1.5 h-1.5 rounded-full ${item.is_active ? 'bg-primary' : 'bg-slate-400'}`}/>
                          <span>{item.is_active ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>

                      <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        <button type="button" onClick={() => openEditModal(item)} className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:text-primary dark:hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Edit")}>
                          <FiEdit2 className="w-3.5 h-3.5"/>
                        </button>

                        <button type="button" onClick={() => {
                    setMissionToDelete(item);
                    setDeleteConfirmOpen(true);
                }} className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:text-secondary hover:bg-secondary/10 transition cursor-pointer" title={t("Delete")}>
                          <FiTrash2 className="w-3.5 h-3.5"/>
                        </button>
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>
          </div>)}

        {isModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl my-6">
              <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                <div className="flex items-center gap-2">
                  <span className="p-2 rounded-lg bg-primary/10 text-primary">
                    <FiTarget className="w-4 h-4"/>
                  </span>
                  <div>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                      {modalMode === 'create' ? 'Create New Mission' : 'Edit Mission'}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {t("Formulate institutional missions and pedagogical objectives via Tiptap.")}</p>
                  </div>
                </div>

                <button type="button" onClick={() => setIsModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                  <FiX className="w-5 h-5"/>
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Mission Title")}{' '}<span className="text-secondary">*</span>
                  </label>
                  <input type="text" value={formTitle} onChange={(e: any) => setFormTitle(e.target.value)} required placeholder="e.g. Empowering Future Scholars" className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition font-medium"/>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      Icon Key (Optional)
                    </label>
                    <input type="text" value={formIcon} onChange={(e: any) => setFormIcon(e.target.value)} placeholder="e.g. target, award, book" className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"/>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Display Order Number")}</label>
                    <div className="relative">
                      <FiHash className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5"/>
                      <input type="number" value={formOrderNo} onChange={(e: any) => setFormOrderNo(e.target.value)} min="0" className="w-full pl-8 pr-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition font-mono"/>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Description & Content (Tiptap Rich Text Editor){' '}
                      <span className="text-secondary">*</span>
                    </label>
                    <span className="text-[10px] text-slate-400">
                      {t("Supports headings, bold, italic, lists, and links")}</span>
                  </div>

                  <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900 focus-within:ring-2 focus-within:ring-primary/20 focus-within:border-primary transition">
                    <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="180px"/>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input type="checkbox" id="missionIsActive" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-primary focus:ring-primary/20 cursor-pointer"/>
                  <label htmlFor="missionIsActive" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                    Publicly Active (Display on institutional about pages)
                  </label>
                </div>

                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                  <button type="button" onClick={() => setIsModalOpen(false)} disabled={submitting} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer">
                    {t("Cancel")}</button>

                  <button type="submit" disabled={submitting} className="inline-flex items-center justify-center min-w-[120px] px-5 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg transition shadow-xs cursor-pointer disabled:opacity-50">
                    {submitting ? <Loader size="sm" variant="white" /> : (<span>{modalMode === 'create' ? 'Publish Mission' : 'Save Changes'}</span>)}
                  </button>
                </div>
              </form>
            </div>
          </div>)}

        {deleteConfirmOpen && missionToDelete && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
              <div className="w-12 h-12 rounded-full bg-secondary/10 text-secondary flex items-center justify-center">
                <FiTrash2 className="w-6 h-6"/>
              </div>

              <div className="space-y-1">
                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                  {t("Delete Mission?")}</h3>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  {t("Are you sure you want to permanently delete")}{' '}
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    &quot;{missionToDelete.title}&quot;
                  </span>
                  {t("? This action cannot be reversed.")}</p>
              </div>

              <div className="flex items-center justify-end gap-3 pt-2">
                <button type="button" onClick={() => {
                setDeleteConfirmOpen(false);
                setMissionToDelete(null);
            }} disabled={submitting} className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer">
                  {t("Cancel")}</button>

                <button type="button" onClick={handleConfirmDelete} disabled={submitting} className="inline-flex items-center justify-center min-w-[120px] px-4 py-2 text-xs font-semibold text-white bg-secondary hover:bg-secondary-dark rounded-lg transition shadow-xs cursor-pointer disabled:opacity-50">
                  {submitting ? <Loader size="sm" variant="white" /> : (<span>{t("Confirm Delete")}</span>)}
                </button>
              </div>
            </div>
          </div>)}
      </div>);
}
