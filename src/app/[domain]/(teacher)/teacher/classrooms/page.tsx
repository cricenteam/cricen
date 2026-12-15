'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import Link from 'next/link';
import {
  FiBookOpen,
  FiFileText,
  FiLayers,
  FiVideo,
  FiFolder,
  FiList,
  FiArrowRight,
  FiInfo,
  FiSearch,
  FiPlus,
  FiX,
} from 'react-icons/fi';
import toast from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherClassroomsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [assignedSubjects, setAssignedSubjects] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [showCreateForm, setShowCreateForm] = useState<boolean>(false);
  const [creating, setCreating] = useState<boolean>(false);
  const [formState, setFormState] = useState({
    academic_subject_id: '',
    name: '',
    room_number: '',
    description: '',
  });

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/classrooms'));
      const data = await res.json();
      if (data.success) {
        setClassrooms(data.classrooms || []);
        setAssignedSubjects(data.assignedSubjects || []);
      }
    } catch (err: any) {
      console.error('Error loading teacher classrooms:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchClassrooms();
  }, [fetchClassrooms]);

  const creatableSubjects = assignedSubjects.filter((s: any) => !s.has_classroom);

  const handleCreateClassroom = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formState.academic_subject_id) {
      toast.error('Please select an assigned academic subject.');
      return;
    }
    setCreating(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/classrooms'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formState),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Failed to create classroom.');
      }
      toast.success(data.message || 'Classroom created!');
      setShowCreateForm(false);
      setFormState({ academic_subject_id: '', name: '', room_number: '', description: '' });
      await fetchClassrooms();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCreating(false);
    }
  };

  const filteredClassrooms = classrooms.filter((cr) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(cr.name || '').toLowerCase().includes(q) ||
      String(cr.subject_name || '').toLowerCase().includes(q) ||
      String(cr.subject_code || '').toLowerCase().includes(q) ||
      String(cr.class_name || '').toLowerCase().includes(q) ||
      String(cr.semester_name || '').toLowerCase().includes(q) ||
      String(cr.department_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:text-primary-light text-[11px] font-bold mb-2">
            <FiBookOpen className="text-xs" /> {t("Teacher Workstations")}</span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            {t("My Academic Subject Classrooms")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Create and manage separate classrooms for assigned subjects to publish topics, content, links, syllabus, lectures, and notes.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-60">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={t("Filter subject or classroom...")}
              className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
            />
          </div>
          {creatableSubjects.length > 0 && (
            <button
              type="button"
              onClick={() => setShowCreateForm(!showCreateForm)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors cursor-pointer shadow-xs"
            >
              {showCreateForm ? <FiX className="text-xs" /> : <FiPlus className="text-xs" />}
              <span>{showCreateForm ? 'Close Form' : 'Create Subject Classroom'}</span>
            </button>
          )}
        </div>
      </div>

      {showCreateForm && (
        <form
          onSubmit={handleCreateClassroom}
          className="bg-white dark:bg-slate-900 border border-primary/30 rounded-2xl p-5 shadow-xs space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Create Separate Subject Classroom")}</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {t("Select one of your assigned academic subjects to provision its dedicated classroom for enrolled students.")}</p>
            </div>
            <button
              type="button"
              onClick={() => setShowCreateForm(false)}
              className="text-xs text-slate-400 hover:text-slate-600 cursor-pointer"
            >
              {t("Close")}</button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Assigned Academic Subject")}{" *"}</label>
              <select
                required
                value={formState.academic_subject_id}
                onChange={(e) => setFormState({ ...formState, academic_subject_id: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
              >
                <option value="">{t("Select Assigned Subject")}</option>
                {creatableSubjects.map((sub: any) => {
                  const scope = [sub.department_name, sub.semester_name, sub.class_name, sub.section_name, sub.session_name].filter(Boolean).join(' / ');
                  return (
                    <option key={sub.academic_subject_id} value={String(sub.academic_subject_id)}>
                      {sub.subject_name}{sub.subject_code ? ` (${sub.subject_code})` : ''}{scope ? ` — ${scope}` : ''}
                    </option>
                  );
                })}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Classroom Name (Optional)
              </label>
              <input
                type="text"
                value={formState.name}
                onChange={(e) => setFormState({ ...formState, name: e.target.value })}
                placeholder={t("Auto-generated if empty")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Room Number (Optional)
              </label>
              <input
                type="text"
                value={formState.room_number}
                onChange={(e) => setFormState({ ...formState, room_number: e.target.value })}
                placeholder={t("e.g. Lab 201")}
                className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
              />
            </div>
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("Description / Overview")}</label>
            <textarea
              rows={2}
              value={formState.description}
              onChange={(e) => setFormState({ ...formState, description: e.target.value })}
              placeholder={t("Brief overview for students...")}
              className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"
            />
          </div>
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={creating}
              className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {creating ? 'Creating Classroom...' : 'Create Classroom'}
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : filteredClassrooms.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-2xl">
            <FiInfo />
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {t("No Assigned Subject Classrooms")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            {t("Your assigned subject classrooms will appear here once an administrator assigns you to an academic subject and creates its classroom.")}</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredClassrooms.map((cr: any) => (
            <div
              key={cr.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs hover:shadow-md hover:border-primary/40 transition-all flex flex-col justify-between group"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {cr.subject_name && (
                    <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary-dark dark:text-primary-light text-[10px] font-bold">
                      {cr.subject_name} {cr.subject_code ? `(${cr.subject_code})` : ''}
                    </span>
                  )}
                  {cr.department_name && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                      {cr.department_name}
                    </span>
                  )}
                  {cr.semester_name && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                      {cr.semester_name}
                    </span>
                  )}
                  {cr.class_name && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                      {cr.class_name}
                    </span>
                  )}
                  {cr.section_name && (
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[10px] font-semibold">
                      {cr.section_name}
                    </span>
                  )}
                  {cr.session_name && (
                    <span className="px-2 py-0.5 rounded-md bg-secondary/10 text-secondary-dark dark:text-secondary-light text-[10px] font-semibold">
                      {cr.session_name}
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug group-hover:text-primary transition-colors">
                    {cr.name}
                  </h3>
                  {cr.room_number && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {t("Room")}{":"}{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{cr.room_number}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">{t("Topics")}</p>
                    <p className="text-xs font-bold text-primary dark:text-primary-light flex items-center justify-center gap-1 mt-0.5">
                      <FiList className="text-[10px]" /> {cr.topics_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">{t("Syllabus")}</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiFileText className="text-[10px] text-primary" /> {cr.syllabus_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">{t("Tasks")}</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiLayers className="text-[10px] text-secondary" /> {cr.assignments_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">{t("Lectures")}</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiVideo className="text-[10px] text-primary" /> {cr.lectures_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">{t("Notes")}</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiFolder className="text-[10px] text-secondary" /> {cr.notes_count || 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Link
                  href={tenantUrl(`/teacher/classrooms/${cr.id}`)}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
                >
                  <span>{t("Open Classroom Workstation")}</span>
                  <FiArrowRight className="text-xs group-hover:translate-x-0.5 transition-transform" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
