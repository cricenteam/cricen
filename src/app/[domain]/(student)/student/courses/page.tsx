'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import CourseCatalogClient from 'src/component/website/courses/CourseCatalogClient';
import useTranslation from 'next-translate/useTranslation';

export default function StudentCoursesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [tab, setTab] = useState<'enrolled' | 'catalog'>('enrolled');
  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<any[]>([]);

  useEffect(() => {
    const loadEnrolled = async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint('student/courses'));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load student courses.');
        setEnrollments(data.enrollments || []);
      } catch (err: any) {
        toast.error(err.message || 'Failed to load student courses.');
      } finally {
        setLoading(false);
      }
    };
    loadEnrolled();
  }, [getApiEndpoint]);

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold text-fg tracking-tight">{t("Student Courses")}</h1>
          <p className="text-xs text-fg-muted">
            {t("Access your enrolled courses or enroll in campus-exclusive & public programs.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('enrolled')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === 'enrolled'
                ? 'bg-primary text-light'
                : 'border border-border bg-surface text-fg hover:bg-surface-hover'
            }`}
          >
            My Enrolled ({enrollments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
              tab === 'catalog'
                ? 'bg-primary text-light'
                : 'border border-border bg-surface text-fg hover:bg-surface-hover'
            }`}
          >
            {t("Browse Courses")}</button>
          <Link
            href={tenantUrl('/student/course-chat')}
            className="magic-btn-secondary py-2 px-3.5 text-xs font-semibold"
          >
            {t("Discussions")}</Link>
        </div>
      </div>

      {tab === 'catalog' ? (
        <CourseCatalogClient scope="student" />
      ) : loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : enrollments.length === 0 ? (
        <div className="magic-card p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-fg">
            {t("You haven't enrolled in any courses yet.")}</p>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className="magic-btn-primary text-xs font-semibold cursor-pointer"
          >
            {t("Explore Student & Public Courses")}</button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enrollments.map((enr) => {
            const unlocked = ['active', 'completed'].includes(enr.status);
            return (
              <div
                key={enr.id}
                className="magic-card p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase">
                    <span className="font-mono text-fg-muted tabular-nums">{enr.enrollment_code}</span>
                    <span
                      className={unlocked ? 'magic-pill-primary text-[10px]' : 'magic-pill-secondary text-[10px]'}
                    >
                      {enr.status}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-fg">{enr.title}</h2>
                  {enr.subject_name && <p className="text-xs text-fg-muted">{enr.subject_name}</p>}
                  <div className="pt-1 space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="text-fg-muted">{t("Progress")}</span>
                      <span className="text-primary tabular-nums">{Number(enr.progress_percent || 0)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden">
                      <div
                        className="h-full bg-primary"
                        style={{ width: `${Math.min(100, Number(enr.progress_percent || 0))}%` }}
                      />
                    </div>
                  </div>
                </div>

                {unlocked ? (
                  <Link
                    href={tenantUrl(`/student/courses/${enr.course_id}`)}
                    className="magic-btn-primary w-full text-center text-xs font-semibold"
                  >
                    {t("Open Course")}{" →"}</Link>
                ) : enr.slug ? (
                  <Link
                    href={tenantUrl(`/courses/${enr.slug}`)}
                    className="block w-full py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                  >
                    {t("Complete Payment")}</Link>
                ) : (
                  <Link
                    href={tenantUrl('/student/course-payments')}
                    className="block w-full py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                  >
                    {t("View Invoice")}</Link>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
