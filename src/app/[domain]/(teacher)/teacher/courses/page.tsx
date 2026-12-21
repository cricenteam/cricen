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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">{t("Assigned Courses")}</h1>
          <p className="text-xs text-fg-muted">
            {t("Manage lesson contents, upload videos and study files, and engage learners in course chat.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2 self-start">
          <Link
            href={tenantUrl('/teacher/live-classes')}
            className="magic-btn-secondary text-xs text-secondary border-secondary-border"
          >
            {t("Zoom Live Classes")}</Link>
          <Link
            href={tenantUrl('/teacher/course-contents')}
            className="magic-btn-secondary text-xs"
          >
            {t("Content Studio")}</Link>
          <Link
            href={tenantUrl('/teacher/course-chat')}
            className="magic-btn-primary text-xs"
          >
            {t("Discussions")}{" →"}</Link>
        </div>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : courses.length === 0 ? (
        <div className="magic-card p-8 text-center text-xs text-fg-muted">
          {t("You have not been assigned to any courses yet. Contact campus admin to assign you as an instructor.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {courses.map((c) => (
            <div
              key={c.id}
              className="magic-card p-4 flex flex-col justify-between space-y-3"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
                  <span className="magic-pill">
                    {c.audience}
                  </span>
                  <span
                    className={
                      c.is_published
                        ? 'magic-pill-primary'
                        : 'magic-pill-secondary'
                    }
                  >
                    {c.is_published ? 'Published' : 'Draft'}
                  </span>
                </div>
                <h2 className="text-base font-semibold tracking-tight text-fg">{c.title}</h2>
                {c.subject_name && <p className="text-xs text-fg-muted">{t("Subject")}{":"}{' '}{c.subject_name}</p>}
                <div className="grid grid-cols-2 gap-2 pt-2 text-[11px] text-fg-muted tabular-nums">
                  <div className="p-2 rounded-lg bg-bg-subtle border border-border">{t("Lessons")}{":"}{' '}<strong className="text-fg">{c.contents_count || 0}</strong></div>
                  <div className="p-2 rounded-lg bg-bg-subtle border border-border">{t("Videos")}{":"}{' '}<strong className="text-fg">{c.videos_count || 0}</strong></div>
                  <div className="p-2 rounded-lg bg-bg-subtle border border-border">{t("Files")}{":"}{' '}<strong className="text-fg">{c.files_count || 0}</strong></div>
                  <div className="p-2 rounded-lg bg-bg-subtle border border-border">{t("Learners")}{":"}{' '}<strong className="text-fg">{c.active_enrollments || 0}</strong></div>
                </div>
              </div>

              <div className="flex gap-2 pt-2 border-t border-border">
                <Link
                  href={tenantUrl(`/teacher/courses/${c.id}`)}
                  className="magic-btn-primary flex-1 text-center text-xs"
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
