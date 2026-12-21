'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadExamsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);

  useEffect(() => {
    let active = true;
    teacherFetch(getApiEndpoint, 'teacher/academic-head/exams')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data?.success) {
          setScope(data.scope);
          setExams(data.exams || []);
        } else {
          setError(data?.error || 'Failed to load exams.');
        }
      })
      .catch(() => {
        if (active) setError('Network error loading exams.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [getApiEndpoint]);

  const inspectExam = async (id: number) => {
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/exams?exam_id=${id}`);
      const data = await res.json();
      if (data?.success) setDetail(data);
      else setError(data?.error || 'Unable to inspect exam.');
    } catch {
      setError('Network error loading exam schedule.');
    }
  };

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading exams...')} />;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Scoped Exams')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <span className="magic-pill tabular-nums">{exams.length} {t('Exams')}</span>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      {detail?.exam && (
        <div className="magic-card p-4 space-y-3 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{detail.exam.name} ({detail.exam.term})</h2>
              <p className="text-[11px] text-fg-muted">
                {detail.subjects?.length || 0} subjects · {detail.routines?.length || 0} scheduled exam dates
              </p>
            </div>
            <button type="button" onClick={() => setDetail(null)} className="magic-btn-secondary text-xs cursor-pointer">
              {t('Close')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase text-fg-subtle">{t('Exam Subjects')}</p>
              {(detail.subjects || []).map((s: any) => (
                <div key={s.id} className="p-2 rounded border border-border bg-bg-subtle flex justify-between">
                  <span>{s.subject_name}</span>
                  <span className="font-mono text-fg-muted">{s.full_marks} marks</span>
                </div>
              ))}
            </div>
            <div className="space-y-1">
              <p className="text-[11px] font-semibold uppercase text-fg-subtle">{t('Schedule')}</p>
              {(detail.routines || []).map((r: any) => (
                <div key={r.id} className="p-2 rounded border border-border bg-bg-subtle flex justify-between">
                  <span>{r.subject_name}</span>
                  <span className="font-mono text-fg-muted">
                    {new Date(r.exam_date).toLocaleDateString()} · {r.start_time}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Exam Title')}</th>
                <th className="py-2.5 px-3">{t('Type')}</th>
                <th className="py-2.5 px-3">{t('Scope')}</th>
                <th className="py-2.5 px-3">{t('Dates')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Details')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {exams.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">{t('No exams found inside your assigned scope.')}</td>
                </tr>
              ) : (
                exams.map((ex) => (
                  <tr key={ex.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{ex.name}</div>
                      <div className="text-[11px] text-fg-subtle">{ex.term}</div>
                    </td>
                    <td className="py-2.5 px-3 capitalize">{ex.exam_type} ({ex.exam_category})</td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {[ex.department_name, ex.class_name, ex.semester_name, ex.session_name, ex.section_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                      {new Date(ex.start_date).toLocaleDateString()} – {new Date(ex.end_date).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3"><span className="magic-pill text-[10px] capitalize">{ex.status}</span></td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => inspectExam(ex.id)} className="text-primary hover:underline font-medium cursor-pointer">
                        {t('Subjects & Routine')} →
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
