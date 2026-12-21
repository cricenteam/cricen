'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import StudentFilterBar from 'src/component/staff/StudentFilterBar';
import StudentFilterEmptyState from 'src/component/staff/StudentFilterEmptyState';
import useTranslation from 'next-translate/useTranslation';
export default function StudentDeletePage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [hasFiltered, setHasFiltered] = useState<any>(false);
    const [filterInfo, setFilterInfo] = useState<any>(null);
    const [academicConfig, setAcademicConfig] = useState<any>(null);
    const [permissions, setPermissions] = useState<any>({ canDelete: true });
    const [loading, setLoading] = useState<any>(false);
    const [students, setStudents] = useState<any>([]);
    const [selectedIds, setSelectedIds] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [confirmModal, setConfirmModal] = useState<any>(null);
    const [deleting, setDeleting] = useState<any>(false);
    const loadData = async ({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName, academicConfig: barCfg }: any) => {
        if (barCfg) setAcademicConfig(barCfg);
        setLoading(true);
        setFilterInfo({ departmentId, sessionId, semesterId, classId, sectionId, departmentName, sessionName, className, sectionName });
        setSelectedIds([]);
        try {
            const params = new URLSearchParams();
            if (departmentId) params.set('department_id', departmentId);
            if (sessionId) params.set('session_id', sessionId);
            if (semesterId) params.set('semester_id', semesterId);
            if (classId) params.set('class_id', classId);
            if (sectionId) params.set('section_id', sectionId);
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
                toast.success(`Loaded ${(data.payload?.students || []).length} students.`);
            }
            else {
                toast.error(data.error || 'Failed to fetch students.');
            }
        }
        catch {
            toast.error('Network error loading students.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleReset = () => {
        setHasFiltered(false);
        setFilterInfo(null);
        setStudents([]);
        setSelectedIds([]);
    };
    const toggleSelectAll = () => {
        if (selectedIds.length === students.length) {
            setSelectedIds([]);
        }
        else {
            setSelectedIds(students.map((s: any) => s.id));
        }
    };
    const toggleSelect = (id: any) => {
        setSelectedIds((prev: any) => prev.includes(id) ? prev.filter((item: any) => item !== id) : [...prev, id]);
    };
    const handleDeleteConfirmed = async () => {
        if (!confirmModal || !confirmModal.ids?.length)
            return;
        setDeleting(true);
        try {
            const res = await fetch(getApiEndpoint('staff-panel/students'), {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ student_ids: confirmModal.ids }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to delete students.');
            }
            toast.success(data.message || `Deleted ${confirmModal.ids.length} student record(s).`);
            setConfirmModal(null);
            setSelectedIds([]);
            if (filterInfo)
                loadData(filterInfo);
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setDeleting(false);
        }
    };
    const filtered = students.filter((s: any) => {
        if (!searchTerm.trim())
            return true;
        const term = searchTerm.toLowerCase();
        return (s.registration_no?.toLowerCase().includes(term) ||
            s.roll_no?.toLowerCase().includes(term) ||
            s.name?.toLowerCase().includes(term));
    });
    const labels = academicConfig?.labels || { department: 'Department', session: 'Academic Year', class: 'Class', section: 'Section' };
    const formatScopeCell = (s: any) => {
        const parts: string[] = [];
        if (academicConfig?.use_department && s.department_name) parts.push(s.department_name);
        if (academicConfig?.use_class && s.class_name) parts.push(`${s.class_name}${s.section_name ? ` (${s.section_name})` : ''}`);
        else if (academicConfig?.use_section && s.section_name) parts.push(s.section_name);
        if (academicConfig?.use_session && s.session_name) parts.push(s.session_name);
        return parts.length > 0 ? parts.join(' • ') : '—';
    };
    return (<div className="w-full space-y-4">
      <div className="pb-3 border-b border-border">
        <h1 className="text-base font-semibold text-fg tracking-tight">
          {t("Student Record Deletion")}</h1>
        <p className="text-xs text-fg-subtle">
          {t("Filter by configured academic hierarchy to securely remove duplicate, test, or purged student enrollments.")}</p>
      </div>

      <StudentFilterBar onFilter={loadData} onReset={handleReset} onConfigLoaded={setAcademicConfig} loading={loading} title={t("Filter Students for Removal")} description="Select configured hierarchy filters to view records"/>

      {!hasFiltered ? (<StudentFilterEmptyState title={t("Select Academic Filters to Manage Deletion")} description="Choose active filters above and click 'View Data' to review and safely delete student records."/>) : (<div className="bg-surface border border-border rounded p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-semibold text-fg">
                {t("Active Filter")}{":"}</span>
              {academicConfig?.use_department && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-primary/10 text-primary dark:text-primary-light border border-primary/20">
                {labels.department}: {filterInfo?.departmentName}
              </span>)}
              {academicConfig?.use_session && (<span className="px-2 py-0.5 rounded text-[11px] font-mono bg-secondary/10 text-secondary dark:text-secondary-light border border-secondary/20">
                {filterInfo?.sessionName}
              </span>)}
              {academicConfig?.use_class && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                {labels.class}: {filterInfo?.className}
              </span>)}
              {academicConfig?.use_section && (<span className="px-2 py-0.5 rounded text-[11px] font-medium bg-surface-muted bg-surface-hover text-fg-muted">
                {labels.section}: {filterInfo?.sectionName}
              </span>)}
              <span className="text-xs text-fg-subtle">({filtered.length} {t("students")}{")"}</span>
            </div>

            <div className="flex items-center gap-2">
              <input type="text" placeholder={t("Search reg no, roll, name...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="text-xs px-3 py-1.5 rounded border border-border bg-bg-subtle bg-surface text-fg outline-none focus:border-primary"/>

              {permissions?.canDelete !== false && selectedIds.length > 0 && (<button type="button" onClick={() => confirmModal?.ids?.length === selectedIds.length && !confirmModal.student
                    ? setConfirmModal(null)
                    : setConfirmModal({ count: selectedIds.length, ids: selectedIds })} className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer flex items-center gap-1.5 transition ${confirmModal?.ids?.length === selectedIds.length && !confirmModal.student
                    ? 'bg-primary hover:bg-primary-dark text-light'
                    : 'bg-primary hover:bg-primary-dark text-light'}`}>
                  {confirmModal?.ids?.length === selectedIds.length && !confirmModal.student
                    ? 'Cancel Selection'
                    : `Delete Selected (${selectedIds.length})`}
                </button>)}
            </div>
          </div>

          {confirmModal && (<div className="bg-primary/5 border border-primary/30 rounded p-4 space-y-3 mb-4">
              <div className="flex items-center justify-between border-b border-primary/20 pb-2.5">
                <h3 className="text-xs font-bold uppercase tracking-wider text-primary-dark dark:text-primary-light">
                  {t("Confirm Record Deletion")}</h3>
                <button type="button" onClick={() => setConfirmModal(null)} className="px-2.5 py-1 text-xs rounded border border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer">
                  {t("Cancel")}</button>
              </div>

              <p className="text-xs text-fg-muted">
                {t("Are you sure you want to delete")}{' '}{confirmModal.count} student record(s)
                {confirmModal.student ? ` for "${confirmModal.student.name || 'Student'}" (Reg: ${confirmModal.student.registration_no})` : ''}{t("? This will permanently remove their profile, address, guardian, and attendance entries.")}</p>

              <div className="pt-2 flex justify-end gap-2 border-t border-primary/20">
                <button type="button" onClick={() => setConfirmModal(null)} className="px-3.5 py-1.5 rounded border border-border bg-surface text-fg-muted text-xs font-semibold cursor-pointer hover:bg-bg-subtle">
                  {t("Cancel")}</button>
                <button type="button" onClick={handleDeleteConfirmed} disabled={deleting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50 transition">
                  {deleting ? 'Deleting...' : 'Yes, Permanently Delete'}
                </button>
              </div>
            </div>)}

          {filtered.length === 0 ? (<div className="p-8 text-center text-xs text-fg-subtle">
              {t("No students found for the active filter criteria.")}</div>) : (<div className="overflow-x-auto border border-border rounded">
              <table className="w-full text-left text-xs text-fg-muted">
                <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                  <tr>
                    <th className="px-3 py-2.5 w-8">
                      <input type="checkbox" checked={students.length > 0 && selectedIds.length === students.length} onChange={toggleSelectAll} className="cursor-pointer"/>
                    </th>
                    <th className="px-3 py-2.5">{t("Reg No")}</th>
                    <th className="px-3 py-2.5">{t("Roll No")}</th>
                    <th className="px-3 py-2.5">{t("Student Unique ID")}</th>
                    <th className="px-3 py-2.5">{t("Student Name")}</th>
                    <th className="px-3 py-2.5">{t("Academic Scope")}</th>
                    <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filtered.map((s: any) => (<tr key={s.id} className={`transition-colors ${selectedIds.includes(s.id)
                        ? 'bg-primary/5 dark:bg-primary/10'
                        : 'hover:bg-bg-subtle hover:bg-surface-hover'}`}>
                      <td className="px-3 py-2">
                        <input type="checkbox" checked={selectedIds.includes(s.id)} onChange={() => toggleSelect(s.id)} className="cursor-pointer"/>
                      </td>
                      <td className="px-3 py-2 font-mono font-medium text-fg">
                        {s.registration_no}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] text-fg-muted text-fg-subtle">
                        {s.roll_no || '—'}
                      </td>
                      <td className="px-3 py-2 font-mono text-[10px] text-fg-subtle">
                        {s.student_unique_id}
                      </td>
                      <td className="px-3 py-2 font-medium text-fg">
                        {s.name || <span className="text-fg-subtle italic">{t("Not set")}</span>}
                      </td>
                      <td className="px-3 py-2 text-fg-muted text-fg-subtle">
                        {formatScopeCell(s)}
                      </td>
                      <td className="px-3 py-2 text-right">
                        {permissions?.canDelete !== false && (<button type="button" onClick={() => confirmModal?.student?.id === s.id
                        ? setConfirmModal(null)
                        : setConfirmModal({ count: 1, ids: [s.id], student: s })} className={`px-2.5 py-1 text-[11px] font-medium rounded border cursor-pointer transition ${confirmModal?.student?.id === s.id
                        ? 'border-border bg-surface-muted bg-surface-hover text-fg-muted'
                        : 'border-primary/30 hover:bg-primary/10 text-primary dark:text-primary-light'}`}>
                          {confirmModal?.student?.id === s.id ? 'Cancel' : 'Delete'}
                        </button>)}
                      </td>
                    </tr>))}
                </tbody>
              </table>
            </div>)}
        </div>)}
    </div>);
}
