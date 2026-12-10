'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (<div className="h-32 border border-slate-200 dark:border-slate-800 rounded-md animate-pulse bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center text-xs text-slate-400">
      Loading Editor...
    </div>),
});
export default function CampusDataStaffPage() {
    const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [campusData, setCampusData] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('create');
    const [editingItem, setEditingItem] = useState<any>(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState<any>(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);
    const [formTitle, setFormTitle] = useState<any>('');
    const [formSubtitle, setFormSubtitle] = useState<any>('');
    const [formLocation, setFormLocation] = useState<any>('');
    const [formMapUrl, setFormMapUrl] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formOrderNo, setFormOrderNo] = useState<any>(0);
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [formImageUrl, setFormImageUrl] = useState<any>('');
    const [formImageId, setFormImageId] = useState<any>('');
    const [selectedImageFile, setSelectedImageFile] = useState<any>(null);
    const fileInputRef = useRef<any>(null);
    const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/campus-data'), [getApiEndpoint]);
    const fetchCampusData = useCallback(async (showToast: any = false) => {
        if (!apiEndpoint)
            return;
        try {
            if (showToast)
                setRefreshing(true);
            const res = await axios.get(apiEndpoint);
            if (res.data?.success) {
                setCampusData(res.data.campus_data || []);
                if (showToast)
                    toast.success('Campus data updated.');
            }
            else {
                toast.error(res.data?.error || 'Failed to load campus records.');
            }
        }
        catch (err: any) {
            console.error('Error fetching campus data:', err);
            toast.error(err.response?.data?.error || 'Failed to connect to records server.');
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEndpoint]);
    useEffect(() => {
        let ignore = false;
        if (!ignore) {
            fetchCampusData();
        }
        return () => {
            ignore = true;
        };
    }, [fetchCampusData]);
    const openCreateModal = () => {
        setModalMode('create');
        setEditingItem(null);
        setFormTitle('');
        setFormSubtitle('');
        setFormLocation('');
        setFormMapUrl('');
        setFormDescription('');
        setFormOrderNo(campusData.length > 0 ? campusData.length + 1 : 1);
        setFormIsActive(true);
        setFormImageUrl('');
        setFormImageId('');
        setSelectedImageFile(null);
        if (fileInputRef.current)
            fileInputRef.current.value = '';
        setIsModalOpen(true);
    };
    const openEditModal = (item: any) => {
        setModalMode('edit');
        setEditingItem(item);
        setFormTitle(item.title || '');
        setFormSubtitle(item.subtitle || '');
        setFormLocation(item.location || '');
        setFormMapUrl(item.map_url || '');
        setFormDescription(item.description || '');
        setFormOrderNo(item.order_no ?? 0);
        setFormIsActive(Boolean(item.is_active));
        setFormImageUrl(item.image || '');
        setFormImageId(item.image_id || '');
        setSelectedImageFile(null);
        if (fileInputRef.current)
            fileInputRef.current.value = '';
        setIsModalOpen(true);
    };
    const handleFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (file) {
            if (file.size > 5 * 1024 * 1024) {
                toast.error('Image size must be less than 5MB.');
                return;
            }
            if (formImageUrl && formImageUrl.startsWith('blob:')) {
                URL.revokeObjectURL(formImageUrl);
            }
            setSelectedImageFile(file);
            setFormImageUrl(URL.createObjectURL(file));
        }
    };
    const handleRemoveImage = () => {
        if (formImageUrl && formImageUrl.startsWith('blob:')) {
            URL.revokeObjectURL(formImageUrl);
        }
        setSelectedImageFile(null);
        setFormImageUrl('');
        setFormImageId('');
        if (fileInputRef.current)
            fileInputRef.current.value = '';
    };
    const handleFormSubmit = async (e: any) => {
        e.preventDefault();
        if (!formTitle.trim()) {
            toast.error('Title is required.');
            return;
        }
        if (!String(formDescription || '').replace(/<[^>]+>/g, '').trim()) {
            toast.error('Campus description narrative is required.');
            return;
        }
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('title', formTitle.trim() as any);
            formData.append('subtitle', formSubtitle.trim() as any);
            formData.append('location', formLocation.trim() as any);
            formData.append('map_url', formMapUrl.trim() as any);
            formData.append('description', formDescription as any);
            formData.append('order_no', formOrderNo.toString() as any);
            formData.append('is_active', formIsActive ? 'true' : 'false' as any);
            if (selectedImageFile) {
                formData.append('file', selectedImageFile as any);
            }
            else {
                formData.append('image', formImageUrl as any);
                formData.append('image_id', formImageId as any);
            }
            let res;
            if (modalMode === 'create') {
                res = await axios.post(apiEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            else {
                formData.append('id', editingItem.id.toString() as any);
                res = await axios.put(apiEndpoint, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
            }
            if (res.data?.success) {
                toast.success(modalMode === 'create' ? 'Campus record created.' : 'Campus record updated.');
                setIsModalOpen(false);
                fetchCampusData();
            }
            else {
                toast.error(res.data?.error || 'Operation failed.');
            }
        }
        catch (err: any) {
            console.error('Error saving campus data:', err);
            toast.error(err.response?.data?.error || 'Failed to save record.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleStatus = async (item: any) => {
        try {
            const formData = new FormData();
            formData.append('id', item.id.toString() as any);
            formData.append('title', item.title as any);
            formData.append('subtitle', item.subtitle || '' as any);
            formData.append('location', item.location || '' as any);
            formData.append('map_url', item.map_url || '' as any);
            formData.append('description', item.description || '' as any);
            formData.append('order_no', (item.order_no ?? 0).toString() as any);
            formData.append('is_active', (!item.is_active).toString() as any);
            formData.append('image', item.image || '' as any);
            formData.append('image_id', item.image_id || '' as any);
            const res = await axios.put(apiEndpoint, formData, {
                headers: { 'Content-Type': 'multipart/form-data' },
            });
            if (res.data?.success) {
                toast.success(`Record ${!item.is_active ? 'activated' : 'deactivated'}.`);
                setCampusData((prev: any) => prev.map((c: any) => (c.id === item.id ? { ...c, is_active: !item.is_active } : c)));
            }
            else {
                toast.error(res.data?.error || 'Failed to update status.');
            }
        }
        catch (err: any) {
            console.error('Error toggling status:', err);
            toast.error('Failed to change status.');
        }
    };
    const handleDeleteClick = (item: any) => {
        setItemToDelete(item);
        setDeleteConfirmOpen(true);
    };
    const handleConfirmDelete = async () => {
        if (!itemToDelete)
            return;
        setSubmitting(true);
        try {
            const res = await axios.delete(`${apiEndpoint}?id=${itemToDelete.id}`);
            if (res.data?.success) {
                toast.success('Campus record deleted.');
                setCampusData((prev: any) => prev.filter((c: any) => c.id !== itemToDelete.id));
                setDeleteConfirmOpen(false);
                setItemToDelete(null);
            }
            else {
                toast.error(res.data?.error || 'Failed to delete record.');
            }
        }
        catch (err: any) {
            console.error('Error deleting campus record:', err);
            toast.error(err.response?.data?.error || 'Failed to delete record.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const filteredCampusData = useMemo(() => {
        return campusData.filter((item: any) => {
            if (statusFilter === 'active' && !item.is_active)
                return false;
            if (statusFilter === 'inactive' && item.is_active)
                return false;
            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase();
                const matchesTitle = item.title?.toLowerCase().includes(q);
                const matchesSub = item.subtitle?.toLowerCase().includes(q);
                const matchesLoc = item.location?.toLowerCase().includes(q);
                const matchesDesc = item.description?.toLowerCase().includes(q);
                return matchesTitle || matchesSub || matchesLoc || matchesDesc;
            }
            return true;
        });
    }, [campusData, statusFilter, searchTerm]);
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            Campus Locations & Infrastructure Data
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Manage academic zones, laboratory complexes, geographic directions, and campus facilities.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchCampusData(true)} disabled={refreshing || loading} className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md transition cursor-pointer disabled:opacity-50">
            {refreshing ? 'Refreshing...' : 'Refresh'}
          </button>

          <button type="button" onClick={openCreateModal} className="px-3.5 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-md transition shadow-xs cursor-pointer">
            + New Campus Record
          </button>
        </div>
      </div>

      <div className="w-full grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-md border border-slate-200 dark:border-slate-800 shadow-xs">
        <div className="sm:col-span-8">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder="Search campus records by title, location, or description..." className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
        </div>

        <div className="sm:col-span-4">
          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary">
            <option value="all">Status: All Records</option>
            <option value="active">Status: Active Only</option>
            <option value="inactive">Status: Inactive Only</option>
          </select>
        </div>
      </div>

      {loading ? (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-12 flex items-center justify-center">
          <Loader size="md" />
        </div>) : filteredCampusData.length === 0 ? (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-10 text-center space-y-2">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            No campus records found
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {searchTerm || statusFilter !== 'all'
                ? 'No items match your active search filters.'
                : 'There are currently no campus facility records published.'}
          </p>
          <button type="button" onClick={openCreateModal} className="px-3 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-md transition shadow-xs cursor-pointer mt-2">
            + Create First Record
          </button>
        </div>) : (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
              <thead className="bg-slate-50 dark:bg-slate-800/60 uppercase text-[10px] text-slate-500 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold tracking-wider">
                <tr>
                  <th scope="col" className="px-3 py-2.5 w-12 text-center">
                    #
                  </th>
                  <th scope="col" className="px-3 py-2.5 w-44">
                    Campus Zone &amp; Location
                  </th>
                  <th scope="col" className="px-3 py-2.5">
                    Description &amp; Highlights
                  </th>
                  <th scope="col" className="px-3 py-2.5 w-16 text-center">
                    Photo
                  </th>
                  <th scope="col" className="px-3 py-2.5 w-24 text-center">
                    Status
                  </th>
                  <th scope="col" className="px-3 py-2.5 w-20 text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredCampusData.map((item: any, idx: any) => (<tr key={item.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5 text-center font-mono text-[11px] text-slate-400">
                      {item.order_no ?? idx + 1}
                    </td>

                    <td className="px-3 py-2.5 space-y-0.5">
                      <div className="font-semibold text-slate-900 dark:text-white text-xs">
                        {item.title}
                      </div>
                      {item.subtitle && (<div className="text-[11px] text-primary font-medium">
                          {item.subtitle}
                        </div>)}
                      {item.location && (<div className="text-[10px] text-slate-400">
                          {item.location}
                        </div>)}
                    </td>

                    <td className="px-3 py-2.5 space-y-0.5 max-w-lg">
                      {item.description && (<div className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed" dangerouslySetInnerHTML={{ __html: item.description }}/>)}
                      {item.map_url && (<div className="text-[10px] text-primary">
                          Map: {item.map_url}
                        </div>)}
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      {item.image ? (<a href={item.image} target="_blank" rel="noreferrer" className="inline-block w-8 h-8 rounded border border-slate-200 dark:border-slate-700 overflow-hidden">
                          <img src={item.image} alt="" className="w-full h-full object-cover"/>
                        </a>) : (<span className="text-[10px] text-slate-400">—</span>)}
                    </td>

                    <td className="px-3 py-2.5 text-center">
                      <button type="button" onClick={() => handleToggleStatus(item)} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium transition cursor-pointer ${item.is_active
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`} title="Click to toggle status">
                        {item.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>

                    <td className="px-3 py-2.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button type="button" onClick={() => openEditModal(item)} className="p-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 transition cursor-pointer" title="Edit">
                          <FiEdit2 className="w-3.5 h-3.5"/>
                        </button>
                        <button type="button" onClick={() => handleDeleteClick(item)} className="p-1.5 rounded border border-secondary/30 text-secondary hover:bg-secondary/10 transition cursor-pointer" title="Delete">
                          <FiTrash2 className="w-3.5 h-3.5"/>
                        </button>
                      </div>
                    </td>
                  </tr>))}
              </tbody>
            </table>
          </div>
        </div>)}

      {isModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs overflow-y-auto">
          <div className="relative w-full max-w-2xl bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 shadow-xl overflow-hidden my-8">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {modalMode === 'create' ? 'Create Campus Record' : 'Edit Campus Record'}
              </h2>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                Close ✕
              </button>
            </div>

            <form onSubmit={handleFormSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Campus Zone / Facility Title *
                </label>
                <input type="text" value={formTitle} onChange={(e: any) => setFormTitle(e.target.value)} required placeholder="e.g. Main Academic Campus" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Subtitle / Sector
                  </label>
                  <input type="text" value={formSubtitle} onChange={(e: any) => setFormSubtitle(e.target.value)} placeholder="e.g. North Wing Sector A" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Geographic Location / Block
                  </label>
                  <input type="text" value={formLocation} onChange={(e: any) => setFormLocation(e.target.value)} placeholder="e.g. Dhaka Road, Campus Zone 1" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Map Preview URL / Embed Link
                  </label>
                  <input type="url" value={formMapUrl} onChange={(e: any) => setFormMapUrl(e.target.value)} placeholder="https://maps.google.com/..." className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Display Order No
                  </label>
                  <input type="number" value={formOrderNo} onChange={(e: any) => setFormOrderNo(e.target.value)} min="0" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary font-mono"/>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Campus Photo (Optional)
                </label>

                {formImageUrl ? (<div className="flex items-center gap-3 p-2.5 bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-md">
                    <div className="w-12 h-10 rounded overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shrink-0">
                      <img src={formImageUrl} alt="Preview" className="w-full h-full object-cover"/>
                    </div>
                    <div className="flex-1 min-w-0">
                      <span className="text-xs text-slate-800 dark:text-slate-200 truncate block">
                        {selectedImageFile ? selectedImageFile.name : 'Attached Image'}
                      </span>
                    </div>
                    <button type="button" onClick={handleRemoveImage} className="px-2 py-1 text-xs text-secondary hover:bg-secondary/10 rounded border border-secondary/30 cursor-pointer">
                      Remove
                    </button>
                  </div>) : (<div className="flex items-center gap-2">
                    <button type="button" onClick={() => fileInputRef.current?.click()} className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 rounded-md cursor-pointer">
                      Choose Photo File...
                    </button>
                    <span className="text-[11px] text-slate-400">JPG, PNG, WebP up to 5MB</span>
                  </div>)}

                <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" className="hidden"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Campus Facility Narrative (Rich Text Editor) *
                </label>
                <div className="border border-slate-200 dark:border-slate-700 rounded-md overflow-hidden bg-white dark:bg-slate-900">
                  <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="120px"/>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="campusIsActive" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-primary focus:ring-primary/20 cursor-pointer"/>
                <label htmlFor="campusIsActive" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                  Publicly Active (Show on Campus page)
                </label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} disabled={submitting} className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md transition cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 text-xs font-medium text-white bg-primary hover:bg-primary-dark rounded-md transition shadow-xs cursor-pointer disabled:opacity-50">
                  {submitting
                ? 'Saving...'
                : modalMode === 'create'
                    ? 'Create Record'
                    : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteConfirmOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 rounded-md border border-slate-200 dark:border-slate-800 p-5 shadow-xl space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              Delete Campus Record
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to permanently delete{' '}
              <strong className="font-semibold text-slate-800 dark:text-slate-200">
                &ldquo;{itemToDelete?.title}&rdquo;
              </strong>
              ? This action cannot be reversed.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setDeleteConfirmOpen(false)} disabled={submitting} className="px-3 py-1.5 text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 rounded-md transition cursor-pointer">
                Cancel
              </button>
              <button type="button" onClick={handleConfirmDelete} disabled={submitting} className="px-3.5 py-1.5 text-xs font-medium text-white bg-secondary hover:bg-secondary-dark rounded-md transition shadow-xs cursor-pointer disabled:opacity-50">
                {submitting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
