'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback, useRef } from 'react';
import dynamic from 'next/dynamic';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';

const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
    ssr: false,
    loading: () => (
        <div className="h-36 border border-slate-200 dark:border-slate-800 rounded-lg animate-pulse bg-slate-50 dark:bg-slate-800/50 flex items-center justify-center text-xs text-slate-400">
            Loading Rich Text Editor...
        </div>
    ),
});

const FACILITY_TYPES = [
    'Campus Facility',
    'Academic Lab',
    'Digital Library',
    'Residential Hostel',
    'Classroom & Studio',
    'Sports & Fitness',
    'Auditorium & Events',
    'Healthcare & Clinic',
    'Dining & Cafeteria',
    'Transportation',
    'Administrative Wing',
    'Other Facility',
];

const TAB_CONFIG: Record<string, { label: string; singular: string; hasImage: boolean }> = {
    about: { label: 'About Sections', singular: 'About Section', hasImage: true },
    missions: { label: 'Missions', singular: 'Mission', hasImage: false },
    visions: { label: 'Visions', singular: 'Vision', hasImage: false },
    milestones: { label: 'Milestones', singular: 'Milestone', hasImage: true },
    histories: { label: 'Histories', singular: 'History Record', hasImage: true },
    infrastructure: { label: 'Infrastructure', singular: 'Infrastructure Facility', hasImage: true },
    campus_data: { label: 'Campus Data', singular: 'Campus Location', hasImage: true },
    facilities: { label: 'Facilities', singular: 'Facility', hasImage: true },
    board_members: { label: 'Board Members', singular: 'Board Member', hasImage: true },
};

const TAB_ORDER = [
    'about',
    'missions',
    'visions',
    'milestones',
    'histories',
    'infrastructure',
    'campus_data',
    'facilities',
    'board_members',
];

function hasRichText(html: string): boolean {
    return Boolean(String(html || '').replace(/<[^>]+>/g, '').trim());
}

