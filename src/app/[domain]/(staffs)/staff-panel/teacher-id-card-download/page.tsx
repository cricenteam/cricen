'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsJpeg, exportElementAsPdf, exportMultipleCardsAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiSave, FiList, FiTrash2, FiSearch, FiRefreshCw } from 'react-icons/fi';

export default function TeacherIdCardDownloadPage() {
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<'generate' | 'archive'>('generate');
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [selectedIds, setSelectedIds] = useState<any[]>([]);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [teacherSettings, setTeacherSettings] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [issuedCards, setIssuedCards] = useState<any[]>([]);
    const [loadingArchive, setLoadingArchive] = useState<boolean>(false);
    const [archiveSearch, setArchiveSearch] = useState<string>('');
    const [archiveStatus, setArchiveStatus] = useState<string>('all');
    const [cardSideView, setCardSideView] = useState<'both' | 'front' | 'back'>('both');
    const [cardToDelete, setCardToDelete] = useState<any>(null);
    const [deletingCard, setDeletingCard] = useState<boolean>(false);

    const cardFrontRefs = useRef<Record<string, any>>({});
    const cardBackRefs = useRef<Record<string, any>>({});

    useEffect(() => {
        let active = true;
        async function initData() {
            try {
                const [tplRes, teacherRes] = await Promise.all([
                    fetch(getApiEndpoint('staff/panel/templates?category=teacher_id_card')),
                    fetch(getApiEndpoint('staff/panel/teacher'))
                ]);
                const tplData = await tplRes.json();
                const data = await teacherRes.json();
                if (!active) return;
                if (tplRes.ok && tplData.success && tplData.active_template) {
                    setActiveTemplate(tplData.active_template);
                }
                if (teacherRes.ok && data.success) {
                    const list = data.payload?.teachers || data.teachers || [];
                    setTeachers(list);
                    setSelectedIds(list.map((t: any) => t.id));
                    if (data.settings) setTeacherSettings(data.settings);
                    if (data.academicConfig) setAcademicConfig(data.academicConfig);
                    if (data.permissions) setPermissions(data.permissions);
                }
            } catch (e) {
                console.warn('Notice loading teacher data:', e);
            } finally {
                if (active) setHasFetched(true);
            }
        }
        initData();
        return () => {
            active = false;
        };
    }, [getApiEndpoint]);

    const fetchIssuedArchive = useCallback(async () => {
        setLoadingArchive(true);
        try {
            const params = new URLSearchParams();
            if (archiveSearch.trim()) params.set('search', archiveSearch.trim());
            if (archiveStatus !== 'all') params.set('status', archiveStatus);
            const res = await fetch(getApiEndpoint(`staff/panel/teacher-ids?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setIssuedCards(data.payload?.id_cards || []);
                if (data.permissions) setPermissions(data.permissions);
                if (data.settings) setTeacherSettings(data.settings);
            } else {
                toast.error(data.error || 'Failed to fetch issued faculty cards.');
            }
        } catch {
            toast.error('Network error loading faculty cards.');
        } finally {
            setLoadingArchive(false);
        }
    }, [archiveSearch, archiveStatus, getApiEndpoint]);

    useEffect(() => {
        if (activeTab === 'archive') {
            fetchIssuedArchive();
        }
    }, [activeTab, fetchIssuedArchive]);

    const filteredTeachers = teachers.filter((t) =>
        (t.name || '').toLowerCase().includes(searchTerm.toLowerCase()) ||
        (t.code || t.employee_id || '').toLowerCase().includes(searchTerm.toLowerCase())
    );
    const selectedTeachers = filteredTeachers.filter((t) => selectedIds.includes(t.id));

    const toggleSelectAll = () => {
        if (selectedIds.length === filteredTeachers.length) {
            setSelectedIds([]);
        } else {
            setSelectedIds(filteredTeachers.map((t) => t.id));
        }
    };

    const toggleSelect = (id: any) => {
        setSelectedIds((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
    };

    const handleIssueAndSave = async () => {
        if (selectedIds.length === 0) {
            toast.error('Please select at least one teacher.');
            return;
        }
        setIsSaving(true);
        toast.loading(`Issuing and recording ${selectedIds.length} faculty cards...`, { id: 'save-faculty-ids' });
        try {
            const res = await fetch(getApiEndpoint('staff/panel/teacher-ids'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    teacher_ids: selectedIds,
                    template_id: activeTemplate?.id || null,
                    valid_upto: '31 Dec 2028',
                    card_status: 'active',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Faculty ID cards recorded successfully.', { id: 'save-faculty-ids' });
            } else {
                toast.error(data.error || 'Failed to record faculty ID cards.', { id: 'save-faculty-ids' });
            }
        } catch {
            toast.error('Network error recording faculty ID cards.', { id: 'save-faculty-ids' });
        } finally {
            setIsSaving(false);
        }
    };

    const compileTeacherCard = (teacher: any) => {
        if (!activeTemplate) return null;
        let frontHtml = activeTemplate.html_content || '';
        let backHtml = activeTemplate.html_back_content || '';
        const css = activeTemplate.css_content || '';
        const idPrefix = teacherSettings?.id_card_prefix || 'FAC-';
        const fallbackCode = `${idPrefix}${teacher.id}`;
        const designationLabel = teacher.designation_title || teacher.designation_name || teacher.designation || 'Faculty Member';
        const departmentLabel = teacher.department_name || teacher.department || (academicConfig?.use_department ? (academicConfig?.labels?.department || 'Department') : (website?.name || 'Faculty'));

        const replacements: Record<string, string> = {
            '{{teacher_name}}': teacher.name || teacher.teacher_name || 'Faculty Member',
            '{{name}}': teacher.name || teacher.teacher_name || 'Faculty Member',
            '{{designation}}': designationLabel,
            '{{designation_name}}': designationLabel,
            '{{department}}': departmentLabel,
            '{{department_name}}': departmentLabel,
            '{{employee_id}}': teacher.employee_id || teacher.code || fallbackCode,
            '{{code}}': teacher.code || teacher.employee_id || fallbackCode,
            '{{teacher_id}}': teacher.employee_id || teacher.code || fallbackCode,
            '{{joining_date}}': teacher.joining_date ? new Date(teacher.joining_date).toLocaleDateString() : '—',
            '{{card_number}}': teacher.card_number || fallbackCode,
            '{{valid_upto}}': teacher.valid_upto || '31 Dec 2028',
            '{{barcode}}': `*${idPrefix.replace(/[^A-Z0-9]/gi, '')}${teacher.id}*`,
            '{{qr_code}}': website?.domain ? `https://${website.domain}/verify/${idPrefix}${teacher.id}` : '',
            '{{gender}}': teacher.gender || '—',
            '{{blood_group}}': teacher.blood_group || 'O+',
            '{{date_of_birth}}': teacher.date_of_birth ? new Date(teacher.date_of_birth).toLocaleDateString() : '—',
            '{{dob}}': teacher.date_of_birth ? new Date(teacher.date_of_birth).toLocaleDateString() : '—',
            '{{religion}}': teacher.religion || '—',
            '{{teacher_photo}}': teacher.photo_url || teacher.image || teacher.teacher_photo_url || '/default-avatar.png',
            '{{photo_url}}': teacher.photo_url || teacher.image || teacher.teacher_photo_url || '/default-avatar.png',
            '{{email}}': teacher.email || '—',
            '{{phone}}': teacher.phone || teacher.number || '—',
            '{{number}}': teacher.number || teacher.phone || '—',
            '{{emergency_contact}}': teacher.emergency_contact || teacher.phone || website?.phone || '—',
            '{{address}}': teacher.address || '—',
            '{{present_address}}': teacher.address || '—',
            '{{permanent_address}}': teacher.permanent_address || teacher.address || '—',
            '{{institution_name}}': website?.name || 'Educational Institution',
            '{{school_name}}': website?.name || 'Educational Institution',
            '{{institution_logo}}': website?.logo_url || '/school-logo.png',
            '{{school_logo}}': website?.logo_url || '/school-logo.png',
            '{{institution_address}}': website?.address || 'Main Campus',
            '{{institution_phone}}': website?.phone || '—',
            '{{institution_email}}': website?.email || '',
            '{{website_url}}': website?.domain ? `https://${website.domain}` : '',
            '{{signatory_title}}': 'Principal / Dean',
            '{{signature_url}}': '',
        };

        Object.entries(replacements).forEach(([k, v]) => {
            const reg = new RegExp(k.replace(/([{}])/g, '\\$1'), 'g');
            frontHtml = frontHtml.replace(reg, v);
            if (backHtml) {
                backHtml = backHtml.replace(reg, v);
            }
        });
        return { frontHtml, backHtml, css, replacements };
    };

    const handleDownloadSingleJpeg = async (teacher: any) => {
        const frontEl = cardFrontRefs.current[teacher.id];
        const backEl = cardBackRefs.current[teacher.id];
        try {
            toast.loading(`Exporting JPEG for ${teacher.name}...`, { id: 'teacher-export' });
            if (cardSideView === 'both') {
                if (frontEl) await exportElementAsJpeg(frontEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Front`);
                if (backEl) await exportElementAsJpeg(backEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Back`);
            } else if (cardSideView === 'back' && backEl) {
                await exportElementAsJpeg(backEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Back`);
            } else if (frontEl) {
                await exportElementAsJpeg(frontEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Front`);
            }
            toast.success('JPEG downloaded successfully.', { id: 'teacher-export' });
        } catch {
            toast.error('Failed to export JPEG', { id: 'teacher-export' });
        }
    };

    const handleDownloadSinglePdf = async (teacher: any) => {
        const frontEl = cardFrontRefs.current[teacher.id];
        const backEl = cardBackRefs.current[teacher.id];
        try {
            toast.loading(`Exporting PDF for ${teacher.name}...`, { id: 'teacher-export' });
            const options: any = {
                widthMm: activeTemplate?.dimension_width || 86,
                heightMm: activeTemplate?.dimension_height || 54,
            };
            if (cardSideView === 'both' && frontEl && backEl) {
                await exportMultipleCardsAsPdf([frontEl, backEl], `Faculty_ID_${teacher.employee_id || teacher.name}_DualSided`, options);
            } else if (cardSideView === 'back' && backEl) {
                await exportElementAsPdf(backEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Back`, options);
            } else if (frontEl) {
                await exportElementAsPdf(frontEl, `Faculty_ID_${teacher.employee_id || teacher.name}_Front`, options);
            }
            toast.success('PDF downloaded successfully.', { id: 'teacher-export' });
        } catch {
            toast.error('Failed to export PDF', { id: 'teacher-export' });
        }
    };

    const handleBatchPdfDownload = async () => {
        let targetElements: any[] = [];
        if (cardSideView === 'both') {
            targetElements = selectedTeachers.flatMap((t) => [
                cardFrontRefs.current[t.id],
                cardBackRefs.current[t.id],
            ]).filter(Boolean);
        } else if (cardSideView === 'back') {
            targetElements = selectedTeachers.map((t) => cardBackRefs.current[t.id]).filter(Boolean);
        } else {
            targetElements = selectedTeachers.map((t) => cardFrontRefs.current[t.id]).filter(Boolean);
        }
        if (targetElements.length === 0) {
            toast.error('Please select at least one teacher card.');
            return;
        }
        setIsExporting(true);
        toast.loading(`Generating PDF (${cardSideView.toUpperCase()}) for ${selectedTeachers.length} faculty cards...`, { id: 'teacher-batch' });
        try {
            await exportMultipleCardsAsPdf(targetElements, `Faculty_ID_Cards_${cardSideView}_Batch`, {
                widthMm: activeTemplate?.dimension_width || 86,
                heightMm: activeTemplate?.dimension_height || 54,
            });
            toast.success('Batch PDF generated and downloaded.', { id: 'teacher-batch' });
        } catch (e: any) {
            toast.error(e.message || 'Error generating batch PDF', { id: 'teacher-batch' });
        } finally {
            setIsExporting(false);
        }
    };

    const handleDeleteIssuedFacultyCard = async () => {
        if (!cardToDelete) return;
        try {
            setDeletingCard(true);
            const res = await fetch(getApiEndpoint(`staff/panel/teacher-ids?id=${cardToDelete.id}`), {
                method: 'DELETE',
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Faculty card record deleted.');
                setIssuedCards((prev) => prev.filter((c) => c.id !== cardToDelete.id));
                setCardToDelete(null);
            } else {
                toast.error(data.error || 'Failed to delete card.');
            }
        } catch {
            toast.error('Error deleting faculty card.');
        } finally {
            setDeletingCard(false);
        }
    };

    if (!hasFetched) {
        return (
            <div className="w-full min-h-[320px] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800 print:hidden">
                <div>
                    <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">
                        Teacher ID Card Generation &amp; Registry
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        Generate faculty identification passes, persist issued records, and export print-ready files.
                    </p>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('generate')}
                            className={`px-3 py-1 rounded font-medium transition cursor-pointer ${
                                activeTab === 'generate'
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            Generate Cards
                        </button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('archive')}
                            className={`px-3 py-1 rounded font-medium transition cursor-pointer flex items-center gap-1.5 ${
                                activeTab === 'archive'
                                    ? 'bg-primary text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                            }`}
                        >
                            <FiList /> Issued Registry
                        </button>
                    </div>

                    <Link
                        href={tenantUrl('/staff-panel/teacher-id-card-templates')}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
                    >
                        Change Template
                    </Link>
                </div>
            </div>

            {activeTab === 'archive' ? (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">Status:</span>
                            <select
                                value={archiveStatus}
                                onChange={(e) => setArchiveStatus(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary"
                            >
                                <option value="all">All</option>
                                <option value="active">Active</option>
                                <option value="expired">Expired</option>
                                <option value="lost">Lost</option>
                                <option value="revoked">Revoked</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <div className="relative w-full sm:w-64">
                                <input
                                    type="text"
                                    placeholder="Search Card # or name..."
                                    aria-label="Search by Card #, Teacher name"
                                    value={archiveSearch}
                                    onChange={(e) => setArchiveSearch(e.target.value)}
                                    className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                                />
                                <FiSearch className="absolute left-2.5 top-2 text-slate-400 text-xs" />
                            </div>
                            <button
                                type="button"
                                onClick={fetchIssuedArchive}
                                className="p-2 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                                title="Refresh Registry"
                            >
                                <FiRefreshCw className={loadingArchive ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
                        {loadingArchive ? (
                            <div className="py-12 flex items-center justify-center">
                                <div className="loader loader-sm" />
                            </div>
                        ) : issuedCards.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400">
                                No issued faculty ID cards found.
                            </div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3.5 py-2.5">Card Number</th>
                                            <th className="px-3.5 py-2.5">Faculty Member</th>
                                            <th className="px-3.5 py-2.5">Designation</th>
                                            <th className="px-3.5 py-2.5">Issue &amp; Expiry</th>
                                            <th className="px-3.5 py-2.5">Status</th>
                                            <th className="px-3.5 py-2.5 text-right">Actions</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {issuedCards.map((card) => (
                                            <tr key={card.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900 dark:text-white">
                                                    {card.card_number}
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <div className="font-medium text-slate-900 dark:text-white">
                                                        {card.teacher_name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        ID: {card.employee_id} | Phone: {card.phone || '—'}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-slate-600 dark:text-slate-400">
                                                    <div>{card.designation_name || 'Faculty Member'}</div>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-[11px] font-mono">
                                                    <div>Issued: {card.issue_date}</div>
                                                    <div className="text-slate-400">Valid: {card.valid_upto || card.expiry_date}</div>
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                                                        card.card_status === 'active'
                                                            ? 'bg-secondary/10 text-secondary border border-secondary/20'
                                                            : 'bg-primary/10 text-primary border border-primary/20'
                                                    }`}>
                                                        {card.card_status}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right">
                                                    {permissions?.canDelete !== false && (
                                                        <button
                                                            type="button"
                                                            onClick={() => setCardToDelete(card)}
                                                            className="p-1 rounded text-slate-400 hover:text-primary cursor-pointer"
                                                            title="Delete Card Record"
                                                        >
                                                            <FiTrash2 />
                                                        </button>
                                                    )}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 print:hidden">
                        <div className="flex items-center gap-2">
                            <input
                                type="text"
                                placeholder="Filter faculty..."
                                aria-label="Search faculty"
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-48 sm:w-64 focus:outline-hidden focus:ring-1 focus:ring-primary"
                            />
                            <span className="text-xs text-slate-500 font-medium">
                                ({selectedIds.length} of {filteredTeachers.length} selected)
                            </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
                                <button
                                    type="button"
                                    onClick={() => setCardSideView('both')}
                                    className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                        cardSideView === 'both'
                                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                    }`}
                                >
                                    Both Sides
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCardSideView('front')}
                                    className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                        cardSideView === 'front'
                                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                    }`}
                                >
                                    Front Only
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setCardSideView('back')}
                                    className={`px-2.5 py-1 rounded font-medium transition cursor-pointer ${
                                        cardSideView === 'back'
                                            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                            : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                                    }`}
                                >
                                    Back Only
                                </button>
                            </div>

                            <button
                                type="button"
                                onClick={toggleSelectAll}
                                className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium cursor-pointer"
                            >
                                {selectedIds.length === filteredTeachers.length ? 'Deselect All' : 'Select All'}
                            </button>

                            {permissions?.canCreate !== false && (
                                <button
                                    type="button"
                                    onClick={handleIssueAndSave}
                                    disabled={selectedIds.length === 0 || isSaving}
                                    className="px-3 py-1.5 rounded bg-secondary hover:bg-secondary/90 text-white text-xs font-semibold shadow-xs cursor-pointer flex items-center gap-1.5 disabled:opacity-50"
                                >
                                    <FiSave /> {isSaving ? 'Issuing...' : `Issue & Save (${selectedIds.length})`}
                                </button>
                            )}

                            <button
                                type="button"
                                onClick={handleBatchPdfDownload}
                                disabled={selectedIds.length === 0 || isExporting}
                                className="px-3 py-1.5 bg-primary hover:bg-primary/90 text-white rounded text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
                            >
                                {isExporting ? 'Generating PDF...' : `Download Batch PDF (${selectedIds.length})`}
                            </button>
                        </div>
                    </div>

                    {filteredTeachers.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 print:hidden">
                            {filteredTeachers.map((t) => {
                                const isChecked = selectedIds.includes(t.id);
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        onClick={() => toggleSelect(t.id)}
                                        className={`px-2.5 py-1 rounded text-[11px] font-medium border transition cursor-pointer ${
                                            isChecked
                                                ? 'bg-primary/10 text-primary border-primary/30'
                                                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-800'
                                        }`}
                                    >
                                        {t.name}
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {selectedTeachers.length === 0 ? (
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 text-center text-xs text-slate-500">
                            No faculty selected or matching your search.
                        </div>
                    ) : (
                        <div className={`grid grid-cols-1 ${cardSideView === 'both' ? 'md:grid-cols-2 xl:grid-cols-2' : 'sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4'} gap-4 print:grid-cols-2`}>
                            {selectedTeachers.map((t) => {
                                const cardData = compileTeacherCard(t);
                                const cardWidth = activeTemplate ? `${activeTemplate.dimension_width * 3.7795}px` : '325px';
                                const cardHeight = activeTemplate ? `${activeTemplate.dimension_height * 3.7795}px` : '204px';
                                return (
                                    <div key={t.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 flex flex-col justify-between shadow-2xs gap-3 print:border-none print:shadow-none">
                                        <div className={`flex flex-wrap justify-center items-center gap-3 overflow-hidden bg-slate-50 dark:bg-slate-950 p-3 rounded ${cardSideView === 'both' ? 'sm:flex-row' : ''}`}>
                                            {cardData ? (
                                                <>
                                                    {(cardSideView === 'both' || cardSideView === 'front') && (
                                                        <div className="flex flex-col items-center gap-1.5">
                                                            {cardSideView === 'both' && (
                                                                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                                                                    Front Side
                                                                </span>
                                                            )}
                                                            <div
                                                                ref={(el) => {
                                                                    cardFrontRefs.current[t.id] = el;
                                                                }}
                                                                className="rounded overflow-hidden shadow-xs bg-white text-slate-900 border border-slate-200 dark:border-slate-800"
                                                                style={{ width: cardWidth, height: cardHeight, maxWidth: '100%' }}
                                                            >
                                                                <DocumentTemplateRenderer template={activeTemplate} side="front" replacements={cardData.replacements} className="w-full h-full" />
                                                            </div>
                                                        </div>
                                                    )}

                                                    {(cardSideView === 'both' || cardSideView === 'back') && (
                                                        <div className="flex flex-col items-center gap-1.5">
                                                            {cardSideView === 'both' && (
                                                                <span className="text-[10px] uppercase font-bold tracking-wider text-slate-500 dark:text-slate-400">
                                                                    Back Side
                                                                </span>
                                                            )}
                                                            <div
                                                                ref={(el) => {
                                                                    cardBackRefs.current[t.id] = el;
                                                                }}
                                                                className="rounded overflow-hidden shadow-xs bg-white text-slate-900 border border-slate-200 dark:border-slate-800"
                                                                style={{ width: cardWidth, height: cardHeight, maxWidth: '100%' }}
                                                            >
                                                                <DocumentTemplateRenderer template={activeTemplate} side="back" replacements={cardData.replacements} className="w-full h-full" />
                                                            </div>
                                                        </div>
                                                    )}
                                                </>
                                            ) : (
                                                <div className="p-8 flex justify-center items-center">
                                                    <div className="loader loader-sm" />
                                                </div>
                                            )}
                                        </div>

                                        <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between text-xs print:hidden">
                                            <span className="font-medium text-slate-900 dark:text-white truncate max-w-[140px]" title={t.name}>
                                                {t.name}
                                            </span>
                                            <div className="flex items-center gap-1.5">
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSingleJpeg(t)}
                                                    className="px-2 py-1 rounded text-[11px] font-medium border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                                                    title={`Download ${cardSideView.toUpperCase()} as JPEG`}
                                                >
                                                    JPEG
                                                </button>
                                                <button
                                                    type="button"
                                                    onClick={() => handleDownloadSinglePdf(t)}
                                                    className="px-2 py-1 rounded text-[11px] font-medium bg-primary text-white hover:bg-primary/90 cursor-pointer"
                                                    title={`Download ${cardSideView.toUpperCase()} as PDF`}
                                                >
                                                    PDF
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {cardToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-xs">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg max-w-sm w-full p-5 space-y-4 shadow-xl">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Delete Faculty ID Card</h3>
                        <p className="text-xs text-slate-600 dark:text-slate-400">
                            Are you sure you want to delete the issued ID card record #{cardToDelete.card_number} for {cardToDelete.teacher_name}?
                        </p>
                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setCardToDelete(null)}
                                className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                disabled={deletingCard}
                                onClick={handleDeleteIssuedFacultyCard}
                                className="px-3 py-1.5 rounded text-xs bg-primary hover:bg-primary/90 text-white font-medium disabled:opacity-50 cursor-pointer"
                            >
                                {deletingCard ? 'Deleting...' : 'Delete Card'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
