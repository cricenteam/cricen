'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadRoutinesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [routines, setRoutines] = useState<any[]>([]);
  const [days, setDays] = useState<any[]>([]);
  const [selectedDay, setSelectedDay] = useState('');
  const [selectedScopeId, setSelectedScopeId] = useState('');
  const [search, setSearch] = useState('');

  const loadData = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (selectedDay) params.set('day_id', selectedDay);
      if (selectedScopeId) params.set('scope_id', selectedScopeId);
      if (search.trim()) params.set('search', search.trim());
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/routines?${params.toString()}`);
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setRoutines(data.routines || []);
        setDays(data.days || []);
      } else {
        setError(data?.error || 'Unable to load class routines.');
      }
    } catch {
      setError('Network error loading routines.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDay, selectedScopeId]);

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading class routines...')} />;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">
            {t('Academic Class Routines')}
          </h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <span className="magic-pill tabular-nums">{routines.length} {t('Periods')}</span>
      </div>

      {error && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">{error}</div>
      )}

      <div className="magic-card p-3 grid grid-cols-1 sm:grid-cols-4 gap-2">
        <input
          type="text"
          placeholder={t('Search subject, teacher or room...')}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="input-style text-xs sm:col-span-2"
        />
        <select value={selectedDay} onChange={(e) => setSelectedDay(e.target.value)} className="input-style text-xs">
          <option value="">{t('All Days')}</option>
          {days.map((d) => (
            <option key={d.id} value={String(d.id)}>{d.name}</option>
          ))}
        </select>
        <div className="flex gap-2">
          {(scope?.assignedScopes || []).length > 1 && (
            <select value={selectedScopeId} onChange={(e) => setSelectedScopeId(e.target.value)} className="input-style text-xs flex-1">
              <option value="">{t('All Assigned')}</option>
              {scope.assignedScopes.map((s: any) => (
                <option key={s.scopeId} value={String(s.scopeId)}>{s.scopeName}</option>
              ))}
            </select>
          )}
          <button type="button" onClick={loadData} className="magic-btn-primary text-xs px-3 shrink-0 cursor-pointer">
            {t('Search')}
          </button>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Day & Period')}</th>
                <th className="py-2.5 px-3">{t('Subject')}</th>
                <th className="py-2.5 px-3">{t('Academic Scope')}</th>
                <th className="py-2.5 px-3">{t('Assigned Teacher')}</th>
                <th className="py-2.5 px-3">{t('Room')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {routines.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-fg-muted">{t('No routines found inside your assigned scope.')}</td>
                </tr>
              ) : (
                routines.map((r) => (
                  <tr key={r.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{r.day_name || '—'}</div>
                      <div className="text-[11px] text-fg-muted font-mono tabular-nums">
                        {r.period_name} ({r.start_time} – {r.end_time})
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{r.subject_name || '—'}</div>
                      {r.subject_code && <div className="text-[10px] font-mono text-fg-subtle">{r.subject_code}</div>}
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {[r.department_name, r.class_name, r.semester_name, r.session_name, r.section_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-fg">{r.teacher_name || 'Unassigned'}</td>
                    <td className="py-2.5 px-3 font-mono text-fg-muted">{r.room_number || '—'}</td>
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
