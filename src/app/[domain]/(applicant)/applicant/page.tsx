'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantOverviewPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [applications, setApplications] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        setLoading(true);
        const [appRes, resRes] = await Promise.all([
          fetch(getApiEndpoint('applicant/apply')),
          fetch(getApiEndpoint('applicant/results')),
        ]);
        const appJson = await appRes.json().catch(() => ({}));
        const resJson = await resRes.json().catch(() => ({}));
        if (cancelled) return;
        if (!appRes.ok) throw new Error(appJson.error || 'Failed to load applications.');
        setApplications(appJson.applications || []);
        setResults(resJson.results || []);
      } catch (err: any) {
        if (!cancelled) setError(err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [getApiEndpoint]);

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="loader loader-sm" />
        <p className="text-xs">{t("Loading your admission portal...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Applicant Overview & Results")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Track submitted applications, payment clearance, admit cards, published merit results, and student enrollment status.")}</p>
        </div>
        <Link
          href={tenantUrl('/applicant/circulars')}
          className="px-4 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold text-center"
        >
          {t("Browse Open Circulars")}</Link>
      </div>

      {error && (
        <div className="p-3 rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-semibold uppercase text-slate-500">{t("Total Applications")}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">{applications.length}</div>
        </div>
        <div className="p-4 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-semibold uppercase text-slate-500">{t("Published Selections")}</div>
          <div className="text-2xl font-bold text-primary">{results.length}</div>
        </div>
        <div className="p-4 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
          <div className="text-[11px] font-semibold uppercase text-slate-500">{t("Enrolled Records")}</div>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {applications.filter((a) => Boolean(a.enrolled_student_id)).length}
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("My Admission Applications")}</h2>
          <Link href={tenantUrl('/applicant/payments')} className="text-xs font-semibold text-primary hover:underline">
            {t("View Fee Invoices")}{" →"}</Link>
        </div>

        {applications.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-xs text-slate-500 dark:text-slate-400">{t("You have not applied to any admission circular yet.")}</p>
            <Link href={tenantUrl('/applicant/circulars')} className="inline-block px-4 py-2 rounded bg-primary text-white text-xs font-semibold">
              {t("Apply Now")}</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const appFeeRequired = Number(app.configured_application_fee || app.invoice_amount || 0) > 0;
              const appFeePaid = ['paid', 'completed'].includes(String(app.payment_status || '').toLowerCase());
              const hasStudentAdmissionFeeGate = Boolean(app.enrolled_student_id && app.admission_fee_required && !app.admission_fee_paid);
              return (
                <div key={app.id} className="p-4 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/50 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-primary">#{app.application_no}</span>
                        <span className="text-sm font-bold text-slate-900 dark:text-white">{app.circular_title}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                        {[app.department_name, app.class_name, app.session_name, app.semester_name].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary border border-primary/20">
                        {app.status}
                      </span>
                      {appFeeRequired && (
                        <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase ${appFeePaid ? 'bg-primary/10 text-primary' : 'bg-secondary/10 text-secondary'}`}>
                          {t("Form Fee")}{":"}{' '}{appFeePaid ? 'Paid' : 'Pending'}
                        </span>
                      )}
                    </div>
                  </div>

                  {app.enrolled_student_id && (
                    <div className={`p-3 rounded border text-xs space-y-1.5 ${hasStudentAdmissionFeeGate ? 'border-secondary/30 bg-secondary/10' : 'border-primary/30 bg-primary/10'}`}>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {t("Admitted Student Record Created &mdash; Registration No")}{":"}{' '}
                        <span className="font-mono text-primary">{app.registration_no}</span>
                      </div>
                      {hasStudentAdmissionFeeGate ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-secondary">
                          <span>
                            {t("Admission Fee Required")}{":"}{' '}<strong>{app.configured_fee_currency || 'BDT'} {app.admission_fee_amount}</strong>{' '}
                            {"("}{t("Invoice")}{":"}{' '}<span className="font-mono">{app.admission_fee_invoice_no}</span>). Settle this fee to unlock Student Portal setup.
                          </span>
                          <Link href={tenantUrl('/applicant/payments')} className="px-3 py-1.5 rounded bg-secondary text-white font-semibold text-center shrink-0">
                            {t("Pay Admission Fee")}</Link>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-slate-700 dark:text-slate-300">
                          <span>{t("Your student portal account is ready for activation.")}</span>
                          <Link href={tenantUrl(`/auth/student/setup?email=${encodeURIComponent(app.email || '')}`)} className="px-3 py-1.5 rounded bg-primary text-white font-semibold text-center shrink-0">
                            {t("Complete Student Setup")}{" →"}</Link>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {appFeeRequired && !appFeePaid && (
                      <Link href={tenantUrl('/applicant/payments')} className="px-3 py-1 rounded bg-primary text-white text-[11px] font-semibold">
                        {t("Pay Application Fee")}</Link>
                    )}
                    <Link href={tenantUrl('/applicant/admit-cards')} className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300">
                      {t("Admit Card")}</Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-800 pb-3">
            {t("Published Admission Results")}</h2>
          <div className="space-y-3">
            {results.map((r) => (
              <div key={r.id} className="p-4 rounded border border-primary/25 bg-primary/5 space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-slate-900 dark:text-white">{r.circular_title}</div>
                    <div className="text-xs text-slate-600 dark:text-slate-400">
                      {t("Application #")}{r.application_no} {t("&bull; Roll")}{":"}{' '}{r.roll_no} {t("&bull; Merit Position: #")}{r.merit_position || '—'} {t("&bull; Score")}{":"}{' '}{r.score}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded text-[10px] font-bold uppercase bg-primary text-white self-start">
                    {r.selection_status}
                  </span>
                </div>
                {Array.isArray(r.subject_marks) && r.subject_marks.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    {r.subject_marks.map((m: any, i: number) => (
                      <div key={i} className="p-2 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs">
                        <div className="text-slate-500 text-[11px]">{m.subject_title}</div>
                        <div className="font-mono font-bold text-slate-900 dark:text-white">{m.marks_obtained} / {m.max_marks}</div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
