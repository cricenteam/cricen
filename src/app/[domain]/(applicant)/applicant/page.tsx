'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { applicantFetch } from './api';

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
          applicantFetch(getApiEndpoint, 'applicant/apply'),
          applicantFetch(getApiEndpoint, 'applicant/results'),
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
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-fg-muted">
        <div className="loader loader-sm" />
        <p className="text-xs">{t("Loading your admission portal...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-fg">{t("Applicant Overview & Results")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Track submitted applications, payment clearance, admit cards, published merit results, and student enrollment status.")}</p>
        </div>
        <Link
          href={tenantUrl('/applicant/circulars')}
          className="magic-btn-primary text-xs text-center"
        >
          {t("Browse Open Circulars")}</Link>
      </div>

      {error && (
        <div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 magic-card space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{t("Total Applications")}</div>
          <div className="text-2xl font-bold tracking-tight text-fg tabular-nums">{applications.length}</div>
        </div>
        <div className="p-4 magic-card space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{t("Published Selections")}</div>
          <div className="text-2xl font-bold tracking-tight text-primary tabular-nums">{results.length}</div>
        </div>
        <div className="p-4 magic-card space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted">{t("Enrolled Records")}</div>
          <div className="text-2xl font-bold tracking-tight text-fg tabular-nums">
            {applications.filter((a) => Boolean(a.enrolled_student_id)).length}
          </div>
        </div>
      </div>

      <div className="magic-card p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-border pb-3">
          <h2 className="text-sm font-bold tracking-tight text-fg">{t("My Admission Applications")}</h2>
          <Link href={tenantUrl('/applicant/payments')} className="text-xs font-semibold text-primary hover:underline">
            {t("View Fee Invoices")}{" →"}</Link>
        </div>

        {applications.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <p className="text-xs text-fg-muted">{t("You have not applied to any admission circular yet.")}</p>
            <Link href={tenantUrl('/applicant/circulars')} className="magic-btn-primary text-xs">
              {t("Apply Now")}</Link>
          </div>
        ) : (
          <div className="space-y-3">
            {applications.map((app) => {
              const appFeeRequired = Number(app.configured_application_fee || app.invoice_amount || 0) > 0;
              const appFeePaid = ['paid', 'completed'].includes(String(app.payment_status || '').toLowerCase());
              const hasStudentAdmissionFeeGate = Boolean(app.enrolled_student_id && app.admission_fee_required && !app.admission_fee_paid);
              return (
                <div key={app.id} className="p-4 rounded-lg border border-border bg-surface-muted space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono text-xs font-bold text-primary tabular-nums">#{app.application_no}</span>
                        <span className="text-sm font-bold tracking-tight text-fg">{app.circular_title}</span>
                      </div>
                      <p className="text-[11px] text-fg-muted mt-0.5">
                        {[app.department_name, app.class_name, app.session_name, app.semester_name].filter(Boolean).join(' • ')}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="magic-pill-primary text-[10px] font-bold uppercase">
                        {app.status}
                      </span>
                      {appFeeRequired && (
                        <span className={`text-[10px] font-bold uppercase ${appFeePaid ? 'magic-pill-secondary' : 'magic-pill text-fg'}`}>
                          {t("Form Fee")}{":"}{' '}{appFeePaid ? 'Paid' : 'Pending'}
                        </span>
                      )}
                    </div>
                  </div>

                  {app.enrolled_student_id && (
                    <div className={`p-3 rounded-lg border text-xs space-y-1.5 ${hasStudentAdmissionFeeGate ? 'border-secondary-border bg-secondary-soft' : 'border-primary-border bg-primary-soft'}`}>
                      <div className="font-semibold text-fg">
                        {t("Admitted Student Record Created &mdash; Registration No")}{":"}{' '}
                        <span className="font-mono text-primary tabular-nums">{app.registration_no}</span>
                      </div>
                      {hasStudentAdmissionFeeGate ? (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-secondary">
                          <span>
                            {t("Admission Fee Required")}{":"}{' '}<strong className="tabular-nums">{app.configured_fee_currency || 'BDT'} {app.admission_fee_amount}</strong>{' '}
                            {"("}{t("Invoice")}{":"}{' '}<span className="font-mono tabular-nums">{app.admission_fee_invoice_no}</span>). Settle this fee to unlock Student Portal setup.
                          </span>
                          <Link href={tenantUrl('/applicant/payments')} className="px-3 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light font-semibold text-center shrink-0 transition-colors">
                            {t("Pay Admission Fee")}</Link>
                        </div>
                      ) : (
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-fg-muted">
                          <span>{t("Your student portal account is ready for activation.")}</span>
                          <Link href={tenantUrl(`/auth/student/setup?email=${encodeURIComponent(app.email || '')}`)} className="magic-btn-primary text-xs text-center shrink-0">
                            {t("Complete Student Setup")}{" →"}</Link>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {appFeeRequired && !appFeePaid && (
                      <Link href={tenantUrl('/applicant/payments')} className="magic-btn-primary py-1 px-3 text-[11px]">
                        {t("Pay Application Fee")}</Link>
                    )}
                    <Link href={tenantUrl('/applicant/admit-cards')} className="magic-btn-secondary py-1 px-3 text-xs">
                      {t("Admit Card")}</Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {results.length > 0 && (
        <div className="magic-card p-5 space-y-4">
          <h2 className="text-sm font-bold tracking-tight text-fg border-b border-border pb-3">
            {t("Published Admission Results")}</h2>
          <div className="space-y-3">
            {results.map((r) => (
              <div key={r.id} className="p-4 rounded-lg border border-primary-border bg-primary-soft space-y-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold tracking-tight text-fg">{r.circular_title}</div>
                    <div className="text-xs text-fg-muted tabular-nums">
                      {t("Application #")}{r.application_no} {t("&bull; Roll")}{":"}{' '}{r.roll_no} {t("&bull; Merit Position: #")}{r.merit_position || '—'} {t("&bull; Score")}{":"}{' '}{r.score}
                    </div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-primary text-light self-start">
                    {r.selection_status}
                  </span>
                </div>
                {Array.isArray(r.subject_marks) && r.subject_marks.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                    {r.subject_marks.map((m: any, i: number) => (
                      <div key={i} className="p-2.5 rounded-md bg-surface border border-border text-xs">
                        <div className="text-fg-muted text-[11px]">{m.subject_title}</div>
                        <div className="font-mono font-bold text-fg tabular-nums">{m.marks_obtained} / {m.max_marks}</div>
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
