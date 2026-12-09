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
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function TeacherClassroomsPage() {
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/classrooms'));
      const data = await res.json();
      if (data.success) {
        setClassrooms(data.classrooms || []);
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

  const filteredClassrooms = classrooms.filter((cr) => {
    if (!search.trim()) return true;
    const q = search.trim().toLowerCase();
    return (
      String(cr.name || '').toLowerCase().includes(q) ||
      String(cr.subject_name || '').toLowerCase().includes(q) ||
      String(cr.subject_code || '').toLowerCase().includes(q) ||
      String(cr.class_name || '').toLowerCase().includes(q) ||
      String(cr.department_name || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6 pb-16">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 sm:p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-primary/10 text-primary dark:text-primary-light text-[11px] font-bold mb-2">
            <FiBookOpen className="text-xs" /> Teacher Workstations
          </span>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Academic Subject Classrooms
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Publish structured topics, content, links, syllabus, assignments, lectures, and notes for subjects assigned to you.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter subject or classroom..."
            className="w-full pl-8 pr-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
          />
        </div>
      </div>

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
            No Assigned Subject Classrooms
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md">
            Your assigned subject classrooms will appear here once an administrator assigns you to an academic subject and creates its classroom.
          </p>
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
                      Room: <span className="font-semibold text-slate-700 dark:text-slate-300">{cr.room_number}</span>
                    </p>
                  )}
                </div>

                <div className="grid grid-cols-5 gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">Topics</p>
                    <p className="text-xs font-bold text-primary dark:text-primary-light flex items-center justify-center gap-1 mt-0.5">
                      <FiList className="text-[10px]" /> {cr.topics_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">Syllabus</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiFileText className="text-[10px] text-primary" /> {cr.syllabus_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">Tasks</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiLayers className="text-[10px] text-secondary" /> {cr.assignments_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">Lectures</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiVideo className="text-[10px] text-primary" /> {cr.lectures_count || 0}
                    </p>
                  </div>
                  <div className="text-center p-1.5 bg-slate-50 dark:bg-slate-800/40 rounded-lg">
                    <p className="text-[9px] text-slate-400 font-semibold">Notes</p>
                    <p className="text-xs font-bold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1 mt-0.5">
                      <FiFolder className="text-[10px] text-secondary" /> {cr.notes_count || 0}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 dark:border-slate-800">
                <Link
                  href={`/teacher/classrooms/${cr.id}`}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-all cursor-pointer shadow-xs"
                >
                  <span>Open Classroom Workstation</span>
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