export default function InstitutionalWorkstation({ initialTab = 'missions' }: any) {
    const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [activeTab, setActiveTab] = useState<string>(TAB_CONFIG[initialTab] ? initialTab : 'missions');
    const [recordsByTab, setRecordsByTab] = useState<Record<string, any[]>>({
        about: [],
        missions: [],
        visions: [],
        milestones: [],
        histories: [],
        infrastructure: [],
        campus_data: [],
        facilities: [],
        board_members: [],
    });
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [selectedImageFile, setSelectedImageFile] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [facilityTypeFilter, setFacilityTypeFilter] = useState('all');
    const [isModalOpen, setIsModalOpen] = useState(false);
    const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
    const [editingItem, setEditingItem] = useState<any>(null);
    const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
    const [itemToDelete, setItemToDelete] = useState<any>(null);

    const [formTitle, setFormTitle] = useState('');
    const [formName, setFormName] = useState('');
    const [formDesignation, setFormDesignation] = useState('');
    const [formSubtitle, setFormSubtitle] = useState('');
    const [formYear, setFormYear] = useState('');
    const [formDate, setFormDate] = useState('');
    const [formInfor, setFormInfor] = useState('');
    const [formLocation, setFormLocation] = useState('');
    const [formMapUrl, setFormMapUrl] = useState('');
    const [formIcon, setFormIcon] = useState('');
    const [formFacilityType, setFormFacilityType] = useState('Campus Facility');
    const [formDescription, setFormDescription] = useState('');
    const [formOrderNo, setFormOrderNo] = useState<any>(0);
    const [formIsActive, setFormIsActive] = useState(true);
    const [formImageUrl, setFormImageUrl] = useState('');
    const [formImageId, setFormImageId] = useState('');
    const fileInputRef = useRef<any>(null);

    const endpoints: Record<string, { url: string; key: string }> = useMemo(() => {
        return {
            about: { url: getApiEndpoint('staff/panel/about'), key: 'abouts' },
            missions: { url: getApiEndpoint('staff/panel/missions'), key: 'missions' },
            visions: { url: getApiEndpoint('staff/panel/visions'), key: 'visions' },
            milestones: { url: getApiEndpoint('staff/panel/milestones'), key: 'milestones' },
            histories: { url: getApiEndpoint('staff/panel/histories'), key: 'histories' },
            infrastructure: { url: getApiEndpoint('staff/panel/infrastructure'), key: 'infrastructure' },
            campus_data: { url: getApiEndpoint('staff/panel/campus-data'), key: 'campus_data' },
            facilities: { url: getApiEndpoint('staff/panel/facilities'), key: 'facilities' },
            board_members: { url: getApiEndpoint('staff/panel/board-members'), key: 'board_members' },
        };
    }, [getApiEndpoint]);

    const fetchTab = useCallback(
        async (tabKey: string, silent = false) => {
            const ep = endpoints[tabKey];
            if (!ep) return;
            if (!silent) setLoading(true);
            else setRefreshing(true);
            try {
                const res = await axios.get(ep.url);
                if (res.data?.success) {
                    setRecordsByTab((prev) => ({ ...prev, [tabKey]: res.data[ep.key] || [] }));
                }
            } catch (err: any) {
                console.error(`Error fetching ${tabKey}:`, err);
                toast.error(err.response?.data?.error || 'Failed to load records.');
            } finally {
                setLoading(false);
                setRefreshing(false);
            }
        },
        [endpoints]
    );

    useEffect(() => {
        fetchTab(activeTab, false);
    }, [activeTab, fetchTab]);

    const revokeBlobIfNeeded = (url: string) => {
        if (url && url.startsWith('blob:')) {
            URL.revokeObjectURL(url);
        }
    };

    const closeModal = () => {
        revokeBlobIfNeeded(formImageUrl);
        setSelectedImageFile(null);
        setIsModalOpen(false);
    };

    const openCreateModal = () => {
        revokeBlobIfNeeded(formImageUrl);
        setModalMode('create');
        setEditingItem(null);
        setSelectedImageFile(null);
        setFormTitle('');
        setFormName('');
        setFormDesignation('');
        setFormSubtitle('');
        setFormYear(new Date().getFullYear().toString());
        setFormDate('');
        setFormInfor('');
        setFormLocation('');
        setFormMapUrl('');
        setFormIcon('');
        setFormFacilityType('Campus Facility');
        setFormDescription('');
        setFormOrderNo((recordsByTab[activeTab]?.length || 0) + 1);
        setFormIsActive(true);
        setFormImageUrl('');
        setFormImageId('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        revokeBlobIfNeeded(formImageUrl);
        setModalMode('edit');
        setEditingItem(item);
        setSelectedImageFile(null);
        setFormTitle(item.title || '');
        setFormName(item.name || '');
        setFormDesignation(item.designation || '');
        setFormSubtitle(item.subtitle || '');
        setFormYear(item.year || '');
        setFormDate(item.date ? String(item.date).slice(0, 10) : '');
        setFormInfor(item.infor || '');
        setFormLocation(item.location || '');
        setFormMapUrl(item.map_url || '');
        setFormIcon(item.icon || '');
        setFormFacilityType(item.facility_type || 'Campus Facility');
        setFormDescription(item.bio || item.description || '');
        setFormOrderNo(item.order_no ?? 0);
        setFormIsActive(Boolean(item.is_active));
        setFormImageUrl(item.image || '');
        setFormImageId(item.image_id || '');
        if (fileInputRef.current) fileInputRef.current.value = '';
        setIsModalOpen(true);
    };

    const handleImageFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (!file.type.startsWith('image/')) {
            toast.error('Please choose a valid image file (PNG, JPG, WEBP).');
            return;
        }
        if (file.size > 10 * 1024 * 1024) {
            toast.error('Image exceeds 10MB limit.');
            return;
        }
        revokeBlobIfNeeded(formImageUrl);
        setSelectedImageFile(file);
        setFormImageUrl(URL.createObjectURL(file));
        toast.success('Photo selected! Save to apply changes.');
        if (fileInputRef.current) fileInputRef.current.value = '';
    };

    const handleRemoveImage = () => {
        revokeBlobIfNeeded(formImageUrl);
        setSelectedImageFile(null);
        setFormImageUrl('');
        setFormImageId('');
        if (fileInputRef.current) fileInputRef.current.value = '';
        toast.success('Image unlinked.');
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (activeTab === 'board_members') {
            if (!formName.trim()) {
                toast.error('Member name is required.');
                return;
            }
            if (!formDesignation.trim()) {
                toast.error('Designation is required.');
                return;
            }
        } else {
            if (!formTitle.trim()) {
                toast.error('Title is required.');
                return;
            }
            if (!hasRichText(formDescription)) {
                toast.error('Description content is required.');
                return;
            }
        }

        setSubmitting(true);
        try {
            const targetUrl = endpoints[activeTab].url;
            const method = modalMode === 'create' ? 'post' : 'put';
            const usesMultipart = TAB_CONFIG[activeTab].hasImage;
            let requestData: any;

            if (usesMultipart) {
                const formData = new FormData();
                formData.append('order_no', String(parseInt(formOrderNo, 10) || 0));
                formData.append('is_active', String(Boolean(formIsActive)));
                if (modalMode === 'edit' && editingItem?.id) {
                    formData.append('id', String(editingItem.id));
                }

                if (activeTab === 'board_members') {
                    formData.append('name', formName.trim());
                    formData.append('title', formTitle.trim());
                    formData.append('designation', formDesignation.trim());
                    formData.append('bio', formDescription);
                } else {
                    formData.append('title', formTitle.trim());
                    formData.append('description', formDescription);
                    if (activeTab === 'about') {
                        formData.append('subtitle', formSubtitle.trim());
                    } else if (activeTab === 'milestones') {
                        formData.append('year', formYear.trim() || new Date().getFullYear().toString());
                    } else if (activeTab === 'histories') {
                        formData.append('year', formYear.trim());
                        formData.append('date', formDate.trim());
                        formData.append('infor', formInfor.trim());
                    } else if (activeTab === 'infrastructure') {
                        formData.append('subtitle', formSubtitle.trim());
                        formData.append('facility_type', formFacilityType.trim());
                    } else if (activeTab === 'campus_data') {
                        formData.append('subtitle', formSubtitle.trim());
                        formData.append('location', formLocation.trim());
                        formData.append('map_url', formMapUrl.trim());
                    } else if (activeTab === 'facilities') {
                        formData.append('facility_type', formFacilityType.trim());
                        formData.append('icon', formIcon.trim());
                    }
                }

                if (selectedImageFile) {
                    formData.append('file', selectedImageFile);
                } else {
                    formData.append('image', formImageUrl.startsWith('blob:') ? '' : formImageUrl);
                    formData.append('image_id', formImageId || '');
                }
                requestData = formData;
            } else {
                const payload: any = {
                    order_no: parseInt(formOrderNo, 10) || 0,
                    is_active: Boolean(formIsActive),
                    title: formTitle.trim(),
                    icon: formIcon.trim() || null,
                    description: formDescription,
                };
                if (modalMode === 'edit' && editingItem?.id) {
                    payload.id = editingItem.id;
                }
                requestData = payload;
            }

            const res = await (axios as any)[method](targetUrl, requestData);
            if (res.data?.success) {
                toast.success(modalMode === 'create' ? 'Item created successfully!' : 'Item updated successfully!');
                closeModal();
                fetchTab(activeTab, true);
            } else {
                toast.error(res.data?.error || 'Failed to save item.');
            }
        } catch (err: any) {
            console.error('Error saving item:', err);
            toast.error(err.response?.data?.error || 'An error occurred while saving.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggleStatus = async (item: any) => {
        try {
            const targetUrl = endpoints[activeTab].url;
            const res = await axios.put(targetUrl, {
                id: item.id,
                is_active: !item.is_active,
            });
            if (res.data?.success) {
                toast.success(`Marked as ${!item.is_active ? 'Active' : 'Inactive'}`);
                fetchTab(activeTab, true);
            } else {
                toast.error(res.data?.error || 'Failed to update status.');
            }
        } catch (err: any) {
            console.error('Error updating status:', err);
            toast.error(err.response?.data?.error || 'Could not update status.');
        }
    };

    const handleConfirmDelete = async () => {
        if (!itemToDelete) return;
        setSubmitting(true);
        try {
            const targetUrl = `${endpoints[activeTab].url}?id=${itemToDelete.id}`;
            const res = await axios.delete(targetUrl);
            if (res.data?.success) {
                toast.success(res.data.message || 'Item deleted successfully.');
                setDeleteConfirmOpen(false);
                setItemToDelete(null);
                fetchTab(activeTab, true);
            } else {
                toast.error(res.data?.error || 'Failed to delete item.');
            }
        } catch (err: any) {
            console.error('Error deleting item:', err);
            toast.error(err.response?.data?.error || 'Could not delete item.');
        } finally {
            setSubmitting(false);
        }
    };

    const activeRecords = recordsByTab[activeTab] || [];
    const currentList = useMemo(() => {
        return activeRecords.filter((item) => {
            if (statusFilter === 'active' && !item.is_active) return false;
            if (statusFilter === 'inactive' && item.is_active) return false;
            if ((activeTab === 'infrastructure' || activeTab === 'facilities') && facilityTypeFilter !== 'all') {
                if (item.facility_type !== facilityTypeFilter) return false;
            }
            if (searchTerm.trim()) {
                const q = searchTerm.toLowerCase();
                return (
                    item.title?.toLowerCase().includes(q) ||
                    item.name?.toLowerCase().includes(q) ||
                    item.designation?.toLowerCase().includes(q) ||
                    (item.description || item.bio)?.toLowerCase().includes(q) ||
                    item.year?.toLowerCase().includes(q) ||
                    item.subtitle?.toLowerCase().includes(q) ||
                    item.location?.toLowerCase().includes(q) ||
                    item.facility_type?.toLowerCase().includes(q)
                );
            }
            return true;
        });
    }, [activeTab, activeRecords, statusFilter, facilityTypeFilter, searchTerm]);

    const currentConfig = TAB_CONFIG[activeTab];

    return (
        <div className="w-full min-h-[calc(100vh-80px)] bg-slate-50 dark:bg-slate-950 p-4 sm:p-6 lg:p-8">
            <div className="max-w-7xl mx-auto space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-5">
                    <div>
                        <span className="text-xs text-slate-400 font-mono">{website?.domain || 'Portal'}</span>
                        <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white mt-1 tracking-tight">
                            Institutional Profile &amp; Governance
                        </h1>
                        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-2xl">
                            Manage institutional about narratives, missions, visions, milestones, histories, campus locations, infrastructure, facilities, and board members.
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5">
                        <button
                            type="button"
                            onClick={() => fetchTab(activeTab, true)}
                            disabled={refreshing || loading}
                            className="inline-flex items-center px-3 py-2 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-800 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/80 transition shadow-xs cursor-pointer disabled:opacity-50"
                        >
                            <span>{refreshing ? 'Syncing...' : 'Refresh'}</span>
                        </button>

                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center px-4 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg transition shadow-xs cursor-pointer"
                        >
                            <span>New {currentConfig.singular}</span>
                        </button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2">
                    {TAB_ORDER.map((tabKey) => (
                        <button
                            key={tabKey}
                            type="button"
                            onClick={() => {
                                setActiveTab(tabKey);
                                setFacilityTypeFilter('all');
                            }}
                            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer ${
                                activeTab === tabKey
                                    ? 'bg-primary text-white shadow-xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
                            }`}
                        >
                            <span>
                                {TAB_CONFIG[tabKey].label}
                                {recordsByTab[tabKey].length > 0 ? ` (${recordsByTab[tabKey].length})` : ''}
                            </span>
                        </button>
                    ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 bg-white dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200 dark:border-slate-800 shadow-xs">
                    <div className="sm:col-span-6 relative">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder={`Search ${currentConfig.label.toLowerCase()}...`}
                            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                        />
                        {searchTerm && (
                            <button
                                type="button"
                                onClick={() => setSearchTerm('')}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer"
                            >
                                Clear
                            </button>
                        )}
                    </div>

                    <div className="sm:col-span-3">
                        <select
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value)}
                            className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                        >
                            <option value="all">Status: All Records</option>
                            <option value="active">Status: Active Only</option>
                            <option value="inactive">Status: Inactive Only</option>
                        </select>
                    </div>

                    {activeTab === 'infrastructure' || activeTab === 'facilities' ? (
                        <div className="sm:col-span-3">
                            <select
                                value={facilityTypeFilter}
                                onChange={(e) => setFacilityTypeFilter(e.target.value)}
                                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition"
                            >
                                <option value="all">Category: All Types</option>
                                {FACILITY_TYPES.map((t) => (
                                    <option key={t} value={t}>
                                        {t}
                                    </option>
                                ))}
                            </select>
                        </div>
                    ) : (
                        <div className="sm:col-span-3 flex items-center justify-end text-xs text-slate-500 dark:text-slate-400 px-2">
                            Showing {currentList.length} of {activeRecords.length} records
                        </div>
                    )}
                </div>

                {loading ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-16 flex items-center justify-center">
                        <Loader size="md" />
                    </div>
                ) : currentList.length === 0 ? (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center space-y-3">
                        <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                            No {currentConfig.label} Found
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
                            {searchTerm || statusFilter !== 'all'
                                ? 'No items match your active search filters. Try clearing or relaxing the filters.'
                                : `There are currently no ${currentConfig.label.toLowerCase()} registered. Click "New ${currentConfig.singular}" to publish your first entry.`}
                        </p>
                        <button
                            type="button"
                            onClick={openCreateModal}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-md transition shadow-xs cursor-pointer"
                        >
                            <span>Create First {currentConfig.singular}</span>
                        </button>
                    </div>
                ) : (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden shadow-xs">
                        <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                                <thead className="bg-slate-100/70 dark:bg-slate-800/60 uppercase text-[10px] text-slate-600 dark:text-slate-400 border-b border-slate-200 dark:border-slate-800 font-semibold tracking-wider">
                                    <tr>
                                        <th scope="col" className="px-4 py-3.5 w-12 text-center">#</th>
                                        {currentConfig.hasImage && <th scope="col" className="px-4 py-3.5 w-24">Image</th>}
                                        {(activeTab === 'milestones' || activeTab === 'histories') && (
                                            <th scope="col" className="px-4 py-3.5 w-24">Year / Date</th>
                                        )}
                                        <th scope="col" className="px-4 py-3.5">
                                            {activeTab === 'board_members' ? 'Name & Designation' : 'Title & Details'}
                                        </th>
                                        {(activeTab === 'infrastructure' || activeTab === 'facilities') && (
                                            <th scope="col" className="px-4 py-3.5 w-36">Category</th>
                                        )}
                                        <th scope="col" className="px-4 py-3.5 w-20 text-center">Order</th>
                                        <th scope="col" className="px-4 py-3.5 w-24 text-center">Status</th>
                                        <th scope="col" className="px-4 py-3.5 w-28 text-right">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {currentList.map((item, idx) => (
                                        <tr key={item.id || idx} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="px-4 py-3.5 text-center font-mono text-[11px] text-slate-400">
                                                {item.order_no ?? idx + 1}
                                            </td>

                                            {currentConfig.hasImage && (
                                                <td className="px-4 py-3.5">
                                                    {item.image ? (
                                                        <a
                                                            href={item.image}
                                                            target="_blank"
                                                            rel="noreferrer"
                                                            className={`block overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 group relative ${
                                                                activeTab === 'board_members' ? 'w-12 h-12 rounded-full' : 'w-14 h-12 rounded-md'
                                                            }`}
                                                        >
                                                            <img
                                                                src={item.image}
                                                                alt={item.name || item.title}
                                                                className="w-full h-full object-cover"
                                                            />
                                                        </a>
                                                    ) : (
                                                        <div
                                                            className={`border border-dashed border-slate-300 dark:border-slate-800 flex items-center justify-center bg-slate-50 dark:bg-slate-950/50 ${
                                                                activeTab === 'board_members' ? 'w-12 h-12 rounded-full' : 'w-14 h-12 rounded-md'
                                                            }`}
                                                        >
                                                            <span className="text-[10px] text-slate-400">—</span>
                                                        </div>
                                                    )}
                                                </td>
                                            )}

                                            {(activeTab === 'milestones' || activeTab === 'histories') && (
                                                <td className="px-4 py-3.5 whitespace-nowrap">
                                                    {item.year && (
                                                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 font-mono text-xs font-semibold">
                                                            {item.year}
                                                        </span>
                                                    )}
                                                    {item.date && (
                                                        <span className="block text-[10px] text-slate-400 font-mono mt-0.5">
                                                            {new Date(item.date).toLocaleDateString()}
                                                        </span>
                                                    )}
                                                </td>
                                            )}

                                            <td className="px-4 py-3.5 space-y-1 max-w-md">
                                                {activeTab === 'board_members' ? (
                                                    <>
                                                        <div className="flex flex-wrap items-center gap-2">
                                                            <span className="font-semibold text-slate-900 dark:text-white text-xs">
                                                                {item.title ? `${item.title} ` : ''}
                                                                {item.name}
                                                            </span>
                                                            {item.designation && (
                                                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                                                    {item.designation}
                                                                </span>
                                                            )}
                                                        </div>
                                                        {item.bio && (
                                                            <div
                                                                className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed prose prose-xs dark:prose-invert max-w-none"
                                                                dangerouslySetInnerHTML={{ __html: item.bio }}
                                                            />
                                                        )}
                                                    </>
                                                ) : (
                                                    <>
                                                        <div className="flex items-center gap-2">
                                                            <span className="font-semibold text-slate-900 dark:text-white text-xs">
                                                                {item.title}
                                                            </span>
                                                            {item.subtitle && (
                                                                <span className="text-[11px] text-slate-400 truncate">• {item.subtitle}</span>
                                                            )}
                                                        </div>
                                                        {item.location && (
                                                            <div className="text-[10px] text-primary font-medium">{item.location}</div>
                                                        )}
                                                        {item.description && (
                                                            <div
                                                                className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed prose prose-xs dark:prose-invert max-w-none"
                                                                dangerouslySetInnerHTML={{ __html: item.description }}
                                                            />
                                                        )}
                                                    </>
                                                )}
                                            </td>

                                            {(activeTab === 'infrastructure' || activeTab === 'facilities') && (
                                                <td className="px-4 py-3.5">
                                                    <span className="inline-block px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                                        {item.facility_type || 'Campus Facility'}
                                                    </span>
                                                </td>
                                            )}

                                            <td className="px-4 py-3.5 text-center font-mono text-xs text-slate-500">
                                                {item.order_no ?? 0}
                                            </td>

                                            <td className="px-4 py-3.5 text-center">
                                                <button
                                                    type="button"
                                                    onClick={() => handleToggleStatus(item)}
                                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold transition cursor-pointer ${
                                                        item.is_active
                                                            ? 'bg-primary/10 text-primary border border-primary/20'
                                                            : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border border-slate-200 dark:border-slate-700 hover:bg-slate-200'
                                                    }`}
                                                >
                                                    <span className={`w-1.5 h-1.5 rounded-full ${item.is_active ? 'bg-primary' : 'bg-slate-400'}`} />
                                                    <span>{item.is_active ? 'Active' : 'Inactive'}</span>
                                                </button>
                                            </td>

                                            <td className="px-4 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                                                <button
                                                    type="button"
                                                    onClick={() => openEditModal(item)}
                                                    className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer font-medium"
                                                >
                                                    Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => {
                                                        setItemToDelete(item);
                                                        setDeleteConfirmOpen(true);
                                                    }}
                                                    className="p-1.5 rounded text-slate-600 dark:text-slate-300 hover:text-secondary hover:bg-secondary/10 transition cursor-pointer font-medium"
                                                >
                                                    Delete
                                                </button>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                )}

                {isModalOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs overflow-y-auto">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl my-6">
                            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 dark:border-slate-800">
                                <div>
                                    <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                        {modalMode === 'create' ? 'Create' : 'Edit'} {currentConfig.singular}
                                    </h3>
                                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Complete the institutional details below and save to publish updates.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={closeModal}
                                    className="px-2 py-1 text-xs rounded text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                >
                                    Close
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
                                {activeTab === 'board_members' ? (
                                    <div className="space-y-4">
                                        <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
                                            <div className="sm:col-span-3">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Title / Honorific
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formTitle}
                                                    onChange={(e) => setFormTitle(e.target.value)}
                                                    placeholder="e.g. Prof."
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                            <div className="sm:col-span-9">
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Full Name <span className="text-secondary">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formName}
                                                    onChange={(e) => setFormName(e.target.value)}
                                                    required
                                                    placeholder="Enter board member full name..."
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        </div>

                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Designation / Role <span className="text-secondary">*</span>
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formDesignation}
                                                    onChange={(e) => setFormDesignation(e.target.value)}
                                                    required
                                                    placeholder="e.g. Chairman, Governing Body"
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Display Order
                                                </label>
                                                <input
                                                    type="number"
                                                    value={formOrderNo}
                                                    onChange={(e) => setFormOrderNo(e.target.value)}
                                                    min="0"
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        </div>
                                    </div>
                                ) : (
                                    <>
                                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                            {(activeTab === 'milestones' || activeTab === 'histories') && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Year {activeTab === 'milestones' && <span className="text-secondary">*</span>}
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formYear}
                                                        onChange={(e) => setFormYear(e.target.value)}
                                                        required={activeTab === 'milestones'}
                                                        placeholder="e.g. 2008"
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            )}

                                            {activeTab === 'histories' && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Exact Date (Optional)
                                                    </label>
                                                    <input
                                                        type="date"
                                                        value={formDate}
                                                        onChange={(e) => setFormDate(e.target.value)}
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            )}

                                            {(activeTab === 'infrastructure' || activeTab === 'facilities') && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Facility Classification <span className="text-secondary">*</span>
                                                    </label>
                                                    <select
                                                        value={formFacilityType}
                                                        onChange={(e) => setFormFacilityType(e.target.value)}
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white focus:outline-none focus:border-primary"
                                                    >
                                                        {FACILITY_TYPES.map((t) => (
                                                            <option key={t} value={t}>
                                                                {t}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </div>
                                            )}

                                            {(activeTab === 'missions' || activeTab === 'visions' || activeTab === 'facilities') && (
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Icon Key (Optional)
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formIcon}
                                                        onChange={(e) => setFormIcon(e.target.value)}
                                                        placeholder="e.g. target, compass, building"
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            )}

                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Display Order
                                                </label>
                                                <input
                                                    type="number"
                                                    value={formOrderNo}
                                                    onChange={(e) => setFormOrderNo(e.target.value)}
                                                    min="0"
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white font-mono focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        </div>

                                        <div>
                                            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                Title <span className="text-secondary">*</span>
                                            </label>
                                            <input
                                                type="text"
                                                value={formTitle}
                                                onChange={(e) => setFormTitle(e.target.value)}
                                                required
                                                placeholder={`Enter ${currentConfig.singular.toLowerCase()} title...`}
                                                className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                            />
                                        </div>

                                        {(activeTab === 'about' || activeTab === 'infrastructure' || activeTab === 'campus_data') && (
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Subtitle / Tagline
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formSubtitle}
                                                    onChange={(e) => setFormSubtitle(e.target.value)}
                                                    placeholder="Brief tagline or highlight..."
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        )}

                                        {activeTab === 'campus_data' && (
                                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Location / Block
                                                    </label>
                                                    <input
                                                        type="text"
                                                        value={formLocation}
                                                        onChange={(e) => setFormLocation(e.target.value)}
                                                        placeholder="e.g. North Wing Campus"
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                        Map Embed / Link URL
                                                    </label>
                                                    <input
                                                        type="url"
                                                        value={formMapUrl}
                                                        onChange={(e) => setFormMapUrl(e.target.value)}
                                                        placeholder="https://maps.google.com/..."
                                                        className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                    />
                                                </div>
                                            </div>
                                        )}

                                        {activeTab === 'histories' && (
                                            <div>
                                                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                    Archival Notes (Optional)
                                                </label>
                                                <input
                                                    type="text"
                                                    value={formInfor}
                                                    onChange={(e) => setFormInfor(e.target.value)}
                                                    placeholder="Additional archival references..."
                                                    className="w-full px-3 py-2 text-xs bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-800 rounded-lg text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-primary"
                                                />
                                            </div>
                                        )}
                                    </>
                                )}

                                {currentConfig.hasImage && (
                                    <div className="space-y-2 border border-slate-200 dark:border-slate-800 rounded-xl p-4 bg-slate-50/50 dark:bg-slate-950/40">
                                        <div className="flex items-center justify-between">
                                            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                                                {activeTab === 'board_members' ? 'Member Portrait Photo' : 'Cloudinary Image'}
                                            </label>
                                            {formImageUrl && (
                                                <button
                                                    type="button"
                                                    onClick={handleRemoveImage}
                                                    className="text-[11px] text-secondary hover:underline font-medium cursor-pointer"
                                                >
                                                    Remove Photo
                                                </button>
                                            )}
                                        </div>

                                        {formImageUrl ? (
                                            <div className="flex items-center gap-4 p-3 bg-white dark:bg-slate-900 rounded-lg border border-slate-200 dark:border-slate-800">
                                                <img
                                                    src={formImageUrl}
                                                    alt="Preview"
                                                    className={`object-cover border border-slate-200 dark:border-slate-700 ${
                                                        activeTab === 'board_members' ? 'w-20 h-20 rounded-full' : 'w-20 h-20 rounded-md'
                                                    }`}
                                                />
                                                <div className="flex-1 space-y-1 min-w-0">
                                                    <div className="text-xs font-semibold text-primary">
                                                        {selectedImageFile ? 'Selected for Upload' : 'Stored Asset'}
                                                    </div>
                                                    <p className="text-[10px] text-slate-500 font-mono truncate">{formImageUrl}</p>
                                                    <button
                                                        type="button"
                                                        onClick={() => fileInputRef.current?.click()}
                                                        className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                                                    >
                                                        Replace Image
                                                    </button>
                                                </div>
                                            </div>
                                        ) : (
                                            <div
                                                onClick={() => fileInputRef.current?.click()}
                                                className="border-2 border-dashed border-slate-300 dark:border-slate-800 rounded-xl p-6 text-center cursor-pointer transition hover:border-primary/60 hover:bg-slate-100/50 dark:hover:bg-slate-800/40"
                                            >
                                                <p className="text-xs font-medium text-slate-700 dark:text-slate-200">
                                                    Click to select a photo to upload
                                                </p>
                                                <p className="text-[11px] text-slate-400">
                                                    PNG, JPG, WEBP up to 10MB
                                                </p>
                                            </div>
                                        )}

                                        <input
                                            ref={fileInputRef}
                                            type="file"
                                            accept="image/*"
                                            onChange={handleImageFileChange}
                                            className="hidden"
                                        />
                                    </div>
                                )}

                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                                        {activeTab === 'board_members' ? 'Biography & Profile Details' : 'Description & Content'}{' '}
                                        {activeTab !== 'board_members' && <span className="text-secondary">*</span>}
                                    </label>
                                    <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden bg-white dark:bg-slate-900">
                                        <TiptapEditor value={formDescription} onChange={(val: any) => setFormDescription(val)} minHeight="180px" />
                                    </div>
                                </div>

                                <div className="flex items-center gap-2 pt-1">
                                    <input
                                        type="checkbox"
                                        id="formIsActive"
                                        checked={formIsActive}
                                        onChange={(e) => setFormIsActive(e.target.checked)}
                                        className="w-4 h-4 rounded border-slate-300 dark:border-slate-700 text-primary cursor-pointer"
                                    />
                                    <label htmlFor="formIsActive" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer select-none">
                                        Publicly Active
                                    </label>
                                </div>

                                <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200 dark:border-slate-800">
                                    <button
                                        type="button"
                                        onClick={closeModal}
                                        disabled={submitting}
                                        className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={submitting}
                                        className="inline-flex items-center justify-center min-w-[120px] px-5 py-2 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg transition shadow-xs cursor-pointer disabled:opacity-50"
                                    >
                                        {submitting ? (
                                            <Loader size="sm" variant="white" />
                                        ) : (
                                            <span>{modalMode === 'create' ? `Publish ${currentConfig.singular}` : 'Save Changes'}</span>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </div>
                    </div>
                )}

                {deleteConfirmOpen && itemToDelete && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-2xl">
                            <div className="text-xs font-semibold uppercase tracking-wider text-secondary">Confirm Deletion</div>
                            <div className="space-y-1">
                                <h3 className="text-base font-bold text-slate-900 dark:text-white">
                                    Delete {currentConfig.singular}?
                                </h3>
                                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                                    Are you sure you want to permanently delete{' '}
                                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                                        &quot;{itemToDelete.name || itemToDelete.title}&quot;
                                    </span>
                                    ? This action cannot be reversed.
                                </p>
                            </div>
                            <div className="flex items-center justify-end gap-3 pt-2">
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDeleteConfirmOpen(false);
                                        setItemToDelete(null);
                                    }}
                                    disabled={submitting}
                                    className="px-4 py-2 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition cursor-pointer"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={handleConfirmDelete}
                                    disabled={submitting}
                                    className="inline-flex items-center justify-center min-w-[120px] px-4 py-2 text-xs font-semibold text-white bg-secondary hover:bg-secondary-dark rounded-lg transition shadow-xs cursor-pointer disabled:opacity-50"
                                >
                                    {submitting ? <Loader size="sm" variant="white" /> : <span>Confirm Delete</span>}
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
