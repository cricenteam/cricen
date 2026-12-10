'use client';
import React, { useState, useEffect, useCallback, useRef, Suspense } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import DocumentTemplateRenderer from 'src/component/templates/DocumentTemplateRenderer';
import { exportElementAsJpeg, exportElementAsPdf } from 'src/lib/export/documentExporter';
import {
    FiSearch,
    FiCheckCircle,
    FiDownload,
    FiPrinter,
    FiFileText,
    FiEye,
    FiX,
} from 'react-icons/fi';

function AdmitCardDownloadContent() {
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialExam = searchParams.get('exam_id') || 'all';
    const { website, getApiEndpoint, tenantUrl } = useTenantWebsite();

    const [mode, setMode] = useState<'exam' | 'admission'>('exam');
    const [activeTemplate, setActiveTemplate] = useState<any>(null);
    const [availableTemplates, setAvailableTemplates] = useState<any[]>([]);

    const [candidates, setCandidates] = useState<any[]>([]);
    const [meta, setMeta] = useState<any>({ classes: [], exams: [] });
    const [loading, setLoading] = useState<boolean>(true);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedExam, setSelectedExam] = useState<string>(initialExam);
    const [selectedClass, setSelectedClass] = useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 20, total: 0, totalPages: 1 });

    const [circulars, setCirculars] = useState<any[]>([]);
    const [selectedCircular, setSelectedCircular] = useState<string>('all');
    const [applicants, setApplicants] = useState<any[]>([]);
    const [admLoading, setAdmLoading] = useState<boolean>(false);

    const [previewItem, setPreviewItem] = useState<any>(null);
    const [isExporting, setIsExporting] = useState<boolean>(false);
    const printRef = useRef<HTMLDivElement | null>(null);

    useEffect(() => {
        async function loadTpl() {
            try {
                const res = await fetch(getApiEndpoint('staff/panel/templates?category=admit_card'));
                const data = await res.json();
                if (res.ok && data.success) {
                    if (data.active_template) setActiveTemplate(data.active_template);
                    setAvailableTemplates(data.system_templates || []);
                }
            } catch (e) {
                console.warn('Notice loading admit card template:', e);
            }
        }
        loadTpl();
    }, [getApiEndpoint]);

    useEffect(() => {
        if (!domain) return;
        async function loadMeta() {
            try {
                const [examRes, admRes] = await Promise.all([
                    fetch(`/api/${domain}/exams/meta`),
                    fetch(getApiEndpoint('staff/panel/admissions')),
                ]);
                if (examRes.ok) {
                    const data = await examRes.json();
                    setMeta({ classes: data.classes || [], exams: data.exams || [] });
                }
                if (admRes.ok) {
                    const admData = await admRes.json();
                    setCirculars(admData.admissions || admData.payload?.admissions || []);
                }
            } catch (err) {
                console.warn('Metadata notice:', err);
            }
        }
        loadMeta();
    }, [domain, getApiEndpoint]);

    const fetchCandidates = useCallback(async (page = 1) => {
        if (!domain) return;
        setLoading(true);
        try {
            const qParams = new URLSearchParams({ page: String(page), limit: '20' });
            if (searchTerm) qParams.append('search', searchTerm);
            if (selectedExam !== 'all') qParams.append('exam_id', selectedExam);
            if (selectedClass !== 'all') qParams.append('class_id', selectedClass);
            if (selectedStatus !== 'all') qParams.append('candidate_status', selectedStatus);
            const res = await fetch(`/api/${domain}/exams/candidates?${qParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setCandidates(data.candidates || []);
                if (data.pagination) setPagination(data.pagination);
            }
        } catch (err) {
            console.error('Error fetching candidates:', err);
        } finally {
            setLoading(false);
        }
    }, [domain, searchTerm, selectedExam, selectedClass, selectedStatus]);

    const fetchApplicants = useCallback(async () => {
        setAdmLoading(true);
        try {
            const qParams = new URLSearchParams();
            if (selectedCircular !== 'all') qParams.set('admission_id', selectedCircular);
            if (searchTerm.trim()) qParams.set('search', searchTerm.trim());
            const res = await fetch(getApiEndpoint(`staff/panel/admissions/applicants?${qParams.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setApplicants(data.payload?.applicants || data.applicants || []);
            }
        } catch {
            toast.error('Error fetching admission applicants.');
        } finally {
            setAdmLoading(false);
        }
    }, [selectedCircular, searchTerm, getApiEndpoint]);

    useEffect(() => {
        const timer = setTimeout(() => {
            if (mode === 'exam') {
                fetchCandidates(1);
            } else {
                fetchApplicants();
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [mode, fetchCandidates, fetchApplicants]);

    const handleIssueExamAdmit = async (row: any) => {
        try {
            const res = await fetch(`/api/${domain}/exams/candidates`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: row.id,
                    candidate_status: 'admit_issued',
                    auto_generate_admit: true,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Exam Admit Card issued!');
                fetchCandidates(pagination.page);
                setPreviewItem({ ...row, ...(data.candidate || {}), _type: 'exam' });
            } else {
                toast.error(data.error || 'Failed to issue admit card.');
            }
        } catch {
            toast.error('Network error issuing admit card.');
        }
    };

    const handleIssueAdmissionAdmit = async (app: any) => {
        try {
            const res = await fetch(getApiEndpoint('staff/panel/admissions/applicants'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'issue_single_admit_card',
                    id: app.id,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Admission Admit Card issued!');
                fetchApplicants();
                setPreviewItem({ ...app, is_admit_card_issued: true, _type: 'admission' });
            } else {
                toast.error(data.error || 'Failed to issue admit card.');
            }
        } catch {
            toast.error('Network error issuing admit card.');
        }
    };

    const buildAdmitReplacements = (item: any): Record<string, string> => {
        const isAdmission = item._type === 'admission' || Boolean(item.application_no);
        return {
            '{{student_name}}': item.student_name || item.applicant_name || 'Candidate Name',
            '{{applicant_name}}': item.applicant_name || item.student_name || 'Candidate Name',
            '{{registration_no}}': item.registration_no || item.application_no || 'REG-0001',
            '{{application_no}}': item.application_no || item.registration_no || 'APP-0001',
            '{{roll_no}}': item.roll_no || item.exam_roll || 'N/A',
            '{{exam_roll}}': item.exam_roll || item.roll_no || 'N/A',
            '{{admit_card_number}}': item.admit_card_number || item.application_no || `ADM-${item.id}`,
            '{{card_number}}': item.admit_card_number || item.application_no || `ADM-${item.id}`,
            '{{exam_name}}': isAdmission ? (item.circular_title || 'Admission Test') : (item.exam_name || 'Examination'),
            '{{circular_title}}': item.circular_title || item.exam_name || 'Examination',
            '{{exam_term}}': item.exam_term || 'Term',
            '{{class_name}}': item.class_name || 'N/A',
            '{{session_name}}': item.session_name || '2026-2027',
            '{{department_name}}': item.department_name || 'General',
            '{{exam_date}}': item.exam_start_date
                ? new Date(item.exam_start_date).toLocaleDateString('en-GB')
                : item.exam_date
                ? new Date(item.exam_date).toLocaleDateString('en-GB')
                : 'TBA',
            '{{exam_venue}}': item.venue || 'Main Campus Examination Hall',
            '{{father_name}}': item.father_name || '—',
            '{{mother_name}}': item.mother_name || '—',
            '{{phone}}': item.student_phone || item.phone || '',
            '{{email}}': item.student_email || item.email || '',
            '{{candidate_photo}}': item.photo_url || '/default-avatar.png',
            '{{student_photo}}': item.photo_url || '/default-avatar.png',
            '{{school_name}}': website?.name || 'Academic Institution',
            '{{institution_name}}': website?.name || 'Academic Institution',
            '{{school_address}}': website?.address || 'Campus Secretariat',
            '{{institution_address}}': website?.address || 'Campus Secretariat',
            '{{institution_logo}}': website?.logo_url || website?.logo || '',
            '{{school_logo}}': website?.logo_url || website?.logo || '',
            '{{qr_code}}': item.admit_card_number || item.application_no || String(item.id),
            '{{signatory_title}}': 'Controller of Examinations',
        };
    };

    const handleDownloadPdf = async () => {
        if (!printRef.current || !previewItem) return;
        setIsExporting(true);
        toast.loading('Generating Admit Card PDF...', { id: 'adm-pdf' });
        try {
            const nameSlug = (previewItem.student_name || previewItem.applicant_name || previewItem.id).replace(/\s+/g, '_');
            await exportElementAsPdf(printRef.current, `Admit_Card_${nameSlug}`, { widthMm: 210, heightMm: 297 });
            toast.success('Admit Card PDF downloaded!', { id: 'adm-pdf' });
        } catch {
            toast.error('Failed to export PDF', { id: 'adm-pdf' });
        } finally {
            setIsExporting(false);
        }
    };

    const handleDownloadJpeg = async () => {
        if (!printRef.current || !previewItem) return;
        setIsExporting(true);
        toast.loading('Exporting Admit Card JPEG...', { id: 'adm-jpeg' });
        try {
            const nameSlug = (previewItem.student_name || previewItem.applicant_name || previewItem.id).replace(/\s+/g, '_');
            await exportElementAsJpeg(printRef.current, `Admit_Card_${nameSlug}`);
            toast.success('Admit Card JPEG downloaded!', { id: 'adm-jpeg' });
        } catch {
            toast.error('Failed to export JPEG', { id: 'adm-jpeg' });
        } finally {
            setIsExporting(false);
        }
    };

    return (
        <div className="w-full space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiFileText className="text-primary dark:text-primary-light" />
                        <span>Admit Card Issuance &amp; Download</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Issue examination and admission admit cards and export official printable PDFs using your selected template.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
                        <button
                            type="button"
                            onClick={() => setMode('exam')}
                            className={`px-3 py-1 rounded font-medium cursor-pointer ${
                                mode === 'exam'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-500'
                            }`}
                        >
                            Exam Admit Cards
                        </button>
                        <button
                            type="button"
                            onClick={() => setMode('admission')}
                            className={`px-3 py-1 rounded font-medium cursor-pointer ${
                                mode === 'admission'
                                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs'
                                    : 'text-slate-500'
                            }`}
                        >
                            Admission Admit Cards
                        </button>
                    </div>

                    <select
                        value={activeTemplate?.system_template_id || activeTemplate?.id || ''}
                        onChange={(e) => {
                            const found = availableTemplates.find((t) => String(t.id) === e.target.value);
                            if (found) setActiveTemplate(found);
                        }}
                        className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                        {activeTemplate && <option value={activeTemplate.id}>Template: {activeTemplate.name}</option>}
                        {availableTemplates
                            .filter((t) => t.id !== activeTemplate?.id)
                            .map((t) => (
                                <option key={t.id} value={t.id}>
                                    Template: {t.name}
                                </option>
                            ))}
                    </select>

                    <Link
                        href={tenantUrl('/staff-panel/admit-card-templates')}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-300"
                    >
                        Select Template
                    </Link>
                </div>
            </div>

            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
                <div className="flex flex-wrap items-center gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="relative min-w-[200px] flex-1 max-w-xs">
                        <FiSearch className="absolute left-3 top-2.5 text-slate-400 text-xs" />
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setSearchTerm(e.target.value)}
                            placeholder="Search name, roll, reg or admit no..."
                            className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        />
                    </div>

                    {mode === 'exam' ? (
                        <>
                            <select
                                value={selectedExam}
                                onChange={(e) => setSelectedExam(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            >
                                <option value="all">All Examinations</option>
                                {meta.exams.map((ex: any) => (
                                    <option key={ex.id} value={ex.id}>
                                        {ex.name} ({ex.term})
                                    </option>
                                ))}
                            </select>

                            <select
                                value={selectedClass}
                                onChange={(e) => setSelectedClass(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            >
                                <option value="all">All Classes</option>
                                {meta.classes.map((c: any) => (
                                    <option key={c.id} value={c.id}>
                                        {c.name}
                                    </option>
                                ))}
                            </select>

                            <select
                                value={selectedStatus}
                                onChange={(e) => setSelectedStatus(e.target.value)}
                                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                            >
                                <option value="all">All Statuses</option>
                                <option value="pending">Pending</option>
                                <option value="approved">Approved</option>
                                <option value="admit_issued">Admit Issued</option>
                            </select>
                        </>
                    ) : (
                        <select
                            value={selectedCircular}
                            onChange={(e) => setSelectedCircular(e.target.value)}
                            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                        >
                            <option value="all">All Admission Circulars</option>
                            {circulars.map((c: any) => (
                                <option key={c.id} value={c.id}>
                                    {c.title}
                                </option>
                            ))}
                        </select>
                    )}
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
                    {mode === 'exam' ? (
                        <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
                                <tr>
                                    <th className="px-3 py-2.5">Candidate</th>
                                    <th className="px-3 py-2.5">Roll &amp; Reg</th>
                                    <th className="px-3 py-2.5">Examination</th>
                                    <th className="px-3 py-2.5">Admit No</th>
                                    <th className="px-3 py-2.5">Status</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {loading ? (
                                    <tr>
                                        <td colSpan={6} className="py-10 text-center">
                                            <div className="flex justify-center">
                                                <div className="loader loader-sm" />
                                            </div>
                                        </td>
                                    </tr>
                                ) : candidates.length === 0 ? (
                                    <tr>
                                        <td colSpan={6} className="py-8 text-center text-slate-400">
                                            No exam candidates found.
                                        </td>
                                    </tr>
                                ) : (
                                    candidates.map((row) => (
                                        <tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                {row.student_name || `Student #${row.student_id}`}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-[11px]">
                                                <div>Roll: {row.roll_no || 'N/A'}</div>
                                                <div className="text-[10px] text-slate-400">{row.registration_no}</div>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <div>{row.exam_name}</div>
                                                <div className="text-[10px] text-slate-400">{row.class_name}</div>
                                            </td>
                                            <td className="px-3 py-2.5 font-mono">
                                                {row.admit_card_number || <span className="text-slate-400 italic">Not Issued</span>}
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-secondary/10 text-secondary-dark dark:text-secondary-light">
                                                    {row.candidate_status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-right space-x-1.5">
                                                {row.candidate_status !== 'admit_issued' && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleIssueExamAdmit(row)}
                                                        className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary-dark text-white text-[10px] font-semibold cursor-pointer"
                                                    >
                                                        Issue Admit
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewItem({ ...row, _type: 'exam' })}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[10px] font-semibold cursor-pointer"
                                                >
                                                    <FiEye /> Preview &amp; Download
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    ) : (
                        <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
                                <tr>
                                    <th className="px-3 py-2.5">Applicant</th>
                                    <th className="px-3 py-2.5">Application &amp; Roll</th>
                                    <th className="px-3 py-2.5">Circular</th>
                                    <th className="px-3 py-2.5">Admit Status</th>
                                    <th className="px-3 py-2.5 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {admLoading ? (
                                    <tr>
                                        <td colSpan={5} className="py-10 text-center">
                                            <div className="flex justify-center">
                                                <div className="loader loader-sm" />
                                            </div>
                                        </td>
                                    </tr>
                                ) : applicants.length === 0 ? (
                                    <tr>
                                        <td colSpan={5} className="py-8 text-center text-slate-400">
                                            No admission applicants found.
                                        </td>
                                    </tr>
                                ) : (
                                    applicants.map((app) => (
                                        <tr key={app.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-3 py-2.5 font-semibold text-slate-900 dark:text-white">
                                                {app.applicant_name}
                                            </td>
                                            <td className="px-3 py-2.5 font-mono text-[11px]">
                                                <div>{app.application_no}</div>
                                                <div className="text-[10px] text-slate-400">Roll: {app.exam_roll || 'Pending'}</div>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <div>{app.circular_title}</div>
                                                <div className="text-[10px] text-slate-400">{app.class_name}</div>
                                            </td>
                                            <td className="px-3 py-2.5">
                                                <span className="px-2 py-0.5 rounded-full text-[9px] font-bold uppercase bg-secondary/10 text-secondary-dark dark:text-secondary-light">
                                                    {app.is_admit_card_issued ? 'Issued' : app.status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2.5 text-right space-x-1.5">
                                                {!app.is_admit_card_issued && (
                                                    <button
                                                        type="button"
                                                        onClick={() => handleIssueAdmissionAdmit(app)}
                                                        className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary-dark text-white text-[10px] font-semibold cursor-pointer"
                                                    >
                                                        Issue Admit
                                                    </button>
                                                )}
                                                <button
                                                    type="button"
                                                    onClick={() => setPreviewItem({ ...app, _type: 'admission' })}
                                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-white text-[10px] font-semibold cursor-pointer"
                                                >
                                                    <FiEye /> Preview &amp; Download
                                                </button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    )}
                </div>
            </div>

            {previewItem && (
                <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl w-full max-w-4xl shadow-2xl overflow-hidden my-6">
                        <div className="flex items-center justify-between px-5 py-3 border-b border-slate-200 dark:border-slate-800">
                            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                Admit Card: {previewItem.student_name || previewItem.applicant_name}
                            </h3>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={handleDownloadJpeg}
                                    disabled={isExporting}
                                    className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                                >
                                    Export JPEG
                                </button>
                                <button
                                    type="button"
                                    onClick={handleDownloadPdf}
                                    disabled={isExporting}
                                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
                                >
                                    <FiDownload /> Download PDF
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setPreviewItem(null)}
                                    className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                                >
                                    <FiX />
                                </button>
                            </div>
                        </div>

                        <div className="p-6 bg-slate-100 dark:bg-slate-950 flex justify-center overflow-auto max-h-[75vh]">
                            <div ref={printRef} className="bg-white shadow-lg" style={{ width: '595px', minHeight: '720px' }}>
                                <DocumentTemplateRenderer
                                    template={activeTemplate}
                                    side="front"
                                    replacements={buildAdmitReplacements(previewItem)}
                                />
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default function ExamAdmitCardDownloadPage() {
    return (
        <Suspense fallback={<div className="w-full py-12 flex justify-center"><div className="loader loader-sm" /></div>}>
            <AdmitCardDownloadContent />
        </Suspense>
    );
}
