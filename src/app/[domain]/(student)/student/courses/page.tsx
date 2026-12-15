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
        const res = await fetch(getApiEndpoint('learner/courses'));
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Student Courses")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Access your enrolled courses or enroll in campus-exclusive & public programs.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTab('enrolled')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'enrolled'
                ? 'bg-primary text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
            }`}
          >
            My Enrolled ({enrollments.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
              tab === 'catalog'
                ? 'bg-primary text-white'
                : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200'
            }`}
          >
            {t("Browse Courses")}</button>
          <Link
            href={tenantUrl('/student/course-chat')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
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
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            {t("You haven't enrolled in any courses yet.")}</p>
          <button
            type="button"
            onClick={() => setTab('catalog')}
            className="px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold cursor-pointer"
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
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3"
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[10px] font-semibold uppercase">
                    <span className="font-mono text-slate-500">{enr.enrollment_code}</span>
                    <span
                      className={`px-2 py-0.5 rounded ${
                        unlocked
                          ? 'bg-primary/15 text-primary dark:text-primary-light'
                          : 'bg-secondary/15 text-secondary-dark dark:text-secondary-light'
                      }`}
                    >
                      {enr.status}
                    </span>
                  </div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">{enr.title}</h2>
                  {enr.subject_name && <p className="text-xs text-slate-500">{enr.subject_name}</p>}
                  <div className="pt-1 space-y-1">
                    <div className="flex justify-between text-[11px] font-semibold">
                      <span className="text-slate-500">{t("Progress")}</span>
                      <span className="text-primary">{Number(enr.progress_percent || 0)}%</span>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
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
                    className="block w-full py-2 text-center rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
                  >
                    {t("Open Course")}{" →"}</Link>
                ) : enr.slug ? (
                  <Link
                    href={tenantUrl(`/courses/${enr.slug}`)}
                    className="block w-full py-2 text-center rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
                  >
                    {t("Complete Payment")}</Link>
                ) : (
                  <Link
                    href={tenantUrl('/student/course-payments')}
                    className="block w-full py-2 text-center rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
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
