'use client';

import React, { useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadOverviewPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [counts, setCounts] = useState<any>(null);

  useEffect(() => {
    let active = true;
    teacherFetch(getApiEndpoint, 'teacher/academic-head/overview')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success) {
          setScope(data.scope);
          setCounts(data.counts);
        } else {
          setError(data?.error || 'Academic Head access is restricted to assigned heads.');
        }
      })
      .catch(() => {
        if (active) setError('Network error loading Academic Head workspace.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getApiEndpoint]);

  if (loading) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading Academic Head workspace...')} />;

  if (error || !scope) {
    return (
      <div className="w-full space-y-4 text-xs">
        <div className="magic-card p-6 text-center space-y-2">
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Academic Head Workstation')}</h1>
          <p className="text-fg-muted">{error || t('You are not assigned as an Academic Head.')}</p>
        </div>
      </div>
    );
  }

  const cards = [
    { label: 'Academic Class Routines', count: counts?.routines ?? 0, href: '/teacher/academic-head/routines', hint: 'Weekly timetable & periods' },
    { label: 'All Classrooms', count: counts?.classrooms ?? 0, href: '/teacher/academic-head/classrooms', hint: 'Subject rooms, lectures & topics' },
    { label: 'All Students Information', count: counts?.students ?? 0, href: '/teacher/academic-head/students', hint: 'Student directory & profiles' },
    { label: 'Student Enrollment', count: counts?.students ?? 0, href: '/teacher/academic-head/enrollment', hint: 'Register new students in scope' },
    { label: 'Admission Modules', count: counts?.admissions ?? 0, href: '/teacher/academic-head/admissions', hint: 'Circulars, applicants & results' },
    { label: 'Exams', count: counts?.exams ?? 0, href: '/teacher/academic-head/exams', hint: 'Schedules & exam subjects' },
    { label: 'Results & Mark Sheets', count: counts?.results ?? 0, href: '/teacher/academic-head/results', hint: 'Processed grades & GPA tables' },
    { label: 'Fee Payments', count: counts?.feePayments ?? 0, href: '/teacher/academic-head/payments', hint: 'Education, exam, admission & invoices' },
    { label: 'Announcements', count: counts?.announcements ?? 0, href: '/teacher/academic-head/announcements', hint: 'Scoped popup notices & card styles' },
  ];

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-5 magic-grid-bg flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 flex-wrap">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {scope.primaryLabel} {t('Head Workstation')}
            </h1>
            {(scope.assignedScopes || []).map((sc: any) => (
              <span key={sc.id} className="magic-pill-primary text-[10px]">
                {sc.scopeName}{sc.scopeCode ? ` (${sc.scopeCode})` : ''}
              </span>
            ))}
          </div>
          <p className="text-fg-muted text-xs mt-1">
            {t('Strictly isolated to your assigned')} {scope.primaryLabel.toLowerCase()} {t('academic jurisdiction.')}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        {cards.map((card) => (
          <Link key={card.href} href={tenantUrl(card.href)} className="magic-card p-4 hover:border-primary/40 transition-colors block space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-fg">{t(card.label)}</span>
              <span className="text-sm font-bold font-mono tabular-nums text-primary">{card.count}</span>
            </div>
            <p className="text-[11px] text-fg-muted">{t(card.hint)}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}
