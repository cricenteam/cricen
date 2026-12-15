'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentImagesPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<boolean>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [loading, setLoading] = useState<boolean>(false);
    const [students, setStudents] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [previewImage, setPreviewImage] = useState<string | null>(null);

    const loadData = async (filterPayload: any) => {
        const { departmentId, sessionId, semesterId, classId, sectionId, academicConfig: barCfg } = filterPayload;
        if (barCfg) setAcademicConfig(barCfg);
        setLoading(true);
        setFilterInfo(filterPayload);
        try {
            const params = new URLSearchParams();
            if (departmentId) params.set('department_id', departmentId);
            if (sessionId) params.set('session_id', sessionId);
            if (semesterId) params.set('semester_id', semesterId);
            if (classId) params.set('class_id', classId);
            if (sectionId) params.set('section_id', sectionId);
            const res = await fetch(getApiEndpoint(`staff/panel/students?${params.toString()}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setStudents(data.payload?.students || []);
                if (data.academicConfig || data.payload?.academicConfig) {
                    setAcademicConfig(data.academicConfig || data.payload.academicConfig);
                }
                setHasFiltered(true);
                toast.success(`Loaded ${(data.payload?.students || []).length} students.`);
            } else {
                toast.error(data.error || 'Failed to fetch student photos.');
            }
        } catch {
            toast.error('Network error loading students.');
        } finally {
            setLoading(false);
        }
    };

    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setPreviewImage(null);
    };

    const filtered = students.filter((s) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
            s.registration_no?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term)
        );
    });

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    };

    return (
        <div className="w-full space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                    {t("Student Photo Directory")}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("Inspect uploaded student identification photos by academic scope.")}</p>
            </div>

            <StudentFilterBar
                onFilter={loadData}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Student Photos")}
                description="Select academic filters to view photo gallery"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Photos")}
                    description="Choose the academic filters above and click 'View Data' to display student photo galleries."
                />
            ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                {t("Active Filter")}{":"}</span>
                            {academicConfig?.use_department && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                    {labels.department}: {filterInfo?.departmentName}
                                </span>
                            )}
                            {academicConfig?.use_session && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-mono bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                    {filterInfo?.sessionName}
                                </span>
                            )}
                            {academicConfig?.use_class && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {filterInfo?.className}
                                </span>
                            )}
                            {academicConfig?.use_section && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {filterInfo?.sectionName}
                                </span>
                            )}
                            <span className="text-xs text-slate-400">({filtered.length} {t("students")}{")"}</span>
                        </div>

                        <div className="w-full sm:w-64">
                            <input
                                type="text"
                                placeholder={t("Search student...")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full text-xs px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                            />
                        </div>
                    </div>

                    {previewImage && (
                        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 shadow-sm mb-4">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 mb-3">
                                <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
                                    {t("Student Photo Preview")}</span>
                                <button
                                    type="button"
                                    onClick={() => setPreviewImage(null)}
                                    className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                                >
                                    {t("Close Preview")}</button>
                            </div>
                            <div className="flex justify-center p-2 bg-slate-50 dark:bg-slate-950 rounded border border-slate-200 dark:border-slate-800">
                                <img src={previewImage} alt="Enlarged" className="max-h-72 object-contain rounded shadow-xs" />
                            </div>
                        </div>
                    )}

                    {filtered.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                            {t("No students found for the selected filters.")}</div>
                    ) : (
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
                            {filtered.map((s) => (
                                <div
                                    key={s.id}
                                    className={`bg-slate-50 dark:bg-slate-950 border rounded p-2.5 flex flex-col items-center text-center space-y-2 transition-all ${
                                        previewImage === s.primary_photo_url
                                            ? 'border-primary ring-2 ring-primary/20 shadow-xs'
                                            : 'border-slate-200 dark:border-slate-800 hover:border-primary/50'
                                    }`}
                                >
                                    <div
                                        onClick={() => s.primary_photo_url && setPreviewImage(previewImage === s.primary_photo_url ? null : s.primary_photo_url)}
                                        className={`w-20 h-24 rounded border border-slate-200 dark:border-slate-700 overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center ${
                                            s.primary_photo_url ? 'cursor-pointer hover:opacity-90' : ''
                                        }`}
                                    >
                                        {s.primary_photo_url ? (
                                            <img src={s.primary_photo_url} alt={s.name || s.registration_no} className="w-full h-full object-cover" />
                                        ) : (
                                            <span className="text-[10px] text-slate-400 italic">{t("No Photo")}</span>
                                        )}
                                    </div>
                                    <div className="w-full min-w-0">
                                        <p className="font-semibold text-slate-900 dark:text-white text-xs truncate">
                                            {s.name || 'Unnamed'}
                                        </p>
                                        <p className="text-[10px] text-slate-500 font-mono">
                                            {t("Reg")}{":"}{' '}{s.registration_no}
                                        </p>
                                        <p className="text-[10px] text-slate-400">
                                            {t("Roll")}{":"}{' '}{s.roll_no || '—'}
                                        </p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
