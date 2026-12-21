'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadAdmissionsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [circulars, setCirculars] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    let active = true;
    teacherFetch(getApiEndpoint, 'teacher/academic-head/admissions')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success) {
          setScope(data.scope);
          setCirculars(data.circulars || []);
        } else {
          setError(data?.error || 'Failed to load admission modules.');
        }
      })
      .catch(() => {
        if (active) setError('Network error loading admissions.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getApiEndpoint]);

  const loadCircularDetail = async (id: number) => {
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/admissions?admission_id=${id}`);
      const data = await res.json();
      if (data?.success) setDetail(data);
      else setError(data?.error || 'Unable to inspect circular.');
    } catch {
      setError('Network error loading circular applicants.');
    }
  };

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading admissions...')} />;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Admission Modules')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <span className="magic-pill tabular-nums">{circulars.length} {t('Circulars')}</span>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      {detail?.circular && (
        <div className="magic-card p-4 space-y-3 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{detail.circular.title}</h2>
              <p className="text-[11px] text-fg-muted capitalize">
                Method: {detail.circular.selection_method} · Applicants: {detail.applicants?.length || 0} · Results: {detail.results?.length || 0}
              </p>
            </div>
            <button type="button" onClick={() => setDetail(null)} className="magic-btn-secondary text-xs cursor-pointer">
              {t('Close')}
            </button>
          </div>
          <div className="overflow-x-auto max-h-72 overflow-y-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border text-[10px] uppercase font-semibold text-fg-subtle">
                  <th className="py-2 px-2">App No</th>
                  <th className="py-2 px-2">Applicant</th>
                  <th className="py-2 px-2">Status</th>
                  <th className="py-2 px-2 text-right">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(detail.applicants || []).map((app: any) => (
                  <tr key={app.id}>
                    <td className="py-2 px-2 font-mono">{app.application_no}</td>
                    <td className="py-2 px-2">{app.applicant_name}</td>
                    <td className="py-2 px-2 capitalize">{app.status}</td>
                    <td className="py-2 px-2 text-right font-mono tabular-nums">{app.score ?? 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Admission Circular')}</th>
                <th className="py-2.5 px-3">{t('Scope')}</th>
                <th className="py-2.5 px-3">{t('Window')}</th>
                <th className="py-2.5 px-3">{t('Applicants')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Inspect')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {circulars.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">{t('No admission circulars found inside your scope.')}</td>
                </tr>
              ) : (
                circulars.map((c) => (
                  <tr key={c.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{c.title}</div>
                      <div className="text-[10px] text-fg-subtle capitalize">{c.selection_method} · Cap {c.capacity}</div>
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {[c.department_name, c.class_name, c.semester_name, c.session_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                      {c.start_date ? new Date(c.start_date).toLocaleDateString() : '—'} – {c.end_date ? new Date(c.end_date).toLocaleDateString() : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {c.applicants_count || 0} ({c.selected_count || 0} selected)
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="magic-pill text-[10px] capitalize">{c.status}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => loadCircularDetail(c.id)} className="text-primary hover:underline font-medium cursor-pointer">
                        {t('View Applicants')} →
                      </button>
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
