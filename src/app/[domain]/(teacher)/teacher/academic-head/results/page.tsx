'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadResultsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [exams, setExams] = useState<any[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [markSheets, setMarkSheets] = useState<any[]>([]);
  const [selectedExamId, setSelectedExamId] = useState('');
  const [tab, setTab] = useState<'results' | 'marksheets'>('results');

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const q = selectedExamId ? `?exam_id=${selectedExamId}` : '';
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/results${q}`);
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setExams(data.exams || []);
        setResults(data.results || []);
        setMarkSheets(data.markSheets || []);
      } else {
        setError(data?.error || 'Failed to load results.');
      }
    } catch {
      setError('Network error loading results.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedExamId]);

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading results & mark sheets...')} />;

  const activeRows = tab === 'results' ? results : markSheets;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Results & Mark Sheets')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <select value={selectedExamId} onChange={(e) => setSelectedExamId(e.target.value)} className="input-style text-xs w-52">
            <option value="">{t('All Scoped Exams')}</option>
            {exams.map((ex) => (
              <option key={ex.id} value={String(ex.id)}>{ex.name} ({ex.term})</option>
            ))}
          </select>
          <div className="flex rounded-md border border-border overflow-hidden">
            <button
              type="button"
              onClick={() => setTab('results')}
              className={`px-3 py-1.5 text-xs cursor-pointer ${tab === 'results' ? 'bg-primary text-light font-semibold' : 'bg-surface text-fg-muted'}`}
            >
              {t('Results')} ({results.length})
            </button>
            <button
              type="button"
              onClick={() => setTab('marksheets')}
              className={`px-3 py-1.5 text-xs cursor-pointer ${tab === 'marksheets' ? 'bg-primary text-light font-semibold' : 'bg-surface text-fg-muted'}`}
            >
              {t('Mark Sheets')} ({markSheets.length})
            </button>
          </div>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Student')}</th>
                <th className="py-2.5 px-3">{t('Exam')}</th>
                <th className="py-2.5 px-3">{t('Marks')}</th>
                <th className="py-2.5 px-3">{t('GPA / Grade')}</th>
                <th className="py-2.5 px-3">{t('Rank')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {activeRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-fg-muted">{t('No records found inside your assigned scope.')}</td>
                </tr>
              ) : (
                activeRows.map((row) => (
                  <tr key={row.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{row.student_name}</div>
                      <div className="text-[11px] font-mono text-fg-subtle">{row.registration_no}</div>
                    </td>
                    <td className="py-2.5 px-3">{row.exam_name} ({row.exam_term})</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {tab === 'results'
                        ? `${row.obtained_marks} / ${row.total_marks} (${row.percentage}%)`
                        : `${row.total_obtained_marks} / ${row.total_full_marks} (${row.percentage}%)`}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums font-semibold">
                      {tab === 'results'
                        ? `${row.gpa} (${row.grade_name || '—'})`
                        : `${row.total_gpa} (${row.total_grade || '—'})`}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      #{tab === 'results' ? row.merit_rank || '—' : row.position || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="magic-pill text-[10px] capitalize">{row.result_status}</span>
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
