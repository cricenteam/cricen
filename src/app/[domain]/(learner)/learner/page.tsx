'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function LearnerDashboardPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const res = await fetch(getApiEndpoint('learner/courses'));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load enrolled courses');
        setEnrollments(data.enrollments || []);
        setPayments(data.payments || []);
        setLiveClasses(data.live_classes || []);
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, [getApiEndpoint]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("My Enrolled Courses")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Resume your lessons, download materials, and chat with instructors.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={tenantUrl('/learner/course-chat')}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            {t("Discussions")}</Link>
          <Link
            href={tenantUrl('/courses')}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
          >
            {t("Browse More Courses")}</Link>
        </div>
      </div>

      {liveClasses.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 space-y-3">
          <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
            Live &amp; Scheduled Zoom Classes ({liveClasses.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveClasses.map((lc: any) => (
              <div key={lc.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{lc.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">{lc.course_title}</p>
                  <p className="text-[10px] font-mono text-slate-400">
                    {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} • {lc.duration_minutes || 45}m
                  </p>
                </div>
                {/^https?:\/\//i.test(String(lc.join_url || '')) && (
                  <a
                    href={lc.join_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold shrink-0"
                  >
                    {t("Join Zoom")}</a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : enrollments.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-slate-800 dark:text-slate-200">{t("You are not enrolled in any courses yet.")}</p>
          <Link
            href={tenantUrl('/courses')}
            className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
          >
            {t("Explore Course Catalog")}</Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {enrollments.map((enr) => {
            const unlocked = ['active', 'completed'].includes(enr.status);
            return (
              <div
                key={enr.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {enr.thumbnail_url ? (
                    <img src={enr.thumbnail_url} alt={enr.title} className="w-full h-36 object-cover" />
                  ) : (
                    <div className="w-full h-32 bg-gradient-to-br from-slate-800 to-slate-950 flex items-center justify-center text-white font-bold text-sm px-4 text-center">
                      {enr.title}
                    </div>
                  )}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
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
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white line-clamp-2">{enr.title}</h2>
                    {enr.primary_teacher_name && (
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {t("Instructor")}{":"}{' '}{enr.primary_teacher_name}
                      </p>
                    )}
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
                </div>

                <div className="px-4 pb-4 pt-2 flex items-center justify-between gap-2">
                  {unlocked ? (
                    <Link
                      href={tenantUrl(`/learner/courses/${enr.course_id}`)}
                      className="w-full py-2 text-center rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold"
                    >
                      {t("Open Classroom")}{" →"}</Link>
                  ) : enr.slug ? (
                    <Link
                      href={tenantUrl(`/courses/${enr.slug}`)}
                      className="w-full py-2 text-center rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
                    >
                      {t("Complete Payment")}</Link>
                  ) : (
                    <Link
                      href={tenantUrl('/learner/payments')}
                      className="w-full py-2 text-center rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
                    >
                      {t("View Invoice")}</Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {payments.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Payment Receipts & Invoices")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3">{t("Invoice")}</th>
                  <th className="py-2 pr-3">{t("Course")}</th>
                  <th className="py-2 pr-3">{t("Amount")}</th>
                  <th className="py-2 pr-3">{t("Status")}</th>
                  <th className="py-2">{t("Method")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {payments.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2 pr-3 font-mono">{p.invoice_no}</td>
                    <td className="py-2 pr-3 font-medium">{p.course_title}</td>
                    <td className="py-2 pr-3">
                      {p.currency_code} {Number(p.net_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2 pr-3 capitalize">{p.payment_status}</td>
                    <td className="py-2">{p.payment_method || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
