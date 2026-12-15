'use client';
import React, { useState, useEffect, useCallback, useMemo, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import {
    FiAward,
    FiPlus,
    FiEdit2,
    FiTrash2,
    FiSearch,
    FiX,
    FiCheck,
    FiUsers,
    FiRefreshCw,
    FiUserPlus,
    FiLayers,
} from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function AcademicHeadsPage() {
  const { t: __t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const apiEndpoint = useMemo(() => getApiEndpoint('staff/panel/department-head'), [getApiEndpoint]);

    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
    const [allEnabledDimensions, setAllEnabledDimensions] = useState<string[]>([]);
    const [locked, setLocked] = useState<boolean>(false);
    const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);

    const [heads, setHeads] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [sessions, setSessions] = useState<any[]>([]);
    const [classes, setClasses] = useState<any[]>([]);
    const [sections, setSections] = useState<any[]>([]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);

    const [filters, setFilters] = useState({
        department_id: '',
        session_id: '',
        class_id: '',
        section_id: '',
        search: '',
    });

    const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
    const [editingItem, setEditingItem] = useState<any>(null);
    const [formData, setFormData] = useState({
        teacher_id: '',
        department_id: '',
        session_id: '',
        class_id: '',
        section_id: '',
        role: 'Head of Department',
        remarks: '',
        is_active: true,
    });

    const [submitting, setSubmitting] = useState<boolean>(false);
    const [formError, setFormError] = useState<string>('');
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState<boolean>(false);

    const fetchData = useCallback(async (silent = false) => {
        try {
            if (!silent) setLoading(true);
            else setRefreshing(true);
            const res = await fetch(apiEndpoint);
            const data = await res.json();
            if (data.success) {
                setAcademicConfig(data.academicConfig || null);
                setEnabledDimensions(data.enabledDimensions || []);
                setAllEnabledDimensions(data.allEnabledDimensions || data.enabledDimensions || []);
                if (data.locked !== undefined) setLocked(Boolean(data.locked));
                if (data.permissions) setPermissions(data.permissions);
                setHeads(data.academic_heads || data.dept_heads || []);
                setDepartments(data.available_departments || data.departments || []);
                setSessions(data.available_sessions || data.sessions || []);
                setClasses(data.available_classes || data.classes || []);
                setSections(data.available_sections || data.sections || []);
                setTeachers(data.available_teachers || data.teachers || []);
            } else {
                if (data.locked) setLocked(true);
                toast.error(data.error || 'Failed to load academic heads.');
            }
        } catch {
            toast.error('Network error loading academic heads.');
        } finally {
            setHasFetched(true);
            setLoading(false);
            setRefreshing(false);
        }
    }, [apiEndpoint]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    };

    const isDepartmentPrimary =
        academicConfig?.primary_col === 'department' ||
        (enabledDimensions.length === 1 && enabledDimensions[0] === 'department');
    const deptLabel = labels.department || 'Department';
    const pageTitle = isDepartmentPrimary ? `${deptLabel} Head Management` : 'Academic Heads Management';

    const filteredHeads = useMemo(() => {
        const q = filters.search.trim().toLowerCase();
        return heads.filter((item: any) => {
            if (filters.department_id && String(item.department_id || '') !== filters.department_id) return false;
            if (filters.session_id && String(item.session_id || '') !== filters.session_id) return false;
            if (filters.class_id && String(item.class_id || '') !== filters.class_id) return false;
            if (filters.section_id && String(item.section_id || '') !== filters.section_id) return false;
            if (!q) return true;
            return (
                item.teacher_name?.toLowerCase().includes(q) ||
                item.teacher_email?.toLowerCase().includes(q) ||
                item.designation?.toLowerCase().includes(q) ||
                item.role?.toLowerCase().includes(q) ||
                item.department_name?.toLowerCase().includes(q) ||
                item.session_name?.toLowerCase().includes(q) ||
                item.class_name?.toLowerCase().includes(q) ||
                item.section_name?.toLowerCase().includes(q)
            );
        });
    }, [heads, filters]);

    const departmentCoverage = useMemo(() => {
        if (!academicConfig?.use_department) return [];
        return departments.map((dept: any) => {
            const deptHeads = heads.filter((h: any) => String(h.department_id) === String(dept.id));
            const primaryHead =
                deptHeads.find((h: any) => h.is_active !== false && !h.session_id && !h.class_id && !h.section_id) ||
                deptHeads.find((h: any) => h.is_active !== false) ||
                deptHeads[0] ||
                null;
            return {
                ...dept,
                primaryHead,
                headCount: deptHeads.filter((h: any) => h.is_active !== false).length,
            };
        });
    }, [academicConfig, departments, heads]);

    const unassignedDepartments = useMemo(
        () => departmentCoverage.filter((d: any) => !d.primaryHead),
        [departmentCoverage]
    );

    const openCreateModal = (presetDeptId: string = '') => {
        setEditingItem(null);
        const defaultRole = isDepartmentPrimary ? `Head of ${deptLabel}` : 'Academic Head';
        setFormData({
            teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
            department_id:
                presetDeptId ||
                filters.department_id ||
                (enabledDimensions.length === 1 && enabledDimensions[0] === 'department' && unassignedDepartments[0]?.id
                    ? String(unassignedDepartments[0].id)
                    : ''),
            session_id: filters.session_id || '',
            class_id: filters.class_id || '',
            section_id: filters.section_id || '',
            role: defaultRole,
            remarks: '',
            is_active: true,
        });
        setFormError('');
        setIsModalOpen(true);
    };

    const openEditModal = (item: any) => {
        setEditingItem(item);
        setFormData({
            teacher_id: String(item.teacher_id || ''),
            department_id: item.department_id ? String(item.department_id) : '',
            session_id: item.session_id ? String(item.session_id) : '',
            class_id: item.class_id ? String(item.class_id) : '',
            section_id: item.section_id ? String(item.section_id) : '',
            role: item.role || (isDepartmentPrimary ? `Head of ${deptLabel}` : 'Academic Head'),
            remarks: item.remarks || '',
            is_active: item.is_active !== false,
        });
        setFormError('');
        setIsModalOpen(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.teacher_id) {
            setFormError('Please select a teacher.');
            return;
        }
        if (!formData.department_id && !formData.session_id && !formData.class_id && !formData.section_id) {
            setFormError(`Please select at least one scope (${deptLabel}, etc.).`);
            return;
        }
        try {
            setSubmitting(true);
            setFormError('');
            const method = editingItem ? 'PUT' : 'POST';
            const body = editingItem ? { id: editingItem.id, ...formData } : formData;
            const res = await fetch(apiEndpoint, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(body),
            });
            const data = await res.json();
            if (!data.success) {
                setFormError(data.error || 'Failed to save head assignment.');
                return;
            }
            toast.success(data.message || 'Head assignment saved.');
            setIsModalOpen(false);
            await fetchData(true);
        } catch {
            setFormError('Network error saving head assignment.');
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async () => {
        if (!deleteTarget?.id) return;
        try {
            setDeleting(true);
            const res = await fetch(`${apiEndpoint}?id=${deleteTarget.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (!data.success) {
                toast.error(data.error || 'Failed to remove head assignment.');
                return;
            }
            setDeleteTarget(null);
            toast.success(data.message || 'Head assignment removed.');
            await fetchData(true);
        } catch {
            toast.error('Network error removing head assignment.');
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

    if (loading && !hasFetched) {
        return (
            <div className="w-full min-h-[50vh] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    if (locked || (academicConfig && allEnabledDimensions.length === 0)) {
        return (
            <div className="w-full max-w-xl mx-auto my-8 p-6 bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 text-center space-y-3 shadow-2xs">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Academic Heads Unavailable")}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    At least one structural dimension ({deptLabel}, {labels.class || 'Class'}{", "}{__t("or")}{' '}{labels.section || 'Section'}) must be enabled in Education System settings.
                </p>
                <Link
                    href={tenantUrl('/staff-panel/system')}
                    className="inline-flex items-center px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white"
                >
                    {__t("Configure Education System")}</Link>
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            {/* Header */}
            <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                        <FiAward className="w-4 h-4 text-primary dark:text-primary-light" />
                        <span>{pageTitle}</span>
                    </h1>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {__t("Assign teachers as head for")}{' '}{isDepartmentPrimary ? `each ${deptLabel.toLowerCase()}` : 'enabled academic scopes'}.
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    <button
                        type="button"
                        onClick={() => fetchData(true)}
                        disabled={refreshing || loading}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-60"
                        aria-label={__t("Refresh heads")}
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
                        <span>{__t("Refresh")}</span>
                    </button>

                    {academicConfig?.use_department && (
                        <Link
                            href={tenantUrl('/staff-panel/departments')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                            <FiLayers className="w-3.5 h-3.5 text-secondary dark:text-secondary-light" />
                            <span>{deptLabel}s</span>
                        </Link>
                    )}

                    <Link
                        href={tenantUrl('/staff-panel/teacher-list')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                        <FiUsers className="w-3.5 h-3.5 text-primary dark:text-primary-light" />
                        <span>{__t("Faculty Directory")}</span>
                    </Link>

                    {permissions.canCreate && (
                        <button
                            type="button"
                            onClick={() => openCreateModal()}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white cursor-pointer shadow-2xs transition-colors"
                        >
                            <FiPlus className="w-3.5 h-3.5" />
                            <span>{isDepartmentPrimary ? `Assign ${deptLabel} Head` : 'Assign Academic Head'}</span>
                        </button>
                    )}
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Assigned Heads")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">{heads.length}</span>
                        <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("Configured")}</span>
                    </div>
                </div>

                {academicConfig?.use_department && (
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total")}{' '}{deptLabel}s</p>
                        <div className="flex items-baseline justify-between mt-1">
                            <span className="text-xl font-semibold text-slate-900 dark:text-white font-mono">{departments.length}</span>
                            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">
                                {Math.max(0, departments.length - unassignedDepartments.length)} {__t("Assigned")}</span>
                        </div>
                    </div>
                )}

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Available Faculty")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">{teachers.length}</span>
                        <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">
                            {teachers.filter((t: any) => t.is_active).length} {__t("Active")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Primary Scope")}</p>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-sm font-semibold text-slate-900 dark:text-white">
                            {labels[academicConfig?.primary_col || 'department'] || 'Department'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                            {academicConfig?.hierarchy_type || 'CUSTOM'}
                        </span>
                    </div>
                </div>
            </div>

            {/* Prerequisites notices */}
            {teachers.length === 0 && (
                <div className="p-3.5 rounded bg-primary/10 border border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                        <p className="font-semibold text-primary-dark dark:text-primary-light">
                            {__t("No faculty / teachers registered yet")}</p>
                        <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5">
                            {__t("Register at least one teacher before assigning them as")}{' '}{deptLabel.toLowerCase()} {__t("head.")}</p>
                    </div>
                    <Link
                        href={tenantUrl('/staff-panel/teacher-registration')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium shrink-0 self-start sm:self-auto"
                    >
                        <FiUserPlus className="w-3.5 h-3.5" />
                        <span>{__t("Register Teacher")}</span>
                    </Link>
                </div>
            )}

            {academicConfig?.use_department && departments.length === 0 && (
                <div className="p-3.5 rounded bg-secondary/10 border border-secondary/30 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                    <div>
                        <p className="font-semibold text-secondary-dark dark:text-secondary-light">
                            {__t("No")}{' '}{deptLabel.toLowerCase()}{__t("s created yet")}</p>
                        <p className="text-slate-600 dark:text-slate-300 text-[11px] mt-0.5">
                            {__t("Create a")}{' '}{deptLabel.toLowerCase()} first so a teacher can be assigned as its head.
                        </p>
                    </div>
                    <Link
                        href={tenantUrl('/staff-panel/departments')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white text-xs font-medium shrink-0 self-start sm:self-auto"
                    >
                        <FiPlus className="w-3.5 h-3.5" />
                        <span>{__t("Create")}{' '}{deptLabel}</span>
                    </Link>
                </div>
            )}

            {/* Department-wise Head Coverage Grid */}
            {academicConfig?.use_department && departmentCoverage.length > 0 && (
                <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-3.5 space-y-2.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <h2 className="text-xs font-semibold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <FiLayers className="w-3.5 h-3.5 text-primary dark:text-primary-light" />
                            <span>{deptLabel} {__t("Coverage")}</span>
                        </h2>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                            {departments.length - unassignedDepartments.length} {__t("of")}{' '}{departments.length} {__t("covered")}</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
                        {departmentCoverage.map((dept: any) => {
                            const head = dept.primaryHead;
                            return (
                                <div
                                    key={dept.id}
                                    className="p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex items-center justify-between gap-2.5"
                                >
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                                {dept.name}
                                            </span>
                                            {dept.code && (
                                                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                    {dept.code}
                                                </span>
                                            )}
                                        </div>
                                        {head ? (
                                            <div className="mt-1 flex items-center gap-1.5 text-[11px] text-secondary dark:text-secondary-light truncate">
                                                <span className="w-1.5 h-1.5 rounded-full bg-secondary shrink-0" />
                                                <span className="font-medium truncate">{head.teacher_name}</span>
                                                <span className="text-slate-400">•</span>
                                                <span className="text-slate-500 dark:text-slate-400 truncate">{head.role || head.designation}</span>
                                            </div>
                                        ) : (
                                            <p className="mt-1 text-[11px] text-slate-400 italic">{__t("No head assigned")}</p>
                                        )}
                                    </div>

                                    {head ? (
                                        permissions.canEdit && (
                                            <button
                                                type="button"
                                                onClick={() => openEditModal(head)}
                                                className="px-2.5 py-1 rounded text-[11px] font-medium border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 hover:border-primary/40 hover:text-primary cursor-pointer shrink-0 transition-colors"
                                            >
                                                {__t("Change")}</button>
                                        )
                                    ) : (
                                        permissions.canCreate && (
                                            <button
                                                type="button"
                                                disabled={teachers.length === 0}
                                                onClick={() => openCreateModal(String(dept.id))}
                                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded text-[11px] font-medium bg-secondary hover:bg-secondary-dark text-white cursor-pointer disabled:opacity-50 shrink-0 transition-colors"
                                            >
                                                <FiPlus className="w-3 h-3" />
                                                <span>{__t("Assign Head")}</span>
                                            </button>
                                        )
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* Delete Confirmation Banner (matches departments/page.tsx pattern) */}
            {deleteTarget && (
                <div className="p-4 rounded bg-primary/10 border border-primary/30 text-slate-900 dark:text-white flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                        <p className="text-xs font-semibold text-primary-dark dark:text-primary-light">
                            {__t("Remove head assignment for")}{' '}{deleteTarget.teacher_name} ({deleteTarget.department_name || deleteTarget.class_name || deleteTarget.section_name || 'Scope'})?
                        </p>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                            {__t("The teacher record remains active in Faculty Directory, only this head role will be unassigned.")}</p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                        <button
                            type="button"
                            onClick={() => setDeleteTarget(null)}
                            className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 cursor-pointer"
                        >
                            {__t("Cancel")}</button>
                        <button
                            type="button"
                            onClick={handleDelete}
                            disabled={deleting}
                            className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50"
                        >
                            {deleting ? 'Removing...' : 'Confirm Remove'}
                        </button>
                    </div>
                </div>
            )}

            {/* Filters */}
            <div className="bg-white dark:bg-slate-900 p-3.5 rounded border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 shadow-2xs">
                <div className="relative">
                    <FiSearch className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                        type="text"
                        placeholder={`Search teacher, designation, or ${deptLabel.toLowerCase()}...`}
                        value={filters.search}
                        onChange={(e) => setFilters({ ...filters, search: e.target.value })}
                        aria-label={__t("Search academic heads")}
                        className="w-full pl-8 pr-3 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                    />
                </div>
                {allEnabledDimensions.map((dim) => {
                    const key = `${dim}_id` as keyof typeof filters;
                    const options = getDimensionOptions(dim);
                    return (
                        <select
                            key={dim}
                            value={filters[key]}
                            onChange={(e) => setFilters({ ...filters, [key]: e.target.value })}
                            aria-label={`Filter by ${labels[dim] || dim}`}
                            className="px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary cursor-pointer"
                        >
                            <option value="">{__t("All")}{' '}{labels[dim] || dim}s</option>
                            {options.map((opt: any) => (
                                <option key={opt.id} value={String(opt.id)}>
                                    {opt.name}
                                    {opt.code ? ` (${opt.code})` : ''}
                                </option>
                            ))}
                        </select>
                    );
                })}
            </div>

            {/* Table */}
            <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 overflow-hidden shadow-2xs">
                {loading ? (
                    <div className="p-10 flex justify-center">
                        <div className="loader loader-sm" />
                    </div>
                ) : filteredHeads.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                            {__t("No")}{' '}{isDepartmentPrimary ? `${deptLabel.toLowerCase()} heads` : 'academic heads'} {__t("assigned yet.")}</p>
                        {permissions.canCreate && teachers.length > 0 && (
                            <button
                                type="button"
                                onClick={() => openCreateModal()}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary text-white hover:bg-primary-dark cursor-pointer"
                            >
                                <FiPlus className="w-3.5 h-3.5" />
                                <span>{__t("Assign First")}{' '}{isDepartmentPrimary ? `${deptLabel} Head` : 'Head'}</span>
                            </button>
                        )}
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-xs">
                            <thead>
                                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/60 text-[10px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                                    <th className="py-2.5 px-3">{__t("Teacher")}</th>
                                    <th className="py-2.5 px-3">{__t("Designation & Role")}</th>
                                    <th className="py-2.5 px-3">{__t("Head Scope")}</th>
                                    <th className="py-2.5 px-3">{__t("Contact")}</th>
                                    <th className="py-2.5 px-3">{__t("Status")}</th>
                                    <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                {filteredHeads.map((item: any) => (
                                    <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                                        <td className="py-3 px-3">
                                            <div className="flex items-center gap-2.5">
                                                {item.image ? (
                                                    <img
                                                        src={item.image}
                                                        alt={item.teacher_name}
                                                        className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700"
                                                    />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-xs font-medium border border-primary/20 shrink-0">
                                                        {item.teacher_name?.charAt(0) || 'H'}
                                                    </div>
                                                )}
                                                <div>
                                                    <div className="font-medium text-slate-900 dark:text-white">{item.teacher_name}</div>
                                                    {item.teacher_is_active === false && (
                                                        <span className="text-[10px] text-primary dark:text-primary-light">{__t("Pending verification")}</span>
                                                    )}
                                                </div>
                                            </div>
                                        </td>

                                        <td className="py-3 px-3">
                                            <div className="font-medium text-slate-800 dark:text-slate-200">{item.designation || 'Faculty Member'}</div>
                                            {item.role && (
                                                <div className="text-[11px] text-secondary dark:text-secondary-light">{item.role}</div>
                                            )}
                                        </td>

                                        <td className="py-3 px-3">
                                            <div className="flex flex-wrap gap-1.5">
                                                {allEnabledDimensions.includes('department') && item.department_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                        {deptLabel}: {item.department_name}
                                                    </span>
                                                )}
                                                {allEnabledDimensions.includes('session') && item.session_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                        {labels.session || 'Academic Year'}: {item.session_name}
                                                    </span>
                                                )}
                                                {allEnabledDimensions.includes('class') && item.class_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                                        {labels.class || 'Class'}: {item.class_name}
                                                    </span>
                                                )}
                                                {allEnabledDimensions.includes('section') && item.section_name && (
                                                    <span className="px-2 py-0.5 rounded text-[11px] bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                                                        {labels.section || 'Section'}: {item.section_name}
                                                    </span>
                                                )}
                                            </div>
                                        </td>

                                        <td className="py-3 px-3 text-slate-500 dark:text-slate-400">
                                            <div>{item.email}</div>
                                            {item.phone && <div>{item.phone}</div>}
                                        </td>

                                        <td className="py-3 px-3">
                                            <span
                                                className={`inline-flex px-2 py-0.5 rounded text-[10px] font-medium border ${
                                                    item.is_active !== false
                                                        ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30'
                                                        : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-700'
                                                }`}
                                            >
                                                {item.is_active !== false ? 'Active' : 'Inactive'}
                                            </span>
                                        </td>

                                        <td className="py-3 px-3 text-right">
                                            <div className="inline-flex items-center gap-1">
                                                {permissions.canEdit && (
                                                    <button
                                                        type="button"
                                                        onClick={() => openEditModal(item)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary hover:bg-primary/10 cursor-pointer"
                                                        aria-label={__t("Edit head assignment")}
                                                    >
                                                        <FiEdit2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                                {permissions.canDelete && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setDeleteTarget(item)}
                                                        className="p-1.5 rounded text-slate-500 hover:text-primary-dark hover:bg-primary/10 cursor-pointer"
                                                        aria-label={__t("Remove head assignment")}
                                                    >
                                                        <FiTrash2 className="w-3.5 h-3.5" />
                                                    </button>
                                                )}
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {/* Assign / Edit Head Modal */}
            {isModalOpen && (
                <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
                    <div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full max-w-md shadow-xl overflow-hidden">
                        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-200 dark:border-slate-800">
                            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                                {editingItem
                                    ? `Update ${isDepartmentPrimary ? `${deptLabel} Head` : 'Academic Head'}`
                                    : `Assign ${isDepartmentPrimary ? `${deptLabel} Head` : 'Academic Head'}`}
                            </h2>
                            <button
                                type="button"
                                onClick={() => setIsModalOpen(false)}
                                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                            >
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit} className="p-4 space-y-3">
                            {formError && (
                                <div className="p-2.5 rounded bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light text-xs">
                                    {formError}
                                </div>
                            )}

                            <div>
                                <div className="flex items-center justify-between mb-1">
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300">
                                        {__t("Teacher")}{' '}<span className="text-primary">*</span>
                                    </label>
                                    {teachers.length === 0 && (
                                        <Link href={tenantUrl('/staff-panel/teacher-registration')} className="text-[11px] text-primary hover:underline">
                                            {"+ "}{__t("Register Teacher")}</Link>
                                    )}
                                </div>
                                <select
                                    required
                                    value={formData.teacher_id}
                                    onChange={(e) => setFormData({ ...formData, teacher_id: e.target.value })}
                                    className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                >
                                    <option value="">{teachers.length === 0 ? 'No teachers registered yet' : 'Select Teacher'}</option>
                                    {teachers.map((t: any) => (
                                        <option key={t.id} value={String(t.id)}>
                                            {t.name}
                                            {t.designation ? ` — ${t.designation}` : ''}
                                            {t.email ? ` (${t.email})` : ''}
                                            {t.is_active === false ? ' [Pending Verification]' : ''}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            {allEnabledDimensions.map((dim) => {
                                const key = `${dim}_id` as keyof typeof formData;
                                const options = getDimensionOptions(dim);
                                const isSingleScopeRequired = enabledDimensions.length === 1 && dim === enabledDimensions[0];
                                return (
                                    <div key={dim}>
                                        <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                            {labels[dim] || dim}{' '}
                                            {isSingleScopeRequired ? <span className="text-primary">*</span> : '(Optional)'}
                                        </label>
                                        <select
                                            required={isSingleScopeRequired}
                                            value={String(formData[key] || '')}
                                            onChange={(e) => setFormData({ ...formData, [key]: e.target.value })}
                                            className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                        >
                                            <option value="">
                                                {isSingleScopeRequired ? `Select ${labels[dim] || dim}` : 'All / Not Scoped'}
                                            </option>
                                            {options.map((opt: any) => (
                                                <option key={opt.id} value={String(opt.id)}>
                                                    {opt.name}
                                                    {opt.code ? ` (${opt.code})` : ''}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                );
                            })}

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        {__t("Head Role Title")}</label>
                                    <input
                                        type="text"
                                        value={formData.role}
                                        onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                                        placeholder={`Head of ${deptLabel}`}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                                <div>
                                    <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                                        Remarks (Optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.remarks}
                                        onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                                        className="w-full px-2.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
                                    />
                                </div>
                            </div>

                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer pt-1">
                                <input
                                    type="checkbox"
                                    checked={formData.is_active}
                                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                                    className="rounded accent-primary cursor-pointer"
                                />
                                <span>Active head assignment (visible publicly)</span>
                            </label>

                            <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                                <button
                                    type="button"
                                    onClick={() => setIsModalOpen(false)}
                                    className="px-3.5 py-1.5 text-xs rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                                >
                                    {__t("Cancel")}</button>
                                <button
                                    type="submit"
                                    disabled={submitting || teachers.length === 0}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded bg-primary hover:bg-primary-dark text-white disabled:opacity-50 cursor-pointer"
                                >
                                    <FiCheck className="w-3.5 h-3.5" />
                                    <span>{submitting ? 'Saving...' : 'Save Assignment'}</span>
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </div>
    );
}
