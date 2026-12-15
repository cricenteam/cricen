'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { FiCheckCircle, FiRefreshCw, FiCheck, FiX, FiSave, FiArrowLeft, FiUsers, FiCheckSquare } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

const STATUS_OPTIONS = [
    { value: 'present', label: 'Present', color: 'bg-secondary text-white border-secondary' },
    { value: 'late', label: 'Late', color: 'bg-primary/75 text-white border-primary/75' },
    { value: 'absent', label: 'Absent', color: 'bg-primary text-white border-primary' },
    { value: 'half_day', label: 'Half Day', color: 'bg-secondary/75 text-white border-secondary/75' },
    { value: 'leave', label: 'Leave', color: 'bg-slate-700 text-white border-slate-700 dark:bg-slate-600 dark:border-slate-600' }
];

export default function TeacherAttendanceTakePage() {
  const { t: __t } = useTranslation('common');
    const params: any = useParams();
    const { tenantUrl, slug } = useTenantWebsite();
    const domain = params?.domain || slug || '';
    const apiBase = domain ? `/api/${domain}` : '/api';

    const [date, setDate] = useState<string>(new Date().toISOString().split('T')[0]);
    const [teachers, setTeachers] = useState<any[]>([]);
    const [settings, setSettings] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canView: true, canCreate: true, canEdit: true, canDelete: true });
    const [hasFetched, setHasFetched] = useState<boolean>(false);
    const [loading, setLoading] = useState<boolean>(true);
    const [saving, setSaving] = useState<boolean>(false);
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

    const fetchAttendance = useCallback(async () => {
        if (!domain || !date) return;
        try {
            setLoading(true);
            const res = await fetch(`${apiBase}/staff/panel/teacher/attendance?date=${date}`);
            const data = await res.json();
            if (data.success) {
                setTeachers(data.teachers || []);
                if (data.settings) setSettings(data.settings);
                if (data.permissions) setPermissions(data.permissions);
            } else {
                showToast(data.error || 'Failed to load attendance roster.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Error connecting to server.', true);
        } finally {
            setLoading(false);
            setHasFetched(true);
        }
    }, [domain, apiBase, date, showToast]);

    useEffect(() => {
        fetchAttendance();
    }, [fetchAttendance]);

    const handleStatusChange = (teacherId: any, newStatus: string) => {
        setTeachers((prev) =>
            prev.map((t) =>
                t.teacher_id === teacherId
                    ? {
                        ...t,
                        status: newStatus,
                        in_time: newStatus === 'absent' || newStatus === 'leave' ? '' : (t.in_time || '08:30 AM')
                    }
                    : t
            )
        );
    };

    const handleTimeChange = (teacherId: any, field: string, value: string) => {
        setTeachers((prev) => prev.map((t) => (t.teacher_id === teacherId ? { ...t, [field]: value } : t)));
    };

    const handleRemarkChange = (teacherId: any, remark: string) => {
        setTeachers((prev) => prev.map((t) => (t.teacher_id === teacherId ? { ...t, remark } : t)));
    };

    const markAllPresent = () => {
        setTeachers((prev) =>
            prev.map((t) => ({
                ...t,
                status: 'present',
                in_time: t.in_time || '08:30 AM',
                out_time: t.out_time || '04:00 PM'
            }))
        );
        showToast('All teachers marked as Present. Click "Save Attendance Roster" to save.');
    };

    const handleSaveAttendance = async () => {
        if (permissions?.canCreate === false && permissions?.canEdit === false) {
            showToast('You do not have permission to save teacher attendance.', true);
            return;
        }
        try {
            setSaving(true);
            const records = teachers.map((t) => ({
                teacher_id: t.teacher_id,
                date,
                status: t.status === 'unmarked' ? 'present' : t.status,
                in_time: t.in_time || null,
                out_time: t.out_time || null,
                remark: t.remark || null
            }));

            const res = await fetch(`${apiBase}/staff/panel/teacher/attendance`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ records })
            });
            const data = await res.json();
            if (data.success) {
                showToast(data.message || 'Attendance roster saved successfully.');
                fetchAttendance();
            } else {
                showToast(data.error || 'Failed to save attendance.', true);
            }
        } catch (err) {
            console.error(err);
            showToast('Error saving attendance records.', true);
        } finally {
            setSaving(false);
        }
    };

    const canModify = permissions?.canCreate !== false || permissions?.canEdit !== false;
    const currentPresent = teachers.filter((t) => t.status === 'present').length;
    const currentAbsent = teachers.filter((t) => t.status === 'absent').length;
    const currentLate = teachers.filter((t) => t.status === 'late').length;
    const currentLeave = teachers.filter((t) => t.status === 'leave' || t.status === 'half_day').length;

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
                    <div className="flex items-center gap-2 text-[11px] text-slate-500 mb-0.5">
                        <Link href={tenantUrl('/staff-panel/teacher-list')} className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1">
                            <FiArrowLeft className="w-3 h-3" />
                            <span>{__t("Teacher Directory")}</span>
                        </Link>
                        <span>/</span>
                        <span className="text-slate-800 dark:text-slate-200 font-medium">{__t("Daily Attendance")}</span>
                    </div>
                    <h1 className="text-base font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
                        <FiCheckCircle className="w-4 h-4 text-secondary" />
                        <span>{__t("Teacher Daily Attendance Tracker")}</span>
                    </h1>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {__t("Log faculty attendance records, check-in/out times, and leave statuses")}{settings?.check_in_grace_minutes ? ` (Grace period: ${settings.check_in_grace_minutes} min)` : ''}.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="flex items-center gap-2">
                        <span className="text-xs text-slate-500 font-medium">{__t("Date")}{":"}</span>
                        <input
                            type="date"
                            value={date}
                            onChange={(e) => setDate(e.target.value)}
                            className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
                        />
                    </div>

                    <button
                        type="button"
                        onClick={fetchAttendance}
                        className="p-1.5 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded border border-slate-300 dark:border-slate-700 transition cursor-pointer"
                        title={__t("Refresh")}
                    >
                        <FiRefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    </button>

                    {canModify && (
                        <>
                            <button
                                type="button"
                                onClick={markAllPresent}
                                className="flex items-center gap-1 px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer"
                            >
                                <FiCheckSquare className="w-3.5 h-3.5 text-secondary" />
                                <span>{__t("Mark All Present")}</span>
                            </button>

                            <button
                                type="button"
                                onClick={handleSaveAttendance}
                                disabled={saving || loading || teachers.length === 0}
                                className="flex items-center gap-1.5 px-4 py-1.5 rounded text-xs font-semibold bg-secondary hover:bg-secondary/90 text-white transition disabled:opacity-50 cursor-pointer shadow-xs"
                            >
                                <FiSave className="w-3.5 h-3.5" />
                                <span>{saving ? 'Saving...' : 'Save Roster'}</span>
                            </button>
                        </>
                    )}
                </div>
            </div>

            {/* Stats */}
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-slate-400">{__t("Total Teachers")}</span>
                    <p className="text-lg font-bold font-mono text-slate-900 dark:text-white mt-1">{teachers.length}</p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-secondary">{__t("Present")}</span>
                    <p className="text-lg font-bold font-mono text-secondary mt-1">{currentPresent}</p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-primary/80">{__t("Late")}</span>
                    <p className="text-lg font-bold font-mono text-primary/80 mt-1">{currentLate}</p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-primary">{__t("Absent")}</span>
                    <p className="text-lg font-bold font-mono text-primary mt-1">{currentAbsent}</p>
                </div>

                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
                    <span className="text-[10px] uppercase font-semibold text-slate-500">{__t("Leave / Half-Day")}</span>
                    <p className="text-lg font-bold font-mono text-slate-700 dark:text-slate-300 mt-1">{currentLeave}</p>
                </div>
            </div>

            {/* Roster Table */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                    <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
                        <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
                            <tr>
                                <th className="px-3 py-2">{__t("Faculty Member")}</th>
                                <th className="px-3 py-2">{__t("Designation")}</th>
                                <th className="px-3 py-2 text-center">{__t("Status")}</th>
                                <th className="px-3 py-2">{__t("In Time")}</th>
                                <th className="px-3 py-2">{__t("Out Time")}</th>
                                <th className="px-3 py-2">{__t("Remarks / Notes")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                            {loading ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-10 text-center">
                                        <div className="flex justify-center items-center">
                                            <div className="loader loader-sm" />
                                        </div>
                                    </td>
                                </tr>
                            ) : teachers.length === 0 ? (
                                <tr>
                                    <td colSpan={6} className="px-3 py-8 text-center text-slate-400">
                                        <FiUsers className="w-6 h-6 mx-auto mb-2 text-slate-300 dark:text-slate-700" />
                                        <p className="font-medium text-slate-600 dark:text-slate-400">{__t("No active teachers registered")}</p>
                                        <p className="text-[11px] text-slate-400 mt-0.5">
                                            {__t("Register teachers first to take institutional attendance.")}</p>
                                    </td>
                                </tr>
                            ) : (
                                teachers.map((row) => (
                                    <tr key={row.teacher_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                                        <td className="px-3 py-2">
                                            <div className="flex items-center gap-2">
                                                {row.photo_url ? (
                                                    <img src={row.photo_url} alt={row.teacher_name} className="w-7 h-7 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0" />
                                                ) : (
                                                    <div className="w-7 h-7 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-slate-600 dark:text-slate-300 text-xs shrink-0">
                                                        {row.teacher_name?.charAt(0) || 'T'}
                                                    </div>
                                                )}
                                                <div>
                                                    <p className="font-semibold text-slate-900 dark:text-white leading-tight">
                                                        {row.teacher_name}
                                                    </p>
                                                    <p className="text-[10px] text-slate-400">{row.teacher_number || row.teacher_email}</p>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="px-3 py-2 text-slate-600 dark:text-slate-300">
                                            {row.designation_title || <span className="text-slate-400 italic">{__t("Faculty")}</span>}
                                        </td>

                                        <td className="px-3 py-2 text-center">
                                            <div className="inline-flex rounded border border-slate-200 dark:border-slate-700 overflow-hidden text-[10px]">
                                                {STATUS_OPTIONS.map((opt) => {
                                                    const isSelected = row.status === opt.value;
                                                    return (
                                                        <button
                                                            key={opt.value}
                                                            type="button"
                                                            disabled={!canModify}
                                                            onClick={() => handleStatusChange(row.teacher_id, opt.value)}
                                                            className={`px-2 py-1 font-medium transition cursor-pointer disabled:opacity-60 ${
                                                                isSelected
                                                                    ? opt.color
                                                                    : 'bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                                                            }`}
                                                        >
                                                            {opt.label}
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                        </td>

                                        <td className="px-3 py-2">
                                            <input
                                                type="text"
                                                disabled={!canModify}
                                                value={row.in_time || ''}
                                                onChange={(e) => handleTimeChange(row.teacher_id, 'in_time', e.target.value)}
                                                className="text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-24 font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                                            />
                                        </td>

                                        <td className="px-3 py-2">
                                            <input
                                                type="text"
                                                disabled={!canModify}
                                                value={row.out_time || ''}
                                                onChange={(e) => handleTimeChange(row.teacher_id, 'out_time', e.target.value)}
                                                className="text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-24 font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                                            />
                                        </td>

                                        <td className="px-3 py-2">
                                            <input
                                                type="text"
                                                disabled={!canModify}
                                                value={row.remark || ''}
                                                onChange={(e) => handleRemarkChange(row.teacher_id, e.target.value)}
                                                className="text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white w-full max-w-xs focus:outline-hidden focus:ring-1 focus:ring-primary"
                                            />
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-[11px] text-slate-500">
                        {__t("Roster for")}{' '}{date} • {teachers.length} {__t("faculty entries")}</span>
                    {canModify && (
                        <button
                            type="button"
                            onClick={handleSaveAttendance}
                            disabled={saving || loading || teachers.length === 0}
                            className="flex items-center gap-1.5 px-5 py-2 rounded text-xs font-semibold bg-secondary hover:bg-secondary/90 text-white transition disabled:opacity-50 cursor-pointer shadow-xs"
                        >
                            <FiSave className="w-3.5 h-3.5" />
                            <span>{saving ? 'Saving...' : 'Save Attendance Roster'}</span>
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
