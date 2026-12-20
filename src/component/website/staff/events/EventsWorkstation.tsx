'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import * as XLSX from 'xlsx';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';
import useTranslation from 'next-translate/useTranslation';
function formatLocalDateTimeInput(val: any): string {
    if (!val) return '';
    const d = new Date(val);
    if (Number.isNaN(d.getTime())) return '';
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
export default function EventsWorkstation({ portalType = 'staff' }: any) {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
    const [events, setEvents] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [refreshing, setRefreshing] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [applicableFilter, setApplicableFilter] = useState<any>('all');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [showForm, setShowForm] = useState<any>(false);
    const [editingEvent, setEditingEvent] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const [formTitle, setFormTitle] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formLocation, setFormLocation] = useState<any>('');
    const [formEventDate, setFormEventDate] = useState<any>('');
    const [formEndDate, setFormEndDate] = useState<any>('');
    const [formImage, setFormImage] = useState<any>('');
    const [selectedImageFile, setSelectedImageFile] = useState<any>(null);
    const [removeExistingImage, setRemoveExistingImage] = useState<any>(false);
    const [formIsApplicable, setFormIsApplicable] = useState<any>(true);
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [activeEventForApplicants, setActiveEventForApplicants] = useState<any>(null);
    const [applicants, setApplicants] = useState<any>([]);
    const [loadingApplicants, setLoadingApplicants] = useState<any>(false);
    const [applicantSearch, setApplicantSearch] = useState<any>('');
    const [applicantStatusFilter, setApplicantStatusFilter] = useState<any>('all');
    const [confirmTarget, setConfirmTarget] = useState<{ type: 'event' | 'applicant'; item: any } | null>(null);
    const [confirmDeleting, setConfirmDeleting] = useState(false);
    const apiEventsUrl = useMemo(() => {
        return portalType === 'officer'
            ? getApiEndpoint('officer/events')
            : getApiEndpoint('staff-panel/events');
    }, [portalType, getApiEndpoint]);
    const apiApplicantsUrl = useMemo(() => {
        return portalType === 'officer'
            ? getApiEndpoint('officer/events/applicants')
            : getApiEndpoint('staff-panel/events/applicants');
    }, [portalType, getApiEndpoint]);
    const imagePreview = useMemo(() => {
        if (selectedImageFile) {
            return URL.createObjectURL(selectedImageFile);
        }
        if (!removeExistingImage && formImage) {
            return formImage;
        }
        return null;
    }, [selectedImageFile, removeExistingImage, formImage]);
    useEffect(() => {
        return () => {
            if (imagePreview && imagePreview.startsWith('blob:')) {
                URL.revokeObjectURL(imagePreview);
            }
        };
    }, [imagePreview]);
    const fetchEvents = useCallback(async (silent: any = false) => {
        if (!silent)
            setLoading(true);
        else
            setRefreshing(true);
        try {
            const res = await axios.get(apiEventsUrl);
            if (res.data?.success) {
                setEvents(res.data.events || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching events:', err);
            toast.error(err.response?.data?.error || 'Failed to load events.');
        }
        finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEventsUrl]);
    useEffect(() => {
        let ignore = false;
        const load = async () => {
            try {
                const res = await axios.get(apiEventsUrl);
                if (!ignore && res.data?.success) {
                    setEvents(res.data.events || []);
                }
            }
            catch (err: any) {
                console.error('Error loading events:', err);
                if (!ignore)
                    toast.error(err.response?.data?.error || 'Failed to load events.');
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
    }, [apiEventsUrl]);
    const handleOpenCreateForm = () => {
        setEditingEvent(null);
        setFormTitle('');
        setFormDescription('');
        setFormLocation('');
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        tomorrow.setHours(10, 0, 0, 0);
        setFormEventDate(formatLocalDateTimeInput(tomorrow));
        setFormEndDate('');
        setFormImage('');
        setSelectedImageFile(null);
        setRemoveExistingImage(false);
        setFormIsApplicable(true);
        setFormIsActive(true);
        setShowForm(true);
        setActiveEventForApplicants(null);
    };
    const handleOpenEditForm = (event: any) => {
        setEditingEvent(event);
        setFormTitle(event.title || '');
        setFormDescription(event.description || '');
        setFormLocation(event.location || '');
        setFormEventDate(formatLocalDateTimeInput(event.event_date));
        setFormEndDate(formatLocalDateTimeInput(event.end_date));
        setFormImage(event.image || '');
        setSelectedImageFile(null);
        setRemoveExistingImage(false);
        setFormIsApplicable(Boolean(event.is_applicable));
        setFormIsActive(Boolean(event.is_active));
        setShowForm(true);
        setActiveEventForApplicants(null);
    };
    const handleCloseForm = () => {
        setShowForm(false);
        setEditingEvent(null);
        setSelectedImageFile(null);
        setRemoveExistingImage(false);
    };
    const handleImageFileChange = (e: any) => {
        const file = e.target.files?.[0];
        if (!file)
            return;
        if (!file.type.startsWith('image/')) {
            toast.error('Please select a valid image file (JPG, PNG, WEBP).');
            return;
        }
        setSelectedImageFile(file);
        setRemoveExistingImage(false);
    };
    const handleRemovePhoto = () => {
        setSelectedImageFile(null);
        if (editingEvent && formImage) {
            setRemoveExistingImage(true);
        }
    };
    const handleSubmitEvent = async (e: any) => {
        e.preventDefault();
        if (!formTitle.trim()) {
            toast.error('Event title is required.');
            return;
        }
        if (!formEventDate) {
            toast.error('Event date and time is required.');
            return;
        }
        setSubmitting(true);
        try {
            const formData = new FormData();
            formData.append('title', formTitle.trim());
            formData.append('description', formDescription || '');
            formData.append('location', formLocation.trim() || '');
            formData.append('event_date', new Date(formEventDate).toISOString());
            if (formEndDate) {
                formData.append('end_date', new Date(formEndDate).toISOString());
            } else if (editingEvent) {
                formData.append('end_date', '');
            }
            formData.append('is_applicable', String(Boolean(formIsApplicable)));
            formData.append('is_active', String(Boolean(formIsActive)));
            if (editingEvent) {
                formData.append('id', editingEvent.id);
                if (selectedImageFile) {
                    formData.append('image', selectedImageFile);
                }
                else if (removeExistingImage) {
                    formData.append('remove_image', 'true');
                }
                const res = await axios.put(apiEventsUrl, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                if (res.data?.success) {
                    toast.success('Event updated successfully.');
                    handleCloseForm();
                    fetchEvents(true);
                }
            }
            else {
                if (selectedImageFile) {
                    formData.append('image', selectedImageFile);
                }
                const res = await axios.post(apiEventsUrl, formData, {
                    headers: { 'Content-Type': 'multipart/form-data' },
                });
                if (res.data?.success) {
                    toast.success('Event created successfully.');
                    handleCloseForm();
                    fetchEvents(true);
                }
            }
        }
        catch (err: any) {
            console.error('Error saving event:', err);
            toast.error(err.response?.data?.error || 'Failed to save event.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleApplicable = async (event: any) => {
        const nextVal = !event.is_applicable;
        try {
            const res = await axios.put(apiEventsUrl, {
                id: event.id,
                is_applicable: nextVal,
            });
            if (res.data?.success) {
                setEvents((prev: any) => prev.map((e: any) => (e.id === event.id ? { ...e, is_applicable: nextVal } : e)));
                toast.success(nextVal
                    ? 'Event is now OPEN for student applications.'
                    : 'Event set to Information-Only (No applications).');
            }
        }
        catch (err: any) {
            toast.error('Failed to update applicability status.');
        }
    };
    const handleToggleActive = async (event: any) => {
        const nextVal = !event.is_active;
        try {
            const res = await axios.put(apiEventsUrl, {
                id: event.id,
                is_active: nextVal,
            });
            if (res.data?.success) {
                setEvents((prev: any) => prev.map((e: any) => (e.id === event.id ? { ...e, is_active: nextVal } : e)));
                toast.success(nextVal ? 'Event activated.' : 'Event set to inactive.');
            }
        }
        catch (err: any) {
            toast.error('Failed to update active status.');
        }
    };
    const executeConfirmedDelete = async () => {
        if (!confirmTarget) return;
        setConfirmDeleting(true);
        try {
            if (confirmTarget.type === 'event') {
                const event = confirmTarget.item;
                const res = await axios.delete(`${apiEventsUrl}?id=${event.id}`);
                if (res.data?.success) {
                    toast.success('Event deleted successfully.');
                    setEvents((prev: any) => prev.filter((e: any) => e.id !== event.id));
                    if (activeEventForApplicants?.id === event.id) {
                        setActiveEventForApplicants(null);
                    }
                    setConfirmTarget(null);
                }
            } else {
                const applicant = confirmTarget.item;
                const res = await axios.delete(`${apiApplicantsUrl}?applicant_id=${applicant.applicant_id}`);
                if (res.data?.success) {
                    toast.success('Applicant removed.');
                    setApplicants((prev: any) => prev.filter((a: any) => a.applicant_id !== applicant.applicant_id));
                    setEvents((prev: any) => prev.map((e: any) => e.id === activeEventForApplicants?.id
                        ? { ...e, total_applicants: Math.max(0, (e.total_applicants || 1) - 1) }
                        : e));
                    setConfirmTarget(null);
                }
            }
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || 'Failed to delete record.');
        }
        finally {
            setConfirmDeleting(false);
        }
    };
    const handleDeleteEvent = (event: any) => {
        setConfirmTarget({ type: 'event', item: event });
    };
    const handleViewApplicants = async (event: any) => {
        setShowForm(false);
        setActiveEventForApplicants(event);
        setLoadingApplicants(true);
        setApplicants([]);
        setApplicantSearch('');
        setApplicantStatusFilter('all');
        try {
            const res = await axios.get(`${apiEventsUrl}?applicants=true&event_id=${event.id}`);
            if (res.data?.success) {
                setApplicants(res.data.applicants || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching applicants:', err);
            toast.error(err.response?.data?.error || 'Failed to load applicants.');
        }
        finally {
            setLoadingApplicants(false);
        }
    };
    const handleUpdateApplicantStatus = async (applicantId: any, newStatus: any) => {
        try {
            const res = await axios.put(apiApplicantsUrl, {
                applicant_id: applicantId,
                status: newStatus,
            });
            if (res.data?.success) {
                toast.success(`Applicant status updated to ${newStatus}.`);
                setApplicants((prev: any) => prev.map((a: any) => (a.applicant_id === applicantId ? { ...a, status: newStatus } : a)));
            }
        }
        catch (err: any) {
            toast.error('Failed to update status.');
        }
    };
    const handleRemoveApplicant = (applicant: any) => {
        setConfirmTarget({ type: 'applicant', item: applicant });
    };
    const handleDownloadExcel = () => {
        if (!activeEventForApplicants)
            return;
        if (!applicants || applicants.length === 0) {
            toast.error('No applicants to export.');
            return;
        }
        try {
            const eventDateStr = activeEventForApplicants.event_date
                ? new Date(activeEventForApplicants.event_date).toLocaleString()
                : 'N/A';
            const rows = [
                ['CAMPUS EVENT APPLICANTS ROSTER'],
                ['Event Title:', activeEventForApplicants.title],
                ['Event Date & Time:', eventDateStr],
                ['Venue / Location:', activeEventForApplicants.location || 'N/A'],
                ['Total Registered Students:', applicants.length],
                ['Export Timestamp:', new Date().toLocaleString()],
                [],
                [
                    'SL',
                    'Student Name',
                    'Registration No',
                    'Roll No',
                    'Class',
                    'Section',
                    'Academic Session',
                    'Email Address',
                    'Phone Number',
                    'Application Date',
                    'Status',
                    'Notes'
                ]
            ];
            applicants.forEach((app: any, idx: any) => {
                rows.push([
                    idx + 1,
                    app.student_name || 'N/A',
                    app.registration_no || 'N/A',
                    app.roll_no || 'N/A',
                    app.class_name || 'N/A',
                    app.section_name || 'N/A',
                    app.session_name || 'N/A',
                    app.student_email || 'N/A',
                    app.student_phone || 'N/A',
                    app.applied_at ? new Date(app.applied_at).toLocaleString() : 'N/A',
                    app.status || 'registered',
                    app.notes || '',
                ]);
            });
            const ws = XLSX.utils.aoa_to_sheet(rows);
            ws['!cols'] = [
                { wch: 6 },
                { wch: 24 },
                { wch: 18 },
                { wch: 12 },
                { wch: 14 },
                { wch: 12 },
                { wch: 16 },
                { wch: 28 },
                { wch: 16 },
                { wch: 22 },
                { wch: 14 },
                { wch: 20 },
            ];
            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, ws, 'Applicants');
            const safeTitle = (activeEventForApplicants.title || 'event')
                .replace(/[^a-zA-Z0-9]/g, '_')
                .toLowerCase()
                .slice(0, 30);
            const fileName = `event_applicants_${safeTitle}_${new Date().toISOString().slice(0, 10)}.xlsx`;
            XLSX.writeFile(wb, fileName);
            toast.success(`Excel sheet downloaded: ${fileName}`);
        }
        catch (err: any) {
            console.error('Error generating Excel file:', err);
            toast.error('Failed to generate Excel file.');
        }
    };
    const filteredEvents = useMemo(() => {
        return events.filter((e: any) => {
            const matchesSearch = !searchTerm.trim() ||
                e.title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.location?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                e.description?.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesApplicable = applicableFilter === 'all' ||
                (applicableFilter === 'applicable' && e.is_applicable) ||
                (applicableFilter === 'non_applicable' && !e.is_applicable);
            const matchesStatus = statusFilter === 'all' ||
                (statusFilter === 'active' && e.is_active) ||
                (statusFilter === 'inactive' && !e.is_active);
            return matchesSearch && matchesApplicable && matchesStatus;
        });
    }, [events, searchTerm, applicableFilter, statusFilter]);
    const filteredApplicants = useMemo(() => {
        return applicants.filter((a: any) => {
            const matchesSearch = !applicantSearch.trim() ||
                a.student_name?.toLowerCase().includes(applicantSearch.toLowerCase()) ||
                a.registration_no?.toLowerCase().includes(applicantSearch.toLowerCase()) ||
                a.roll_no?.toString().includes(applicantSearch) ||
                a.student_phone?.includes(applicantSearch) ||
                a.class_name?.toLowerCase().includes(applicantSearch.toLowerCase());
            const matchesStatus = applicantStatusFilter === 'all' || a.status === applicantStatusFilter;
            return matchesSearch && matchesStatus;
        });
    }, [applicants, applicantSearch, applicantStatusFilter]);
    const stats = useMemo(() => {
        const total = events.length;
        const applicable = events.filter((e: any) => e.is_applicable).length;
        const nonApplicable = total - applicable;
        const totalApplicants = events.reduce((sum: any, e: any) => sum + (parseInt(e.total_applicants, 10) || 0), 0);
        const totalInterested = events.reduce((sum: any, e: any) => sum + (parseInt(e.interested_count, 10) || 0), 0);
        return { total, applicable, nonApplicable, totalApplicants, totalInterested };
    }, [events]);
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <div className="text-primary text-[11px] font-semibold uppercase tracking-wider mb-0.5">
            {portalType === 'officer' ? 'Officer Operations' : 'Staff Operations Desk'}
          </div>
          <h1 className="text-base sm:text-lg font-semibold text-slate-900 dark:text-white">
            {t("Campus Events Management")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Schedule institutional events, toggle student applications, review registered student applicants, and export rosters in Excel (.xlsx).
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button onClick={() => fetchEvents(true)} disabled={refreshing} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
            {refreshing ? 'Syncing...' : 'Sync'}
          </button>

          {!showForm && !activeEventForApplicants && (<button onClick={handleOpenCreateForm} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition cursor-pointer shadow-xs">
              {"+ "}{t("Create New Event")}</button>)}

          {(showForm || activeEventForApplicants) && (<button onClick={() => {
                handleCloseForm();
                setActiveEventForApplicants(null);
            }} className="px-3.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium transition cursor-pointer">
              {t("Back to Events List")}</button>)}
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
            {t("Total Events")}</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">
              {stats.total}
            </span>
            <span className="text-[11px] text-slate-500">{t("Scheduled")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <p className="text-[10px] uppercase font-semibold text-primary tracking-wider">
            Applicable (RSVP)
          </p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-xl font-semibold text-primary font-mono">
              {stats.applicable}
            </span>
            <span className="text-[11px] text-primary">{t("Open")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <p className="text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400 tracking-wider">
            {t("Info Only")}</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-xl font-semibold text-slate-600 dark:text-slate-300 font-mono">
              {stats.nonApplicable}
            </span>
            <span className="text-[11px] text-slate-500">{t("No RSVP")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <p className="text-[10px] uppercase font-semibold text-secondary tracking-wider">
            {t("Student Interest")}</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-xl font-semibold text-secondary font-mono">
              {stats.totalInterested}
            </span>
            <span className="text-[11px] text-secondary">{t("Interested")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5">
          <p className="text-[10px] uppercase font-semibold text-primary tracking-wider">
            {t("Total Applicants")}</p>
          <div className="flex items-baseline justify-between mt-1.5">
            <span className="text-xl font-semibold text-primary font-mono">
              {stats.totalApplicants}
            </span>
            <span className="text-[11px] text-primary">{t("Registered")}</span>
          </div>
        </div>
      </div>

      {showForm && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {editingEvent ? `Edit Event: ${editingEvent.title}` : 'Schedule New Campus Event'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {t("Complete event details and attach a promotional image banner. The image is uploaded securely during table record creation.")}</p>
            </div>
            <button type="button" onClick={handleCloseForm} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 transition cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <form onSubmit={handleSubmitEvent} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Event Title")}{' '}<span className="text-secondary">*</span>
                </label>
                <input type="text" required value={formTitle} onChange={(e: any) => setFormTitle(e.target.value)} placeholder="e.g. Annual Science Exhibition 2026" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Event Date & Time")}{' '}<span className="text-secondary">*</span>
                </label>
                <input type="datetime-local" required value={formEventDate} onChange={(e: any) => setFormEventDate(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  End Date & Time (Optional)
                </label>
                <input type="datetime-local" value={formEndDate} onChange={(e: any) => setFormEndDate(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Venue / Location")}</label>
                <input type="text" value={formLocation} onChange={(e: any) => setFormLocation(e.target.value)} placeholder="e.g. Central Auditorium, Main Building" className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1 md:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Event Description & Guidelines")}</label>
                <textarea rows={3} value={formDescription} onChange={(e: any) => setFormDescription(e.target.value)} placeholder={t("Describe schedule, eligibility, and guidelines...")} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
              </div>

              <div className="space-y-1.5 md:col-span-2">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {t("Event Banner / Poster Image")}</label>
                <div className="p-3 border border-slate-200 dark:border-slate-700 rounded-md bg-slate-50/50 dark:bg-slate-800/40">
                  {imagePreview ? (<div className="flex items-start gap-4">
                      <div className="w-24 h-24 rounded-md border border-slate-200 dark:border-slate-700 overflow-hidden flex-shrink-0 bg-slate-100 dark:bg-slate-900">
                        <img src={imagePreview} alt="Event preview" className="w-full h-full object-cover"/>
                      </div>
                      <div className="space-y-2 flex-1">
                        <div className="text-xs text-slate-800 dark:text-slate-200 font-medium">
                          {selectedImageFile ? selectedImageFile.name : 'Current Event Banner'}
                        </div>
                        {selectedImageFile && (<div className="text-[11px] text-slate-500 font-mono">
                            {(selectedImageFile.size / 1024).toFixed(1)} {t("KB • Ready to upload upon saving")}</div>)}
                        <div className="flex items-center gap-2 pt-1">
                          <label className="px-2.5 py-1 text-xs font-medium rounded-md border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                            {t("Change Photo")}<input type="file" accept="image/*" className="hidden" onChange={handleImageFileChange}/>
                          </label>
                          <button type="button" onClick={handleRemovePhoto} className="px-2.5 py-1 text-xs font-medium rounded-md border border-secondary/30 text-secondary hover:bg-secondary/10 transition cursor-pointer">
                            {t("Remove Photo")}</button>
                        </div>
                      </div>
                    </div>) : (<div className="flex flex-col items-center justify-center p-4 border border-dashed border-slate-300 dark:border-slate-700 rounded-md bg-white dark:bg-slate-900/60 text-center">
                      <div className="text-xs text-slate-600 dark:text-slate-400">
                        {t("Select an event poster or promotional banner")}</div>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {t("PNG, JPG, or WEBP up to 5MB. Stored automatically when saving this event.")}</p>
                      <label className="mt-2.5 px-3 py-1.5 text-xs font-medium rounded-md bg-primary hover:bg-primary-dark text-white transition cursor-pointer shadow-xs">
                        {t("Select Image File")}<input type="file" accept="image/*" className="hidden" onChange={handleImageFileChange}/>
                      </label>
                    </div>)}
                </div>
              </div>

              <div className="md:col-span-2 p-3 rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/60">
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input type="checkbox" checked={formIsApplicable} onChange={(e: any) => setFormIsApplicable(e.target.checked)} className="mt-0.5 rounded text-primary focus:ring-primary"/>
                  <div>
                    <span className="text-xs font-medium text-slate-900 dark:text-white block">
                      Allow Student Applications (Applicable for Enrolled Students)
                    </span>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                      {t("If checked, enrolled students can view this event in their student portal and register their participation. If unchecked, this event is published as")}{' '}<strong>{t("Information-Only")}</strong> {t("without registration buttons.")}</p>
                  </div>
                </label>
              </div>

              <div className="md:col-span-2">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-800 dark:text-slate-200 cursor-pointer">
                  <input type="checkbox" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="rounded text-primary focus:ring-primary"/>
                  <span>Publish as Active Event (Visible on Institutional Website)</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-end gap-2">
              <button type="button" onClick={handleCloseForm} className="px-3.5 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition cursor-pointer shadow-xs disabled:opacity-50">
                {submitting ? 'Saving Event...' : editingEvent ? 'Save Changes' : 'Create Event'}
              </button>
            </div>
          </form>
        </div>)}

      {activeEventForApplicants && (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2 mb-1">

                {activeEventForApplicants.is_applicable ? (<span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                    Applicable (Open)
                  </span>) : (<span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                    {t("Applications Closed")}</span>)}
              </div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                {activeEventForApplicants.title}
              </h2>
              <div className="text-xs text-slate-500 flex flex-wrap items-center gap-3 mt-1">
                <span>
                  {t("Date")}{":"}{' '}{new Date(activeEventForApplicants.event_date).toLocaleDateString()}
                </span>
                <span>•</span>
                <span>{t("Venue")}{":"}{' '}{activeEventForApplicants.location || 'Campus Auditorium'}</span>
                <span>•</span>
                <span>{t("Registered Students")}{":"}{' '}{applicants.length}</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button type="button" onClick={handleDownloadExcel} disabled={applicants.length === 0} className="px-3.5 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium transition cursor-pointer shadow-xs disabled:opacity-40">
                {t("Download in Excel Sheet")}</button>
              <button type="button" onClick={() => setActiveEventForApplicants(null)} className="px-3 py-1.5 rounded-md border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-medium transition cursor-pointer">
                {t("Close Roster")}</button>
            </div>
          </div>

          <div className="p-3 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-md flex flex-col sm:flex-row items-center justify-between gap-2">
            <div className="relative w-full sm:w-72">
              <input type="text" value={applicantSearch} onChange={(e: any) => setApplicantSearch(e.target.value)} placeholder={t("Search applicants by name, roll, or phone...")} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
            </div>

            <div className="flex items-center gap-2 w-full sm:w-auto">
              <select value={applicantStatusFilter} onChange={(e: any) => setApplicantStatusFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200 focus:outline-hidden">
                <option value="all">{t("All Applicant Statuses")}</option>
                <option value="registered">{t("Registered")}</option>
                <option value="approved">{t("Approved")}</option>
                <option value="rejected">{t("Rejected")}</option>
              </select>

              <span className="text-xs text-slate-500 whitespace-nowrap">
                {t("Showing")}{' '}{filteredApplicants.length} {t("of")}{' '}{applicants.length}
              </span>
            </div>
          </div>

          {loadingApplicants ? (<div className="py-12 text-center flex flex-col items-center justify-center">
              <Loader size="md"/>
            </div>) : filteredApplicants.length === 0 ? (<div className="py-12 text-center space-y-1">
              <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
                {t("No Applicants Found")}</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                {applicants.length === 0
                    ? 'No students have applied for this event yet.'
                    : 'No applicant matches your search query.'}
              </p>
            </div>) : (<div className="border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-slate-800/40 border-b border-slate-200 dark:border-slate-800 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">{t("Student")}</th>
                      <th className="py-2.5 px-3">{t("Class & Section")}</th>
                      <th className="py-2.5 px-3">{t("Contact Info")}</th>
                      <th className="py-2.5 px-3">{t("Applied At")}</th>
                      <th className="py-2.5 px-3">{t("Status")}</th>
                      <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                    {filteredApplicants.map((app: any, idx: any) => (<tr key={app.applicant_id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/20">
                        <td className="py-2.5 px-3 text-slate-400 font-mono text-[11px]">
                          {idx + 1}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-slate-900 dark:text-white">
                            {app.student_name}
                          </div>
                          <div className="text-[10px] text-slate-400">
                            {t("Roll")}{":"}{' '}{app.roll_no || 'N/A'} {"• "}{t("Reg")}{":"}{' '}{app.registration_no || 'N/A'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-slate-800 dark:text-slate-200">
                            {app.class_name || 'N/A'}
                          </span>
                          {app.section_name && (<span className="text-slate-400 text-[11px] ml-1">
                              ({app.section_name})
                            </span>)}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="text-slate-700 dark:text-slate-300">
                            {app.student_phone || 'N/A'}
                          </div>
                          <div className="text-[10px] text-slate-400 truncate max-w-[140px]">
                            {app.student_email || 'N/A'}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 text-[11px] whitespace-nowrap">
                          {app.applied_at
                        ? new Date(app.applied_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            year: 'numeric',
                        })
                        : 'N/A'}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <select value={app.status || 'registered'} onChange={(e: any) => handleUpdateApplicantStatus(app.applicant_id, e.target.value)} className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${app.status === 'approved'
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : app.status === 'rejected'
                            ? 'bg-secondary/10 text-secondary border-secondary/20'
                            : 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'} cursor-pointer`}>
                            <option value="registered">{t("Registered")}</option>
                            <option value="approved">{t("Approved")}</option>
                            <option value="rejected">{t("Rejected")}</option>
                          </select>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button type="button" onClick={() => handleRemoveApplicant(app)} className="p-1 rounded text-slate-400 hover:text-secondary hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer" title={t("Remove from applicant roster")}>
                            <FiTrash2 className="text-sm"/>
                          </button>
                        </td>
                      </tr>))}
                  </tbody>
                </table>
              </div>
            </div>)}
        </div>)}

      <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-3.5 flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        <div className="relative flex-1">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search events by title, venue, or description...")} className="w-full px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary focus:border-primary"/>
        </div>

        <div className="flex items-center gap-2">
          <select value={applicableFilter} onChange={(e: any) => setApplicableFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer">
            <option value="all">{t("All Application Modes")}</option>
            <option value="applicable">Applicable (RSVP Open)</option>
            <option value="non_applicable">Not Applicable (Info Only)</option>
          </select>

          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="px-2.5 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 text-slate-800 dark:text-slate-200 focus:outline-hidden cursor-pointer">
            <option value="all">{t("All Statuses")}</option>
            <option value="active">{t("Active Only")}</option>
            <option value="inactive">{t("Inactive Only")}</option>
          </select>
        </div>
      </div>

      {loading ? (<div className="min-h-56 flex flex-col items-center justify-center p-8 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md">
          <Loader size="md"/>
        </div>) : filteredEvents.length === 0 ? (<div className="p-10 text-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md space-y-2">
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("No Events Found")}</h3>
          <p className="text-xs text-slate-500 max-w-sm mx-auto">
            {events.length === 0
                ? 'No campus events have been created yet. Click "+ Create New Event" to schedule your first event.'
                : 'No events match your current search and filter criteria.'}
          </p>
          {events.length === 0 && !showForm && (<button onClick={handleOpenCreateForm} className="mt-2 inline-flex items-center px-3 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition">
              {"+ "}{t("Create First Event")}</button>)}
        </div>) : (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/40 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{t("Event Details")}</th>
                  <th className="py-2.5 px-3">{t("Schedule & Venue")}</th>
                  <th className="py-2.5 px-3">{t("Student Application")}</th>
                  <th className="py-2.5 px-3">{t("Status")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Interested")}</th>
                  <th className="py-2.5 px-3 text-center">{t("Applicants")}</th>
                  <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {filteredEvents.map((event: any) => {
                const eventDate = new Date(event.event_date);
                return (<tr key={event.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-3 px-3">
                        <div className="flex items-start gap-3">
                          <div className="w-12 h-12 rounded-md bg-slate-100 dark:bg-slate-800 overflow-hidden flex-shrink-0 flex items-center justify-center border border-slate-200 dark:border-slate-700">
                            {event.image ? (<img src={event.image} alt={event.title} className="w-full h-full object-cover"/>) : (<span className="text-[10px] text-slate-400 font-medium">{t("Event")}</span>)}
                          </div>
                          <div className="space-y-0.5 max-w-xs sm:max-w-md">
                            <span className="font-semibold text-slate-900 dark:text-white block truncate">
                              {event.title}
                            </span>
                            {event.description && (<p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-1">
                                {event.description}
                              </p>)}
                            <div className="text-[10px] text-slate-400 flex items-center gap-1.5 pt-0.5">
                              <span>{t("By")}{' '}{event.created_by_name || event.created_by_type || 'Admin'}</span>
                              <span>•</span>
                              <span>{event.slug}</span>
                            </div>
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <div className="text-slate-800 dark:text-slate-200 font-medium text-xs">
                            {eventDate.toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        year: 'numeric',
                    })}
                            {', '}
                            {eventDate.toLocaleTimeString('en-US', {
                        hour: 'numeric',
                        minute: '2-digit',
                        hour12: true,
                    })}
                          </div>
                          <div className="text-slate-500 text-[11px] truncate max-w-[180px]">
                            {event.location || 'Campus Auditorium'}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <button type="button" onClick={() => handleToggleApplicable(event)} className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border transition cursor-pointer ${event.is_applicable
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`} title={t("Click to toggle whether students can apply")}>
                            {event.is_applicable ? 'Applicable (Open)' : 'Not Applicable (Info Only)'}
                          </button>
                          <div className="text-[10px] text-slate-400">
                            {event.is_applicable ? 'Students can register' : 'Students cannot apply'}
                          </div>
                        </div>
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        <button type="button" onClick={() => handleToggleActive(event)} className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-[10px] font-semibold border transition cursor-pointer ${event.is_active
                        ? 'bg-primary/10 text-primary border-primary/20'
                        : 'bg-secondary/10 text-secondary border-secondary/20'}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${event.is_active ? 'bg-primary' : 'bg-secondary'}`}/>
                          <span>{event.is_active ? 'Active' : 'Inactive'}</span>
                        </button>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary border border-secondary/20">
                          {event.interested_count || 0}
                        </span>
                      </td>

                      <td className="py-3 px-3 text-center whitespace-nowrap">
                        <button type="button" onClick={() => handleViewApplicants(event)} className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 hover:bg-primary/10 hover:text-primary dark:hover:text-primary text-slate-700 dark:text-slate-300 font-medium text-xs transition cursor-pointer">
                          {event.total_applicants || 0} {t("Registered")}</button>
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button type="button" onClick={() => handleViewApplicants(event)} className="px-2 py-1 text-xs text-slate-600 hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer font-medium" title={t("View applicants & export Excel")}>
                            {t("View")}</button>
                          <button type="button" onClick={() => handleOpenEditForm(event)} className="p-1 text-slate-500 hover:text-primary hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer" title={t("Edit event")}>
                            <FiEdit2 className="text-sm"/>
                          </button>
                          <button type="button" onClick={() => handleDeleteEvent(event)} className="p-1 text-slate-500 hover:text-secondary hover:bg-slate-100 dark:hover:bg-slate-800 rounded transition cursor-pointer" title={t("Delete event")}>
                            <FiTrash2 className="text-sm"/>
                          </button>
                        </div>
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>
        </div>)}

      {confirmTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md w-full max-w-md shadow-2xl p-5 space-y-4">
            <div className="flex items-center gap-2 text-secondary">
              <FiTrash2 className="text-lg"/>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {confirmTarget.type === 'event' ? 'Delete Campus Event' : 'Remove Event Applicant'}
              </h3>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              {confirmTarget.type === 'event'
                ? `Are you sure you want to permanently delete "${confirmTarget.item.title}"? All applicant registrations will also be removed.`
                : `Are you sure you want to remove "${confirmTarget.item.student_name}" from the applicant roster?`}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setConfirmTarget(null)} className="px-3 py-1.5 rounded-md text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={confirmDeleting} onClick={executeConfirmedDelete} className="px-3.5 py-1.5 rounded-md text-xs font-medium bg-secondary hover:bg-secondary-dark text-white shadow-xs transition cursor-pointer disabled:opacity-50 flex items-center justify-center min-w-[110px]">
                {confirmDeleting ? <Loader size="sm" variant="white"/> : <span>{t("Confirm Delete")}</span>}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
