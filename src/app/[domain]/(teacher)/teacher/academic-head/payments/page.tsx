'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadPaymentsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [data, setData] = useState<any>({});
  const [activeBucket, setActiveBucket] = useState<'education' | 'exam' | 'invoices' | 'admission' | 'other'>('education');

  useEffect(() => {
    let active = true;
    teacherFetch(getApiEndpoint, 'teacher/academic-head/payments')
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json?.success) {
          setScope(json.scope);
          setData(json);
        } else {
          setError(json?.error || 'Failed to load fee payments.');
        }
      })
      .catch(() => {
        if (active) setError('Network error loading fee payments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getApiEndpoint]);

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading fee payments...')} />;

  const buckets = [
    { key: 'education' as const, label: 'Education Fees', rows: data.educationPayments || [] },
    { key: 'exam' as const, label: 'Exam Fees', rows: data.examPayments || [] },
    { key: 'invoices' as const, label: 'Student Invoices', rows: data.studentInvoices || [] },
    { key: 'admission' as const, label: 'Admission Fees', rows: data.admissionPayments || [] },
    { key: 'other' as const, label: 'Other Fees', rows: data.otherPayments || [] },
  ];

  const currentRows = buckets.find((b) => b.key === activeBucket)?.rows || [];

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Scoped Fee Payments')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      <div className="flex flex-wrap gap-2">
        {buckets.map((b) => (
          <button
            key={b.key}
            type="button"
            onClick={() => setActiveBucket(b.key)}
            className={`px-3 py-1.5 rounded-md border text-xs cursor-pointer transition-colors ${
              activeBucket === b.key
                ? 'bg-primary text-light border-primary font-semibold'
                : 'bg-surface border-border text-fg-muted hover:text-fg'
            }`}
          >
            {t(b.label)} <span className="font-mono tabular-nums ml-1">({b.rows.length})</span>
          </button>
        ))}
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Invoice / Ref')}</th>
                <th className="py-2.5 px-3">{t('Student / Applicant')}</th>
                <th className="py-2.5 px-3">{t('Fee Title')}</th>
                <th className="py-2.5 px-3">{t('Amount')}</th>
                <th className="py-2.5 px-3">{t('Paid')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {currentRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">{t('No payment records in this category within your scope.')}</td>
                </tr>
              ) : (
                currentRows.map((row: any) => (
                  <tr key={row.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-mono text-[11px]">{row.invoice_no || `#${row.id}`}</td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{row.student_name}</div>
                      <div className="text-[11px] font-mono text-fg-subtle">{row.registration_no}</div>
                    </td>
                    <td className="py-2.5 px-3">{row.title || row.month || 'Invoice'}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {Number(row.amount || 0).toLocaleString()} {row.currency || 'BDT'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold text-secondary">
                      {Number(row.paid_amount || 0).toLocaleString()} {row.currency || 'BDT'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="magic-pill text-[10px] capitalize">{row.payment_status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
