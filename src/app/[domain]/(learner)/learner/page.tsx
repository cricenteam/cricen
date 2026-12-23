'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import DashboardCalendar from 'src/component/website/dashboard/DashboardCalendar';
import useTranslation from 'next-translate/useTranslation';
import { learnerFetch } from './api';

export default function LearnerDashboardPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [calendarEvents, setCalendarEvents] = useState<any[]>([]);

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true);
        const res = await learnerFetch(getApiEndpoint, 'learner/courses');
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load enrolled courses');
        setEnrollments(data.enrollments || []);
        setPayments(data.payments || []);
        setLiveClasses(data.live_classes || []);
        setCalendarEvents(data.calendarEvents || []);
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-fg">{t("My Enrolled Courses")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Resume your lessons, download materials, and chat with instructors.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={tenantUrl('/learner/course-chat')}
            className="magic-btn-secondary text-xs"
          >
            {t("Discussions")}</Link>
          <Link
            href={tenantUrl('/courses')}
            className="magic-btn-primary text-xs"
          >
            {t("Browse More Courses")}</Link>
        </div>
      </div>

      {liveClasses.length > 0 && (
        <div className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center gap-2">
            <span className="magic-pill-primary tabular-nums">
              Live &amp; Scheduled Zoom Classes ({liveClasses.length})
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveClasses.map((lc: any) => (
              <div key={lc.id} className="p-3 rounded-lg border border-border bg-surface-muted flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <p className="text-xs font-bold text-fg truncate">{lc.title}</p>
                  <p className="text-[11px] text-fg-muted truncate">{lc.course_title}</p>
                  <p className="text-[10px] font-mono text-fg-subtle tabular-nums">
                    {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} • {lc.duration_minutes || 45}m
                  </p>
                </div>
                {/^https?:\/\//i.test(String(lc.join_url || '')) && (
                  <a
                    href={lc.join_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold shrink-0 transition-colors"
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
        <div className="magic-card p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-fg">{t("You are not enrolled in any courses yet.")}</p>
          <Link
            href={tenantUrl('/courses')}
            className="magic-btn-primary text-xs"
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
                className="magic-card overflow-hidden flex flex-col justify-between"
              >
                <div>
                  {enr.thumbnail_url ? (
                    <img src={enr.thumbnail_url} alt={enr.title} className="w-full h-36 object-cover border-b border-border" />
                  ) : (
                    <div className="w-full h-32 magic-grid-bg bg-surface-muted border-b border-border flex items-center justify-center text-fg font-bold text-sm px-4 text-center">
                      {enr.title}
                    </div>
                  )}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase">
                      <span className="font-mono text-fg-muted tabular-nums">{enr.enrollment_code}</span>
                      <span
                        className={
                          unlocked
                            ? 'magic-pill-secondary uppercase text-[10px]'
                            : 'magic-pill-primary uppercase text-[10px]'
                        }
                      >
                        {enr.status}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold tracking-tight text-fg line-clamp-2">{enr.title}</h2>
                    {enr.primary_teacher_name && (
                      <p className="text-xs text-fg-muted">
                        {t("Instructor")}{":"}{' '}{enr.primary_teacher_name}
                      </p>
                    )}
                    <div className="pt-1 space-y-1">
                      <div className="flex justify-between text-[11px] font-semibold">
                        <span className="text-fg-muted">{t("Progress")}</span>
                        <span className="text-primary tabular-nums">{Number(enr.progress_percent || 0)}%</span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-surface-muted overflow-hidden border border-border">
                        <div
                          className="h-full bg-primary transition-all"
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
                      className="magic-btn-primary w-full text-xs"
                    >
                      {t("Open Classroom")}{" →"}</Link>
                  ) : enr.slug ? (
                    <Link
                      href={tenantUrl(`/courses/${enr.slug}`)}
                      className="w-full py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                    >
                      {t("Complete Payment")}</Link>
                  ) : (
                    <Link
                      href={tenantUrl('/learner/payments')}
                      className="w-full py-2 text-center rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                    >
                      {t("View Invoice")}</Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <DashboardCalendar
        title={t("Course & Live Class Calendar")}
        subtitle={t("Scheduled Zoom live periods and learning sessions for enrolled courses")}
        events={calendarEvents}
      />

      {payments.length > 0 && (
        <div className="magic-card p-5 space-y-3">
          <h2 className="text-sm font-bold tracking-tight text-fg">{t("Payment Receipts & Invoices")}</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-fg-muted">
                  <th className="py-2 pr-3 font-semibold">{t("Invoice")}</th>
                  <th className="py-2 pr-3 font-semibold">{t("Course")}</th>
                  <th className="py-2 pr-3 font-semibold">{t("Amount")}</th>
                  <th className="py-2 pr-3 font-semibold">{t("Status")}</th>
                  <th className="py-2 font-semibold">{t("Method")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover/50 transition-colors">
                    <td className="py-2.5 pr-3 font-mono tabular-nums text-fg">{p.invoice_no}</td>
                    <td className="py-2.5 pr-3 font-medium text-fg">{p.course_title}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-fg">
                      {p.currency_code} {Number(p.net_amount || 0).toFixed(2)}
                    </td>
                    <td className="py-2.5 pr-3 capitalize text-fg-muted">{p.payment_status}</td>
                    <td className="py-2.5 text-fg-muted">{p.payment_method || '—'}</td>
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
