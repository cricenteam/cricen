'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { FiCalendar, FiClock, FiPlus, FiEdit2, FiTrash2, FiGrid, FiList, FiSearch, FiX, FiCheck } from 'react-icons/fi';

function formatScopeTags(item: any, labels: any) {
    const tags: string[] = [];
    if (item.department_name) tags.push(`${labels?.department || 'Dept'}: ${item.department_name}`);
    if (item.session_name) tags.push(`${labels?.session || 'Session'}: ${item.session_name}`);
    if (item.class_name) tags.push(`${labels?.class || 'Class'}: ${item.class_name}`);
    if (item.section_name) tags.push(`${labels?.section || 'Section'}: ${item.section_name}`);
    return tags;
}

export default function ClassRoutinePage() {
    const params: any = useParams();
    const domain = params?.domain || '';

    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [routines, setRoutines] = useState<any[]>([]);
    const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
    const [days, setDays] = useState<any[]>([]);
    const [periods, setPeriods] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);

    const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
    const [filters, setFilters] = useState({
        department_id: '',
        session_id: '',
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
            const res = await fetch(`/api/${domain}/staff/panel/routines`);
            const data = await res.json();
            if (data.success) {
                setAcademicConfig(data.academicConfig || null);
                setEnabledDimensions(data.enabledDimensions || []);
                setRoutines(data.routines || []);
                setAcademicSubjects(data.academicSubjects || []);
                setDays(data.days || []);
                setPeriods(data.periods || []);
                setTeachers(data.teachers || []);
                setDepartments(data.departments || []);
                setSessions(data.sessions || []);
                setClasses(data.classes || []);
                setSections(data.sections || []);
            } else {
                setErrorMsg(data.error || 'Failed to load routine data.');
            }
        } catch {
            setErrorMsg('Network error loading routine data.');
        } finally {
            setLoading(false);
        }
    }, [domain]);

    useEffect(() => {
        if (domain) fetchData();
    }, [domain, fetchData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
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
            const res = await fetch(`/api/${domain}/staff/panel/routines`, {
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
            const res = await fetch(`/api/${domain}/staff/panel/routines?id=${deleteId}`, { method: 'DELETE' });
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
        if (dim === 'class') return classes;
        return sections;
    };

    return (
        <div className="p-6 max-w-7xl mx-auto space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-semibold text-gray-900 dark:text-white flex items-center gap-2.5">
                        <FiCalendar className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />
                        <span>Academic Routine</span>
                    </h1>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                        Schedule classes across days and time periods for any active academic scope.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                    <Link
                        href={`/${domain}/staff-panel/days`}
                        className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50"
                    >
                        Days
                    </Link>
                    <Link
                        href={`/${domain}/staff-panel/periods`}
                        className="px-3 py-2 text-sm font-medium rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-gray-700 dark:text-gray-200 hover:bg-gray-50"
                    >
                        Periods
                    </Link>
                    <div className="inline-flex rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-0.5">
                        <button
                            type="button"
                            onClick={() => setViewMode('grid')}
                            className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-indigo-600 text-white' : 'text-gray-500'}`}
                            aria-label="Grid view"
                        >
                            <FiGrid className="w-4 h-4" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setViewMode('list')}
                            className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-indigo-600 text-white' : 'text-gray-500'}`}
                            aria-label="List view"
                        >
                            <FiList className="w-4 h-4" />
                        </button>
                    </div>
                    <button
                        type="button"
                        onClick={() => openCreateModal()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm"
                    >
                        <FiPlus className="w-4 h-4" />
                        <span>Add Routine Slot</span>
                    </button>
                </div>
            </div>

            {successMsg && (
                <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-sm flex items-center justify-between">
                    <span>{successMsg}</span>
                    <button type="button" onClick={() => setSuccessMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            {errorMsg && !isModalOpen && (
                <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center justify-between">
                    <span>{errorMsg}</span>
                    <button type="button" onClick={() => setErrorMsg('')}><FiX className="w-4 h-4" /></button>
                </div>
            )}

            <div className="bg-white dark:bg-zinc-900 p-4 rounded-xl border border-gray-200 dark:border-zinc-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
                <div className="relative lg:col-span-1">
                    <FiSearch className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label="Search routine"
                        className="w-full pl-9 pr-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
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
                            className="px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                        >
                            <option value="">All {labels[dim] || dim}</option>
                            {options.map((opt: any) => (
                                <option key={opt.id} value={String(opt.id)}>{opt.name}</option>
                            ))}
                        </select>
                    );
                })}
                <select
                    value={filters.teacher_id}
                    onChange={(e) => setFilters({ ...filters, teacher_id: e.target.value })}
                    aria-label="Filter by teacher"
                    className="px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                >
                    <option value="">All Teachers</option>
                    {teachers.map((t: any) => (
                        <option key={t.id} value={String(t.id)}>{t.name}</option>
                    ))}
                </select>
            </div>

            {loading ? (
                <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 p-12 text-center text-sm text-gray-500">
                    Loading timetable...
                </div>
            ) : days.length === 0 ? (
                <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 p-12 text-center space-y-3">
                    <p className="text-sm text-gray-500">Configure active academic days before scheduling routine slots.</p>
                    <Link
                        href={`/${domain}/staff-panel/days`}
                        className="inline-flex items-center px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 text-white hover:bg-indigo-700"
                    >
                        Configure Days
                    </Link>
                </div>
            ) : viewMode === 'grid' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {(activeDays.length > 0 ? activeDays : days).map((day: any) => {
                        const daySlots = filteredRoutines.filter((r: any) => String(r.day_id) === String(day.id));
                        return (
                            <div key={day.id} className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 flex flex-col">
                                <div className="px-4 py-3 border-b border-gray-200 dark:border-zinc-800 flex items-center justify-between bg-gray-50/70 dark:bg-zinc-800/40 rounded-t-xl">
                                    <div>
                                        <h3 className="text-sm font-semibold text-gray-900 dark:text-white">{day.name}</h3>
                                        <span className="text-xs text-gray-500">{daySlots.length} class{daySlots.length === 1 ? '' : 'es'}</span>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => openCreateModal(day.id)}
                                        className="p-1.5 rounded-lg text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40"
                                        aria-label={`Add slot for ${day.name}`}
                                    >
                                        <FiPlus className="w-4 h-4" />
                                    </button>
                                </div>
                                <div className="p-3 space-y-2.5 flex-1">
                                    {daySlots.length === 0 ? (
                                        <p className="text-xs text-gray-400 text-center py-6">No slots scheduled</p>
                                    ) : (
                                        daySlots.map((slot: any) => (
                                            <div key={slot.id} className="p-3 rounded-lg border border-gray-200 dark:border-zinc-800 bg-gray-50/50 dark:bg-zinc-800/30 space-y-1.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div>
                                                        <div className="text-sm font-medium text-gray-900 dark:text-white">
                                                            {slot.subject_name} ({slot.subject_code})
                                                        </div>
                                                        <div className="text-xs text-indigo-600 dark:text-indigo-400 flex items-center gap-1 mt-0.5">
                                                            <FiClock className="w-3 h-3" />
                                                            <span>{slot.period_name}: {slot.start_time} - {slot.end_time}</span>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-1">
                                                        <button
                                                            type="button"
                                                            onClick={() => openEditModal(slot)}
                                                            className="p-1 rounded text-gray-400 hover:text-indigo-600"
                                                            aria-label="Edit routine slot"
                                                        >
                                                            <FiEdit2 className="w-3.5 h-3.5" />
                                                        </button>
                                                        <button
                                                            type="button"
                                                            onClick={() => setDeleteId(slot.id)}
                                                            className="p-1 rounded text-gray-400 hover:text-red-600"
                                                            aria-label="Delete routine slot"
                                                        >
                                                            <FiTrash2 className="w-3.5 h-3.5" />
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap gap-1">
                                                    {formatScopeTags(slot, labels).map((tag) => (
                                                        <span key={tag} className="px-1.5 py-0.5 rounded text-[11px] bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 text-gray-600 dark:text-gray-300">
                                                            {tag}
                                                        </span>
                                                    ))}
                                                </div>
                                                <div className="flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 pt-1">
                                                    <span>{slot.teacher_name || 'No teacher assigned'}</span>
                                                    {slot.room_number && <span>Room: {slot.room_number}</span>}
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
                <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 overflow-hidden">
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/50 text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                                    <th className="py-3 px-4">Day</th>
                                    <th className="py-3 px-4">Period & Time</th>
                                    <th className="py-3 px-4">Subject</th>
                                    <th className="py-3 px-4">Academic Scope</th>
                                    <th className="py-3 px-4">Teacher</th>
                                    <th className="py-3 px-4">Room</th>
                                    <th className="py-3 px-4 text-right">Actions</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 dark:divide-zinc-800 text-sm">
                                {filteredRoutines.map((slot: any) => (
                                    <tr key={slot.id} className="hover:bg-gray-50/70 dark:hover:bg-zinc-800/40">
                                        <td className="py-3.5 px-4 font-medium text-gray-900 dark:text-white">{slot.day_name}</td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600 dark:text-gray-300">
                                            <div className="font-medium text-gray-900 dark:text-white">{slot.period_name}</div>
                                            <div>{slot.start_time} - {slot.end_time}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="font-medium text-gray-900 dark:text-white">{slot.subject_name}</div>
                                            <div className="text-xs text-gray-500">{slot.subject_code}</div>
                                        </td>
                                        <td className="py-3.5 px-4">
                                            <div className="flex flex-wrap gap-1">
                                                {formatScopeTags(slot, labels).map((tag) => (
                                                    <span key={tag} className="px-1.5 py-0.5 rounded text-xs bg-gray-100 dark:bg-zinc-800 text-gray-700 dark:text-gray-300">
                                                        {tag}
                                                    </span>
                                                ))}
                                            </div>
                                        </td>
                                        <td className="py-3.5 px-4 text-xs text-gray-700 dark:text-gray-300">{slot.teacher_name || 'Unassigned'}</td>
                                        <td className="py-3.5 px-4 text-xs text-gray-600 dark:text-gray-400">{slot.room_number || '-'}</td>
                                        <td className="py-3.5 px-4 text-right">
                                            <div className="inline-flex items-center gap-1.5">
                                                <button type="button" onClick={() => openEditModal(slot)} className="p-1.5 rounded-lg text-gray-500 hover:text-indigo-600">
                                                    <FiEdit2 className="w-4 h-4" />
                                                </button>
                                                <button type="button" onClick={() => setDeleteId(slot.id)} className="p-1.5 rounded-lg text-gray-500 hover:text-red-600">
                                                    <FiTrash2 className="w-4 h-4" />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                                {filteredRoutines.length === 0 && (
                                    <tr>
                                        <td colSpan={7} className="py-12 text-center text-sm text-gray-500">No routine slots match your filters.</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-lg shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-5 py-4 border-b border-gray-200 dark:border-zinc-800">
                            <h2 className="text-base font-semibold text-gray-900 dark:text-white">
                                {editingRoutine ? 'Edit Routine Slot' : 'Add Routine Slot'}
                            </h2>
                            <button type="button" onClick={() => setIsModalOpen(false)} className="text-gray-400 hover:text-gray-600">
                                <FiX className="w-5 h-5" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-5 space-y-4">
                            {errorMsg && (
                                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-xs">
                                    {errorMsg}
                                </div>
                            )}

                            <div>
                                <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Academic Subject</label>
                                <select
                                    required
                                    value={formData.academic_subject_id}
                                    onChange={(e) => setFormData({ ...formData, academic_subject_id: e.target.value })}
                                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                >
                                    <option value="">Select Academic Subject</option>
                                    {academicSubjects.map((a: any) => (
                                        <option key={a.id} value={String(a.id)}>
                                            {a.subject_name} ({a.subject_code}) — {formatScopeTags(a, labels).join(' • ')}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Day</label>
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
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    >
                                        <option value="">Select Day</option>
                                        {days.map((d: any) => (
                                            <option key={d.id} value={String(d.id)}>{d.name}</option>
                                        ))}
                                    </select>
                                </div>

                                <div>
                                    <div className="flex items-center justify-between mb-1">
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300">Period</label>
                                        <button
                                            type="button"
                                            onClick={() => setCreatePeriodInline(!createPeriodInline)}
                                            className="text-[11px] text-indigo-600 dark:text-indigo-400 hover:underline"
                                        >
                                            {createPeriodInline ? 'Choose existing' : 'New period'}
                                        </button>
                                    </div>
                                    {!createPeriodInline ? (
                                        <select
                                            required
                                            value={formData.period_id}
                                            onChange={(e) => setFormData({ ...formData, period_id: e.target.value })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                        >
                                            <option value="">Select Period</option>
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
                                            aria-label="New period name"
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                        />
                                    )}
                                </div>
                            </div>

                            {createPeriodInline && (
                                <div className="grid grid-cols-2 gap-3 p-3 rounded-lg bg-gray-50 dark:bg-zinc-800/50 border border-gray-200 dark:border-zinc-700">
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Start Time</label>
                                        <input
                                            type="time"
                                            required
                                            value={formData.new_period_start}
                                            onChange={(e) => setFormData({ ...formData, new_period_start: e.target.value })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">End Time</label>
                                        <input
                                            type="time"
                                            required
                                            value={formData.new_period_end}
                                            onChange={(e) => setFormData({ ...formData, new_period_end: e.target.value })}
                                            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-gray-900 dark:text-white"
                                        />
                                    </div>
                                </div>
                            )}

                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                                        Teacher Override
                                    </label>
                                    <select
                                        value={formData.teacher_id}
                                        onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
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
                                    <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">Room Number</label>
                                    <input
                                        type="text"
                                        value={formData.room_number}
                                        onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                                        className="w-full px-3 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800 text-gray-900 dark:text-white"
                                    />
                                </div>
                            </div>

                            <div className="flex justify-end gap-2 pt-2">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-4 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="submit"
                                    disabled={submitting}
                                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white disabled:opacity-50"
                                >
                                    <FiCheck className="w-4 h-4" />
                                    <span>{submitting ? 'Saving...' : 'Save Slot'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {deleteId && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 w-full max-w-sm p-5 space-y-4 shadow-xl">
                        <h3 className="text-base font-semibold text-gray-900 dark:text-white">Delete Routine Slot</h3>
                        <p className="text-sm text-gray-600 dark:text-gray-400">Are you sure you want to remove this class routine entry?</p>
                        <div className="flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={() => setDeleteId(null)}
                                className="px-3.5 py-2 text-sm rounded-lg border border-gray-200 dark:border-zinc-700 text-gray-700 dark:text-gray-300"
                            >
                                Cancel
                            </button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-3.5 py-2 text-sm font-medium rounded-lg bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
                            >
                                {deleting ? 'Deleting...' : 'Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
