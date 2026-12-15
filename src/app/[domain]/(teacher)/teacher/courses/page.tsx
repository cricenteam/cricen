'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherCoursesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<any[]>([]);

  useEffect(() => {
    const load = async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint('teacher/courses'));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load assigned courses');
        setCourses(data.courses || []);
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [getApiEndpoint]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Assigned Courses")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Manage lesson contents, upload videos and study files, and engage learners in course chat.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href={tenantUrl('/teacher/live-classes')}
            className="px-3.5 py-2 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
          >
            {t("Zoom Live Classes")}</Link>
          <Link
            href={tenantUrl('/teacher/course-contents')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {t("Content Studio")}</Link>
          <Link
            href={tenantUrl('/teacher/course-chat')}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
          >
            {t("Discussions")}{" →"}</Link>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : courses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
          {t("You have not been assigned to any courses yet. Contact campus staff to assign you as an instructor.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div
              key={c.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase">
                  <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {c.audience}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded ${
                      c.is_published
                        ? 'bg-primary/15 text-primary dark:text-primary-light'
                        : 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                    }`}
                  >
                    {c.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h2 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h2>
                {c.subject_name && <p className="text-xs text-slate-500">{t("Subject")}{":"}{' '}{c.subject_name}</p>}
                <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-slate-600 dark:text-slate-300">
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">{t("Lessons")}{":"}{' '}<strong>{c.contents_count || 0}</strong></div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">{t("Videos")}{":"}{' '}<strong>{c.videos_count || 0}</strong></div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">{t("Files")}{":"}{' '}<strong>{c.files_count || 0}</strong></div>
                  <div className="p-2 rounded bg-slate-50 dark:bg-slate-950">{t("Learners")}{":"}{' '}<strong>{c.active_enrollments || 0}</strong></div>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <Link
                  href={tenantUrl(`/teacher/courses/${c.id}`)}
                  className="flex-1 py-2 text-center rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
                >
                  {t("Manage Contents")}{" →"}</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
