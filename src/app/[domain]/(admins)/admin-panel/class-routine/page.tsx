'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiCalendar, FiClock, FiPlus, FiEdit2, FiTrash2, FiGrid, FiList, FiSearch, FiX, FiCheck } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

function formatScopeTags(item: any, labels: any, enabledDimensions?: string[]) {
    const allowed = Array.isArray(enabledDimensions) && enabledDimensions.length > 0 ? new Set(enabledDimensions) : null;
    const tags: string[] = [];
    if ((!allowed || allowed.has('department')) && item.department_name) tags.push(`${labels?.department || 'Dept'}: ${item.department_name}`);
    if ((!allowed || allowed.has('session')) && item.session_name) tags.push(`${labels?.session || 'Session'}: ${item.session_name}`);
    if ((!allowed || allowed.has('semester')) && item.semester_name) tags.push(`${labels?.semester || 'Semester'}: ${item.semester_name}`);
    if ((!allowed || allowed.has('class')) && item.class_name) tags.push(`${labels?.class || 'Class'}: ${item.class_name}`);
    if ((!allowed || allowed.has('section')) && item.section_name) tags.push(`${labels?.section || 'Section'}: ${item.section_name}`);
    return tags;
}

export default function ClassRoutinePage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';

    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [routines, setRoutines] = useState<any[]>([]);
    const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
    const [days, setDays] = useState<any[]>([]);
    const [periods, setPeriods] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [semesters, setSemesters] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [filters, setFilters] = useState({
        department_id: '',
        session_id: '',
        semester_id: '',
        class_id: '',
        section_id: '',
        teacher_id: '',
        search: '',
    });

    const [isModalOpen, setIsModalOpen] = useState(false);
    const [editingRoutine, setEditingRoutine] = useState<any>(null);
    const [createPeriodInline, setCreatePeriodInline] = useState(false);
    const [formData, setFormData] = useState({
        academic_subject_id: '',
        day_id: '',
        period_id: '',
        teacher_id: '',
        room_number: '',
        new_period_name: '',
        new_period_start: '09:00',
        new_period_end: '09:45',
    });

    const [submitting, setSubmitting] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');
    const [successMsg, setSuccessMsg] = useState('');
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleting, setDeleting] = useState(false);

    const fetchData = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            const res = await fetch(`/api/${domain}/admin-panel/routines`);
            const data = await res.json();
            if (data.success) {
                setAcademicConfig(data.academicConfig || null);
                setEnabledDimensions(data.enabledDimensions || []);
                if (data.permissions) setPermissions(data.permissions);
                setRoutines(data.routines || []);
                setAcademicSubjects(data.academicSubjects || []);
                setDays(data.days || []);
                setPeriods(data.periods || []);
                setTeachers(data.teachers || []);
                setDepartments(data.departments || []);
                setSessions(data.sessions || []);
                setSemesters(data.semesters || []);
                setClasses(data.classes || []);
                setSections(data.sections || []);
            } else {
                setErrorMsg(data.error || 'Failed to load routine data.');
            }
        } catch {
            setErrorMsg('Network error loading routine data.');
        } finally {
            setHasFetched(true);
            setLoading(false);
        }
    }, [domain]);

    useEffect(() => {
        if (domain) fetchData();
    }, [domain, fetchData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    };

    const activeDays = useMemo(
        () => days.filter((d: any) => d.status !== 'off'),
        [days]
    );

    const dayPeriods = useMemo(
        () => periods.filter((p: any) => !formData.day_id || String(p.day_id) === String(formData.day_id)),
        [periods, formData.day_id]
    );

    const filteredRoutines = useMemo(() => {
        const q = filters.search.trim().toLowerCase();
        return routines.filter((r: any) => {
            if (filters.department_id && String(r.department_id || '') !== filters.department_id) return false;
            if (filters.session_id && String(r.session_id || '') !== filters.session_id) return false;
            if (filters.semester_id && String(r.semester_id || '') !== filters.semester_id) return false;
            if (filters.class_id && String(r.class_id || '') !== filters.class_id) return false;
            if (filters.section_id && String(r.section_id || '') !== filters.section_id) return false;
            if (filters.teacher_id && String(r.teacher_id || '') !== filters.teacher_id) return false;
            if (!q) return true;
            return (
                r.subject_name?.toLowerCase().includes(q) ||
                r.subject_code?.toLowerCase().includes(q) ||
                r.teacher_name?.toLowerCase().includes(q) ||
                r.room_number?.toLowerCase().includes(q) ||
                r.period_name?.toLowerCase().includes(q) ||
                r.day_name?.toLowerCase().includes(q)
            );
        });
    }, [routines, filters]);

    const selectedAcademicSubject = useMemo(
        () => academicSubjects.find((a: any) => String(a.id) === String(formData.academic_subject_id)) || null,
        [academicSubjects, formData.academic_subject_id]
    );

    const openCreateModal = (presetDayId?: number) => {
        const initialDay = presetDayId ? String(presetDayId) : (activeDays[0]?.id ? String(activeDays[0].id) : (days[0]?.id ? String(days[0].id) : ''));
        const firstPeriod = periods.find((p: any) => String(p.day_id) === initialDay);
        const firstSubject = academicSubjects[0];
        setEditingRoutine(null);
        setCreatePeriodInline(!firstPeriod);
        setFormData({
            academic_subject_id: firstSubject ? String(firstSubject.id) : '',
            day_id: initialDay,
            period_id: firstPeriod ? String(firstPeriod.id) : '',
            teacher_id: '',
            room_number: '',
            new_period_name: 'Period 1',
            new_period_start: '09:00',
            new_period_end: '09:45',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const openEditModal = (r: any) => {
        setEditingRoutine(r);
        setCreatePeriodInline(false);
        setFormData({
            academic_subject_id: String(r.academic_subject_id || ''),
            day_id: String(r.day_id || ''),
            period_id: String(r.period_id || ''),
            teacher_id: r.explicit_teacher_id ? String(r.explicit_teacher_id) : '',
            room_number: r.room_number || '',
            new_period_name: '',
            new_period_start: '09:00',
            new_period_end: '09:45',
        });
        setErrorMsg('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.academic_subject_id || !formData.day_id) {
            setErrorMsg('Academic subject and day are required.');
            return;
        }
        try {
            setSubmitting(true);
            setErrorMsg('');
            const payload: any = {
                academic_subject_id: formData.academic_subject_id,
                day_id: formData.day_id,
                teacher_id: formData.teacher_id || null,
                room_number: formData.room_number,
            };
            if (createPeriodInline) {
                payload.new_period = {
                    name: formData.new_period_name,
                    start_time: formData.new_period_start,
                    end_time: formData.new_period_end,
                };
            } else {
                payload.period_id = formData.period_id;
            }
            if (editingRoutine) {
                payload.id = editingRoutine.id;
            }
            const res = await fetch(`/api/${domain}/admin-panel/routines`, {
                method: editingRoutine ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to save routine slot.');
                return;
            }
            setSuccessMsg(data.message || 'Routine slot saved.');
            setIsModalOpen(false);
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error saving routine slot.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteId) return;
        try {
            setDeleting(true);
            const res = await fetch(`/api/${domain}/admin-panel/routines?id=${deleteId}`, { method: 'DELETE' });
            const data = await res.json();
            if (!data.success) {
                setErrorMsg(data.error || 'Failed to delete routine slot.');
                return;
            }
            setDeleteId(null);
            setSuccessMsg(data.message || 'Routine slot deleted.');
            await fetchData(true);
            setTimeout(() => setSuccessMsg(''), 3500);
        } catch {
            setErrorMsg('Network error deleting routine slot.');
        } finally {
            setDeleting(false);
        }
    };

    const getDimensionOptions = (dim: string) => {
        if (dim === 'department') return departments;
        if (dim === 'session') return sessions;
        if (dim === 'semester') return semesters;
        if (dim === 'class') return classes;
        return sections;
    };

    if (loading && !hasFetched) {
        return (
            <div className="w-full min-h-[50vh] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                <div>
                    <h1 className="text-base font-semibold text-fg flex items-center gap-2">
                        <FiCalendar className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>{__t("Academic Routine")}</span>
                    </h1>
                    <p className="text-xs text-fg-subtle">
                        {__t("Schedule classes across days and time periods for any active academic scope.")}</p>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <Link
                        href={`/${domain}/admin-panel/class-days`}
                        className="px-2.5 py-1.5 text-xs font-medium rounded border border-border bg-surface text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-hover transition"
                    >
                        {__t("Days")}</Link>
                    <Link
                        href={`/${domain}/admin-panel/class-periods`}
                        className="px-2.5 py-1.5 text-xs font-medium rounded border border-border bg-surface text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-hover transition"
                    >
                        {__t("Periods")}</Link>
                    <div className="inline-flex rounded border border-border bg-surface p-0.5">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`p-1.5 rounded text-xs cursor-pointer transition ${viewMode === 'grid' ? 'bg-primary text-light' : 'text-fg-subtle hover:text-fg-muted hover:text-fg'}`}
                            aria-label={__t("Grid view")}
                        >
                            <FiGrid className="w-3.5 h-3.5" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`p-1.5 rounded text-xs cursor-pointer transition ${viewMode === 'list' ? 'bg-primary text-light' : 'text-fg-subtle hover:text-fg-muted hover:text-fg'}`}
                            aria-label={__t("List view")}
                        >
                            <FiList className="w-3.5 h-3.5" />
                        </button>
                    </div>
                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={() => openCreateModal()}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light transition cursor-pointer"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{__t("Add Routine Slot")}</span>
                        </button>
                    )}
                </div>
            </div>

            {successMsg && (
                <div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light text-xs flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')} className="cursor-pointer"><FiX className="w-3.5 h-3.5" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3 rounded bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light text-xs flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')} className="cursor-pointer"><FiX className="w-3.5 h-3.5" /></button>
                </div>
            )}

            {isModalOpen && (
                <div className="bg-surface rounded border border-primary/30 w-full overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-border bg-bg-subtle bg-surface-hover">
                        <h2 className="text-sm font-semibold text-fg">
                            {editingRoutine ? 'Edit Routine Slot' : 'Add Routine Slot'}
                        </h2>
                        <button type="button" onClick={() => setIsModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer">
                            <FiX className="w-4 h-4" />
                        </button>
                    </div>
                    <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
                        {errorMsg && (
                            <div className="p-3 rounded bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light text-xs">
                                {errorMsg}
                            </div>
                        )}

                        <div>
                            <label className="block text-[11px] font-medium text-fg-muted mb-1">{__t("Academic Subject")}</label>
                            <select
                                required
                                value={formData.academic_subject_id}
                                onChange={(e) => setFormData({ ...formData, academic_subject_id: e.target.value })}
                                className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                            >
                                <option value="">{__t("Select Academic Subject")}</option>
                                {academicSubjects.map((a: any) => (
                                    <option key={a.id} value={String(a.id)}>
                                        {a.subject_name} ({a.subject_code}) — {formatScopeTags(a, labels, enabledDimensions).join(' • ')}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            <div>
                                <label className="block text-[11px] font-medium text-fg-muted mb-1">{__t("Day")}</label>
                                <select
                                    required
                                    value={formData.day_id}
                                    onChange={(e) => {
                                        const newDayId = e.target.value;
                                        const firstForDay = periods.find((p: any) => String(p.day_id) === newDayId);
                                        setFormData({
                                            ...formData,
                                            day_id: newDayId,
                                            period_id: firstForDay ? String(firstForDay.id) : '',
                                        });
                                    }}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{__t("Select Day")}</option>
                                    {days.map((d: any) => (
                                        <option key={d.id} value={String(d.id)}>{d.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-[11px] font-medium text-fg-muted">{__t("Period")}</label>
                                    <button
                                        type="button"
                                        onClick={() => setCreatePeriodInline(!createPeriodInline)}
                                        className="text-[11px] text-primary dark:text-primary-light hover:underline cursor-pointer"
                                    >
                                        {createPeriodInline ? 'Choose existing' : 'New period'}
                                    </button>
                                </div>
                                {!createPeriodInline ? (
                                    <select
                                        required
                                        value={formData.period_id}
                                        onChange={(e) => setFormData({ ...formData, period_id: e.target.value })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    >
                                        <option value="">{__t("Select Period")}</option>
                                        {dayPeriods.map((p: any) => (
                                            <option key={p.id} value={String(p.id)}>
                                                {p.name} ({p.start_time} - {p.end_time})
                                            </option>
                                        ))}
                                    </select>
                                ) : (
                                    <input
                                        type="text"
                                        required
                                        value={formData.new_period_name}
                                        onChange={(e) => setFormData({ ...formData, new_period_name: e.target.value })}
                                        aria-label={__t("New period name")}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                )}
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                                    {__t("Teacher Override")}</label>
                                <select
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">
                                        {selectedAcademicSubject?.default_teacher_name
                                            ? `Default (${selectedAcademicSubject.default_teacher_name})`
                                            : 'Use Subject Default'}
                                    </option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>{t.name}</option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className="block text-[11px] font-medium text-fg-muted mb-1">{__t("Room Number")}</label>
                                <input
                                    type="text"
                                    value={formData.room_number}
                                    onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                                    className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                />
                            </div>
                        </div>

                        {createPeriodInline && (
                            <div className="grid grid-cols-2 gap-3 p-3 rounded bg-bg-subtle bg-surface-hover border border-border">
                                <div>
                                    <label className="block text-[11px] font-medium text-fg-muted mb-1">{__t("Start Time")}</label>
                                    <input
                                        type="time"
                                        required
                                        value={formData.new_period_start}
                                        onChange={(e) => setFormData({ ...formData, new_period_start: e.target.value })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-fg-muted mb-1">{__t("End Time")}</label>
                                    <input
                                        type="time"
                                        required
                                        value={formData.new_period_end}
                                        onChange={(e) => setFormData({ ...formData, new_period_end: e.target.value })}
                                        className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                            </div>
                        )}

                        <div className="flex justify-end gap-2 pt-2">
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="px-3.5 py-1.5 text-xs rounded border border-border text-fg-muted cursor-pointer"
                            >
                                {__t("Cancel")}</button>
                            <button
                                type="submit"
                                disabled={submitting}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer"
                            >
                                <FiCheck className="w-3.5 h-3.5" />
                                <span>{submitting ? 'Saving...' : 'Save Slot'}</span>
                            </button>
                        </div>
                    </form>
                </div>
            )}

            {deleteId && (
                <div className="bg-surface rounded border border-primary/30 w-full p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <h3 className="text-sm font-semibold text-fg">{__t("Delete Routine Slot")}</h3>
                        <p className="text-xs text-fg-muted text-fg-subtle">{__t("Are you sure you want to remove this class routine entry?")}</p>
                    </div>
                    <div className="flex justify-end gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => setDeleteId(null)}
                            className="px-3 py-1.5 text-xs rounded border border-border text-fg-muted cursor-pointer"
                        >
                            {__t("Cancel")}</button>
                        <button
                            type="button"
                            onClick={handleDelete}
                            disabled={deleting}
                            className="px-3 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer"
                        >
                            {deleting ? 'Deleting...' : 'Confirm Delete'}
                        </button>
                    </div>
                </div>
            )}

            <div className="bg-surface p-3.5 rounded border border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
                <div className="relative lg:col-span-1">
                    <FiSearch className="w-3.5 h-3.5 text-fg-subtle absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder={__t("Search routine...")}
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label={__t("Search routine")}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                    />
                </div>
                {enabledDimensions.map((dim) => {
                    const key = `${dim}_id` as keyof typeof filters;
                    const options = getDimensionOptions(dim);
                    return (
                        <select
                            key={dim}
                            value={filters[key]}
                            onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                            aria-label={`Filter by ${labels[dim] || dim}`}
                            className="px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                        >
                            <option value="">{__t("All")}{' '}{labels[dim] || dim}</option>
                            {options.map((opt: any) => (
                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                            ))}
                        </select>
                    );
                })}
                <select
                    value={filters.teacher_id}
                    onChange={(e) => setFilters({ ...filters, teacher_id: e.target.value })}
                    aria-label={__t("Filter by teacher")}
                    className="px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                >
                    <option value="">{__t("All Teachers")}</option>
                    {teachers.map((t: any) => (
                        <option key={t.id} value={String(t.id)}>{t.name}</option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="bg-surface rounded border border-border p-12 flex justify-center items-center">
                    <div className="loader loader-sm" />
                </div>
            ) : days.length === 0 ? (
                <div className="bg-surface rounded border border-border p-10 text-center space-y-3">
                    <p className="text-xs text-fg-subtle">{__t("Configure active academic days before scheduling routine slots.")}</p>
                    <Link
                        href={`/${domain}/admin-panel/class-days`}
                        className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-light hover:bg-primary-dark transition"
                    >
                        {__t("Configure Days")}</Link>
                </div>
            ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                    {(activeDays.length > 0 ? activeDays : days).map((day: any) => {
                        const daySlots = filteredRoutines.filter((r: any) => String(r.day_id) === String(day.id));
                        return (
                            <div key={day.id} className="bg-surface rounded border border-border flex flex-col">
                                <div className="px-3.5 py-2.5 border-b border-border flex items-center justify-between bg-bg-subtle bg-surface-hover rounded-t">
                                    <div>
                                        <h3 className="text-xs font-semibold text-fg">{day.name}</h3>
                                        <span className="text-[11px] text-fg-subtle">{daySlots.length} {__t("class")}{daySlots.length === 1 ? '' : 'es'}</span>
                                    </div>
                                    {permissions.canCreate && (
                                        <button
                                            type="button"
                                            onClick={() => openCreateModal(day.id)}
                                            className="p-1.5 rounded text-primary dark:text-primary-light hover:bg-primary/10 transition cursor-pointer"
                                            aria-label={`Add slot for ${day.name}`}
                                        >
                                            <FiPlus className="w-3.5 h-3.5" />
                                        </button>
                                    )}
                                </div>
                                <div className="p-3 space-y-2 flex-1">
                                    {daySlots.length === 0 ? (
                                        <p className="text-xs text-fg-subtle text-center py-6">{__t("No slots scheduled")}</p>
                                    ) : (
                                        daySlots.map((slot: any) => (
                                            <div key={slot.id} className="p-2.5 rounded border border-border bg-bg-subtle bg-surface-hover space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <div className="text-xs font-semibold text-fg">
                                                            {slot.subject_name} ({slot.subject_code})
                                                        </div>
                                                        <div className="text-[11px] text-primary dark:text-primary-light flex items-center gap-1 mt-0.5">
                                                            <FiClock className="w-3 h-3" />
                                                            <span>{slot.period_name}: {slot.start_time} - {slot.end_time}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        {permissions.canEdit && (
                                                            <button
                                                                type="button"
                                                                onClick={() => openEditModal(slot)}
                                                                className="p-1 rounded text-fg-subtle hover:text-primary dark:hover:text-primary-light cursor-pointer"
                                                                aria-label={__t("Edit routine slot")}
                                                            >
                                                                <FiEdit2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                        {permissions.canDelete && (
                                                            <button
                                                                type="button"
                                                                onClick={() => setDeleteId(slot.id)}
                                                                className="p-1 rounded text-fg-subtle hover:text-primary dark:hover:text-primary-light cursor-pointer"
                                                                aria-label={__t("Delete routine slot")}
                                                            >
                                                                <FiTrash2 className="w-3.5 h-3.5" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap gap-1">
                                                    {formatScopeTags(slot, labels, enabledDimensions).map((tag) => (
                                                        <span key={tag} className="px-1.5 py-0.5 rounded text-[10px] bg-surface bg-surface-hover border border-border text-fg-muted">
                                                            {tag}
                                                        </span>
                                                    ))}
                                                </div>
                                                <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-1">
                                                    <span>{slot.teacher_name || 'No teacher assigned'}</span>
                                                    {slot.room_number && <span>{__t("Room")}{":"}{' '}{slot.room_number}</span>}
                                                </div>
                                            </div>
                                        ))
                                    )}
                                </div>
                            </div>
                        );
                    })}
                </div>
            ) : (
                <div className="bg-surface rounded border border-border overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                                    <th className="py-2.5 px-3">{__t("Day")}</th>
                                    <th className="py-2.5 px-3">{__t("Period & Time")}</th>
                                    <th className="py-2.5 px-3">{__t("Subject")}</th>
                                    <th className="py-2.5 px-3">{__t("Academic Scope")}</th>
                                    <th className="py-2.5 px-3">{__t("Teacher")}</th>
                                    <th className="py-2.5 px-3">{__t("Room")}</th>
                                    <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-border">
                                {filteredRoutines.map((slot: any) => (
                                    <tr key={slot.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                                        <td className="py-2.5 px-3 font-medium text-fg">{slot.day_name}</td>
                                        <td className="py-2.5 px-3 text-xs text-fg-muted">
                                            <div className="font-medium text-fg">{slot.period_name}</div>
                                            <div className="text-[11px] font-mono">{slot.start_time} - {slot.end_time}</div>
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <div className="font-medium text-fg">{slot.subject_name}</div>
                                            <div className="text-[11px] text-fg-subtle">{slot.subject_code}</div>
                                        </td>
                                        <td className="py-2.5 px-3">
                                            <div className="flex flex-wrap gap-1">
                                                {formatScopeTags(slot, labels, enabledDimensions).map((tag) => (
                                                    <span key={tag} className="px-1.5 py-0.5 rounded text-[11px] bg-surface-muted bg-surface-hover text-fg-muted">
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-2.5 px-3 text-xs text-fg-muted">{slot.teacher_name || 'Unassigned'}</td>
                                        <td className="py-2.5 px-3 text-xs text-fg-muted text-fg-subtle">{slot.room_number || '-'}</td>
                                        <td className="py-2.5 px-3 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                {permissions.canEdit && (
                                                    <button type="button" onClick={() => openEditModal(slot)} className="p-1.5 rounded text-fg-subtle hover:text-primary dark:hover:text-primary-light cursor-pointer">
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button type="button" onClick={() => setDeleteId(slot.id)} className="p-1.5 rounded text-fg-subtle hover:text-primary dark:hover:text-primary-light cursor-pointer">
                                                        <FiTrash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredRoutines.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="py-10 text-center text-xs text-fg-subtle">{__t("No routine slots match your filters.")}</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

        </div>
    );
}
