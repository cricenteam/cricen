'use client';
import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { useParams } from 'next/navigation';
import { FiUserCheck, FiUsers, FiBookOpen, FiCalendar } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';

export default function ClassTeacherPage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';
  const [assignments, setAssignments] = useState<any>([]);
  const [teachers, setTeachers] = useState<any>([]);
  const [departments, setDepartments] = useState<any>([]);
  const [classes, setClasses] = useState<any>([]);
  const [sections, setSections] = useState<any>([]);
  const [sessions, setSessions] = useState<any>([]);
  const [semesters, setSemesters] = useState<any>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [hasFetched, setHasFetched] = useState<boolean>(false);
  const [loading, setLoading] = useState<any>(true);
  const [searchTerm, setSearchTerm] = useState<any>('');
  const [departmentFilter, setDepartmentFilter] = useState<any>('all');
  const [classFilter, setClassFilter] = useState<any>('all');
  const [sessionFilter, setSessionFilter] = useState<any>('all');
  const [semesterFilter, setSemesterFilter] = useState<any>('all');
  const [isFormOpen, setIsFormOpen] = useState<any>(false);
  const [editingItem, setEditingItem] = useState<any>(null);
  const [formData, setFormData] = useState<any>({
    teacher_id: '',
    department_id: '',
    class_id: '',
    section_id: '',
    session_id: '',
    semester_id: '',
    role: 'Class Teacher',
    is_primary: true,
    remarks: '',
  });
  const [submitting, setSubmitting] = useState<any>(false);
  const [errorMsg, setErrorMsg] = useState<any>('');
  const [successMsg, setSuccessMsg] = useState<any>('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<any>(null);
  const [deletingId, setDeletingId] = useState<any>(null);
  const formRef = useRef<any>(null);

  const fetchData = useCallback(async (silent: any = false) => {
    try {
      if (!silent) setLoading(true);
      const qs = new URLSearchParams();
      if (departmentFilter !== 'all') qs.set('department_id', departmentFilter);
      if (classFilter !== 'all') qs.set('class_id', classFilter);
      if (sessionFilter !== 'all') qs.set('session_id', sessionFilter);
      if (semesterFilter !== 'all') qs.set('semester_id', semesterFilter);
      const res = await fetch(`/api/${domain}/admin-panel/class-teacher?${qs.toString()}`);
      const data = await res.json();
      if (data.success) {
        setAssignments(data.assignments || []);
        setTeachers(data.available_teachers || []);
        setDepartments(data.available_departments || []);
        setClasses(data.available_classes || []);
        setSections(data.available_sections || []);
        setSessions(data.available_sessions || []);
        setSemesters(data.available_semesters || []);
        setAcademicConfig(data.academicConfig || null);
        if (data.permissions) setPermissions(data.permissions);
      } else {
        setErrorMsg(data.error || 'Failed to load class teacher assignments.');
      }
    } catch {
      setErrorMsg('Network error loading class teacher assignments.');
    } finally {
      setHasFetched(true);
      setLoading(false);
    }
  }, [domain, departmentFilter, classFilter, sessionFilter, semesterFilter]);

  useEffect(() => {
    fetchData(false);
  }, [fetchData]);

  const useDepartment = Boolean(academicConfig?.use_department);
  const useClass = Boolean(academicConfig?.use_class);
  const useSection = Boolean(academicConfig?.use_section);
  const useSession = Boolean(academicConfig?.use_session);
  const useSemester = Boolean(academicConfig?.use_semester);
  const requireDepartment = useDepartment && Boolean(academicConfig?.require_department);
  const requireClass = useClass && Boolean(academicConfig?.require_class);
  const requireSection = useSection && Boolean(academicConfig?.require_section);
  const requireSession = useSession && Boolean(academicConfig?.require_session);
  const requireSemester = useSemester && Boolean(academicConfig?.require_semester);
  const departmentLabel = academicConfig?.labels?.department || 'Department';
  const classLabel = academicConfig?.labels?.class || 'Class';
  const sectionLabel = academicConfig?.labels?.section || 'Section';
  const sessionLabel = academicConfig?.labels?.session || 'Academic Year';
  const semesterLabel = academicConfig?.labels?.semester || 'Semester';

  const filteredAssignments = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    if (!q) return assignments;
    return assignments.filter((a: any) =>
      String(a.teacher_name || '').toLowerCase().includes(q) ||
      String(a.teacher_email || '').toLowerCase().includes(q) ||
      String(a.department_name || '').toLowerCase().includes(q) ||
      String(a.class_name || '').toLowerCase().includes(q) ||
      String(a.section_name || '').toLowerCase().includes(q) ||
      String(a.session_name || '').toLowerCase().includes(q) ||
      String(a.semester_name || '').toLowerCase().includes(q) ||
      String(a.role || '').toLowerCase().includes(q)
    );
  }, [assignments, searchTerm]);

  const openCreateForm = () => {
    setEditingItem(null);
    setFormData({
      teacher_id: teachers[0]?.id ? String(teachers[0].id) : '',
      department_id: useDepartment && departments[0]?.id ? String(departments[0].id) : '',
      class_id: useClass && classes[0]?.id ? String(classes[0].id) : '',
      section_id: '',
      session_id: useSession && sessions[0]?.id ? String(sessions[0].id) : '',
      semester_id: useSemester && semesters[0]?.id ? String(semesters[0].id) : '',
      role: 'Class Teacher',
      is_primary: true,
      remarks: '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  const openEditForm = (item: any) => {
    setEditingItem(item);
    setFormData({
      teacher_id: item.teacher_id ? String(item.teacher_id) : '',
      department_id: item.department_id ? String(item.department_id) : '',
      class_id: item.class_id ? String(item.class_id) : '',
      section_id: item.section_id ? String(item.section_id) : '',
      session_id: item.session_id ? String(item.session_id) : '',
      semester_id: item.semester_id ? String(item.semester_id) : '',
      role: item.role || 'Class Teacher',
      is_primary: Boolean(item.is_primary),
      remarks: item.remarks || '',
    });
    setErrorMsg('');
    setIsFormOpen(true);
    setDeleteConfirmId(null);
    setTimeout(() => formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 100);
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    if (!formData.teacher_id) {
      setErrorMsg('Please select a teacher.');
      return;
    }
    if (requireDepartment && !formData.department_id) {
      setErrorMsg(`${departmentLabel} is required.`);
      return;
    }
    if (requireClass && !formData.class_id) {
      setErrorMsg(`${classLabel} is required.`);
      return;
    }
    if (requireSection && !formData.section_id) {
      setErrorMsg(`${sectionLabel} is required.`);
      return;
    }
    if (requireSession && !formData.session_id) {
      setErrorMsg(`${sessionLabel} is required.`);
      return;
    }
    if (requireSemester && !formData.semester_id) {
      setErrorMsg(`${semesterLabel} is required.`);
      return;
    }
    try {
      setSubmitting(true);
      setErrorMsg('');
      const method = editingItem ? 'PUT' : 'POST';
      const payload = editingItem ? { ...formData, id: editingItem.id } : formData;
      const res = await fetch(`/api/${domain}/admin-panel/class-teacher`, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          department_id: payload.department_id || null,
          class_id: payload.class_id || null,
          section_id: payload.section_id || null,
          session_id: payload.session_id || null,
          semester_id: payload.semester_id || null,
        }),
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg(data.message || 'Class teacher assignment saved.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setIsFormOpen(false);
        setEditingItem(null);
        fetchData(true);
      } else {
        setErrorMsg(data.error || 'Failed to save class teacher assignment.');
      }
    } catch {
      setErrorMsg('Network error saving class teacher assignment.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: any) => {
    try {
      setDeletingId(id);
      const res = await fetch(`/api/${domain}/admin-panel/class-teacher?id=${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMsg('Assignment removed successfully.');
        setTimeout(() => setSuccessMsg(''), 4000);
        setDeleteConfirmId(null);
        fetchData(true);
      } else {
        setErrorMsg(data.error || 'Failed to remove assignment.');
      }
    } catch {
      setErrorMsg('Network error removing assignment.');
    } finally {
      setDeletingId(null);
    }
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
          <h1 className="text-base font-semibold text-fg">{__t("Class Teacher Assignments")}</h1>
          <p className="text-xs text-fg-subtle">
            {__t("Assign lead coordinators and faculty mentors across active academic groups.")}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button type="button" onClick={() => fetchData(false)} className="px-2.5 py-1.5 rounded border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted text-xs font-medium cursor-pointer transition">
            {__t("Refresh")}</button>
          {permissions.canCreate && (
            <button type="button" onClick={openCreateForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light cursor-pointer transition">
              {"+ "}{__t("Assign Class Teacher")}</button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-medium text-fg-subtle tracking-wider flex items-center gap-1.5">
            <FiUserCheck className="w-3.5 h-3.5 text-primary dark:text-primary-light"/>
            <span>{__t("Assigned Coordinators")}</span>
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-fg font-mono">{assignments.length}</span>
            <span className="text-[10px] font-medium text-fg-subtle">{__t("Total Records")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-medium text-fg-subtle tracking-wider flex items-center gap-1.5">
            <FiUsers className="w-3.5 h-3.5 text-secondary dark:text-secondary-light"/>
            <span>{__t("Active Teachers")}</span>
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-secondary dark:text-secondary-light font-mono">{teachers.length}</span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{__t("Available Faculty")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-medium text-fg-subtle tracking-wider flex items-center gap-1.5">
            <FiBookOpen className="w-3.5 h-3.5 text-primary dark:text-primary-light"/>
            <span>{__t("Primary Class Teachers")}</span>
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-semibold text-primary dark:text-primary-light font-mono">
              {assignments.filter((a: any) => a.is_primary).length}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("Lead Coordinators")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-medium text-fg-subtle tracking-wider flex items-center gap-1.5">
            <FiCalendar className="w-3.5 h-3.5 text-secondary dark:text-secondary-light"/>
            <span>{__t("Education Model")}</span>
          </p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-sm font-semibold text-fg font-mono">
              {academicConfig?.hierarchy_type || 'CLASS_SEC'}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">
              {__t("Primary")}{":"}{' '}{academicConfig?.labels?.[academicConfig?.primary_col || 'class'] || 'Class'}
            </span>
          </div>
        </div>
      </div>

      {successMsg && (
        <div className="p-3 rounded text-xs bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{successMsg}</span>
          <button type="button" onClick={() => setSuccessMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{__t("DISMISS")}</button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3 rounded text-xs bg-primary/5 border border-primary/25 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg('')} className="text-[10px] font-mono cursor-pointer hover:underline">{__t("DISMISS")}</button>
        </div>
      )}

      {deleteConfirmId && (
        <div className="p-4 rounded bg-primary/5 border border-primary/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-primary-dark dark:text-primary-light">
              {__t("Remove this class teacher assignment?")}</p>
            <p className="text-[11px] text-fg-muted mt-0.5">
              {__t("This will unassign the faculty member from coordinator duties for this group.")}</p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button type="button" onClick={() => setDeleteConfirmId(null)} className="px-3 py-1.5 rounded text-xs border border-border text-fg-muted cursor-pointer">
              {__t("Cancel")}</button>
            <button type="button" onClick={() => handleDelete(deleteConfirmId)} disabled={deletingId === deleteConfirmId} className="px-3.5 py-1.5 rounded text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50">
              {deletingId === deleteConfirmId ? 'Removing...' : 'Confirm Remove'}
            </button>
          </div>
        </div>
      )}

      {isFormOpen && (
        <div ref={formRef} className="bg-surface border border-border rounded p-4 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-border">
            <h3 className="text-sm font-semibold text-fg">
              {editingItem ? 'Update Class Teacher Assignment' : 'Assign Class Teacher'}
            </h3>
            <button type="button" onClick={() => setIsFormOpen(false)} className="text-xs text-fg-subtle hover:text-fg cursor-pointer">
              {__t("Close")}</button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {__t("Faculty / Teacher")}{' '}<span className="text-primary">*</span>
                </label>
                <select aria-label={__t("Faculty Teacher")} value={formData.teacher_id} onChange={(e: any) => setFormData({ ...formData, teacher_id: e.target.value })} required className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="">{__t("Select Teacher...")}</option>
                  {teachers.map((t: any) => (
                    <option key={t.id} value={t.id}>
                      {t.name} {t.designation_title ? `(${t.designation_title})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              {useDepartment && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {departmentLabel} {requireDepartment && <span className="text-primary">*</span>}
                  </label>
                  <select required={requireDepartment} aria-label={departmentLabel} value={formData.department_id} onChange={(e: any) => setFormData({ ...formData, department_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                    <option value="">{requireDepartment ? `Select ${departmentLabel}...` : 'All / General'}</option>
                    {departments.map((d: any) => (
                      <option key={d.id} value={d.id}>
                        {d.name} {d.code ? `(${d.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {useClass && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {classLabel} {requireClass && <span className="text-primary">*</span>}
                  </label>
                  <select required={requireClass} aria-label={classLabel} value={formData.class_id} onChange={(e: any) => setFormData({ ...formData, class_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                    <option value="">{requireClass ? `Select ${classLabel}...` : 'All / General'}</option>
                    {classes.map((c: any) => (
                      <option key={c.id} value={c.id}>
                        {c.name} {c.code ? `(${c.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {useSection && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {sectionLabel} {requireSection && <span className="text-primary">*</span>}
                  </label>
                  <select required={requireSection} aria-label={sectionLabel} value={formData.section_id} onChange={(e: any) => setFormData({ ...formData, section_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                    <option value="">{requireSection ? `Select ${sectionLabel}...` : 'All / General'}</option>
                    {sections.map((s: any) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {useSession && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {sessionLabel} {requireSession && <span className="text-primary">*</span>}
                  </label>
                  <select required={requireSession} aria-label={sessionLabel} value={formData.session_id} onChange={(e: any) => setFormData({ ...formData, session_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                    <option value="">{requireSession ? `Select ${sessionLabel}...` : 'All / General'}</option>
                    {sessions.map((ses: any) => (
                      <option key={ses.id} value={ses.id}>
                        {ses.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {useSemester && (
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {semesterLabel} {requireSemester && <span className="text-primary">*</span>}
                  </label>
                  <select required={requireSemester} aria-label={semesterLabel} value={formData.semester_id} onChange={(e: any) => setFormData({ ...formData, semester_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                    <option value="">{requireSemester ? `Select ${semesterLabel}...` : 'All / General'}</option>
                    {semesters.map((sem: any) => (
                      <option key={sem.id} value={sem.id}>
                        {sem.name} {sem.code ? `(${sem.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {__t("Role Title")}</label>
                <select aria-label={__t("Role Title")} value={formData.role} onChange={(e: any) => setFormData({ ...formData, role: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                  <option value="Class Teacher">{__t("Class Teacher")}</option>
                  <option value="Assistant Class Teacher">{__t("Assistant Class Teacher")}</option>
                  <option value="Academic Mentor">{__t("Academic Mentor")}</option>
                  <option value="Batch Coordinator">{__t("Batch Coordinator")}</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {__t("Remarks")}</label>
                <input type="text" aria-label={__t("Remarks")} value={formData.remarks} onChange={(e: any) => setFormData({ ...formData, remarks: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"/>
              </div>

              <div className="pt-4">
                <label className="inline-flex items-center gap-2 text-xs text-fg-muted cursor-pointer">
                  <input type="checkbox" checked={formData.is_primary} onChange={(e: any) => setFormData({ ...formData, is_primary: e.target.checked })} className="rounded accent-primary cursor-pointer"/>
                  <span>{__t("Primary Lead Coordinator")}</span>
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
              <button type="button" onClick={() => setIsFormOpen(false)} className="px-3.5 py-1.5 rounded text-xs border border-border text-fg-muted cursor-pointer">
                {__t("Cancel")}</button>
              <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50 transition">
                {submitting ? 'Saving...' : editingItem ? 'Update Assignment' : 'Save Assignment'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-surface border border-border rounded p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex items-center gap-2 flex-1 max-w-2xl flex-wrap">
            <input type="text" placeholder={__t("Search teacher or assignment...")} aria-label={__t("Search teacher or class assignment")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="flex-1 min-w-[180px] text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary"/>
            {useDepartment && departments.length > 0 && (
              <select aria-label={`Filter by ${departmentLabel}`} value={departmentFilter} onChange={(e: any) => setDepartmentFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="all">{__t("All")}{' '}{departmentLabel}s</option>
                {departments.map((d: any) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            )}
            {useClass && classes.length > 0 && (
              <select aria-label={__t("Filter by class")} value={classFilter} onChange={(e: any) => setClassFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="all">{__t("All")}{' '}{classLabel}{__t("es")}</option>
                {classes.map((c: any) => (
                  <option key={c.id} value={c.id}>{c.name}</option>
                ))}
              </select>
            )}
            {useSession && sessions.length > 0 && (
              <select aria-label={__t("Filter by session")} value={sessionFilter} onChange={(e: any) => setSessionFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="all">{__t("All")}{' '}{sessionLabel}s</option>
                {sessions.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            )}
            {useSemester && semesters.length > 0 && (
              <select aria-label={`Filter by ${semesterLabel}`} value={semesterFilter} onChange={(e: any) => setSemesterFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:border-primary cursor-pointer">
                <option value="all">{__t("All")}{' '}{semesterLabel}s</option>
                {semesters.map((sem: any) => (
                  <option key={sem.id} value={sem.id}>{sem.name}</option>
                ))}
              </select>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-12 flex justify-center items-center">
              <div className="loader loader-sm"/>
            </div>
          ) : filteredAssignments.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <p className="text-xs text-fg-subtle">{__t("No class teacher assignments recorded yet.")}</p>
              {permissions.canCreate && (
                <button type="button" onClick={openCreateForm} className="text-xs text-primary dark:text-primary-light hover:underline cursor-pointer">
                  {__t("Assign your first class teacher")}</button>
              )}
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-subtle uppercase text-[10px] tracking-wider">
                  <th className="py-2.5 px-3">{__t("Teacher")}</th>
                  {useDepartment && <th className="py-2.5 px-3">{departmentLabel}</th>}
                  {useClass && <th className="py-2.5 px-3">{classLabel}</th>}
                  {useSection && <th className="py-2.5 px-3">{sectionLabel}</th>}
                  {useSession && <th className="py-2.5 px-3">{sessionLabel}</th>}
                  {useSemester && <th className="py-2.5 px-3">{semesterLabel}</th>}
                  <th className="py-2.5 px-3">{__t("Role")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {filteredAssignments.map((item: any) => (
                  <tr key={item.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-medium text-fg">{item.teacher_name}</div>
                      <div className="text-[10px] text-fg-subtle">{item.designation_title || item.teacher_email}</div>
                    </td>
                    {useDepartment && (
                      <td className="py-3 px-3 text-fg-muted">
                        {item.department_name || 'All'}
                      </td>
                    )}
                    {useClass && (
                      <td className="py-3 px-3 font-medium text-fg">
                        {item.class_name || 'All'}
                      </td>
                    )}
                    {useSection && (
                      <td className="py-3 px-3 text-fg-muted">
                        {item.section_name || 'All'}
                      </td>
                    )}
                    {useSession && (
                      <td className="py-3 px-3 font-mono text-fg-muted text-fg-subtle">
                        {item.session_name || 'All'}
                      </td>
                    )}
                    {useSemester && (
                      <td className="py-3 px-3 font-mono text-fg-muted text-fg-subtle">
                        {item.semester_name || 'All'}
                      </td>
                    )}
                    <td className="py-3 px-3">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border ${item.is_primary
                        ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border-secondary/30'
                        : 'bg-surface-muted text-fg-muted border-border bg-surface-hover'}`}>
                        {item.role || 'Class Teacher'}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {permissions.canEdit && (
                          <button type="button" onClick={() => openEditForm(item)} className="px-2 py-1 rounded text-fg-muted hover:text-primary dark:hover:text-primary-light hover:bg-primary/10 cursor-pointer">
                            {__t("Edit")}</button>
                        )}
                        {permissions.canDelete && (
                          <button type="button" onClick={() => setDeleteConfirmId(item.id)} className="px-2 py-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 cursor-pointer">
                            {__t("Remove")}</button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
