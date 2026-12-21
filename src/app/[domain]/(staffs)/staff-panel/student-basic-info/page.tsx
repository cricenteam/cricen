'use client';
import React, { useState } from 'react';
import * as XLSX from 'xlsx';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';

export default function StudentBasicInfoPage() {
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
        name: '',
        email: '',
        roll_no: '',
        gender: 'Male',
        blood_group: 'A+',
        date_of_birth: '',
        religion: 'Islam',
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
            params.set('limit', '100');
            const res = await fetch(getApiEndpoint(`staff-panel/students?${params.toString()}`));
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
                toast.success(`Loaded ${(data.payload?.students || []).length} student records.`);
            } else {
                toast.error(data.error || 'Failed to fetch student basic info.');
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
            name: student.name || '',
            email: student.email || '',
            roll_no: student.roll_no || '',
            gender: student.gender || 'Male',
            blood_group: student.blood_group || 'A+',
            date_of_birth: student.date_of_birth ? String(student.date_of_birth).substring(0, 10) : '',
            religion: student.religion || 'Islam',
        });
    };

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editingStudent) return;
        setSaving(true);
        try {
            const res = await fetch(getApiEndpoint('staff-panel/students'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingStudent.id,
                    name: formData.name.trim() || null,
                    email: formData.email.trim() || null,
                    roll_no: formData.roll_no.trim() || null,
                    gender: formData.gender,
                    blood_group: formData.blood_group,
                    date_of_birth: formData.date_of_birth || null,
                    religion: formData.religion || null,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to update basic info.');
            }
            toast.success('Student basic info updated successfully!');
            setStudents((prev) => prev.map((s) => (s.id === editingStudent.id ? { ...s, ...formData } : s)));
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
            s.student_unique_id?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term) ||
            s.email?.toLowerCase().includes(term) ||
            s.department_name?.toLowerCase().includes(term) ||
            s.class_name?.toLowerCase().includes(term) ||
            s.guardian_name?.toLowerCase().includes(term)
        );
    });

    const labels = academicConfig?.labels || {
        department: 'Department',
        session: 'Academic Year',
        class: 'Class',
        section: 'Section',
    };

    const handleDownloadExcel = () => {
        if (!filtered || filtered.length === 0) {
            toast.error('No student records available to download.');
            return;
        }
        const rows = filtered.map((s, idx) => {
            const row: Record<string, any> = {
                'SL': idx + 1,
                'Registration No': s.registration_no || '',
                'Roll No': s.roll_no || '',
                'Unique ID': s.student_unique_id || '',
                'Status': s.is_active ? 'Active' : 'Pending Setup',
                'Verification Status': s.verification_status || 'pending_setup',
                'Student Name': s.name || '',
                'Email Address': s.email || '',
                'Phone Number': s.number || '',
                'Gender': s.gender || '',
                'Blood Group': s.blood_group || '',
                'Date of Birth': s.date_of_birth ? new Date(s.date_of_birth).toLocaleDateString() : '',
                'Religion': s.religion || '',
            };
            if (academicConfig?.use_department) row[labels.department] = s.department_name || '';
            if (academicConfig?.use_session) row[labels.session] = s.session_name || '';
            if (academicConfig?.use_class) {
                row[labels.class] = s.class_name || '';
                row[`${labels.class} Code`] = s.class_code || '';
            }
            if (academicConfig?.use_section) row[labels.section] = s.section_name || '';
            Object.assign(row, {
                'Admission Date': s.admission_date ? new Date(s.admission_date).toLocaleDateString() : '',
                'Father Name': s.father_name || '',
                'Father Phone': s.father_phone || '',
                'Father NID': s.father_nid || '',
                'Father Occupation': s.father_occupation || '',
                'Mother Name': s.mother_name || '',
                'Mother Phone': s.mother_phone || '',
                'Mother NID': s.mother_nid || '',
                'Mother Occupation': s.mother_occupation || '',
                'Guardian Name': s.guardian_name || '',
                'Guardian Relation': s.guardian_relation || '',
                'Guardian Phone': s.guardian_phone || '',
                'Guardian Email': s.guardian_email || '',
                'Guardian Address': s.guardian_address || '',
                'Present Address': s.present_address || '',
                'Permanent Address': s.permanent_address || '',
                'City': s.city || '',
                'District': s.district || '',
                'Upazila': s.upazila || '',
                'Postal Code': s.postal_code || '',
                'Country': s.country || '',
                'Registered Date': s.created_at ? new Date(s.created_at).toLocaleDateString() : '',
            });
            return row;
        });
        const worksheet = XLSX.utils.json_to_sheet(rows);
        const workbook = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(workbook, worksheet, 'Students');
        const fileName = `Student_Basic_Info_${new Date().toISOString().slice(0, 10)}.xlsx`;
        XLSX.writeFile(workbook, fileName);
        toast.success(`Downloaded ${rows.length} student records as ${fileName}`);
    };

    return (
        <div className="w-full space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                <div>
                    <h1 className="text-base font-semibold text-fg tracking-tight">
                        {t("Student Basic Information Roster")}</h1>
                    <p className="text-xs text-fg-subtle">
                        {t("View detailed student records, update basic information, and export to Excel.")}</p>
                </div>

                {hasFiltered && filtered.length > 0 && (
                    <button
                        type="button"
                        onClick={handleDownloadExcel}
                        className="px-3.5 py-1.5 bg-secondary hover:bg-secondary-dark text-light rounded text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer self-start sm:self-auto"
                    >
                        Download Excel (.xlsx)
                    </button>
                )}
            </div>

            <StudentFilterBar
                onFilter={loadData}
                onReset={handleReset}
                onConfigLoaded={setAcademicConfig}
                loading={loading}
                title={t("Filter Student Records")}
                description="Select configured academic filters to view records"
            />

            {!hasFiltered ? (
                <StudentFilterEmptyState
                    title={t("Select Academic Filters to View Records")}
                    description="Choose the academic filters above and click 'View Data' to display and edit student basic information."
                />
            ) : (
                <div className="bg-surface border border-border rounded p-4 space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className="text-xs font-semibold text-fg">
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
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                                    {filterInfo?.className}
                                </span>
                            )}
                            {academicConfig?.use_section && (
                                <span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                                    {filterInfo?.sectionName}
                                </span>
                            )}
                            <span className="text-xs text-fg-subtle font-mono">
                                ({filtered.length} {t("students loaded")}{")"}</span>
                        </div>

                        <div className="flex items-center gap-2 w-full sm:w-auto">
                            <input
                                type="text"
                                placeholder={t("Search student...")}
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                className="w-full sm:w-64 text-xs px-3 py-1.5 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"
                            />
                            <button
                                type="button"
                                onClick={handleDownloadExcel}
                                className="px-3 py-1.5 bg-secondary hover:bg-secondary-dark text-light rounded text-xs font-medium transition cursor-pointer whitespace-nowrap"
                                title={t("Export all rows to Excel")}
                            >
                                Export (.xlsx)
                            </button>
                        </div>
                    </div>

                    {editingStudent && (
                        <div className="bg-surface border border-primary/30 rounded p-4 space-y-4 mb-4">
                            <div className="flex items-center justify-between border-b border-border pb-3">
                                <div>
                                    <h3 className="text-sm font-bold text-fg">
                                        {t("Edit Student Basic Info")}</h3>
                                    <p className="text-[11px] text-fg-subtle font-mono">
                                        {t("Reg")}{":"}{' '}{editingStudent.registration_no}{editingStudent.name ? ` • ${editingStudent.name}` : ''}
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setEditingStudent(null)}
                                    className="text-xs px-2.5 py-1 rounded bg-surface-muted bg-surface-hover text-fg-muted hover:bg-surface-muted cursor-pointer font-medium"
                                >
                                    {t("Close Form")}</button>
                            </div>

                            <form onSubmit={handleSave} className="space-y-3 text-xs">
                                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Full Legal Name")}</label>
                                        <input
                                            type="text"
                                            value={formData.name}
                                            onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Email Address")}</label>
                                        <input
                                            type="email"
                                            value={formData.email}
                                            onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary font-mono text-[11px]"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Roll Number")}</label>
                                        <input
                                            type="text"
                                            value={formData.roll_no}
                                            onChange={(e) => setFormData({ ...formData, roll_no: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary font-mono"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Gender")}</label>
                                        <select
                                            value={formData.gender}
                                            onChange={(e) => setFormData({ ...formData, gender: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary cursor-pointer"
                                        >
                                            <option value="Male">{t("Male")}</option>
                                            <option value="Female">{t("Female")}</option>
                                            <option value="Other">{t("Other")}</option>
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Blood Group")}</label>
                                        <select
                                            value={formData.blood_group}
                                            onChange={(e) => setFormData({ ...formData, blood_group: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary cursor-pointer"
                                        >
                                            {['A+', 'A-', 'B+', 'B-', 'O+', 'O-', 'AB+', 'AB-'].map((bg) => (
                                                <option key={bg} value={bg}>{bg}</option>
                                            ))}
                                        </select>
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Date of Birth")}</label>
                                        <input
                                            type="date"
                                            value={formData.date_of_birth}
                                            onChange={(e) => setFormData({ ...formData, date_of_birth: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"
                                        />
                                    </div>

                                    <div>
                                        <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                                            {t("Religion")}</label>
                                        <input
                                            type="text"
                                            value={formData.religion}
                                            onChange={(e) => setFormData({ ...formData, religion: e.target.value })}
                                            className="w-full px-3 py-2 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"
                                        />
                                    </div>
                                </div>

                                <div className="pt-3 border-t border-border flex justify-end gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setEditingStudent(null)}
                                        className="px-3.5 py-1.5 rounded border border-border text-fg-muted hover:bg-surface-muted text-xs cursor-pointer font-medium"
                                    >
                                        {t("Cancel")}</button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50 transition"
                                    >
                                        {saving ? 'Saving...' : 'Save Changes'}
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {filtered.length === 0 ? (
                        <div className="p-8 text-center text-xs text-fg-subtle">
                            {t("No student records found matching the chosen criteria.")}</div>
                    ) : (
                        <div className="overflow-x-auto border border-border rounded">
                            <table className="text-left text-xs text-fg-muted whitespace-nowrap min-w-max">
                                <thead className="bg-surface-muted bg-surface-hover text-[10px] uppercase font-bold text-fg-muted tracking-wider sticky top-0 border-b border-border">
                                    <tr>
                                        <th className="px-3 py-2.5">#</th>
                                        <th className="px-3 py-2.5">{t("Reg No")}</th>
                                        <th className="px-3 py-2.5">{t("Roll No")}</th>
                                        <th className="px-3 py-2.5">{t("Unique ID")}</th>
                                        <th className="px-3 py-2.5">{t("Account Status")}</th>
                                        <th className="px-3 py-2.5">{t("Full Name")}</th>
                                        <th className="px-3 py-2.5">{t("Email")}</th>
                                        <th className="px-3 py-2.5">{t("Phone")}</th>
                                        <th className="px-3 py-2.5">{t("Gender")}</th>
                                        <th className="px-3 py-2.5">{t("Blood Group")}</th>
                                        <th className="px-3 py-2.5">{t("Date of Birth")}</th>
                                        <th className="px-3 py-2.5">{t("Religion")}</th>
                                        {academicConfig?.use_department && <th className="px-3 py-2.5">{labels.department}</th>}
                                        {academicConfig?.use_session && <th className="px-3 py-2.5">{labels.session}</th>}
                                        {academicConfig?.use_class && <th className="px-3 py-2.5">{labels.class}</th>}
                                        {academicConfig?.use_section && <th className="px-3 py-2.5">{labels.section}</th>}
                                        <th className="px-3 py-2.5">{t("Father Name")}</th>
                                        <th className="px-3 py-2.5">{t("Father Phone")}</th>
                                        <th className="px-3 py-2.5">{t("Mother Name")}</th>
                                        <th className="px-3 py-2.5">{t("Guardian Name")}</th>
                                        <th className="px-3 py-2.5">{t("Guardian Phone")}</th>
                                        <th className="px-3 py-2.5">{t("Present Address")}</th>
                                        <th className="px-3 py-2.5">{t("Permanent Address")}</th>
                                        <th className="px-3 py-2.5">{t("Admission Date")}</th>
                                        <th className="px-3 py-2.5">{t("Registered At")}</th>
                                        {permissions?.canEdit !== false && (
                                            <th className="px-3 py-2.5 sticky right-0 bg-surface-muted bg-surface-hover text-right">{t("Actions")}</th>
                                        )}
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border font-sans">
                                    {filtered.map((s, idx) => (
                                        <tr key={s.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                            <td className="px-3 py-2 text-[11px] font-mono text-fg-subtle">{idx + 1}</td>
                                            <td className="px-3 py-2 font-mono font-bold text-fg">{s.registration_no}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-muted">{s.roll_no || '—'}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{s.student_unique_id || '—'}</td>
                                            <td className="px-3 py-2">
                                                {s.is_active ? (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                                                        {t("Active")}</span>
                                                ) : (
                                                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                                                        {t("Pending Setup")}</span>
                                                )}
                                            </td>
                                            <td className="px-3 py-2 font-semibold text-fg">
                                                {s.name || <span className="text-fg-subtle italic">{t("Not set")}</span>}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-muted">
                                                {s.email || <span className="text-fg-subtle italic">{t("Not set")}</span>}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-muted">{s.number || '—'}</td>
                                            <td className="px-3 py-2 text-fg-muted text-fg-subtle">{s.gender || '—'}</td>
                                            <td className="px-3 py-2 font-mono font-medium text-fg-muted">{s.blood_group || '—'}</td>
                                            <td className="px-3 py-2 text-fg-muted text-fg-subtle">
                                                {s.date_of_birth ? new Date(s.date_of_birth).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-3 py-2 text-fg-muted text-fg-subtle">{s.religion || '—'}</td>
                                            {academicConfig?.use_department && (
                                                <td className="px-3 py-2 text-fg-muted font-medium">{s.department_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_session && (
                                                <td className="px-3 py-2 text-fg-subtle">{s.session_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_class && (
                                                <td className="px-3 py-2 font-medium text-fg">{s.class_name || '—'}</td>
                                            )}
                                            {academicConfig?.use_section && (
                                                <td className="px-3 py-2 text-fg-subtle">{s.section_name || '—'}</td>
                                            )}
                                            <td className="px-3 py-2 text-fg-muted">{s.father_name || '—'}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{s.father_phone || '—'}</td>
                                            <td className="px-3 py-2 text-fg-muted">{s.mother_name || '—'}</td>
                                            <td className="px-3 py-2 text-fg-muted">{s.guardian_name || '—'}</td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">{s.guardian_phone || '—'}</td>
                                            <td className="px-3 py-2 text-fg-muted max-w-xs truncate" title={s.present_address}>
                                                {s.present_address || '—'}
                                            </td>
                                            <td className="px-3 py-2 text-fg-muted max-w-xs truncate" title={s.permanent_address}>
                                                {s.permanent_address || '—'}
                                            </td>
                                            <td className="px-3 py-2 text-fg-subtle">
                                                {s.admission_date ? new Date(s.admission_date).toLocaleDateString() : '—'}
                                            </td>
                                            <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">
                                                {s.created_at ? new Date(s.created_at).toLocaleDateString() : '—'}
                                            </td>
                                            {permissions?.canEdit !== false && (
                                                <td className="px-3 py-2 text-right sticky right-0 bg-surface border-l border-border">
                                                    <button
                                                        type="button"
                                                        onClick={() => (editingStudent?.id === s.id ? setEditingStudent(null) : openEditModal(s))}
                                                        className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${
                                                            editingStudent?.id === s.id
                                                                ? 'bg-primary text-light border-primary font-semibold'
                                                                : 'border-border hover:bg-surface-muted hover:bg-surface-hover text-fg-muted'
                                                        }`}
                                                    >
                                                        {editingStudent?.id === s.id ? 'Close' : 'Edit'}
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
