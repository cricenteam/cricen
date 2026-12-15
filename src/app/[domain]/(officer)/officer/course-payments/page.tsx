'use client';

import React, { useEffect, useState, useContext, useMemo } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerCoursePaymentsPage() {
  const { t } = useTranslation('common');
  const pathname = usePathname();
  const basePanel = pathname?.includes('/officer') ? '/officer' : '/staff-panel';
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [courses, setCourses] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [courseFilter, setCourseFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [confirmCollectId, setConfirmCollectId] = useState<number | null>(null);
  const [busyPaymentId, setBusyPaymentId] = useState<number | null>(null);
  const [busyEnrollmentId, setBusyEnrollmentId] = useState<number | null>(null);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/courses'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load course payments');
      setCourses(data.courses || []);
      setEnrollments(data.enrollments || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [getApiEndpoint]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return enrollments.filter((e) => {
      if (courseFilter && String(e.course_id) !== courseFilter) return false;
      const payStat = e.invoice_status || e.payment_status;
      if (statusFilter !== 'all' && payStat !== statusFilter) return false;
      if (!q) return true;
      return (
        String(e.enrollment_code || '').toLowerCase().includes(q) ||
        String(e.invoice_no || '').toLowerCase().includes(q) ||
        String(e.learner_name || '').toLowerCase().includes(q) ||
        String(e.learner_email || '').toLowerCase().includes(q) ||
        String(e.course_title || '').toLowerCase().includes(q)
      );
    });
  }, [enrollments, courseFilter, statusFilter, search]);

  const stats = useMemo(() => {
    let paidCount = 0;
    let pendingCount = 0;
    const totalsByCurrency: Record<string, number> = {};
    for (const e of filtered) {
      const payStat = e.invoice_status || e.payment_status;
      if (payStat === 'paid' || payStat === 'free') {
        paidCount += 1;
        const curr = String(e.currency_code || 'BDT').toUpperCase();
        totalsByCurrency[curr] = (totalsByCurrency[curr] || 0) + Number(e.paid_amount ?? e.net_amount ?? 0);
      } else {
        pendingCount += 1;
      }
    }
    const collectedSummary = Object.entries(totalsByCurrency)
      .map(([curr, amt]) => `${curr} ${amt.toFixed(2)}`)
      .join(' â€¢ ');
    return { paidCount, pendingCount, collectedSummary: collectedSummary || '0.00' };
  }, [filtered]);

  const handleCollectPayment = async (coursePaymentId: number) => {
    if (busyPaymentId !== null) return;
    setBusyPaymentId(coursePaymentId);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'collect_payment',
          course_payment_id: coursePaymentId,
          payment_method: 'cash_desk',
          notes: 'Collected by campus staff desk',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to settle fee');
      toast.success('Fee settled and enrollment activated!');
      setConfirmCollectId(null);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyPaymentId(null);
    }
  };

  const handleEnrollmentStatus = async (enrollmentId: number, status: string) => {
    if (busyEnrollmentId !== null) return;
    setBusyEnrollmentId(enrollmentId);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/courses'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'update_enrollment_status', enrollment_id: enrollmentId, status }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Update failed');
      toast.success(`Enrollment marked ${status}.`);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyEnrollmentId(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Course Enrollments & Payments")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Collect course invoices, verify student & public learner enrollments, and control access status.")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href={tenantUrl(`${basePanel}/course-transactions`)}
            className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold"
          >
            {t("Transactions â†’")}</Link>
          <Link
            href={tenantUrl(`${basePanel}/fees-courses`)}
            className="px-3.5 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
          >
            {t("Course Fee Adjust")}</Link>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Paid / Free Active")}</p>
          <p className="text-xl font-bold text-primary mt-1">{stats.paidCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Unpaid / Pending")}</p>
          <p className="text-xl font-bold text-secondary mt-1">{stats.pendingCount}</p>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <p className="text-[11px] uppercase font-semibold text-slate-400">{t("Filtered Settled Volume")}</p>
          <p className="text-xl font-bold text-slate-900 dark:text-white mt-1">
            {stats.collectedSummary}
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t("Search invoice, enrollment ID, learner, email...")}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
        />
        <select
          value={courseFilter}
          onChange={(e) => setCourseFilter(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
        >
          <option value="">{t("All Courses")}</option>
          {courses.map((c) => (
            <option key={c.id} value={c.id}>
              {c.title}
            </option>
          ))}
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-slate-900 dark:text-white"
        >
          <option value="all">{t("All Payment Statuses")}</option>
          <option value="paid">{t("Paid")}</option>
          <option value="unpaid">{t("Unpaid")}</option>
          <option value="free">{t("Free")}</option>
        </select>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center">
            <div className="loader loader-md" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center text-xs text-slate-500">{t("No course payment records match filters.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Enrollment / Invoice")}</th>
                <th className="py-2 pr-3">{t("Learner / Student")}</th>
                <th className="py-2 pr-3">{t("Course")}</th>
                <th className="py-2 pr-3">{t("Net Fee")}</th>
                <th className="py-2 pr-3">{t("Payment")}</th>
                <th className="py-2 pr-3">{t("Status")}</th>
                <th className="py-2">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((e) => (
                <tr key={e.id}>
                  <td className="py-2.5 pr-3">
                    <p className="font-mono font-bold">{e.enrollment_code}</p>
                    <p className="text-[11px] font-mono text-slate-500">{e.invoice_no || 'â€”'}</p>
                  </td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{e.learner_name}</p>
                    <p className="text-[11px] text-slate-500">
                      {e.learner_email} {e.student_code ? `â€¢ Student (${e.student_code})` : 'â€¢ Learner'}
                    </p>
                  </td>
                  <td className="py-2.5 pr-3 font-medium">{e.course_title}</td>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">
                      {e.currency_code} {Number(e.net_amount ?? e.course_price ?? 0).toFixed(2)}
                    </p>
                    {e.discount_code && (
                      <p className="text-[10px] text-primary">{t("Promo")}{":"}{' '}{e.discount_code}</p>
                    )}
                  </td>
                  <td className="py-2.5 pr-3 capitalize">{e.invoice_status || e.payment_status}</td>
                  <td className="py-2.5 pr-3 capitalize">{e.status}</td>
                  <td className="py-2.5 flex flex-wrap gap-2">
                    {e.course_payment_id && e.invoice_status !== 'paid' && (
                      confirmCollectId === e.course_payment_id ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={busyPaymentId === e.course_payment_id}
                            onClick={() => handleCollectPayment(e.course_payment_id)}
                            className="px-2 py-1 min-w-[78px] flex items-center justify-center rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                          >
                            {busyPaymentId === e.course_payment_id ? (
                              <div className="loader loader-sm loader-white" />
                            ) : (
                              'Confirm Cash'
                            )}
                          </button>
                          <button
                            type="button"
                            disabled={busyPaymentId === e.course_payment_id}
                            onClick={() => setConfirmCollectId(null)}
                            className="px-1.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-[11px] cursor-pointer"
                          >
                            âœ•
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={busyPaymentId !== null}
                          onClick={() => setConfirmCollectId(e.course_payment_id)}
                          className="px-2.5 py-1 rounded bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-[11px] font-semibold cursor-pointer"
                        >
                          {t("Collect Fee")}</button>
                      )
                    )}
                    {e.status !== 'suspended' ? (
                      <button
                        type="button"
                        disabled={busyEnrollmentId === e.id}
                        onClick={() => handleEnrollmentStatus(e.id, 'suspended')}
                        className="text-secondary hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {t("Suspend")}</button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyEnrollmentId === e.id}
                        onClick={() => handleEnrollmentStatus(e.id, 'active')}
                        className="text-primary hover:underline cursor-pointer disabled:opacity-50"
                      >
                        {t("Activate")}</button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

