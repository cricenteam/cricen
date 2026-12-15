'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentVerifyPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<boolean>(false);
    const [filterParams, setFilterParams] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [activeTab, setActiveTab] = useState<string>('submitted');
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [appliedSearch, setAppliedSearch] = useState<string>('');
    const [students, setStudents] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(false);
    const [stats, setStats] = useState<any>({
        submitted_count: 0,
        verified_count: 0,
        rejected_count: 0,
        pending_setup_count: 0,
        total_count: 0,
    });
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [reviewNotes, setReviewNotes] = useState<string>('');
    const [actionLoading, setActionLoading] = useState<boolean>(false);

    const handleFilter = (filters: any) => {
        if (filters?.academicConfig) setAcademicConfig(filters.academicConfig);
        setFilterParams(filters);
        setHasFiltered(true);
    };

    const handleReset = () => {
        setFilterParams(null);
        setHasFiltered(false);
        setStudents([]);
        setSelectedStudent(null);
        setSearchTerm('');
        setAppliedSearch('');
    };

    const fetchVerifications = useCallback(async () => {
        if (!filterParams) return;
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (activeTab && activeTab !== 'all') params.set('status', activeTab);
            if (appliedSearch.trim()) params.set('search', appliedSearch.trim());
            if (filterParams.departmentId) params.set('department_id', filterParams.departmentId);
            if (filterParams.sessionId) params.set('session_id', filterParams.sessionId);
            if (filterParams.classId) params.set('class_id', filterParams.classId);
            if (filterParams.sectionId) params.set('section_id', filterParams.sectionId);

            const res = await fetch(getApiEndpoint(`staff/panel/students/verify?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setStudents(data.payload?.students || []);
                if (data.payload?.stats) setStats(data.payload.stats);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                if (data.permissions || data.payload?.permissions) {
                    setPermissions(data.permissions || data.payload.permissions);
                }
            } else {
                toast.error(data.error || 'Failed to fetch student verification list.');
            }
        } catch {
            toast.error('Network error loading verifications.');
        } finally {
            setLoading(false);
        }
    }, [filterParams, activeTab, appliedSearch, getApiEndpoint]);

    useEffect(() => {
        if (hasFiltered && filterParams) {
            fetchVerifications();
        }
    }, [hasFiltered, activeTab, filterParams, fetchVerifications]);

    const handleAction = async (actionType: 'approve' | 'reject') => {
        if (!selectedStudent) return;
        if (actionType === 'reject' && !reviewNotes.trim()) {
            toast.error('Please enter feedback or reason for rejection.');
            return;
        }
        setActionLoading(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/students/verify'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    student_id: selectedStudent.id,
                    action: actionType,
                    notes: reviewNotes.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || `Failed to ${actionType} student.`);
            }
            toast.success(data.message || `Student ${actionType === 'approve' ? 'verified' : 'rejected'} successfully.`);
            setSelectedStudent(null);
            setReviewNotes('');
            fetchVerifications();
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setActionLoading(false);
        }
    };

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    };

    const formatScopeText = (st: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && st.department_name) parts.push(st.department_name);
        if (academicConfig?.use_class && st.class_name) parts.push(`${st.class_name}${st.section_name ? ` (${st.section_name})` : ''}`);
        else if (academicConfig?.use_section && st.section_name) parts.push(st.section_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };

    return (
        <div className="w-full space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                        {t("Verify Student Profiles")}</h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("Review student setup submissions, verify identity details, or return feedback for revision.")}</p>
                </div>

                {hasFiltered && (
                    <button
                        type="button"
                        onClick={fetchVerifications}
                        disabled={loading}
                        className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium cursor-pointer transition self-start sm:self-auto"
                    >
                        {t("Refresh Roster")}</button>
                )}
            </div>

            <StudentFilterBar
                onFilter={handleFilter}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Verification Records")}
                description="Select academic filters to view student profile submissions"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Verifications")}
                    description="Choose the relevant academic filters above and click 'View Data' to inspect student verification submissions."
                />
            ) : (
                <>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div
                            onClick={() => setActiveTab('submitted')}
                            className={`cursor-pointer border rounded p-3.5 shadow-2xs transition ${
                                activeTab === 'submitted'
                                    ? 'border-primary bg-primary/5'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                        >
                            <p className="text-[10px] uppercase font-semibold text-primary dark:text-primary-light tracking-wider">
                                {t("Pending Review")}</p>
                            <div className="flex items-baseline justify-between mt-1">
                                <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
                                    {stats.submitted_count || 0}
                                </span>
                                <span className="text-[10px] text-primary dark:text-primary-light font-medium">{t("Needs Action")}</span>
                            </div>
                        </div>

                        <div
                            onClick={() => setActiveTab('verified')}
                            className={`cursor-pointer border rounded p-3.5 shadow-2xs transition ${
                                activeTab === 'verified'
                                    ? 'border-secondary bg-secondary/5'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                        >
                            <p className="text-[10px] uppercase font-semibold text-secondary dark:text-secondary-light tracking-wider">
                                {t("Verified & Active")}</p>
                            <div className="flex items-baseline justify-between mt-1">
                                <span className="text-xl font-bold text-secondary dark:text-secondary-light font-mono">
                                    {stats.verified_count || 0}
                                </span>
                                <span className="text-[10px] text-secondary dark:text-secondary-light font-medium">{t("Approved")}</span>
                            </div>
                        </div>

                        <div
                            onClick={() => setActiveTab('rejected')}
                            className={`cursor-pointer border rounded p-3.5 shadow-2xs transition ${
                                activeTab === 'rejected'
                                    ? 'border-primary bg-primary/5'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                        >
                            <p className="text-[10px] uppercase font-semibold text-primary-dark dark:text-primary-light tracking-wider">
                                {t("Rejected")}</p>
                            <div className="flex items-baseline justify-between mt-1">
                                <span className="text-xl font-bold text-primary font-mono">
                                    {stats.rejected_count || 0}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium">{t("Returned")}</span>
                            </div>
                        </div>

                        <div
                            onClick={() => setActiveTab('pending_setup')}
                            className={`cursor-pointer border rounded p-3.5 shadow-2xs transition ${
                                activeTab === 'pending_setup'
                                    ? 'border-slate-500 bg-slate-100/60 dark:bg-slate-800/60'
                                    : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                            }`}
                        >
                            <p className="text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                                {t("Awaiting Student Setup")}</p>
                            <div className="flex items-baseline justify-between mt-1">
                                <span className="text-xl font-bold text-slate-700 dark:text-slate-200 font-mono">
                                    {stats.pending_setup_count || 0}
                                </span>
                                <span className="text-[10px] text-slate-500 font-medium">{t("Not Submitted")}</span>
                            </div>
                        </div>
                    </div>

                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                            <div className="flex flex-wrap items-center gap-1 text-xs">
                                {[
                                    { id: 'submitted', label: `Pending Review (${stats.submitted_count || 0})` },
                                    { id: 'verified', label: `Verified (${stats.verified_count || 0})` },
                                    { id: 'rejected', label: `Rejected (${stats.rejected_count || 0})` },
                                    { id: 'pending_setup', label: `Pending Setup (${stats.pending_setup_count || 0})` },
                                    { id: 'all', label: 'All Records' },
                                ].map((tab) => (
                                    <button
                                        key={tab.id}
                                        type="button"
                                        onClick={() => setActiveTab(tab.id)}
                                        className={`px-3 py-1 rounded font-medium transition cursor-pointer text-[11px] ${
                                            activeTab === tab.id
                                                ? 'bg-primary text-white'
                                                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
                                        }`}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            <div className="flex items-center gap-2 max-w-xs w-full">
                                <input
                                    type="text"
                                    placeholder={t("Search name, reg no, email...")}
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                            setAppliedSearch(searchTerm);
                                        }
                                    }}
                                    className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary"
                                />
                                <button
                                    type="button"
                                    onClick={() => setAppliedSearch(searchTerm)}
                                    className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium cursor-pointer"
                                >
                                    {t("Filter")}</button>
                            </div>
                        </div>

                        {loading ? (
                            <div className="py-10 flex justify-center">
                                <div className="loader loader-sm" />
                            </div>
                        ) : students.length === 0 ? (
                            <div className="text-center py-12 text-xs text-slate-400">
                                {t("No student records found under status")}{":"}{' '}<strong>{activeTab}</strong>.
                            </div>
                        ) : (
                            <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                                <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                                    <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                                        <tr>
                                            <th className="px-3 py-2.5">{t("Student / Photo")}</th>
                                            <th className="px-3 py-2.5">{t("Reg & Roll")}</th>
                                            <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                                            <th className="px-3 py-2.5">{t("Guardian & Contact")}</th>
                                            <th className="px-3 py-2.5">{t("Status")}</th>
                                            <th className="px-3 py-2.5">{t("Last Updated")}</th>
                                            <th className="px-3 py-2.5 text-right">{t("Review Action")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                        {students.map((st) => (
                                            <tr key={st.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                                                <td className="px-3 py-2.5">
                                                    <div className="flex items-center gap-2.5">
                                                        <div className="w-9 h-9 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden flex items-center justify-center shrink-0 border border-slate-300 dark:border-slate-700">
                                                            {st.photo_url ? (
                                                                <img src={st.photo_url} alt={st.name} className="w-full h-full object-cover" />
                                                            ) : (
                                                                <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                                                                    {(st.name || 'S').substring(0, 2).toUpperCase()}
                                                                </span>
                                                            )}
                                                        </div>
                                                        <div>
                                                            <div className="font-semibold text-slate-900 dark:text-white">{st.name || 'Unnamed'}</div>
                                                            <div className="text-[11px] text-slate-500 font-mono">{st.email || '—'}</div>
                                                        </div>
                                                    </div>
                                                </td>

                                                <td className="px-3 py-2.5 font-mono text-[11px]">
                                                    <div className="font-semibold text-slate-800 dark:text-slate-200">{st.registration_no}</div>
                                                    <div className="text-[10px] text-slate-400">{t("Roll")}{":"}{' '}{st.roll_no || 'N/A'}</div>
                                                </td>

                                                <td className="px-3 py-2.5">
                                                    <div className="font-medium text-slate-800 dark:text-slate-200">
                                                        {formatScopeText(st)}
                                                    </div>
                                                    {academicConfig?.use_session && (
                                                        <div className="text-[10px] text-slate-400">{st.session_name || `${labels.session} —`}</div>
                                                    )}
                                                </td>

                                                <td className="px-3 py-2.5">
                                                    <div className="text-slate-800 dark:text-slate-200">
                                                        {st.guardian_name || st.father_name || st.mother_name || '—'}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400 font-mono">
                                                        {st.guardian_phone || st.father_phone || st.number || 'No phone'}
                                                    </div>
                                                </td>

                                                <td className="px-3 py-2.5">
                                                    {st.verification_status === 'submitted' && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                            Submitted (Review)
                                                        </span>
                                                    )}
                                                    {st.verification_status === 'verified' && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                                            {t("Verified")}</span>
                                                    )}
                                                    {st.verification_status === 'rejected' && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/30">
                                                            {t("Rejected")}</span>
                                                    )}
                                                    {st.verification_status === 'pending_setup' && (
                                                        <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                            {t("Pending Setup")}</span>
                                                    )}
                                                </td>

                                                <td className="px-3 py-2.5 text-[11px] text-slate-500 font-mono">
                                                    {st.updated_at ? new Date(st.updated_at).toLocaleDateString() : '—'}
                                                </td>

                                                <td className="px-3 py-2.5 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => {
                                                            if (selectedStudent?.id === st.id) {
                                                                setSelectedStudent(null);
                                                            } else {
                                                                setSelectedStudent(st);
                                                                setReviewNotes(st.verification_notes || '');
                                                            }
                                                        }}
                                                        className={`px-3 py-1 rounded text-xs font-semibold cursor-pointer transition shadow-2xs ${
                                                            selectedStudent?.id === st.id
                                                                ? 'bg-primary text-white'
                                                                : 'bg-secondary hover:bg-secondary-dark text-white'
                                                        }`}
                                                    >
                                                        {selectedStudent?.id === st.id ? 'Close' : 'Inspect & Verify'}
                                                    </button>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </>
            )}

            {selectedStudent && (
                <div className="bg-white dark:bg-slate-900 rounded border border-primary/30 shadow-sm overflow-hidden space-y-4 p-5">
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                        <div>
                            <span className="text-[10px] uppercase font-bold text-primary dark:text-primary-light tracking-wider">
                                {t("Verification Inspection Desk")}</span>
                            <h2 className="text-base font-bold text-slate-900 dark:text-white">
                                {selectedStudent.name || 'Unnamed'} {"("}{t("Reg")}{":"}{' '}{selectedStudent.registration_no})
                            </h2>
                        </div>
                        <button
                            type="button"
                            onClick={() => setSelectedStudent(null)}
                            className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer font-medium"
                        >
                            {t("Close Review")}</button>
                    </div>

                    <div className="space-y-4 max-h-[65vh] overflow-y-auto pr-1 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 dark:bg-slate-950 p-3.5 rounded border border-slate-200 dark:border-slate-800">
                            <div className="flex flex-col items-center justify-center p-2 text-center">
                                <p className="text-[10px] uppercase font-semibold text-slate-400 mb-1">{t("Student Photo")}</p>
                                <div className="w-24 h-28 rounded border border-slate-300 dark:border-slate-700 overflow-hidden bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                                    {selectedStudent.photo_url ? (
                                        <img src={selectedStudent.photo_url} alt="Photo" className="w-full h-full object-cover" />
                                    ) : (
                                        <span className="text-[10px] text-slate-400">{t("No Photo")}</span>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-col items-center justify-center p-2 text-center">
                                <p className="text-[10px] uppercase font-semibold text-slate-400 mb-1">{t("Digital Signature")}</p>
                                <div className="w-36 h-20 rounded border border-slate-300 dark:border-slate-700 overflow-hidden bg-white flex items-center justify-center p-1">
                                    {selectedStudent.signature_url ? (
                                        <img src={selectedStudent.signature_url} alt="Signature" className="max-h-full object-contain" />
                                    ) : (
                                        <span className="text-[10px] text-slate-400">{t("No Signature")}</span>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-1 text-[11px] justify-center flex flex-col">
                                {academicConfig?.use_department && (
                                    <div>
                                        <span className="text-slate-400">{labels.department}:</span>{' '}
                                        <span className="font-semibold text-slate-900 dark:text-white">{selectedStudent.department_name || 'N/A'}</span>
                                    </div>
                                )}
                                {academicConfig?.use_session && (
                                    <div>
                                        <span className="text-slate-400">{labels.session}:</span>{' '}
                                        <span className="font-semibold text-slate-900 dark:text-white">{selectedStudent.session_name || 'N/A'}</span>
                                    </div>
                                )}
                                {academicConfig?.use_class && (
                                    <div>
                                        <span className="text-slate-400">{labels.class}:</span>{' '}
                                        <span className="font-semibold text-slate-900 dark:text-white">{selectedStudent.class_name || 'N/A'}</span>
                                    </div>
                                )}
                                {academicConfig?.use_section && (
                                    <div>
                                        <span className="text-slate-400">{labels.section}:</span>{' '}
                                        <span className="font-semibold text-slate-900 dark:text-white">{selectedStudent.section_name || 'N/A'}</span>
                                    </div>
                                )}
                                <div>
                                    <span className="text-slate-400">{t("Roll No")}{":"}</span>{' '}
                                    <span className="font-semibold text-slate-900 dark:text-white">{selectedStudent.roll_no || 'N/A'}</span>
                                </div>
                                <div>
                                    <span className="text-slate-400">{t("Unique ID")}{":"}</span>{' '}
                                    <span className="font-mono text-slate-900 dark:text-white">{selectedStudent.student_unique_id || '—'}</span>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-2">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                                {t("Personal Information")}</p>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                                <div><span className="text-slate-400">{t("Phone")}{":"}</span> {selectedStudent.number || '—'}</div>
                                <div><span className="text-slate-400">{t("Gender")}{":"}</span> {selectedStudent.gender || '—'}</div>
                                <div><span className="text-slate-400">{t("Blood Group")}{":"}</span> {selectedStudent.blood_group || '—'}</div>
                                <div><span className="text-slate-400">{t("DOB")}{":"}</span> {selectedStudent.date_of_birth ? new Date(selectedStudent.date_of_birth).toLocaleDateString() : '—'}</div>
                                <div><span className="text-slate-400">{t("Religion")}{":"}</span> {selectedStudent.religion || '—'}</div>
                                <div><span className="text-slate-400">{t("Admission Date")}{":"}</span> {selectedStudent.admission_date ? new Date(selectedStudent.admission_date).toLocaleDateString() : '—'}</div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-2">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                                {t("Addresses")}</p>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                                <div>
                                    <span className="text-slate-400 block mb-0.5">{t("Present Address")}{":"}</span>
                                    <p className="font-medium text-slate-800 dark:text-slate-200">{selectedStudent.present_address || 'Not filled'}</p>
                                    <p className="text-[10px] text-slate-400 mt-0.5">
                                        {[selectedStudent.city, selectedStudent.district, selectedStudent.postal_code].filter(Boolean).join(', ')}
                                    </p>
                                </div>
                                <div>
                                    <span className="text-slate-400 block mb-0.5">{t("Permanent Address")}{":"}</span>
                                    <p className="font-medium text-slate-800 dark:text-slate-200">{selectedStudent.permanent_address || 'Not filled'}</p>
                                </div>
                            </div>
                        </div>

                        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-2">
                            <p className="text-[11px] font-bold text-slate-800 dark:text-slate-200 uppercase tracking-wider">
                                {t("Parents & Guardians")}</p>
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-[11px]">
                                <div className="space-y-0.5">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{t("Father")}</span>
                                    <div>{t("Name")}{":"}{' '}{selectedStudent.father_name || '—'}</div>
                                    <div>{t("Phone")}{":"}{' '}{selectedStudent.father_phone || '—'}</div>
                                </div>
                                <div className="space-y-0.5">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{t("Mother")}</span>
                                    <div>{t("Name")}{":"}{' '}{selectedStudent.mother_name || '—'}</div>
                                    <div>{t("Phone")}{":"}{' '}{selectedStudent.mother_phone || '—'}</div>
                                </div>
                                <div className="space-y-0.5">
                                    <span className="font-semibold text-slate-700 dark:text-slate-300">{t("Local Guardian")}</span>
                                    <div>{t("Name")}{":"}{' '}{selectedStudent.guardian_name || '—'}</div>
                                    <div>{t("Phone")}{":"}{' '}{selectedStudent.guardian_phone || '—'}</div>
                                </div>
                            </div>
                        </div>

                        <div>
                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 uppercase tracking-wider mb-1">
                                Staff Verification Notes (Sent to student if rejected or saved with approval)
                            </label>
                            <textarea
                                rows={2}
                                value={reviewNotes}
                                onChange={(e) => setReviewNotes(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded text-xs text-slate-900 dark:text-white outline-none focus:border-primary"
                            />
                        </div>
                    </div>

                    <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
                        <button
                            type="button"
                            onClick={() => setSelectedStudent(null)}
                            className="px-4 py-2 border border-slate-200 dark:border-slate-800 rounded text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                            {t("Cancel")}</button>

                        {permissions?.canEdit !== false && (
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => handleAction('reject')}
                                    className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-60 transition"
                                >
                                    {actionLoading ? 'Processing...' : 'Reject Profile'}
                                </button>

                                <button
                                    type="button"
                                    disabled={actionLoading}
                                    onClick={() => handleAction('approve')}
                                    className="px-5 py-2 bg-secondary hover:bg-secondary-dark text-white rounded text-xs font-semibold cursor-pointer disabled:opacity-60 transition shadow-xs"
                                >
                                    {actionLoading ? 'Verifying...' : 'Approve & Verify Student'}
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}
        </div>
    );
}
