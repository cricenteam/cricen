'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiEdit3 } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/admin/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/admin/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentDataPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<boolean>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canEdit: true });
    const [loading, setLoading] = useState<boolean>(false);
    const [students, setStudents] = useState<any[]>([]);
    const [searchTerm, setSearchTerm] = useState<string>('');
    const [selectedStudent, setSelectedStudent] = useState<any>(null);
    const [detailLoading, setDetailLoading] = useState<boolean>(false);
    const [detailData, setDetailData] = useState<any>(null);
    const [editingStudent, setEditingStudent] = useState<any>(null);
    const [showEditStudentModal, setShowEditStudentModal] = useState<boolean>(false);
    const [savingStudent, setSavingStudent] = useState<boolean>(false);

    const handleFilter = async (filterPayload: any) => {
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
            const res = await fetch(getApiEndpoint(`admin-panel/students?${params.toString()}`));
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
                toast.error(data.error || 'Failed to fetch students.');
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
        setSelectedStudent(null);
        setDetailData(null);
    };

    const handleViewDetails = async (student: any) => {
        setSelectedStudent(student);
        setDetailLoading(true);
        setDetailData(null);
        try {
            const res = await fetch(getApiEndpoint(`admin-panel/students?id=${student.id}`));
            const data = await res.json();
            if (res.ok && data.success) {
                setDetailData(data.payload);
            } else {
                toast.error(data.error || 'Failed to fetch student details.');
            }
        } catch {
            toast.error('Error loading details.');
        } finally {
            setDetailLoading(false);
        }
    };

    const handleStartEditStudent = (student: any) => {
        setEditingStudent({
            id: student.id,
            registration_no: (student.registration_no || '').replace(/^REG-?/i, ''),
            roll_no: student.roll_no || '',
            name: student.name || '',
            email: student.email || '',
            is_active: student.is_active !== false,
            student_type: student.student_type || 'regular',
            student_unique_id: student.student_unique_id,
        });
        setShowEditStudentModal(true);
    };

    const handleUpdateStudent = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent?.registration_no?.trim()) {
            toast.error('Registration Number is required.');
            return;
        }
        const cleanReg = editingStudent.registration_no.trim().replace(/^REG-?/i, '');
        setSavingStudent(true);
        try {
            const res = await fetch(getApiEndpoint('admin-panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingStudent.id,
                    registration_no: cleanReg,
                    roll_no: editingStudent.roll_no?.trim() || null,
                    name: editingStudent.name?.trim() || null,
                    email: editingStudent.email?.trim() || null,
                    student_type: editingStudent.student_type || 'regular',
                    is_active: Boolean(editingStudent.is_active),
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success(`Student '${cleanReg}' updated successfully!`);
                setShowEditStudentModal(false);
                const updatedFields = {
                    registration_no: cleanReg,
                    roll_no: editingStudent.roll_no?.trim() || null,
                    name: editingStudent.name?.trim() || null,
                    email: editingStudent.email?.trim() || null,
                    student_type: editingStudent.student_type || 'regular',
                    is_active: Boolean(editingStudent.is_active),
                };
                setStudents((prev) => prev.map((s) => (s.id === editingStudent.id ? { ...s, ...updatedFields } : s)));
                if (selectedStudent?.id === editingStudent.id) {
                    setSelectedStudent((prev: any) => ({ ...prev, ...updatedFields }));
                }
                setEditingStudent(null);
            } else {
                toast.error(data.error || 'Failed to update student.');
            }
        } catch {
            toast.error('Network error updating student.');
        } finally {
            setSavingStudent(false);
        }
    };

    const filteredStudents = students.filter((s) => {
        if (!searchTerm.trim()) return true;
        const term = searchTerm.toLowerCase();
        return (
            s.registration_no?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.student_unique_id?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term) ||
            s.email?.toLowerCase().includes(term)
        );
    });

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        semester: 'Semester',
        class: 'Class',
        section: 'Section',
    };

    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_semester && s.semester_name) parts.push(s.semester_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };

    return (
        <div className="w-full space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                <div>
                    <h1 className="text-base font-semibold text-fg tracking-tight">
                        {t("Students Data Registry")}</h1>
                    <p className="text-xs text-fg-subtle">
                        {t("Filter rosters and inspect or edit registered student records.")}</p>
                </div>
            </div>

            <StudentFilterBar
                onFilter={handleFilter}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Students Data")}
                description="Select academic filters to load enrolled students"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Student Data")}
                    description="Choose relevant academic filters in the bar above and click 'View Data' to display registered students."
                />
            ) : (
                <div className="bg-surface border border-border rounded p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-fg">
                                {t("Filtered Roster")}{":"}</span>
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
                            {academicConfig?.use_semester && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted border border-border">
                                    {labels.semester || 'Semester'}: {filterInfo?.semesterName}
                                </span>
                            )}
                            {academicConfig?.use_class && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                                    {labels.class}: {filterInfo?.className}
                                </span>
                            )}
                            {academicConfig?.use_section && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                                    {labels.section}: {filterInfo?.sectionName}
                                </span>
                            )}
                            <span className="text-xs text-fg-subtle">
                                ({filteredStudents.length} {t("of")}{' '}{students.length} {t("students")}{")"}</span>
                        </div>

                        <div className="w-full sm:w-64">
                            <input
                                type="text"
                                placeholder={t("Search reg no, roll, name, email...")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full text-xs px-3 py-1.5 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"
                            />
                        </div>
                    </div>

                    {selectedStudent && (
                        <div className="bg-surface border border-primary/30 rounded p-4 space-y-4 mb-4">
                            <div className="flex items-center justify-between border-b border-border pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-fg">
                                        {t("Student Record Details")}</h3>
                                    <p className="text-[11px] text-fg-subtle font-mono">
                                        {selectedStudent.registration_no}{selectedStudent.student_unique_id ? ` • ${selectedStudent.student_unique_id}` : ''}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedStudent(null)}
                                    className="px-2.5 py-1 text-xs rounded border border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-subtle cursor-pointer"
                                >
                                    {t("Close Details")}</button>
                            </div>

                            {detailLoading ? (
                                <div className="py-12 flex justify-center items-center">
                                    <div className="loader loader-sm" />
                                </div>
                            ) : (
                                <div className="space-y-4 text-xs">
                                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 p-3 rounded bg-bg-subtle bg-surface border border-border">
                                        <div>
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Registration No")}</span>
                                            <span className="font-mono font-medium text-fg">{selectedStudent.registration_no}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Roll Number")}</span>
                                            <span className="font-mono font-medium text-fg">{selectedStudent.roll_no || '—'}</span>
                                        </div>
                                        {academicConfig?.use_department && (
                                            <div>
                                                <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{labels.department}</span>
                                                <span className="text-fg">{selectedStudent.department_name || '—'}</span>
                                            </div>
                                        )}
                                        {academicConfig?.use_session && (
                                            <div>
                                                <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{labels.session}</span>
                                                <span className="text-fg">{selectedStudent.session_name || '—'}</span>
                                            </div>
                                        )}
                                        {academicConfig?.use_semester && (
                                            <div>
                                                <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{labels.semester || 'Semester'}</span>
                                                <span className="text-fg">{selectedStudent.semester_name || '—'}</span>
                                            </div>
                                        )}
                                        {academicConfig?.use_class && (
                                            <div>
                                                <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{labels.class}{academicConfig?.use_section ? ` & ${labels.section}` : ''}</span>
                                                <span className="text-fg">
                                                    {selectedStudent.class_name || '—'} {selectedStudent.section_name ? `(${selectedStudent.section_name})` : ''}
                                                </span>
                                            </div>
                                        )}
                                        <div>
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Student Name")}</span>
                                            <span className="text-fg">{selectedStudent.name || 'Not provided'}</span>
                                        </div>
                                        <div>
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Email")}</span>
                                            <span className="text-fg font-mono">{selectedStudent.email || 'Not provided'}</span>
                                        </div>
                                    </div>

                                    {detailData?.address && (
                                        <div className="p-3 rounded bg-bg-subtle bg-surface border border-border space-y-1">
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Address Information")}</span>
                                            <p className="text-fg-muted">
                                                <strong>{t("Present")}{":"}</strong> {detailData.address.present_address || '—'}
                                            </p>
                                            <p className="text-fg-muted">
                                                <strong>{t("Permanent")}{":"}</strong> {detailData.address.permanent_address || '—'}
                                            </p>
                                            <p className="text-fg-subtle text-[11px]">
                                                {[detailData.address.upazila, detailData.address.district, detailData.address.city].filter(Boolean).join(', ')}
                                            </p>
                                        </div>
                                    )}

                                    {detailData?.guardian && (
                                        <div className="p-3 rounded bg-bg-subtle bg-surface border border-border space-y-1">
                                            <span className="text-[10px] text-fg-subtle block uppercase font-semibold">{t("Guardian Information")}</span>
                                            <p className="text-fg-muted">
                                                <strong>{t("Father")}{":"}</strong> {detailData.guardian.father_name || '—'} ({detailData.guardian.father_phone || 'No phone'})
                                            </p>
                                            <p className="text-fg-muted">
                                                <strong>{t("Mother")}{":"}</strong> {detailData.guardian.mother_name || '—'} ({detailData.guardian.mother_phone || 'No phone'})
                                            </p>
                                            <p className="text-fg-muted">
                                                <strong>{t("Primary Guardian")}{":"}</strong> {detailData.guardian.guardian_name || '—'} ({detailData.guardian.guardian_relation || '—'}) • {detailData.guardian.guardian_phone || '—'}
                                            </p>
                                        </div>
                                    )}
                                </div>
                            )}
                        </div>
                    )}

                    {filteredStudents.length === 0 ? (
                        <div className="p-8 text-center text-xs text-fg-subtle">
                            {t("No students found matching your filters.")}</div>
                    ) : (
                        <div className="overflow-x-auto border border-border rounded">
                            <table className="w-full text-left text-xs text-fg-muted">
                                <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                                    <tr>
                                        <th className="px-3 py-2.5">{t("Reg No")}</th>
                                        <th className="px-3 py-2.5">{t("Roll")}</th>
                                        <th className="px-3 py-2.5">{t("Full Name")}</th>
                                        <th className="px-3 py-2.5">{t("Email")}</th>
                                        <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                                        <th className="px-3 py-2.5">{t("Status")}</th>
                                        <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {filteredStudents.map((s) => (
                                        <tr key={s.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                            <td className="px-3 py-2 font-mono font-medium text-fg">
                                                {s.registration_no}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-muted text-fg-subtle">
                                                {s.roll_no || '—'}
                                            </td>
                                            <td className="px-3 py-2 font-medium text-fg">
                                                {s.name || <span className="text-fg-subtle italic">{t("Not set")}</span>}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-muted">
                                                {s.email || <span className="text-fg-subtle italic">{t("None")}</span>}
                                            </td>
                                            <td className="px-3 py-2 text-fg-muted text-fg-subtle">
                                                {formatScopeCell(s)}
                                            </td>
                                            <td className="px-3 py-2">
                                                <span
                                                    className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold ${
                                                        s.verification_status === 'verified'
                                                            ? 'bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20'
                                                            : s.verification_status === 'submitted'
                                                                ? 'bg-primary/10 text-primary dark:text-primary-light border border-primary/20'
                                                                : 'bg-surface-muted bg-surface-hover text-fg-muted border border-border'
                                                    }`}
                                                >
                                                    {s.verification_status === 'pending_setup' ? 'Pending Setup' : s.verification_status}
                                                </span>
                                            </td>
                                            <td className="px-3 py-2 text-right">
                                                <div className="flex items-center justify-end gap-1.5">
                                                    {permissions?.canEdit !== false && (
                                                        <button
                                                            type="button"
                                                            onClick={() => handleStartEditStudent(s)}
                                                            className="px-2 py-1 text-[11px] font-semibold rounded border border-secondary/30 bg-secondary/10 text-secondary-dark dark:text-secondary-light hover:bg-secondary/20 transition cursor-pointer flex items-center gap-1"
                                                            title={t("Edit Student Info")}
                                                        >
                                                            <FiEdit3 className="w-3 h-3" />
                                                            {t("Edit")}</button>
                                                    )}
                                                    <button
                                                        type="button"
                                                        onClick={() => (selectedStudent?.id === s.id ? setSelectedStudent(null) : handleViewDetails(s))}
                                                        className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${
                                                            selectedStudent?.id === s.id
                                                                ? 'border-primary/40 bg-primary/10 text-primary'
                                                                : 'border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted'
                                                        }`}
                                                    >
                                                        {selectedStudent?.id === s.id ? 'Close' : 'View'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>
            )}

            {showEditStudentModal && editingStudent && (
                <div className="bg-surface border border-primary/30 rounded p-5 w-full space-y-4">
                    <div className="flex items-center justify-between border-b border-border pb-3">
                        <div className="flex items-center gap-2">
                            <div className="p-2 bg-primary/10 text-primary dark:text-primary-light rounded">
                                <FiEdit3 className="w-4 h-4" />
                            </div>
                            <div>
                                <h3 className="font-bold text-sm text-fg">
                                    {t("Edit Student Profile")}</h3>
                                <p className="text-[11px] text-fg-subtle font-mono">
                                    {t("ID #")}{editingStudent.id}{editingStudent.student_unique_id ? ` • ${editingStudent.student_unique_id}` : ''}
                                </p>
                            </div>
                        </div>
                        <button
                            type="button"
                            onClick={() => {
                                setShowEditStudentModal(false);
                                setEditingStudent(null);
                            }}
                            className="text-fg-subtle hover:text-fg-muted hover:text-fg text-base cursor-pointer"
                        >
                            ✕
                        </button>
                    </div>

                    <form onSubmit={handleUpdateStudent} className="space-y-3.5 text-xs">
                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                            <div>
                                <label className="block font-semibold text-fg-muted mb-1">
                                    {t("Registration Number")}{" *"}</label>
                                <input
                                    type="text"
                                    required
                                    value={editingStudent.registration_no}
                                    onChange={(e) =>
                                        setEditingStudent({
                                            ...editingStudent,
                                            registration_no: e.target.value.replace(/^REG-?/i, ''),
                                        })
                                    }
                                    className="w-full px-3 py-2 rounded border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-hidden focus:border-primary"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-fg-muted mb-1">
                                    {t("Roll Number")}</label>
                                <input
                                    type="text"
                                    value={editingStudent.roll_no}
                                    onChange={(e) => setEditingStudent({ ...editingStudent, roll_no: e.target.value })}
                                    className="w-full px-3 py-2 rounded border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-hidden focus:border-primary"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-fg-muted mb-1">
                                    {t("Student Type")}</label>
                                <select
                                    value={editingStudent.student_type || 'regular'}
                                    onChange={(e) => setEditingStudent({ ...editingStudent, student_type: e.target.value })}
                                    className="w-full px-3 py-2 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer"
                                >
                                    <option value="regular">{t("Regular")}</option>
                                    <option value="irregular">{t("Irregular / Retake")}</option>
                                </select>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                                <label className="block font-semibold text-fg-muted mb-1">
                                    {t("Student Full Name")}</label>
                                <input
                                    type="text"
                                    value={editingStudent.name}
                                    onChange={(e) => setEditingStudent({ ...editingStudent, name: e.target.value })}
                                    className="w-full px-3 py-2 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"
                                />
                            </div>

                            <div>
                                <label className="block font-semibold text-fg-muted mb-1">
                                    {t("Student Email")}</label>
                                <input
                                    type="email"
                                    value={editingStudent.email}
                                    onChange={(e) => setEditingStudent({ ...editingStudent, email: e.target.value })}
                                    className="w-full px-3 py-2 rounded border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-hidden focus:border-primary"
                                />
                            </div>
                        </div>

                        <div className="pt-1">
                            <label className="flex items-center gap-2 cursor-pointer font-medium text-fg">
                                <input
                                    type="checkbox"
                                    checked={Boolean(editingStudent.is_active)}
                                    onChange={(e) => setEditingStudent({ ...editingStudent, is_active: e.target.checked })}
                                    className="rounded border-border accent-primary w-4 h-4 cursor-pointer"
                                />
                                <span>{t("Active Student Account")}</span>
                            </label>
                        </div>

                        <div className="flex justify-end gap-2.5 pt-3 border-t border-border">
                            <button
                                type="button"
                                onClick={() => {
                                    setShowEditStudentModal(false);
                                    setEditingStudent(null);
                                }}
                                className="px-4 py-2 border border-border rounded text-fg-muted font-semibold cursor-pointer"
                            >
                                {t("Cancel")}</button>
                            <button
                                type="submit"
                                disabled={savingStudent}
                                className="px-5 py-2 bg-primary hover:bg-primary-dark text-light rounded font-semibold cursor-pointer disabled:opacity-50"
                            >
                                {savingStudent ? 'Saving...' : 'Save Changes'}
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
