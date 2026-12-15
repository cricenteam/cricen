'use client';
import React, { useState, useEffect } from 'react';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CONFIG = {
    use_department: false,
    use_session: true,
    use_semester: false,
    use_class: true,
    use_section: true,
    labels: {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    },
};

export default function StudentFilterBar({
    onFilter,
    onReset,
    onConfigLoaded,
    loading = false,
    extraFilters = null,
    title = 'Filter Student Records',
    description = 'Filter student records by configured academic hierarchy',
    submitLabel = 'View Data',
}: any) {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [loadingMetadata, setLoadingMetadata] = useState<boolean>(true);
    const [selectedDepartment, setSelectedDepartment] = useState<string>('');
    const [selectedSession, setSelectedSession] = useState<string>('');
    const [selectedSemester, setSelectedSemester] = useState<string>('');
    const [selectedClass, setSelectedClass] = useState<string>('');
    const [selectedSection, setSelectedSection] = useState<string>('');

    useEffect(() => {
        let isMounted = true;
        const loadAcademicMetadata = async () => {
            setLoadingMetadata(true);
            try {
                const resJson = await fetch(getApiEndpoint('staff/panel/students?metadata=1'))
                    .then((r) => r.json())
                    .catch(() => ({}));
                if (!isMounted) return;

                const rawCfg = resJson?.academicConfig || resJson?.payload?.academicConfig;
                const mergedCfg = rawCfg
                    ? {
                        ...DEFAULT_CONFIG,
                        ...rawCfg,
                        labels: { ...DEFAULT_CONFIG.labels, ...(rawCfg.labels || {}) },
                    }
                    : DEFAULT_CONFIG;

                const payload = resJson?.payload || resJson || {};
                const depts = mergedCfg.use_department ? (payload.departments || []) : [];
                const sess = mergedCfg.use_session ? (payload.sessions || []) : [];
                const sems = mergedCfg.use_semester ? (payload.semesters || []) : [];
                const cls = mergedCfg.use_class ? (payload.classes || []) : [];
                const secs = mergedCfg.use_section ? (payload.sections || []) : [];

                setAcademicConfig(mergedCfg);
                onConfigLoaded?.(mergedCfg);
                setDepartments(Array.isArray(depts) ? depts : []);
                setClasses(Array.isArray(cls) ? cls : []);
                setSections(Array.isArray(secs) ? secs : []);
                setSessions(Array.isArray(sess) ? sess : []);
                setSemesters(Array.isArray(sems) ? sems : []);

                if (mergedCfg.use_session && Array.isArray(sess) && sess.length > 0) {
                    const activeSes = sess.find((s: any) => s.status === 'active') || sess[0];
                    if (activeSes) {
                        setSelectedSession(String(activeSes.id));
                    }
                } else {
                    setSelectedSession('');
                }
            } catch (err) {
                console.error('Failed to load filter metadata:', err);
                if (isMounted) {
                    setAcademicConfig(DEFAULT_CONFIG);
                    onConfigLoaded?.(DEFAULT_CONFIG);
                }
            } finally {
                if (isMounted) setLoadingMetadata(false);
            }
        };
        loadAcademicMetadata();
        return () => {
            isMounted = false;
        };
    }, [getApiEndpoint]);

    const resolvedConfig = academicConfig || DEFAULT_CONFIG;
    const labels = resolvedConfig.labels || DEFAULT_CONFIG.labels;
    const deptLabel = labels.department || 'Department';
    const sessionLabel = labels.session || 'Academic Year';
    const semesterLabel = labels.semester || 'Semester';
    const classLabel = labels.class || 'Class';
    const sectionLabel = labels.section || 'Section';

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        const deptObj = departments.find((d) => String(d.id) === String(selectedDepartment));
        const sessionObj = sessions.find((s) => String(s.id) === String(selectedSession));
        const semesterObj = semesters.find((sm) => String(sm.id) === String(selectedSemester));
        const classObj = classes.find((c) => String(c.id) === String(selectedClass));
        const sectionObj = sections.find((s) => String(s.id) === String(selectedSection));

        onFilter?.({
            departmentId: resolvedConfig.use_department ? (selectedDepartment || '') : '',
            sessionId: resolvedConfig.use_session ? (selectedSession || '') : '',
            semesterId: resolvedConfig.use_semester ? (selectedSemester || '') : '',
            classId: resolvedConfig.use_class ? (selectedClass || '') : '',
            sectionId: resolvedConfig.use_section ? (selectedSection || '') : '',
            departmentName: deptObj?.name || `All ${deptLabel}s`,
            sessionName: sessionObj?.name || `All ${sessionLabel}s`,
            semesterName: semesterObj?.name || `All ${semesterLabel}s`,
            className: classObj?.name || `All ${classLabel}s`,
            sectionName: sectionObj?.name || `All ${sectionLabel}s`,
            academicConfig: resolvedConfig,
        });
    };

    const handleReset = () => {
        setSelectedDepartment('');
        setSelectedSession('');
        setSelectedSemester('');
        setSelectedClass('');
        setSelectedSection('');
        onReset?.();
    };

    if (loadingMetadata || !academicConfig) {
        return (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
                    <div>
                        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                            {title}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                            {description}
                        </p>
                    </div>
                </div>
                <div className="py-4 flex justify-center">
                    <div className="loader loader-sm" />
                </div>
            </div>
        );
    }

    return (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 pb-2 border-b border-slate-100 dark:border-slate-800">
                <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-800 dark:text-slate-200">
                        {title}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {description}
                    </p>
                </div>
            </div>

            <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
                {academicConfig.use_department && (
                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                            {deptLabel}
                        </label>
                        <select
                            value={selectedDepartment}
                            onChange={(e) => setSelectedDepartment(e.target.value)}
                            disabled={loadingMetadata}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("All")}{' '}{deptLabel}s</option>
                            {departments.map((d) => (
                                <option key={d.id} value={d.id}>
                                    {d.name} {d.code ? `(${d.code})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {academicConfig.use_session && (
                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                            {sessionLabel}
                        </label>
                        <select
                            value={selectedSession}
                            onChange={(e) => setSelectedSession(e.target.value)}
                            disabled={loadingMetadata}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("All")}{' '}{sessionLabel}s</option>
                            {sessions.map((ses) => (
                                <option key={ses.id} value={ses.id}>
                                    {ses.name} {ses.status === 'active' ? '(Active)' : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {academicConfig.use_semester && (
                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                            {semesterLabel}
                        </label>
                        <select
                            value={selectedSemester}
                            onChange={(e) => setSelectedSemester(e.target.value)}
                            disabled={loadingMetadata}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("All")}{' '}{semesterLabel}s</option>
                            {semesters.map((sem) => (
                                <option key={sem.id} value={sem.id}>
                                    {sem.name} {sem.code ? `(${sem.code})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {academicConfig.use_class && (
                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                            {classLabel}
                        </label>
                        <select
                            value={selectedClass}
                            onChange={(e) => setSelectedClass(e.target.value)}
                            disabled={loadingMetadata}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("All")}{' '}{classLabel}s</option>
                            {classes.map((cls) => (
                                <option key={cls.id} value={cls.id}>
                                    {cls.name} {cls.code ? `(${cls.code})` : ''}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {academicConfig.use_section && (
                    <div>
                        <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400 mb-1">
                            {sectionLabel}
                        </label>
                        <select
                            value={selectedSection}
                            onChange={(e) => setSelectedSection(e.target.value)}
                            disabled={loadingMetadata || sections.length === 0}
                            className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer disabled:opacity-50"
                        >
                            <option value="">{t("All")}{' '}{sectionLabel}s</option>
                            {sections.map((sec) => (
                                <option key={sec.id} value={sec.id}>
                                    {sec.name}
                                </option>
                            ))}
                        </select>
                    </div>
                )}

                {extraFilters && <div>{extraFilters}</div>}

                <div className="flex items-center gap-2">
                    <button
                        type="submit"
                        disabled={loading || loadingMetadata}
                        className="flex-1 py-1.5 px-3 bg-primary hover:bg-primary-dark text-white rounded text-xs font-medium shadow-2xs transition-colors cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1"
                    >
                        {loading ? 'Loading...' : submitLabel}
                    </button>

                    <button
                        type="button"
                        onClick={handleReset}
                        className="py-1.5 px-2.5 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-400 rounded text-xs font-medium transition-colors cursor-pointer"
                        title={t("Clear filters")}
                    >
                        {t("Reset")}</button>
                </div>
            </form>
        </div>
    );
}
