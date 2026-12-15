'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiUsers, FiUserPlus, FiAward, FiSearch, FiEdit2, FiTrash2, FiEye, FiRefreshCw, FiCheck, FiX, FiMail, FiPhone, FiBookOpen } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherListPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl, slug } = useTenantWebsite();
    const domain = params?.domain || slug || '';
    const apiBase = domain ? `/api/${domain}` : '/api';

    const [teachers, setTeachers] = useState<any[]>([]);
    const [designations, setDesignations] = useState<any[]>([]);
    const [departments, setDepartments] = useState<any[]>([]);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [stats, setStats] = useState<any>({
        total_teachers: 0,
        active_teachers: 0,
        inactive_teachers: 0,
        total_designations: 0,
        total_departments: 0
    });

    const [loading, setLoading] = useState<boolean>(true);
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedDesignation, setSelectedDesignation] = useState<string>('all');
    const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
    const [selectedStatus, setSelectedStatus] = useState<string>('all');
    const [page, setPage] = useState<number>(1);
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 50, total: 0, totalPages: 1 });

    const [deleteModalOpen, setDeleteModalOpen] = useState<boolean>(false);
    const [teacherToDelete, setTeacherToDelete] = useState<any>(null);
    const [deleting, setDeleting] = useState<boolean>(false);

    const [viewModalOpen, setViewModalOpen] = useState<boolean>(false);
    const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
    const [loadingDetails, setLoadingDetails] = useState<boolean>(false);
    const [resendingId, setResendingId] = useState<any>(null);

    const [toastMessage, setToastMessage] = useState<string | null>(null);
    const [toastError, setToastError] = useState<string | null>(null);

    const showToast = useCallback((msg: string, isErr: boolean = false) => {
        if (isErr) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        } else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 3000);
        }
    }, []);

    useEffect(() => {
        let active = true;
        if (!domain) return;
        fetch(`${apiBase}/staff/panel/teacher/designations`)
            .then((res) => res.json())
            .then((desData) => {
                if (active && desData.success) {
                    setDesignations(desData.designations || []);
                }
            })
            .catch((err) => console.error('Failed to load designations:', err));
        return () => {
            active = false;
        };
    }, [domain, apiBase]);

    useEffect(() => {
        let active = true;
        if (!domain || !academicConfig?.use_department) return;
        fetch(`${apiBase}/staff/panel/departments`)
            .then((res) => res.json())
            .then((deptData) => {
                if (active && deptData.success) {
                    setDepartments(deptData.departments || []);
                }
            })
            .catch((err) => console.error('Failed to load departments:', err));
        return () => {
            active = false;
        };
    }, [domain, apiBase, academicConfig?.use_department]);

    const fetchTeachers = useCallback(async () => {
        if (!domain) return;
        try {
            setLoading(true);
            const queryParams = new URLSearchParams({
                page: String(page),
                limit: '50',
            });
            if (searchTerm.trim()) queryParams.set('search', searchTerm.trim());
            if (selectedDesignation !== 'all') queryParams.set('designation_id', selectedDesignation);
            if (selectedDepartment !== 'all') queryParams.set('department_id', selectedDepartment);
            if (selectedStatus !== 'all') queryParams.set('status', selectedStatus);

            const res = await fetch(`${apiBase}/staff/panel/teacher?${queryParams.toString()}`);
            const data = await res.json();
            if (data.success) {
                setTeachers(data.teachers || []);
                if (data.pagination) setPagination(data.pagination);
                if (data.stats) setStats(data.stats);
                if (data.academicConfig) setAcademicConfig(data.academicConfig);
                if (data.permissions) setPermissions(data.permissions);
            } else {
                showToast(data.error || 'Failed to load teachers roster.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Error connecting to server.', true);
        } finally {
            setLoading(false);
            setHasFetched(true);
        }
    }, [domain, page, searchTerm, selectedDesignation, selectedDepartment, selectedStatus, showToast, apiBase]);

    useEffect(() => {
        fetchTeachers();
    }, [fetchTeachers]);

    const handleOpenView = async (teacher: any) => {
        setViewModalOpen(true);
        setLoadingDetails(true);
        try {
            const res = await fetch(`${apiBase}/staff/panel/teacher?id=${teacher.id}`);
            const data = await res.json();
            if (data.success && data.teacher) {
                setSelectedTeacher(data.teacher);
            } else {
                setSelectedTeacher(teacher);
            }
        } catch {
            setSelectedTeacher(teacher);
        } finally {
            setLoadingDetails(false);
        }
    };

    const confirmDelete = (teacher: any) => {
        setTeacherToDelete(teacher);
        setDeleteModalOpen(true);
    };

    const handleDelete = async () => {
        if (!teacherToDelete) return;
        try {
            setDeleting(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher?id=${teacherToDelete.id}`, {
                method: 'DELETE'
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Teacher removed successfully.');
                setDeleteModalOpen(false);
                setTeacherToDelete(null);
                fetchTeachers();
            } else {
                showToast(data.error || 'Failed to delete teacher.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Error deleting teacher.', true);
        } finally {
            setDeleting(false);
        }
    };

    const handleResendVerification = async (teacherId: any) => {
        if (!teacherId) return;
        try {
            setResendingId(teacherId);
            const res = await fetch(`${apiBase}/staff/panel/teacher/resend-verification`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ teacherId })
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Verification link resent successfully.');
            } else {
                showToast(data.error || 'Failed to resend verification link.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Network error while resending verification link.', true);
        } finally {
            setResendingId(null);
        }
    };

    const deptLabel = academicConfig?.labels?.department || 'Department';

    if (!hasFetched) {
        return (
            <div className="w-full min-h-[320px] flex items-center justify-center">
                <div className="loader loader-sm" />
            </div>
        );
    }

    return (
        <div className="w-full space-y-4">
            {toastMessage && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-secondary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiCheck className="w-4 h-4 shrink-0" />
                    <span>{toastMessage}</span>
                </div>
            )}
            {toastError && (
                <div className="fixed top-5 right-5 z-50 flex items-center gap-2 bg-primary text-white px-4 py-2.5 rounded shadow-lg text-xs font-medium">
                    <FiX className="w-4 h-4 shrink-0" />
                    <span>{toastError}</span>
                </div>
            )}

            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                    <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight">{t("Faculty & Teachers Roster")}</h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {t("Manage registered teachers, designations, academic scope assignments, and verification status.")}</p>
                </div>
                <div className="flex items-center gap-2">
                    <button
                        type="button"
                        onClick={fetchTeachers}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
                        title={t("Refresh roster")}
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                        <span>{t("Refresh")}</span>
                    </button>
                    {permissions?.canCreate !== false && (
                        <Link
                            href={tenantUrl('/staff-panel/teacher-registration')}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary/90 text-white transition"
                        >
                            <FiUserPlus className="w-3.5 h-3.5" />
                            <span>{t("Register Teacher")}</span>
                        </Link>
                    )}
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Faculty")}</p>
                        <FiUsers className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{stats.total_teachers}</span>
                        <span className="text-[10px] font-medium text-slate-500">{t("Registered")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Active Status")}</p>
                        <FiCheck className="w-3.5 h-3.5 text-secondary" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-bold text-secondary font-mono">{stats.active_teachers}</span>
                        <span className="text-[10px] font-medium text-secondary">{t("On Duty")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Inactive / Pending")}</p>
                        <FiX className="w-3.5 h-3.5 text-slate-400" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-bold text-slate-700 dark:text-slate-300 font-mono">{stats.inactive_teachers}</span>
                        <span className="text-[10px] font-medium text-slate-500">{t("Hold")}</span>
                    </div>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
                    <div className="flex items-center justify-between">
                        <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Designations")}</p>
                        <FiAward className="w-3.5 h-3.5 text-primary" />
                    </div>
                    <div className="flex items-baseline justify-between mt-1">
                        <span className="text-xl font-bold text-primary font-mono">{stats.total_designations || designations.length}</span>
                        <span className="text-[10px] font-medium text-slate-500">{t("Categories")}</span>
                    </div>
                </div>
            </div>

            {/* Filter & Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                    <div className="flex items-center gap-2 flex-1 max-w-md">
                        <div className="relative w-full">
                            <FiSearch className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400 w-3.5 h-3.5" />
                            <input
                                type="text"
                                placeholder={t("Search by name, email, or phone...")}
                                aria-label={t("Search teachers by name, email, or phone")}
                                value={searchTerm}
                                onChange={(e) => {
                                    setSearchTerm(e.target.value);
                                    setPage(1);
                                }}
                                className="w-full text-xs pl-8 pr-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary transition"
                            />
                        </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {academicConfig?.use_department && (
                            <select
                                value={selectedDepartment}
                                onChange={(e) => {
                                    setSelectedDepartment(e.target.value);
                                    setPage(1);
                                }}
                                className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                            >
                                <option value="all">{t("All")}{' '}{deptLabel}s</option>
                                {departments.map((dept: any) => (
                                    <option key={dept.id} value={dept.id}>
                                        {dept.name} {dept.code ? `(${dept.code})` : ''}
                                    </option>
                                ))}
                            </select>
                        )}

                        <select
                            value={selectedDesignation}
                            onChange={(e) => {
                                setSelectedDesignation(e.target.value);
                                setPage(1);
                            }}
                            className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            <option value="all">{t("All Designations")}</option>
                            {designations.map((d: any) => (
                                <option key={d.id} value={d.id}>{d.title}</option>
                            ))}
                        </select>

                        <select
                            value={selectedStatus}
                            onChange={(e) => {
                                setSelectedStatus(e.target.value);
                                setPage(1);
                            }}
                            className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden focus:ring-1 focus:ring-primary cursor-pointer"
                        >
                            <option value="all">{t("All Status")}</option>
                            <option value="active">{t("Active Only")}</option>
                            <option value="inactive">{t("Inactive Only")}</option>
                        </select>
                    </div>
                </div>

                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                            <tr>
                                <th className="px-3 py-2">{t("Teacher Profile")}</th>
                                <th className="px-3 py-2">{t("Academics")}</th>
                                <th className="px-3 py-2">{t("Designation")}</th>
                                <th className="px-3 py-2">{t("Contact Details")}</th>
                                <th className="px-3 py-2">{t("Joining & Salary")}</th>
                                <th className="px-3 py-2 text-center">{t("Qualifications")}</th>
                                <th className="px-3 py-2 text-center">{t("Status")}</th>
                                <th className="px-3 py-2 text-right">{t("Actions")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                            {loading && teachers.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-3 py-8 text-center">
                                        <div className="flex justify-center items-center">
                                            <div className="loader loader-sm" />
                                        </div>
                                    </td>
                                </tr>
                            ) : teachers.length === 0 ? (
                                <tr>
                                    <td colSpan={8} className="px-3 py-8 text-center text-slate-400">
                                        <FiUsers className="w-6 h-6 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                                        <p className="font-medium text-slate-600 dark:text-slate-400">{t("No teachers found")}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {t("Register your first teacher using the Register Teacher button above.")}</p>
                                    </td>
                                </tr>
                            ) : (
                                teachers.map((teacher: any) => (
                                    <tr key={teacher.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-2.5">
                                                {teacher.photo_url ? (
                                                    <img src={teacher.photo_url} alt={teacher.name} className="w-8 h-8 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                                                ) : (
                                                    <div className="w-8 h-8 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 text-xs shrink-0">
                                                        {teacher.name?.charAt(0) || 'T'}
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                                                        {teacher.name}
                                                    </p>
                                                    <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                                        <span className="text-[10px] text-slate-400 uppercase font-mono">
                                                            {t("ID: #")}{teacher.id}
                                                        </span>
                                                        {teacher.blood_group && (
                                                            <span className="text-[9px] px-1 rounded bg-primary/10 text-primary border border-primary/20 font-semibold">
                                                                {teacher.blood_group}
                                                            </span>
                                                        )}
                                                        {Number(teacher.head_count || 0) > 0 && (
                                                            <span className="text-[9px] px-1.5 rounded bg-secondary/10 text-secondary border border-secondary/20 font-semibold">
                                                                Head ({teacher.head_count})
                                                            </span>
                                                        )}
                                                    </div>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-3 py-2">
                                            {permissions?.canEdit !== false ? (
                                                <Link
                                                    href={tenantUrl(`/staff-panel/teacher-assign?teacher_id=${teacher.id}`)}
                                                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-secondary/10 text-secondary border border-secondary/20 hover:bg-secondary/15 transition"
                                                >
                                                    <span>{Number(teacher.academic_count || teacher.subject_count || 0)} Scope(s)</span>
                                                </Link>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                                                    {Number(teacher.academic_count || teacher.subject_count || 0)} Scope(s)
                                                </span>
                                            )}
                                        </td>

                                        <td className="px-3 py-2">
                                            {teacher.designation_title ? (
                                                <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-primary/10 text-primary border border-primary/20">
                                                    {teacher.designation_title}
                                                </span>
                                            ) : (
                                                <span className="text-slate-400 text-[11px] italic">{t("Unassigned")}</span>
                                            )}
                                        </td>

                                        <td className="px-3 py-2">
                                            <p className="text-slate-900 dark:text-white flex items-center gap-1">
                                                <FiMail className="w-3 h-3 text-slate-400 shrink-0" />
                                                <span className="truncate max-w-[150px]">{teacher.email}</span>
                                            </p>
                                            <p className="text-slate-500 dark:text-slate-400 text-[11px] flex items-center gap-1 mt-0.5">
                                                <FiPhone className="w-3 h-3 text-slate-400 shrink-0" />
                                                <span>{teacher.number}</span>
                                            </p>
                                        </td>

                                        <td className="px-3 py-2">
                                            <p className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                                                {teacher.joining_date ? new Date(teacher.joining_date).toLocaleDateString() : 'N/A'}
                                            </p>
                                            <p className="text-[10px] text-secondary font-semibold mt-0.5">
                                                {teacher.salary ? `${Number(teacher.salary).toLocaleString()} BDT` : 'Not Set'}
                                            </p>
                                        </td>

                                        <td className="px-3 py-2 text-center">
                                            <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono bg-slate-100 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
                                                <FiAward className="w-3 h-3 text-primary" />
                                                <span>{teacher.qualification_count || 0}</span>
                                            </span>
                                        </td>

                                        <td className="px-3 py-2 text-center">
                                            {teacher.is_active ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-secondary/10 text-secondary border border-secondary/20">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-secondary"></span>
                                                    <span>{t("Active")}</span>
                                                </span>
                                            ) : !teacher.is_registered ? (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-primary/10 text-primary border border-primary/20" title={t("Account inactive pending email verification")}>
                                                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse"></span>
                                                    <span>{t("Pending Verification")}</span>
                                                </span>
                                            ) : (
                                                <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                                                    <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
                                                    <span>{t("Inactive")}</span>
                                                </span>
                                            )}
                                        </td>

                                        <td className="px-3 py-2 text-right space-x-1">
                                            {!teacher.is_registered && permissions?.canEdit !== false && (
                                                <button
                                                    type="button"
                                                    onClick={() => handleResendVerification(teacher.id)}
                                                    disabled={resendingId === teacher.id}
                                                    className="p-1 rounded text-primary hover:bg-primary/10 transition disabled:opacity-50 cursor-pointer"
                                                    title={t("Resend Verification Link")}
                                                >
                                                    <FiMail className={`w-3.5 h-3.5 ${resendingId === teacher.id ? 'animate-spin' : ''}`} />
                                                </button>
                                            )}
                                            <button
                                                type="button"
                                                onClick={() => handleOpenView(teacher)}
                                                className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                                                title={t("View Full Profile")}
                                            >
                                                <FiEye className="w-3.5 h-3.5" />
                                            </button>
                                            {permissions?.canEdit !== false && (
                                                <Link
                                                    href={tenantUrl(`/staff-panel/teacher-update?id=${teacher.id}`)}
                                                    className="p-1 inline-flex rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                                                    title="Edit Teacher"
                                                >
                                                    <FiEdit2 className="w-3.5 h-3.5" />
                                                </Link>
                                            )}
                                            {permissions?.canDelete !== false && (
                                                <button
                                                    type="button"
                                                    onClick={() => confirmDelete(teacher)}
                                                    className="p-1 rounded text-primary hover:bg-primary/10 transition cursor-pointer"
                                                    title={t("Delete Teacher")}
                                                >
                                                    <FiTrash2 className="w-3.5 h-3.5" />
                                                </button>
                                            )}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span>
                        {t("Showing")}{' '}{teachers.length} {t("of")}{' '}{pagination.total} {t("teachers")}</span>
                    {pagination.totalPages > 1 && (
                        <div className="flex items-center gap-1 font-mono">
                            <button
                                type="button"
                                disabled={page <= 1}
                                onClick={() => setPage((p) => Math.max(1, p - 1))}
                                className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                                {t("Previous")}</button>
                            <span className="px-2 py-0.5 bg-slate-100 dark:bg-slate-800 rounded font-semibold text-slate-900 dark:text-white">
                                {page} / {pagination.totalPages}
                            </span>
                            <button
                                type="button"
                                disabled={page >= pagination.totalPages}
                                onClick={() => setPage((p) => p + 1)}
                                className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer"
                            >
                                {t("Next")}</button>
                        </div>
                    )}
                </div>
            </div>

            {/* Profile Dossier Modal */}
            {viewModalOpen && selectedTeacher && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-5 space-y-4">
                        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
                            <h3 className="text-sm font-semibold text-slate-900 dark:text-white flex items-center gap-2">
                                <FiUsers className="w-4 h-4 text-primary" />
                                <span>{t("Teacher Profile Dossier")}</span>
                            </h3>
                            <button type="button" onClick={() => setViewModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer">
                                <FiX className="w-4 h-4" />
                            </button>
                        </div>

                        {loadingDetails ? (
                            <div className="py-12 flex justify-center items-center">
                                <div className="loader loader-sm" />
                            </div>
                        ) : (
                            <div className="space-y-4 text-xs">
                                {!selectedTeacher.is_registered && (
                                    <div className="flex items-center justify-between gap-3 p-2.5 rounded bg-primary/5 border border-primary/20 text-slate-800 dark:text-slate-200 text-xs">
                                        <div>
                                            <span className="font-semibold flex items-center gap-1.5 text-primary">
                                                <span className="w-2 h-2 rounded-full bg-primary animate-pulse"></span>
                                                <span>{t("Pending Email Verification")}</span>
                                            </span>
                                            <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                                                {t("Account inactive until the teacher verifies via the invitation link.")}</p>
                                        </div>
                                        {permissions?.canEdit !== false && (
                                            <button
                                                type="button"
                                                onClick={() => handleResendVerification(selectedTeacher.id)}
                                                disabled={resendingId === selectedTeacher.id}
                                                className="px-2.5 py-1 rounded bg-primary hover:bg-primary/90 text-white font-medium text-xs flex items-center gap-1 cursor-pointer disabled:opacity-50 transition shrink-0"
                                            >
                                                <FiMail className={`w-3.5 h-3.5 ${resendingId === selectedTeacher.id ? 'animate-spin' : ''}`} />
                                                <span>{resendingId === selectedTeacher.id ? 'Sending...' : 'Resend Link'}</span>
                                            </button>
                                        )}
                                    </div>
                                )}

                                <div className="flex items-center gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded border border-slate-200 dark:border-slate-700">
                                    {selectedTeacher.photo_url ? (
                                        <img src={selectedTeacher.photo_url} alt={selectedTeacher.name} className="w-14 h-14 rounded-full object-cover border-2 border-slate-200 dark:border-slate-700 shrink-0" />
                                    ) : (
                                        <div className="w-14 h-14 rounded-full bg-slate-200 dark:bg-slate-700 flex items-center justify-center text-lg font-bold text-slate-600 dark:text-slate-200 shrink-0">
                                            {selectedTeacher.name?.charAt(0) || 'T'}
                                        </div>
                                    )}
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <h4 className="text-sm font-bold text-slate-900 dark:text-white">{selectedTeacher.name}</h4>
                                            <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-primary/10 text-primary border border-primary/20">
                                                {selectedTeacher.designation_title || 'Unassigned'}
                                            </span>
                                        </div>
                                        <p className="text-slate-500 mt-0.5 truncate">{selectedTeacher.email} • {selectedTeacher.number}</p>
                                        <div className="flex items-center gap-3 mt-1.5 text-[11px] text-slate-600 dark:text-slate-400 flex-wrap">
                                            <span>{t("Salary")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{Number(selectedTeacher.salary || 0).toLocaleString()} {t("BDT")}</strong></span>
                                            <span>{t("Joined")}{":"}{' '}<strong className="text-slate-900 dark:text-white">{selectedTeacher.joining_date ? new Date(selectedTeacher.joining_date).toLocaleDateString() : 'N/A'}</strong></span>
                                            <span>{t("Gender")}{":"}{' '}<strong className="capitalize text-slate-900 dark:text-white">{selectedTeacher.gender || 'N/A'}</strong></span>
                                        </div>
                                    </div>
                                </div>

                                {Array.isArray(selectedTeacher.head_roles) && selectedTeacher.head_roles.length > 0 && (
                                    <div>
                                        <h5 className="font-bold text-slate-900 dark:text-white mb-1.5">{t("Academic Head Roles")}</h5>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedTeacher.head_roles.map((hr: any) => (
                                                <span key={hr.id} className="px-2 py-0.5 rounded bg-secondary/10 text-secondary border border-secondary/20 text-[11px] font-medium">
                                                    {hr.role || 'Head'}: {hr.department_name || hr.class_name || hr.section_name || 'Scope'}
                                                    {hr.session_name ? ` (${hr.session_name})` : ''}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}

                                <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 dark:bg-slate-800/40 rounded border border-slate-200 dark:border-slate-700">
                                    <div>
                                        <span className="font-semibold text-slate-700 dark:text-slate-300">{t("Present Address")}{":"}</span>
                                        <p className="text-slate-500 mt-0.5">{selectedTeacher.address || 'Not specified'}</p>
                                    </div>
                                    <div>
                                        <span className="font-semibold text-slate-700 dark:text-slate-300">{t("Permanent Address")}{":"}</span>
                                        <p className="text-slate-500 mt-0.5">{selectedTeacher.permanent_address || 'Not specified'}</p>
                                    </div>
                                </div>

                                <div>
                                    <h5 className="font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                                        <FiAward className="w-3.5 h-3.5 text-primary" />
                                        <span>Academic Qualifications ({selectedTeacher.qualifications?.length || 0})</span>
                                    </h5>
                                    {selectedTeacher.qualifications && selectedTeacher.qualifications.length > 0 ? (
                                        <div className="border border-slate-200 dark:border-slate-800 rounded divide-y divide-slate-100 dark:divide-slate-800">
                                            {selectedTeacher.qualifications.map((q: any) => (
                                                <div key={q.id} className="p-2.5 flex items-center justify-between">
                                                    <div>
                                                        <span className="font-semibold text-slate-900 dark:text-white">{q.degree}</span>
                                                        <p className="text-slate-500 text-[11px]">{q.institute} {q.board ? `(${q.board})` : ''}</p>
                                                    </div>
                                                    <div className="text-right">
                                                        <span className="font-mono text-slate-700 dark:text-slate-300">{q.passing_year || 'Year N/A'}</span>
                                                        {q.result && <p className="text-[10px] text-secondary font-semibold">{q.result}</p>}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    ) : (
                                        <p className="text-slate-400 italic text-[11px]">{t("No qualifications recorded yet.")}</p>
                                    )}
                                </div>

                                {selectedTeacher.subjects && selectedTeacher.subjects.length > 0 && (
                                    <div>
                                        <h5 className="font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-1.5">
                                            <FiBookOpen className="w-3.5 h-3.5 text-secondary" />
                                            <span>Assigned Scopes ({selectedTeacher.subjects.length})</span>
                                        </h5>
                                        <div className="flex flex-wrap gap-1.5">
                                            {selectedTeacher.subjects.map((s: any) => (
                                                <span key={s.id} className="px-2 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border border-slate-200 dark:border-slate-700 text-[11px]">
                                                    {s.subject_name || s.department_name || s.class_name || 'Scope'}
                                                    {s.class_name && s.subject_name ? ` (${s.class_name})` : ''}
                                                </span>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                            {permissions?.canEdit !== false && (
                                <Link
                                    href={tenantUrl(`/staff-panel/teacher-update?id=${selectedTeacher.id}`)}
                                    className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary/90 text-white transition flex items-center gap-1"
                                >
                                    <FiEdit2 className="w-3 h-3" />
                                    <span>{t("Edit Full Profile")}</span>
                                </Link>
                            )}
                            <button
                                type="button"
                                onClick={() => setViewModalOpen(false)}
                                className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                {t("Close")}</button>
                        </div>
                    </div>
                </div>
            )}

            {/* Delete Modal */}
            {deleteModalOpen && teacherToDelete && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
                    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl w-full max-w-sm p-5 space-y-4">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
                                <FiTrash2 className="w-5 h-5" />
                            </div>
                            <div>
                                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Delete Teacher Record?")}</h3>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {t("Are you sure you want to remove")}{" \""}{teacherToDelete.name}&quot;?
                                </p>
                            </div>
                        </div>

                        <p className="text-xs text-slate-500">
                            {t("This will remove the teacher along with their login sessions, routine assignments, qualifications, and attendance logs.")}</p>

                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                            <button
                                type="button"
                                onClick={() => setDeleteModalOpen(false)}
                                className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="button"
                                onClick={handleDelete}
                                disabled={deleting}
                                className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary/90 text-white disabled:opacity-50 transition cursor-pointer"
                            >
                                {deleting ? 'Deleting...' : 'Confirm Delete'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
