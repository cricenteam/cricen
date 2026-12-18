'use client';
import React, { useState, useEffect, useRef, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { exportElementAsPdf } from 'src/lib/export/documentExporter';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { FiSave, FiList, FiTrash2, FiSearch, FiRefreshCw } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function CertificatesPage() {
  const { t: __t } = useTranslation('common');
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<'generate' | 'archive'>('generate');
    const [recipientType, setRecipientType] = useState<'student' | 'teacher' | 'officer' | 'other'>('student');
    const [students, setStudents] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [officers, setOfficers] = useState<any[]>([]);
    const [selectedEntity, setSelectedEntity] = useState<any>(null);

    const [recipientName, setRecipientName] = useState<string>('');
    const [recipientDesignation, setRecipientDesignation] = useState<string>('');
    const [recipientEmail, setRecipientEmail] = useState<string>('');
    const [recipientPhone, setRecipientPhone] = useState<string>('');

    const [awardTitle, setAwardTitle] = useState<string>('Certificate of Academic Excellence');
    const [certificateType, setCertificateType] = useState<string>('Academic Excellence');
    const [achievementDescription, setAchievementDescription] = useState<string>(
        'For securing First Rank with Outstanding Performance and exemplary dedication.'
    );
    const [certNo, setCertNo] = useState<string>(
        `CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`
    );
    const [eventDate, setEventDate] = useState<string>(
        new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    );
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const [isSaving, setIsSaving] = useState<boolean>(false);
    const [issuedCerts, setIssuedCerts] = useState<any[]>([]);
    const [loadingArchive, setLoadingArchive] = useState<boolean>(false);
    const [archiveSearch, setArchiveSearch] = useState<string>('');
    const [archiveType, setArchiveType] = useState<string>('all');
    const [recipientSearch, setRecipientSearch] = useState<string>('');
    const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);
    const printDocRef = useRef<any>(null);

    useEffect(() => {
        async function initData() {
            try {
                const [tplRes, stuRes, tchRes, offRes] = await Promise.all([
                    fetch(getApiEndpoint('staff/panel/templates?category=certificate')),
                    fetch(getApiEndpoint('staff/panel/graduated-students?limit=100')),
                    fetch(getApiEndpoint('staff/panel/teacher?limit=50')).catch(() => null),
                    fetch(getApiEndpoint('staff/panel/officers?limit=50')).catch(() => null),
                ]);

                const tplData = await tplRes.json();
                if (tplRes.ok && tplData.success) {
                    if (tplData.active_template) setActiveTemplate(tplData.active_template);
                    setAvailableTemplates(tplData.system_templates || []);
                }

                const stuData = await stuRes.json();
                if (stuRes.ok && stuData.success) {
                    const rawList = stuData.payload?.graduates || stuData.payload?.exits || [];
                    const list = rawList.map((g: any) => ({
                        ...g,
                        id: Number(g.student_id || g.id),
                        student_id: Number(g.student_id || g.id),
                        name: g.student_name || g.name || 'Graduated Student',
                    }));
                    setStudents(list);
                    if (list[0]?.name) {
                        setSelectedEntity(list[0]);
                        setRecipientName(list[0].name);
                        setRecipientDesignation([list[0].class_name, list[0].graduation_year ? `Batch ${list[0].graduation_year}` : null].filter(Boolean).join(' • '));
                    }
                }

                if (tchRes && tchRes.ok) {
                    const tchData = await tchRes.json();
                    setTeachers(tchData.payload?.teachers || tchData.teachers || []);
                }
                if (offRes && offRes.ok) {
                    const offData = await offRes.json();
                    setOfficers(offData.officers || offData.payload?.officers || []);
                }
            } catch (e) {
                console.warn('Notice loading certificate data:', e);
            }
        }
        initData();
    }, [getApiEndpoint]);

    const handleTypeSwitch = (nextType: 'student' | 'teacher' | 'officer' | 'other') => {
        setRecipientType(nextType);
        setSelectedEntity(null);
        setRecipientEmail('');
        setRecipientPhone('');
        if (nextType === 'student' && students[0]) {
            setSelectedEntity(students[0]);
            setRecipientName(students[0].name || '');
            setRecipientDesignation([students[0].class_name, students[0].section_name].filter(Boolean).join(' • '));
        } else if (nextType === 'teacher' && teachers[0]) {
            setSelectedEntity(teachers[0]);
            setRecipientName(teachers[0].name || '');
            setRecipientDesignation(teachers[0].designation_title || teachers[0].designation || 'Faculty');
        } else if (nextType === 'officer' && officers[0]) {
            setSelectedEntity(officers[0]);
            setRecipientName(officers[0].name || '');
            setRecipientDesignation(officers[0].designation || 'Administrative Officer');
        } else {
            setRecipientName('');
            setRecipientDesignation('');
        }
    };

    const handlePickRecipient = (item: any) => {
        setSelectedEntity(item);
        setRecipientName(item.name || '');
        setRecipientEmail(item.email || '');
        setRecipientPhone(item.phone || item.number || '');
        if (recipientType === 'student') {
            setRecipientDesignation([item.class_name, item.section_name].filter(Boolean).join(' • '));
        } else {
            setRecipientDesignation(item.designation_title || item.designation || '');
        }
    };

    const fetchIssuedCerts = useCallback(async () => {
        setLoadingArchive(true);
        try {
            const params = new URLSearchParams();
            if (archiveSearch.trim()) params.set('search', archiveSearch.trim());
            if (archiveType !== 'all') params.set('type', archiveType);
            const res = await fetch(getApiEndpoint(`staff/panel/certificates?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setIssuedCerts(data.payload?.certificates || []);
            } else {
                toast.error(data.error || 'Failed to fetch issued certificates.');
            }
        } catch {
            toast.error('Network error loading certificates.');
        } finally {
            setLoadingArchive(false);
        }
    }, [archiveSearch, archiveType, getApiEndpoint]);

    useEffect(() => {
        if (activeTab === 'archive') {
            fetchIssuedCerts();
        }
    }, [activeTab, fetchIssuedCerts]);

    const compileCertificate = () => {
        if (!activeTemplate) return null;
        const replacements: Record<string, any> = {
            '{{recipient_name}}': recipientName || 'Recipient Name',
            '{{student_name}}': recipientName || 'Recipient Name',
            '{{award_title}}': awardTitle,
            '{{achievement_description}}': achievementDescription,
            '{{reason_text}}': achievementDescription,
            '{{certificate_no}}': certNo,
            '{{recipient_id}}':
                selectedEntity?.registration_no ||
                selectedEntity?.employee_id ||
                selectedEntity?.id ||
                'CUSTOM',
            '{{event_date}}': eventDate,
            '{{issue_date}}': eventDate,
            '{{school_name}}': website?.name || 'Academic Institution',
            '{{institution_name}}': website?.name || 'Academic Institution',
            '{{school_address}}': website?.address || '',
            '{{institution_address}}': website?.address || '',
            '{{institution_logo}}': website?.logo_url || website?.logo || '',
        };
        return { replacements };
    };

    const handleIssueAndSaveCert = async () => {
        if (recipientType !== 'other' && !selectedEntity && !recipientName.trim()) {
            toast.error(`Please select a ${recipientType} or enter recipient name.`);
            return;
        }
        if (recipientType === 'other' && !recipientName.trim()) {
            toast.error('Recipient name is required.');
            return;
        }
        if (!awardTitle.trim()) {
            toast.error('Award title is required.');
            return;
        }
        setIsSaving(true);
        toast.loading('Issuing and recording Certificate...', { id: 'save-cert' });
        try {
            const res = await fetch(getApiEndpoint('staff/panel/certificates'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    recipient_type: recipientType,
                    student_id: recipientType === 'student' ? Number(selectedEntity?.student_id || selectedEntity?.id) || null : null,
                    teacher_id: recipientType === 'teacher' ? selectedEntity?.id || null : null,
                    officer_id: recipientType === 'officer' ? selectedEntity?.id || null : null,
                    recipient_name: recipientName.trim() || selectedEntity?.name,
                    recipient_designation: recipientDesignation.trim() || null,
                    recipient_email: recipientEmail.trim() || null,
                    recipient_phone: recipientPhone.trim() || null,
                    certificate_no: certNo,
                    template_id: activeTemplate?.id || null,
                    certificate_type: certificateType,
                    award_title: awardTitle,
                    achievement_description: achievementDescription,
                    event_date: new Date().toISOString().split('T')[0],
                    status: 'issued',
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(data.message || 'Certificate recorded successfully!', { id: 'save-cert' });
                setCertNo(`CERT-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`);
            } else {
                toast.error(data.error || 'Failed to record certificate.', { id: 'save-cert' });
            }
        } catch {
            toast.error('Network error recording certificate.', { id: 'save-cert' });
        } finally {
            setIsSaving(false);
        }
    };

    const handleExportPdf = async () => {
        if (!printDocRef.current) return;
        setIsExporting(true);
        toast.loading('Generating Official A4 PDF...', { id: 'cert-export' });
        try {
            await exportElementAsPdf(printDocRef.current, `Certificate_${(recipientName || 'Recipient').replace(/\s+/g, '_')}`, {
                widthMm: 297,
                heightMm: 210,
            });
            toast.success('Official Certificate PDF downloaded!', { id: 'cert-export' });
        } catch {
            toast.error('Failed to export PDF', { id: 'cert-export' });
        } finally {
            setIsExporting(false);
        }
    };

    const handleDeleteCert = async (certId: any) => {
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/certificates?id=${certId}`), { method: 'DELETE' });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Certificate record deleted.');
                setConfirmDeleteId(null);
                setIssuedCerts((prev) => prev.filter((c) => c.id !== certId));
            } else {
                toast.error(data.error || 'Failed to delete certificate.');
            }
        } catch {
            toast.error('Error deleting certificate.');
        }
    };

    const compiled = compileCertificate();
    const listForType =
        recipientType === 'student' ? students : recipientType === 'teacher' ? teachers : recipientType === 'officer' ? officers : [];

    return (
        <div className="w-full space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white">
                        {__t("Certificate Issuance & Download Registry")}</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {__t("Issue institutional certificates to students, teachers, officers, or external recipients using approved templates.")}</p>
                </div>

                <div className="flex items-center gap-2">
                    <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setActiveTab('generate')}
                            className={`px-3 py-1 rounded font-medium transition cursor-pointer ${
                                activeTab === 'generate'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            {__t("Issue Certificate")}</button>
                        <button
                            type="button"
                            onClick={() => setActiveTab('archive')}
                            className={`px-3 py-1 rounded font-medium transition cursor-pointer flex items-center gap-1.5 ${
                                activeTab === 'archive'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                            }`}
                        >
                            <FiList /> {__t("Issued Archive")}</button>
                    </div>

                    <Link
                        href={tenantUrl('/staff-panel/certificate-templates')}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300 transition-colors"
                    >
                        {__t("Select Template")}</Link>
                </div>
            </div>

            {activeTab === 'archive' ? (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">{__t("Category")}{":"}</span>
                            <select
                                value={archiveType}
                                onChange={(e) => setArchiveType(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200"
                            >
                                <option value="all">{__t("All Types")}</option>
                                <option value="Academic Excellence">{__t("Academic Excellence")}</option>
                                <option value="Merit & Honors">{__t("Merit & Honors")}</option>
                                <option value="Course Completion">{__t("Course Completion")}</option>
                                <option value="Service & Appreciation">{__t("Service & Appreciation")}</option>
                                <option value="Sports & Athletics">{__t("Sports & Athletics")}</option>
                            </select>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <div className="relative w-full sm:w-64">
                                <input
                                    type="text"
                                    value={archiveSearch}
                                    onChange={(e) => setArchiveSearch(e.target.value)}
                                    placeholder={__t("Search recipient, cert no...")}
                                    className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                                />
                                <FiSearch className="absolute left-2.5 top-2.5 text-slate-400 text-xs" />
                            </div>
                            <button
                                type="button"
                                onClick={fetchIssuedCerts}
                                className="p-2 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
                                title={__t("Refresh Archive")}
                            >
                                <FiRefreshCw className={loadingArchive ? 'animate-spin' : ''} />
                            </button>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
                        {loadingArchive ? (
                            <div className="py-16 flex flex-col items-center justify-center gap-2">
                                <div className="loader loader-sm" />
                            </div>
                        ) : issuedCerts.length === 0 ? (
                            <div className="p-12 text-center text-xs text-slate-400">
                                {__t("No issued certificates found in the archive.")}</div>
                        ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider border-b border-slate-200 dark:border-slate-800">
                                        <tr>
                                            <th className="px-3.5 py-2.5">{__t("Certificate #")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Recipient & Role")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Award Title")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Type & Date")}</th>
                                            <th className="px-3.5 py-2.5">{__t("Status")}</th>
                                            <th className="px-3.5 py-2.5 text-right">{__t("Actions")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {issuedCerts.map((c) => (
                                            <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                                <td className="px-3.5 py-2.5 font-mono font-medium text-slate-900 dark:text-white">
                                                    {c.certificate_no}
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <div className="font-medium text-slate-900 dark:text-white">
                                                        {c.student_name}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono uppercase">
                                                        {c.recipient_type || 'student'} {c.resolved_designation ? `• ${c.resolved_designation}` : ''}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-2.5 max-w-xs">
                                                    <div className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                                                        {c.award_title}
                                                    </div>
                                                    <div className="text-slate-500 text-[11px] truncate">
                                                        {c.achievement_description}
                                                    </div>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-[11px]">
                                                    <div>{c.certificate_type}</div>
                                                    <div className="text-slate-400 font-mono">{c.issue_date}</div>
                                                </td>
                                                <td className="px-3.5 py-2.5">
                                                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary-dark dark:text-secondary-light">
                                                        {c.status}
                                                    </span>
                                                </td>
                                                <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                                                    {confirmDeleteId === c.id ? (
                                                        <span className="inline-flex items-center gap-1">
                                                            <button
                                                                type="button"
                                                                onClick={() => handleDeleteCert(c.id)}
                                                                className="px-2 py-0.5 rounded bg-secondary text-white text-[10px] font-semibold cursor-pointer"
                                                            >
                                                                {__t("Confirm")}
                                                            </button>
                                                            <button
                                                                type="button"
                                                                onClick={() => setConfirmDeleteId(null)}
                                                                className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] cursor-pointer"
                                                            >
                                                                {__t("Cancel")}
                                                            </button>
                                                        </span>
                                                    ) : (
                                                        <button
                                                            type="button"
                                                            onClick={() => setConfirmDeleteId(c.id)}
                                                            className="p-1 rounded text-slate-400 hover:text-primary dark:hover:text-primary-light cursor-pointer"
                                                            title={__t("Delete Certificate")}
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
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                    <div className="lg:col-span-4 space-y-4">
                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                {__t("1. Recipient Type & Selection")}</h3>

                            <div className="grid grid-cols-4 gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded text-[11px]">
                                {(['student', 'teacher', 'officer', 'other'] as const).map((t) => (
                                    <button
                                        key={t}
                                        type="button"
                                        onClick={() => handleTypeSwitch(t)}
                                        className={`py-1 rounded font-semibold capitalize cursor-pointer ${
                                            recipientType === t
                                                ? 'bg-primary text-white shadow-2xs'
                                                : 'text-slate-600 dark:text-slate-300'
                                        }`}
                                    >
                                        {t}
                                    </button>
                                ))}
                            </div>

                            {recipientType !== 'other' && (
                                <div className="space-y-2">
                                    <input
                                        type="text"
                                        value={recipientSearch}
                                        onChange={(e) => setRecipientSearch(e.target.value)}
                                        placeholder={recipientType === 'student' ? __t("Search graduated students...") : __t("Filter list...")}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    />
                                    <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded divide-y divide-slate-100 dark:divide-slate-800">
                                        {listForType.filter((item) => {
                                            if (!recipientSearch.trim()) return true;
                                            const q = recipientSearch.toLowerCase();
                                            return (
                                                String(item.name || '').toLowerCase().includes(q) ||
                                                String(item.registration_no || '').toLowerCase().includes(q) ||
                                                String(item.email || '').toLowerCase().includes(q)
                                            );
                                        }).length === 0 ? (
                                            <div className="p-3 text-center text-xs text-slate-400 space-y-1">
                                                <p>
                                                    {recipientType === 'student'
                                                        ? __t("No graduated students found. Only graduated students can receive academic certificates.")
                                                        : `${__t("No")} ${recipientType} ${__t("records loaded.")}`}
                                                </p>
                                                {recipientType === 'student' && (
                                                    <Link href={tenantUrl('/staff-panel/graduated-students')} className="inline-block text-[11px] font-semibold text-primary hover:underline">
                                                        {__t("Mark Graduated Students →")}
                                                    </Link>
                                                )}
                                            </div>
                                        ) : (
                                            listForType
                                                .filter((item) => {
                                                    if (!recipientSearch.trim()) return true;
                                                    const q = recipientSearch.toLowerCase();
                                                    return (
                                                        String(item.name || '').toLowerCase().includes(q) ||
                                                        String(item.registration_no || '').toLowerCase().includes(q) ||
                                                        String(item.email || '').toLowerCase().includes(q)
                                                    );
                                                })
                                                .map((item) => (
                                                    <div
                                                        key={item.id}
                                                        onClick={() => handlePickRecipient(item)}
                                                        className={`p-2 text-xs flex items-center justify-between cursor-pointer transition ${
                                                            selectedEntity?.id === item.id
                                                                ? 'bg-primary/10 font-semibold text-primary-dark dark:text-primary-light'
                                                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        <div>
                                                            <p className="font-medium">{item.name}</p>
                                                            <p className="text-[10px] text-slate-400 font-mono">
                                                                {item.registration_no || item.employee_id || item.email || `#${item.id}`}
                                                            </p>
                                                        </div>
                                                        <span className="text-[10px] text-slate-500">
                                                            {item.graduation_year ? `Grad ${item.graduation_year}` : item.class_name || item.designation_title || item.designation || ''}
                                                        </span>
                                                    </div>
                                                ))
                                        )}
                                    </div>
                                </div>
                            )}

                            <div className="space-y-2 text-xs pt-1">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Recipient Full Name")}</label>
                                    <input
                                        type="text"
                                        value={recipientName}
                                        onChange={(e) => setRecipientName(e.target.value)}
                                        placeholder={__t("Enter recipient full name")}
                                        className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-2">
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Role / Designation")}</label>
                                        <input
                                            type="text"
                                            value={recipientDesignation}
                                            onChange={(e) => setRecipientDesignation(e.target.value)}
                                            placeholder={__t("e.g. Guest Speaker")}
                                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Phone / Contact")}</label>
                                        <input
                                            type="text"
                                            value={recipientPhone}
                                            onChange={(e) => setRecipientPhone(e.target.value)}
                                            placeholder={__t("Optional")}
                                            className="w-full px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
                            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                                {__t("2. Certificate Particulars")}</h3>

                            <div className="grid grid-cols-2 gap-2 text-xs">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Certificate Type")}</label>
                                    <select
                                        value={certificateType}
                                        onChange={(e) => setCertificateType(e.target.value)}
                                        className="w-full text-xs px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    >
                                        <option value="Academic Excellence">{__t("Academic Excellence")}</option>
                                        <option value="Merit & Honors">{__t("Merit & Honors")}</option>
                                        <option value="Course Completion">{__t("Course Completion")}</option>
                                        <option value="Service & Appreciation">{__t("Service & Appreciation")}</option>
                                        <option value="Sports & Athletics">{__t("Sports & Athletics")}</option>
                                        <option value="Special Achievement">{__t("Special Achievement")}</option>
                                    </select>
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">Template (Read-Only)</label>
                                    <select
                                        value={activeTemplate?.system_template_id || activeTemplate?.id || ''}
                                        onChange={(e) => {
                                            const picked = availableTemplates.find((t) => String(t.id) === e.target.value);
                                            if (picked) setActiveTemplate(picked);
                                        }}
                                        className="w-full text-xs px-2 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    >
                                        {activeTemplate && <option value={activeTemplate.id}>{activeTemplate.name}</option>}
                                        {availableTemplates
                                            .filter((t) => t.id !== activeTemplate?.id)
                                            .map((t) => (
                                                <option key={t.id} value={t.id}>
                                                    {t.name}
                                                </option>
                                            ))}
                                    </select>
                                </div>
                            </div>

                            <div className="text-xs">
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Award Title")}</label>
                                <input
                                    type="text"
                                    value={awardTitle}
                                    onChange={(e) => setAwardTitle(e.target.value)}
                                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                />
                            </div>

                            <div className="text-xs">
                                <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Achievement / Citation")}</label>
                                <textarea
                                    rows={3}
                                    value={achievementDescription}
                                    onChange={(e) => setAchievementDescription(e.target.value)}
                                    className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-3 text-xs">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Certificate #")}</label>
                                    <input
                                        type="text"
                                        value={certNo}
                                        onChange={(e) => setCertNo(e.target.value)}
                                        className="w-full font-mono text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-500 mb-1">{__t("Event / Issue Date")}</label>
                                    <input
                                        type="text"
                                        value={eventDate}
                                        onChange={(e) => setEventDate(e.target.value)}
                                        className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                                    />
                                </div>
                            </div>

                            <div className="pt-2">
                                <button
                                    type="button"
                                    onClick={handleIssueAndSaveCert}
                                    disabled={isSaving}
                                    className="w-full py-2 px-3 rounded bg-secondary hover:bg-secondary-dark text-white font-medium text-xs shadow-xs cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                                >
                                    <FiSave /> {isSaving ? 'Issuing...' : 'Issue & Save Certificate'}
                                </button>
                            </div>
                        </div>
                    </div>

                    <div className="lg:col-span-8 flex flex-col items-center space-y-3">
                        <div className="w-full flex items-center justify-end gap-2">
                            <button
                                type="button"
                                onClick={handleExportPdf}
                                disabled={isExporting}
                                className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium shadow-xs cursor-pointer disabled:opacity-50"
                            >
                                {__t("Download A4 PDF")}</button>
                        </div>

                        <div className="w-full bg-slate-100 dark:bg-slate-950 p-4 rounded border border-slate-200 dark:border-slate-800 overflow-auto flex justify-center">
                            {compiled ? (
                                <div
                                    ref={printDocRef}
                                    className="bg-white shadow-md text-slate-900"
                                    style={{ width: '842px', minHeight: '595px', boxSizing: 'border-box' }}
                                >
                                    <DocumentTemplateRenderer template={activeTemplate} replacements={compiled.replacements} />
                                </div>
                            ) : (
                                <div className="p-12 text-center text-xs text-slate-400">{__t("Loading certificate preview...")}</div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
