'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentGuardianDataPage() {
  const { t } = useTranslation('common');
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
        father_name: '',
        father_phone: '',
        father_nid: '',
        father_occupation: '',
        mother_name: '',
        mother_phone: '',
        mother_nid: '',
        mother_occupation: '',
        guardian_name: '',
        guardian_relation: 'Father',
        guardian_phone: '',
        guardian_email: '',
        guardian_address: '',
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
                toast.error(data.error || 'Failed to fetch student guardian records.');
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
            const g = data.payload?.guardian || {};
            setFormData({
                father_name: g.father_name || '',
                father_phone: g.father_phone || '',
                father_nid: g.father_nid || '',
                father_occupation: g.father_occupation || '',
                mother_name: g.mother_name || '',
                mother_phone: g.mother_phone || '',
                mother_nid: g.mother_nid || '',
                mother_occupation: g.mother_occupation || '',
                guardian_name: g.guardian_name || '',
                guardian_relation: g.guardian_relation || 'Father',
                guardian_phone: g.guardian_phone || '',
                guardian_email: g.guardian_email || '',
                guardian_address: g.guardian_address || '',
            });
        } catch {
            setFormData({
                father_name: '',
                father_phone: '',
                father_nid: '',
                father_occupation: '',
                mother_name: '',
                mother_phone: '',
                mother_nid: '',
                mother_occupation: '',
                guardian_name: '',
                guardian_relation: 'Father',
                guardian_phone: '',
                guardian_email: '',
                guardian_address: '',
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
                    guardian: formData,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to update guardian info.');
            }
            toast.success('Guardian record updated successfully!');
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
                    {t("Student Guardian Directory")}</h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    {t("View and update student parents and legal guardian contact information.")}</p>
            </div>

            <StudentFilterBar
                onFilter={loadData}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Student Guardian Info")}
                description="Select academic filters to load guardian records"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Guardians")}
                    description="Choose the academic filters above and click 'View Data' to display and edit student guardian records."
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

                    {editingStudent && (
                        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded p-4 space-y-4 shadow-sm mb-4">
                            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                                        {t("Update Guardian Information")}</h3>
                                    <p className="text-[11px] text-slate-500 font-mono">
                                        {editingStudent.name || 'Student'} {"• "}{t("Reg")}{":"}{' '}{editingStudent.registration_no}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingStudent(null)}
                                    className="text-xs px-2.5 py-1 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 cursor-pointer font-medium"
                                >
                                    {t("Close Form")}</button>
                            </div>

                            <form onSubmit={handleSave} className="space-y-3 text-xs max-h-[70vh] overflow-y-auto pr-1">
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Father's Name")}</label>
                                        <input
                                            type="text"
                                            value={formData.father_name}
                                            onChange={(e) => setFormData({ ...formData, father_name: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Father's Phone")}</label>
                                        <input
                                            type="text"
                                            value={formData.father_phone}
                                            onChange={(e) => setFormData({ ...formData, father_phone: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Father's NID")}</label>
                                        <input
                                            type="text"
                                            value={formData.father_nid}
                                            onChange={(e) => setFormData({ ...formData, father_nid: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Father's Occupation")}</label>
                                        <input
                                            type="text"
                                            value={formData.father_occupation}
                                            onChange={(e) => setFormData({ ...formData, father_occupation: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Mother's Name")}</label>
                                        <input
                                            type="text"
                                            value={formData.mother_name}
                                            onChange={(e) => setFormData({ ...formData, mother_name: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Mother's Phone")}</label>
                                        <input
                                            type="text"
                                            value={formData.mother_phone}
                                            onChange={(e) => setFormData({ ...formData, mother_phone: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Mother's NID")}</label>
                                        <input
                                            type="text"
                                            value={formData.mother_nid}
                                            onChange={(e) => setFormData({ ...formData, mother_nid: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Mother's Occupation")}</label>
                                        <input
                                            type="text"
                                            value={formData.mother_occupation}
                                            onChange={(e) => setFormData({ ...formData, mother_occupation: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>

                                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-3">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Local Guardian Name")}</label>
                                            <input
                                                type="text"
                                                value={formData.guardian_name}
                                                onChange={(e) => setFormData({ ...formData, guardian_name: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Relation with Student")}</label>
                                            <input
                                                type="text"
                                                value={formData.guardian_relation}
                                                onChange={(e) => setFormData({ ...formData, guardian_relation: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Guardian Phone")}</label>
                                            <input
                                                type="text"
                                                value={formData.guardian_phone}
                                                onChange={(e) => setFormData({ ...formData, guardian_phone: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary font-mono"
                                            />
                                        </div>
                                        <div>
                                            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Guardian Email")}</label>
                                            <input
                                                type="email"
                                                value={formData.guardian_email}
                                                onChange={(e) => setFormData({ ...formData, guardian_email: e.target.value })}
                                                className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary"
                                            />
                                        </div>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Guardian Address")}</label>
                                        <textarea
                                            rows={2}
                                            value={formData.guardian_address}
                                            onChange={(e) => setFormData({ ...formData, guardian_address: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-white outline-none focus:border-primary resize-none"
                                        />
                                    </div>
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
                                        {saving ? 'Saving...' : 'Save Guardian Info'}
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
                                        <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                                        <th className="px-3 py-2.5">{t("Student Phone")}</th>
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
                                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400">{formatScopeCell(s)}</td>
                                            <td className="px-3 py-2 text-slate-600 dark:text-slate-400 font-mono text-[11px]">{s.number || '—'}</td>
                                            {permissions?.canEdit !== false && (
                                                <td className="px-3 py-2 text-right">
                                                    <button
                                                        type="button"
                                                        onClick={() => (editingStudent?.id === s.id ? setEditingStudent(null) : openEditModal(s))}
                                                        className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${
                                                            editingStudent?.id === s.id
                                                                ? 'bg-primary text-white border-primary font-semibold'
                                                                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                                                        }`}
                                                    >
                                                        {editingStudent?.id === s.id ? 'Close Form' : 'Edit Guardian'}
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
