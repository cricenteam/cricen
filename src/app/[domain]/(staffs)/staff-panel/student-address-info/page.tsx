'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';

export default function StudentAddressInfoPage() {
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<boolean>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [loading, setLoading] = useState<boolean>(false);
    const [students, setStudents] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [editingStudent, setEditingStudent] = useState<any>(null);
    const [saving, setSaving] = useState<boolean>(false);
    const [formData, setFormData] = useState<any>({
        present_address: '',
        permanent_address: '',
        city: '',
        district: '',
        upazila: '',
        postal_code: '',
    });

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
                toast.error(data.error || 'Failed to fetch student address records.');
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

    const openEditModal = async (student: any) => {
        setEditingStudent(student);
        try {
            const res = await fetch(getApiEndpoint(`staff/panel/students?id=${student.id}`));
            const data = await res.json();
            const addr = data.payload?.address || {};
            setFormData({
                present_address: addr.present_address || '',
                permanent_address: addr.permanent_address || '',
                city: addr.city || '',
                district: addr.district || '',
                upazila: addr.upazila || '',
                postal_code: addr.postal_code || '',
            });
        } catch {
            setFormData({
                present_address: '',
                permanent_address: '',
                city: '',
                district: '',
                upazila: '',
                postal_code: '',
            });
        }
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent) return;
        setSaving(true);
        try {
            const res = await fetch(getApiEndpoint('staff/panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingStudent.id,
                    address: formData,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to update address.');
            }
            toast.success('Address updated successfully!');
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

    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };

    return (
        <div className="w-full space-y-4">
            <div className="pb-3 border-b border-slate-200 dark:border-slate-800">
                <h1 className="text-base font-semibold text-slate-900 dark:text-white tracking-tight">
                    Student Address Directory
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    Filter students to view and update present and permanent residence records.
                </p>
            </div>

            <StudentFilterBar
                onFilter={loadData}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title="Filter Student Address Info"
                description="Select academic filters to view residence records"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title="Select Academic Filters to View Address Records"
                    description="Choose the academic filters above and click 'View Data' to display and edit student addresses."
                />
            ) : (
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                                Active Filter:
                            </span>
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
                            <span className="text-xs text-slate-400">({filtered.length} students)</span>
                        </div>

                        <div className="w-full sm:w-64">
                            <input
                                type="text"
                                placeholder="Search student..."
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
                                        Update Student Address
                                    </h3>
                                    <p className="text-[11px] text-slate-500 font-mono">
                                        {editingStudent.name || 'Student'} • Reg: {editingStudent.registration_no}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingStudent(null)}
                                    className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer font-medium"
                                >
                                    Close Form
                                </button>
                            </div>

                            <form onSubmit={handleSave} className="space-y-3 text-xs">
                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Present Address
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={formData.present_address}
                                        onChange={(e) => setFormData({ ...formData, present_address: e.target.value })}
                                        className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary resize-none"
                                    />
                                </div>

                                <div>
                                    <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                        Permanent Address
                                    </label>
                                    <textarea
                                        rows={2}
                                        value={formData.permanent_address}
                                        onChange={(e) => setFormData({ ...formData, permanent_address: e.target.value })}
                                        className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary resize-none"
                                    />
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                            City / Thana
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.city}
                                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                            Upazila
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.upazila}
                                            onChange={(e) => setFormData({ ...formData, upazila: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                            District
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.district}
                                            onChange={(e) => setFormData({ ...formData, district: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                                            Postal Code
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.postal_code}
                                            onChange={(e) => setFormData({ ...formData, postal_code: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingStudent(null)}
                                        className="px-3.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-100 text-xs cursor-pointer font-medium"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50 transition"
                                    >
                                        {saving ? 'Saving...' : 'Save Address'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {filtered.length === 0 ? (
                        <div className="p-8 text-center text-xs text-slate-400">
                            No students found for the selected filters.
                        </div>
                    ) : (
                        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
                            <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
                                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 tracking-wider">
                                    <tr>
                                        <th className="px-3 py-2.5">Reg No</th>
                                        <th className="px-3 py-2.5">Roll No</th>
                                        <th className="px-3 py-2.5">Student Name</th>
                                        <th className="px-3 py-2.5">Academic Scope</th>
                                        <th className="px-3 py-2.5">Contact Number</th>
                                        {permissions?.canEdit !== false && <th className="px-3 py-2.5 text-right">Actions</th>}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {filtered.map((s) => (
                                        <tr key={s.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                                            <td className="px-3 py-2 font-mono font-medium text-slate-900 dark:text-white">{s.registration_no}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-slate-600 dark:text-slate-400">{s.roll_no || '—'}</td>
                                            <td className="px-3 py-2 font-medium text-slate-900 dark:text-white">
                                                {s.name || <span className="text-slate-400 italic">Not set</span>}
                                            </td>
                                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{formatScopeCell(s)}</td>
                                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 font-mono text-[11px]">{s.number || '—'}</td>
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
                                                        {editingStudent?.id === s.id ? 'Close' : 'Edit Address'}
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
