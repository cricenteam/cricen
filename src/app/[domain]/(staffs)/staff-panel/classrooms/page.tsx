'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
  ssr: false,
  loading: () => (
    <div className="h-44 w-full bg-slate-50 dark:bg-slate-800/60 rounded border border-slate-200 dark:border-slate-700 flex items-center justify-center">
      <div className="loader loader-sm" />
    </div>
  ),
});

export default function StaffClassroomsPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [metaDepartments, setMetaDepartments] = useState<any[]>([]);
  const [metaSessions, setMetaSessions] = useState<any[]>([]);
  const [metaSemesters, setMetaSemesters] = useState<any[]>([]);
  const [metaClasses, setMetaClasses] = useState<any[]>([]);
  const [metaSections, setMetaSections] = useState<any[]>([]);
  const [metaSubjects, setMetaSubjects] = useState<any[]>([]);
  const [metaAcademicSubjects, setMetaAcademicSubjects] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [permissions, setPermissions] = useState<any>({ canCreate: true, canEdit: true, canDelete: true });
  const [missingCount, setMissingCount] = useState<number>(0);

  const [metaLoaded, setMetaLoaded] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [syncing, setSyncing] = useState<boolean>(false);

  const [search, setSearch] = useState<string>('');
  const [filterDepartment, setFilterDepartment] = useState<string>('');
  const [filterSession, setFilterSession] = useState<string>('');
  const [filterSemester, setFilterSemester] = useState<string>('');
  const [filterClass, setFilterClass] = useState<string>('');
  const [filterSubject, setFilterSubject] = useState<string>('');

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingId, setEditingId] = useState<any>(null);
  const [creationMode, setCreationMode] = useState<'academic_subject' | 'custom'>('academic_subject');
  const [formData, setFormData] = useState<any>({
    academic_subject_id: '',
    subject_id: '',
    department_id: '',
    session_id: '',
    semester_id: '',
    class_id: '',
    section_id: '',
    name: '',
    room_number: '',
    description: '',
    is_active: true,
  });

  const [saving, setSaving] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');
  const [successMessage, setSuccessMessage] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const fetchMeta = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('staff/classrooms/meta'));
      const data = await res.json();
      if (data.success) {
        setMetaDepartments(data.departments || []);
        setMetaSessions(data.sessions || []);
        setMetaSemesters(data.semesters || []);
        setMetaClasses(data.classes || []);
        setMetaSections(data.sections || []);
        setMetaSubjects(data.subjects || []);
        setMetaAcademicSubjects(data.academicSubjects || []);
        if (data.academicConfig) setAcademicConfig(data.academicConfig);
      }
    } catch (err: any) {
      console.error('Error fetching classroom meta:', err);
    } finally {
      setMetaLoaded(true);
    }
  }, [getApiEndpoint]);

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.append('search', search.trim());
      if (filterDepartment) params.append('department_id', filterDepartment);
      if (filterSession) params.append('session_id', filterSession);
      if (filterSemester) params.append('semester_id', filterSemester);
      if (filterClass) params.append('class_id', filterClass);
      if (filterSubject) params.append('subject_id', filterSubject);

      const url = getApiEndpoint(`staff/classrooms${params.toString() ? `?${params.toString()}` : ''}`);
      const res = await fetch(url);
      const data = await res.json();
      if (data.success) {
        setClassrooms(data.classrooms || []);
        setMissingCount(data.missingAcademicSubjectClassrooms || 0);
        if (data.academicConfig) setAcademicConfig(data.academicConfig);
        if (data.permissions) setPermissions(data.permissions);
      }
    } catch (err: any) {
      console.error('Error loading classrooms:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, search, filterDepartment, filterSession, filterSemester, filterClass, filterSubject]);

  useEffect(() => {
    fetchMeta();
  }, [fetchMeta]);

  useEffect(() => {
    fetchClassrooms();
  }, [fetchClassrooms]);

  const labels = academicConfig?.labels || {};
  const deptLabel = labels.department || 'Department';
  const sessionLabel = labels.session || 'Academic Year';
  const classLabel = labels.class || 'Class';
  const sectionLabel = labels.section || 'Section';

  const formatAcademicSubjectTitle = (item: any) => {
    if (!item) return '';
    const sub = item.subject_code ? `${item.subject_name} (${item.subject_code})` : item.subject_name;
    const scope = [item.department_name, item.class_name, item.section_name, item.session_name].filter(Boolean);
    return scope.length > 0 ? `${sub} — ${scope.join(' / ')}` : sub;
  };

  const handleSyncMissing = async () => {
    setSyncing(true);
    setErrorMessage('');
    setSuccessMessage('');
    try {
      const res = await fetch(getApiEndpoint('staff/classrooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'sync_academic_subjects' }),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to sync academic subject classrooms.');
      } else {
        setSuccessMessage(data.message || 'Synced classrooms for academic subjects.');
        await Promise.all([fetchMeta(), fetchClassrooms()]);
        setTimeout(() => setSuccessMessage(''), 4000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error.');
    } finally {
      setSyncing(false);
    }
  };

  const openCreateModal = () => {
    setModalMode('create');
    setEditingId(null);
    setErrorMessage('');
    const unmappedSubjects = metaAcademicSubjects.filter((s: any) => !s.has_classroom);
    const defaultAs = unmappedSubjects[0] || metaAcademicSubjects[0] || null;
    setCreationMode(metaAcademicSubjects.length > 0 ? 'academic_subject' : 'custom');
    setFormData({
      academic_subject_id: defaultAs ? String(defaultAs.id) : '',
      subject_id: '',
      department_id: '',
      session_id: '',
      class_id: '',
      section_id: '',
      name: defaultAs ? formatAcademicSubjectTitle(defaultAs) : '',
      room_number: '',
      description: '',
      is_active: true,
    });
    setIsModalOpen(true);
  };

  const openEditModal = (cr: any) => {
    setModalMode('edit');
    setEditingId(cr.id);
    setErrorMessage('');
    setFormData({
      academic_subject_id: cr.academic_subject_id ? String(cr.academic_subject_id) : '',
      subject_id: cr.effective_subject_id || cr.subject_id || '',
      department_id: cr.effective_department_id || cr.department_id || '',
      session_id: cr.effective_session_id || cr.session_id || '',
      class_id: cr.effective_class_id || cr.class_id || '',
      section_id: cr.effective_section_id || cr.section_id || '',
      name: cr.name || '',
      room_number: cr.room_number || '',
      description: cr.description || '',
      is_active: Boolean(cr.is_active),
    });
    setIsModalOpen(true);
  };

  const handleSelectAcademicSubject = (asId: string) => {
    const matched = metaAcademicSubjects.find((item: any) => String(item.id) === String(asId));
    setFormData((prev: any) => ({
      ...prev,
      academic_subject_id: asId,
      name: matched ? formatAcademicSubjectTitle(matched) : prev.name,
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setErrorMessage('');
    setSuccessMessage('');

    try {
      const payload =
        modalMode === 'create'
          ? creationMode === 'academic_subject'
            ? {
                academic_subject_id: formData.academic_subject_id,
                name: formData.name,
                room_number: formData.room_number,
                description: formData.description,
                is_active: formData.is_active,
              }
            : {
                subject_id: formData.subject_id,
                department_id: formData.department_id,
                session_id: formData.session_id,
                class_id: formData.class_id,
                section_id: formData.section_id,
                name: formData.name,
                room_number: formData.room_number,
                description: formData.description,
                is_active: formData.is_active,
              }
          : {
              id: editingId,
              name: formData.name,
              room_number: formData.room_number,
              description: formData.description,
              is_active: formData.is_active,
            };

      const res = await fetch(getApiEndpoint('staff/classrooms'), {
        method: modalMode === 'create' ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) {
        setErrorMessage(data.error || 'Failed to save classroom.');
      } else {
        setSuccessMessage(data.message || 'Classroom saved successfully.');
        setIsModalOpen(false);
        await Promise.all([fetchMeta(), fetchClassrooms()]);
        setTimeout(() => setSuccessMessage(''), 4000);
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Network error.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(getApiEndpoint(`staff/classrooms?id=${deleteTarget.id}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setSuccessMessage('Classroom deleted successfully.');
        setDeleteTarget(null);
        await Promise.all([fetchMeta(), fetchClassrooms()]);
        setTimeout(() => setSuccessMessage(''), 4000);
      } else {
        setErrorMessage(data.error || 'Failed to delete classroom.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'Error deleting classroom.');
    } finally {
      setDeleting(false);
    }
  };

  const unmappedAcademicSubjects = metaAcademicSubjects.filter((s: any) => !s.has_classroom);
  const academicSubjectsUrl = tenantUrl ? tenantUrl('/staff-panel/academic-subject') : '/staff-panel/academic-subject';

  return (
    <div className="space-y-4">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight">
            {__t("Academic Subject Classrooms")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {__t("Dedicated classroom spaces for every academic subject where assigned teachers publish topics, links, syllabus, and tasks for enrolled students.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {permissions.canCreate && missingCount > 0 && (
            <button
              type="button"
              onClick={handleSyncMissing}
              disabled={syncing}
              className="px-3.5 py-2 bg-secondary hover:bg-secondary-dark text-white rounded text-xs font-semibold transition cursor-pointer disabled:opacity-60"
            >
              {syncing ? 'Generating...' : `Generate ${missingCount} Subject Classroom${missingCount > 1 ? 's' : ''}`}
            </button>
          )}
          <Link
            href={academicSubjectsUrl}
            className="px-3.5 py-2 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 rounded text-xs font-semibold transition"
          >
            {__t("Manage Academic Subjects")}</Link>
          {permissions.canCreate && (
            <button
              type="button"
              onClick={openCreateModal}
              className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition cursor-pointer"
            >
              {"+ "}{__t("Create Classroom")}</button>
          )}
        </div>
      </div>

      {successMessage && (
        <div className="p-3 bg-secondary/10 border border-secondary/30 rounded text-xs text-secondary-dark dark:text-secondary-light font-medium">
          {successMessage}
        </div>
      )}

      {errorMessage && !isModalOpen && (
        <div className="p-3 bg-primary/10 border border-primary/30 rounded text-xs text-primary-dark dark:text-primary-light font-medium">
          {errorMessage}
        </div>
      )}

      {missingCount > 0 && (
        <div className="p-3.5 bg-primary/5 border border-primary/25 rounded flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="text-xs text-slate-700 dark:text-slate-300">
            <span className="font-semibold text-primary-dark dark:text-primary-light">{missingCount}</span>{' '}
            {__t("academic subject")}{missingCount > 1 ? 's do' : ' does'} not yet have a classroom workspace.
          </div>
          {permissions.canCreate && (
            <button
              type="button"
              onClick={handleSyncMissing}
              disabled={syncing}
              className="px-3 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition cursor-pointer self-start sm:self-auto"
            >
              {syncing ? 'Syncing...' : 'Create Missing Classrooms Now'}
            </button>
          )}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            {__t("Search")}</label>
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={__t("Subject, classroom, room...")}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
          />
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
            {__t("Subject")}</label>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
          >
            <option value="">{__t("All Subjects")}</option>
            {metaSubjects.map((s: any) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.code ? `(${s.code})` : ''}
              </option>
            ))}
          </select>
        </div>

        {academicConfig?.use_department !== false && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {deptLabel}
            </label>
            <select
              value={filterDepartment}
              onChange={(e) => setFilterDepartment(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
            >
              <option value="">{__t("All")}{' '}{deptLabel}s</option>
              {metaDepartments.map((d: any) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {academicConfig?.use_class !== false && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {classLabel}
            </label>
            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
            >
              <option value="">{__t("All")}{' '}{classLabel}{__t("es")}</option>
              {metaClasses.map((c: any) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {academicConfig?.use_session !== false && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {sessionLabel}
            </label>
            <select
              value={filterSession}
              onChange={(e) => setFilterSession(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
            >
              <option value="">{__t("All")}{' '}{sessionLabel}s</option>
              {metaSessions.map((s: any) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {academicConfig?.use_semester && (
          <div>
            <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
              {academicConfig?.labels?.semester || 'Semester'}
            </label>
            <select
              value={filterSemester}
              onChange={(e) => setFilterSemester(e.target.value)}
              className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
            >
              <option value="">{__t("All")}{' '}{academicConfig?.labels?.semester || 'Semester'}s</option>
              {metaSemesters.map((sem: any) => (
                <option key={sem.id} value={sem.id}>
                  {sem.name}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {loading || !metaLoaded ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : classrooms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-10 text-center space-y-3">
          <h3 className="text-sm font-bold text-slate-800 dark:text-white">{__t("No Subject Classrooms Found")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
            {__t("Create academic subject mappings or sync classrooms so assigned teachers and students can collaborate inside each subject classroom.")}</p>
          <div className="flex items-center justify-center gap-2 pt-2">
            {permissions.canCreate && missingCount > 0 && (
              <button
                type="button"
                onClick={handleSyncMissing}
                className="px-4 py-2 bg-secondary hover:bg-secondary-dark text-white rounded text-xs font-semibold cursor-pointer"
              >
                {__t("Generate Subject Classrooms")}</button>
            )}
            {permissions.canCreate && (
              <button
                type="button"
                onClick={openCreateModal}
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold cursor-pointer"
              >
                {"+ "}{__t("Create Classroom")}</button>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {classrooms.map((cr: any) => {
            const teachers = Array.isArray(cr.assigned_teachers) ? cr.assigned_teachers : [];
            return (
              <div
                key={cr.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col justify-between hover:border-primary/40 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {cr.subject_name && (
                        <span className="px-2 py-0.5 rounded bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/20 text-[10px] font-bold">
                          {cr.subject_name} {cr.subject_code ? `(${cr.subject_code})` : ''}
                        </span>
                      )}
                      {cr.department_name && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                          {cr.department_name}
                        </span>
                      )}
                      {cr.class_name && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                          {cr.class_name}
                        </span>
                      )}
                      {cr.section_name && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-semibold">
                          {sectionLabel}: {cr.section_name}
                        </span>
                      )}
                      {cr.session_name && (
                        <span className="px-2 py-0.5 rounded bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20 text-[10px] font-semibold">
                          {cr.session_name}
                        </span>
                      )}
                    </div>

                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 ${
                        cr.is_active
                          ? 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                      }`}
                    >
                      {cr.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white leading-snug">
                      {cr.name}
                    </h3>
                    {cr.room_number && (
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {__t("Room")}{":"}{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{cr.room_number}</span>
                      </p>
                    )}
                  </div>

                  <div className="p-2.5 bg-slate-50 dark:bg-slate-800/40 rounded border border-slate-100 dark:border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="text-slate-500 font-medium">{__t("Assigned Teachers")}</span>
                      <span className="font-semibold text-slate-700 dark:text-slate-300">
                        {cr.student_count || 0} {__t("Students")}</span>
                    </div>
                    {teachers.length === 0 ? (
                      <p className="text-[11px] text-primary dark:text-primary-light font-medium">
                        {__t("No teacher assigned yet — assign in Academic Subjects")}</p>
                    ) : (
                      <div className="flex flex-wrap gap-1">
                        {teachers.map((t: any) => (
                          <span
                            key={t.teacher_id}
                            className="px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[10px] font-semibold text-slate-700 dark:text-slate-200"
                          >
                            {t.teacher_name}
                            {t.is_primary ? ' (Primary)' : ''}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-5 gap-1.5 text-center">
                    <div className="p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded">
                      <p className="text-[9px] uppercase text-slate-400 font-semibold">{__t("Topics")}</p>
                      <p className="text-xs font-bold text-primary dark:text-primary-light">{cr.topics_count || 0}</p>
                    </div>
                    <div className="p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded">
                      <p className="text-[9px] uppercase text-slate-400 font-semibold">{__t("Syllabus")}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{cr.syllabus_count || 0}</p>
                    </div>
                    <div className="p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded">
                      <p className="text-[9px] uppercase text-slate-400 font-semibold">{__t("Tasks")}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{cr.assignments_count || 0}</p>
                    </div>
                    <div className="p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded">
                      <p className="text-[9px] uppercase text-slate-400 font-semibold">{__t("Lectures")}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{cr.lectures_count || 0}</p>
                    </div>
                    <div className="p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded">
                      <p className="text-[9px] uppercase text-slate-400 font-semibold">{__t("Notes")}</p>
                      <p className="text-xs font-bold text-slate-800 dark:text-slate-200">{cr.notes_count || 0}</p>
                    </div>
                  </div>
                </div>

                <div className="mt-3.5 pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                  <span className="text-[10px] text-slate-400 font-mono">{__t("ID: #")}{cr.id}</span>
                  <div className="flex items-center gap-1.5 text-xs">
                    {permissions.canEdit && (
                      <button
                        type="button"
                        onClick={() => openEditModal(cr)}
                        className="px-2.5 py-1 rounded text-slate-600 dark:text-slate-300 hover:text-primary hover:bg-primary/10 font-medium transition cursor-pointer"
                      >
                        {__t("Edit")}</button>
                    )}
                    {permissions.canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(cr)}
                        className="px-2.5 py-1 rounded text-primary dark:text-primary-light hover:bg-primary/10 font-medium transition cursor-pointer"
                      >
                        {__t("Delete")}</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full max-w-2xl shadow-xl overflow-hidden my-8">
            <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {modalMode === 'create' ? 'Create Classroom' : 'Edit Classroom'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 px-2 py-0.5 rounded cursor-pointer"
              >
                {__t("Close")}</button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {errorMessage && (
                <div className="p-3 bg-primary/5 border border-primary/25 rounded text-xs text-primary-dark dark:text-primary-light">
                  {errorMessage}
                </div>
              )}

              {modalMode === 'create' && (
                <>
                  <div className="flex gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                    <button
                      type="button"
                      onClick={() => setCreationMode('academic_subject')}
                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        creationMode === 'academic_subject'
                          ? 'bg-primary text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      From Academic Subject ({unmappedAcademicSubjects.length} {__t("available")}{")"}</button>
                    <button
                      type="button"
                      onClick={() => setCreationMode('custom')}
                      className={`px-3 py-1.5 rounded text-xs font-semibold cursor-pointer ${
                        creationMode === 'custom'
                          ? 'bg-primary text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {__t("Custom Scope Classroom")}</button>
                  </div>

                  {creationMode === 'academic_subject' ? (
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                        {__t("Academic Subject")}{' '}<span className="text-primary">*</span>
                      </label>
                      <select
                        value={formData.academic_subject_id}
                        onChange={(e) => handleSelectAcademicSubject(e.target.value)}
                        required
                        className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
                      >
                        <option value="">{__t("Select Academic Subject")}</option>
                        {metaAcademicSubjects.map((asItem: any) => (
                          <option key={asItem.id} value={asItem.id} disabled={asItem.has_classroom}>
                            {formatAcademicSubjectTitle(asItem)}
                            {asItem.teacher_name ? ` — Teacher: ${asItem.teacher_name}` : ''}
                            {asItem.has_classroom ? ' [Already has classroom]' : ''}
                          </option>
                        ))}
                      </select>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                          {__t("Subject")}</label>
                        <select
                          value={formData.subject_id}
                          onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                          className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200"
                        >
                          <option value="">{__t("Optional Subject")}</option>
                          {metaSubjects.map((s: any) => (
                            <option key={s.id} value={s.id}>
                              {s.name} {s.code ? `(${s.code})` : ''}
                            </option>
                          ))}
                        </select>
                      </div>

                      {academicConfig?.use_department !== false && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            {deptLabel}
                          </label>
                          <select
                            value={formData.department_id}
                            onChange={(e) => setFormData({ ...formData, department_id: e.target.value })}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200"
                          >
                            <option value="">{__t("All")}{' '}{deptLabel}s</option>
                            {metaDepartments.map((d: any) => (
                              <option key={d.id} value={d.id}>
                                {d.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {academicConfig?.use_session !== false && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            {sessionLabel}
                          </label>
                          <select
                            value={formData.session_id}
                            onChange={(e) => setFormData({ ...formData, session_id: e.target.value })}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200"
                          >
                            <option value="">{__t("All")}{' '}{sessionLabel}s</option>
                            {metaSessions.map((s: any) => (
                              <option key={s.id} value={s.id}>
                                {s.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {academicConfig?.use_class !== false && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            {classLabel}
                          </label>
                          <select
                            value={formData.class_id}
                            onChange={(e) => setFormData({ ...formData, class_id: e.target.value })}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200"
                          >
                            <option value="">{__t("All")}{' '}{classLabel}{__t("es")}</option>
                            {metaClasses.map((c: any) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      {academicConfig?.use_section !== false && (
                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                            {sectionLabel}
                          </label>
                          <select
                            value={formData.section_id}
                            onChange={(e) => setFormData({ ...formData, section_id: e.target.value })}
                            className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200"
                          >
                            <option value="">{__t("All")}{' '}{sectionLabel}s</option>
                            {metaSections.map((sec: any) => (
                              <option key={sec.id} value={sec.id}>
                                {sec.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Classroom Title")}{' '}<span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    required
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Room / Location")}</label>
                  <input
                    type="text"
                    value={formData.room_number}
                    onChange={(e) => setFormData({ ...formData, room_number: e.target.value })}
                    placeholder={__t("e.g. Lab 204")}
                    className="w-full px-3 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Classroom Overview & Instructions")}</label>
                <TiptapEditor
                  value={formData.description}
                  onChange={(html: string) => setFormData({ ...formData, description: html })}
                  minHeight="140px"
                />
              </div>

              <div className="flex items-center gap-3 pt-1">
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.is_active}
                    onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-10 h-5 bg-slate-200 peer-focus:outline-hidden rounded-full peer dark:bg-slate-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-slate-600 peer-checked:bg-secondary"></div>
                </label>
                <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  {formData.is_active ? 'Classroom is Active & Visible' : 'Classroom is Hidden / Inactive'}
                </span>
              </div>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-1.5 rounded text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  {__t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition disabled:opacity-60 cursor-pointer flex items-center justify-center min-w-[120px]"
                >
                  {saving ? <div className="loader loader-sm loader-white" /> : modalMode === 'create' ? 'Create Classroom' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {deleteTarget && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded w-full max-w-md p-5 shadow-xl space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Delete Classroom")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {__t("Are you sure you want to delete")}{' '}<strong className="text-slate-800 dark:text-slate-200">{deleteTarget.name}</strong>{__t("? This will permanently remove all topics, syllabus, assignments, lectures, and notes inside it.")}</p>
            </div>
            <div className="pt-2 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-3.5 py-1.5 rounded text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {__t("Cancel")}</button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-3.5 py-1.5 bg-primary hover:bg-primary-dark text-white rounded text-xs font-semibold transition disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
