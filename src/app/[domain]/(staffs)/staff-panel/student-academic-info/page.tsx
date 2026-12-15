'use client';
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentAcademicInfoPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<boolean>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [loading, setLoading] = useState<boolean>(false);
    const [students, setStudents] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [allDepartments, setAllDepartments] = useState<any[]>([]);
    const [allClasses, setAllClasses] = useState<any[]>([]);
    const [allSections, setAllSections] = useState<any[]>([]);
    const [allSessions, setAllSessions] = useState<any[]>([]);
    const [allSemesters, setAllSemesters] = useState<any[]>([]);
    const [editingStudent, setEditingStudent] = useState<any>(null);
    const [saving, setSaving] = useState<boolean>(false);
    const [formData, setFormData] = useState<any>({
        roll_no: '',
        department_id: '',
        class_id: '',
        section_id: '',
        session_id: '',
        semester_id: '',
    });

    useEffect(() => {
        let active = true;
        fetch(getApiEndpoint('staff/panel/academic-config'))
            .then((r) => r.json())
            .catch(() => ({}))
            .then((cfgJson) => {
                if (!active) return;
                const cfg = cfgJson?.config || null;
                if (cfg) setAcademicConfig(cfg);
                return Promise.all([
                    (!cfg || cfg.use_department) ? fetch(getApiEndpoint('staff/panel/departments')).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}),
                    (!cfg || cfg.use_class) ? fetch(getApiEndpoint('staff/panel/classes')).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}),
                    (!cfg || cfg.use_section) ? fetch(getApiEndpoint('staff/panel/sections')).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}),
                    (!cfg || cfg.use_session) ? fetch(getApiEndpoint('staff/panel/sessions')).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}),
                    (!cfg || cfg.use_semester) ? fetch(getApiEndpoint('staff/panel/semesters')).then((r) => r.json()).catch(() => ({})) : Promise.resolve({}),
                ]).then(([d, c, s, ses, sem]) => {
                    if (!active) return;
                    setAllDepartments(d?.payload?.departments || d?.departments || []);
                    setAllClasses(c?.payload?.classes || c?.classes || []);
                    setAllSections(s?.payload?.sections || s?.sections || []);
                    setAllSessions(ses?.payload?.sessions || ses?.sessions || []);
                    setAllSemesters(sem?.payload?.semesters || sem?.semesters || []);
                });
            });
        return () => {
            active = false;
        };
    }, [getApiEndpoint]);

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
                if (data.permissions || data.payload?.permissions) {
                    setPermissions(data.permissions || data.payload.permissions);
                }
                setHasFiltered(true);
                toast.success(`Loaded ${(data.payload?.students || []).length} students.`);
            } else {
                toast.error(data.error || 'Failed to fetch academic records.');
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
        setEditingStudent(null);
    };

    const openEditModal = (student: any) => {
        setEditingStudent(student);
        setFormData({
            roll_no: student.roll_no || '',
            department_id: student.department_id ? String(student.department_id) : '',
            class_id: student.class_id ? String(student.class_id) : '',
            section_id: student.section_id ? String(student.section_id) : '',
            session_id: student.session_id ? String(student.session_id) : '',
            semester_id: student.semester_id ? String(student.semester_id) : '',
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent) return;
        setSaving(true);
        try {
            const payload: any = {
                id: editingStudent.id,
                roll_no: formData.roll_no.trim() || null,
            };
            if (academicConfig?.use_department) payload.department_id = formData.department_id || null;
            if (academicConfig?.use_class) payload.class_id = formData.class_id || null;
            if (academicConfig?.use_section) payload.section_id = formData.section_id || null;
            if (academicConfig?.use_session) payload.session_id = formData.session_id || null;
            if (academicConfig?.use_semester) payload.semester_id = formData.semester_id || null;

            const res = await fetch(getApiEndpoint('staff/panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to update academic record.');
            }
            toast.success('Academic placement updated successfully!');
            const matchingDept = allDepartments.find((d) => String(d.id) === String(formData.department_id));
            const matchingClass = allClasses.find((c) => String(c.id) === String(formData.class_id));
            const matchingSection = allSections.find((s) => String(s.id) === String(formData.section_id));
            const matchingSession = allSessions.find((s) => String(s.id) === String(formData.session_id));
            const matchingSemester = allSemesters.find((sem) => String(sem.id) === String(formData.semester_id));
            setStudents((prev) =>
                prev.map((s) =>
                    s.id === editingStudent.id
                        ? {
                            ...s,
                            roll_no: formData.roll_no,
                            department_id: formData.department_id || null,
                            class_id: formData.class_id || null,
                            section_id: formData.section_id || null,
                            session_id: formData.session_id || null,
                            semester_id: formData.semester_id || null,
                            department_name: matchingDept?.name || (formData.department_id ? s.department_name : null),
                            class_name: matchingClass?.name || (formData.class_id ? s.class_name : null),
                            section_name: matchingSection?.name || (formData.section_id ? s.section_name : null),
                            session_name: matchingSession?.name || (formData.session_id ? s.session_name : null),
                            semester_name: matchingSemester?.name || (formData.semester_id ? s.semester_name : null),
                        }
                        : s
                )
            );
            setEditingStudent(null);
        } catch (err: any) {
            toast.error(err.message);
        } finally {
            setSaving(false);
        }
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
                    {t("Student Academic Information")}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("Update student academic placement, roll number, and enrollment scope.")}</p>
            </div>

            <StudentFilterBar
                onFilter={loadData}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Student Academic Info")}
                description="Select academic filters to load students"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Placement")}
                    description="Choose the academic filters above and click 'View Data' to display and update student academic placement."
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
                                    {labels.class}: {filterInfo?.className}
                                </span>
                            )}
                            {academicConfig?.use_section && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                                    {labels.section}: {filterInfo?.sectionName}
                                </span>
                            )}
                            <span className="text-xs text-slate-400">({filtered.length} {t("students")}{")"}</span>
                        </div>

                        <div className="w-full sm:w-64">
                            <input
                                type="text"
                                placeholder={t("Search reg no, roll, name...")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full text-xs px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                            />
                        </div>
                    </div>

                    {editingStudent && (
                        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 space-y-4 shadow-sm mb-4">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                        {t("Update Academic Placement")}</h3>
                                    <p className="text-[11px] text-slate-500 font-mono">
                                        {editingStudent.name || 'Student'} {"• "}{t("Reg")}{":"}{' '}{editingStudent.registration_no}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingStudent(null)}
                                    className="px-2.5 py-1 text-xs rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 cursor-pointer"
                                >
                                    {t("Close Form")}</button>
                            </div>

                            <form onSubmit={handleSave} className="space-y-3 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                            {t("Roll Number")}</label>
                                        <input
                                            type="text"
                                            value={formData.roll_no}
                                            onChange={(e) => setFormData({ ...formData, roll_no: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>

                                    {academicConfig?.use_department && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                {labels.department}
                                            </label>
                                            <select
                                                value={formData.department_id}
                                                onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                                            >
                                                <option value="">{t("Select")}{' '}{labels.department}</option>
                                                {allDepartments.map((d) => (
                                                    <option key={d.id} value={d.id}>
                                                        {d.name} {d.code ? `(${d.code})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {academicConfig?.use_session && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                {labels.session}
                                            </label>
                                            <select
                                                value={formData.session_id}
                                                onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                                            >
                                                <option value="">{t("Select")}{' '}{labels.session}</option>
                                                {allSessions.map((ses) => (
                                                    <option key={ses.id} value={ses.id}>
                                                        {ses.name} {ses.status === 'active' ? '(Active)' : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {academicConfig?.use_semester && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                {labels.semester || 'Semester'}
                                            </label>
                                            <select
                                                value={formData.semester_id}
                                                onChange={(e) => setFormData({ ...formData, semester_id: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                                            >
                                                <option value="">{t("Select")}{' '}{labels.semester || 'Semester'}</option>
                                                {allSemesters.map((sem) => (
                                                    <option key={sem.id} value={sem.id}>
                                                        {sem.name} {sem.code ? `(${sem.code})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {academicConfig?.use_class && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                {labels.class}
                                            </label>
                                            <select
                                                value={formData.class_id}
                                                onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                                            >
                                                <option value="">{t("Select")}{' '}{labels.class}</option>
                                                {allClasses.map((cls) => (
                                                    <option key={cls.id} value={cls.id}>
                                                        {cls.name} {cls.code ? `(${cls.code})` : ''}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}

                                    {academicConfig?.use_section && (
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                                {labels.section}
                                            </label>
                                            <select
                                                value={formData.section_id}
                                                onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary cursor-pointer"
                                            >
                                                <option value="">{t("Unassigned")}{' '}{labels.section}</option>
                                                {allSections.map((sec) => (
                                                    <option key={sec.id} value={sec.id}>
                                                        {sec.name}
                                                    </option>
                                                ))}
                                            </select>
                                        </div>
                                    )}
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingStudent(null)}
                                        className="px-3.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-xs cursor-pointer font-medium"
                                    >
                                        {t("Cancel")}</button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition"
                                    >
                                        {saving ? 'Saving...' : 'Save Placement'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {filtered.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                            {t("No students found for the selected filters.")}</div>
                    ) : (
                        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                                    <tr>
                                        <th className="px-3 py-2.5">{t("Reg No")}</th>
                                        <th className="px-3 py-2.5">{t("Roll No")}</th>
                                        <th className="px-3 py-2.5">{t("Student Name")}</th>
                                        {academicConfig?.use_department && <th className="px-3 py-2.5">{labels.department}</th>}
                                        {academicConfig?.use_class && <th className="px-3 py-2.5">{labels.class}</th>}
                                        {academicConfig?.use_section && <th className="px-3 py-2.5">{labels.section}</th>}
                                        {academicConfig?.use_session && <th className="px-3 py-2.5">{labels.session}</th>}
                                        {academicConfig?.use_semester && <th className="px-3 py-2.5">{labels.semester || 'Semester'}</th>}
                                        <th className="px-3 py-2.5">{t("Admission Date")}</th>
                                        {permissions?.canEdit !== false && <th className="px-3 py-2.5 text-right">{t("Actions")}</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {filtered.map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white">{s.registration_no}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">{s.roll_no || '—'}</td>
                                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                                                {s.name || <span className="text-slate-400 italic">{t("Not set")}</span>}
                                            </td>
                                            {academicConfig?.use_department && (
                                                <td className="px-3 py-2 text-slate-700 dark:text-slate-300 font-medium">{s.department_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_class && (
                                                <td className="px-3 py-2 text-slate-700 dark:text-slate-300 font-medium">{s.class_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_section && (
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{s.section_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_session && (
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-400 font-mono text-[11px]">{s.session_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_semester && (
                                                <td className="px-3 py-2 text-slate-600 dark:text-slate-400 font-mono text-[11px]">{s.semester_name || '—'}</td>
                                            )}
                                            <td className="px-3 py-2 text-slate-500 text-[11px]">
                                                {s.admission_date ? new Date(s.admission_date).toLocaleDateString() : '—'}
                                            </td>
                                            {permissions?.canEdit !== false && (
                                                <td className="px-3 py-2 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => (editingStudent?.id === s.id ? setEditingStudent(null) : openEditModal(s))}
                                                        className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${
                                                            editingStudent?.id === s.id
                                                                ? 'border-primary/40 bg-primary/10 text-primary'
                                                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {editingStudent?.id === s.id ? 'Close' : 'Update Placement'}
                                                    </button>
                                                </td>
                                            )}
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
}
