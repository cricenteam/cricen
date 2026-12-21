'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadClassroomsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);
  const [search, setSearch] = useState('');

  const loadList = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/classrooms?${params.toString()}`);
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setClassrooms(data.classrooms || []);
      } else {
        setError(data?.error || 'Failed to load classrooms.');
      }
    } catch {
      setError('Network error loading classrooms.');
    } finally {
      setLoading(false);
    }
  };

  const loadDetail = async (id: number) => {
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/classrooms?classroom_id=${id}`);
      const data = await res.json();
      if (data?.success) {
        setDetail(data);
      } else {
        setError(data?.error || 'Unable to view classroom.');
      }
    } catch {
      setError('Network error loading classroom detail.');
    }
  };

  useEffect(() => {
    loadList();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading classrooms...')} />;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Scoped Classrooms')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search classroom or subject...')}
            className="input-style text-xs w-48"
          />
          <button type="button" onClick={loadList} className="magic-btn-primary text-xs px-3 cursor-pointer">
            {t('Filter')}
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      {detail?.classroom && (
        <div className="magic-card p-4 space-y-3 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{detail.classroom.name}</h2>
              <p className="text-[11px] text-fg-muted">
                {detail.classroom.subject_name} · {[detail.classroom.department_name, detail.classroom.class_name, detail.classroom.semester_name, detail.classroom.section_name].filter(Boolean).join(' / ')}
              </p>
            </div>
            <button type="button" onClick={() => setDetail(null)} className="magic-btn-secondary text-xs cursor-pointer">
              {t('Close Details')}
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
            <div className="p-2.5 rounded border border-border bg-bg-subtle">Topics: <strong className="font-mono">{detail.topics?.length || 0}</strong></div>
            <div className="p-2.5 rounded border border-border bg-bg-subtle">Lectures: <strong className="font-mono">{detail.lectures?.length || 0}</strong></div>
            <div className="p-2.5 rounded border border-border bg-bg-subtle">Notes: <strong className="font-mono">{detail.notes?.length || 0}</strong></div>
            <div className="p-2.5 rounded border border-border bg-bg-subtle">Assignments: <strong className="font-mono">{detail.assignments?.length || 0}</strong></div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {classrooms.length === 0 ? (
          <div className="magic-card p-6 col-span-full text-center text-fg-muted">{t('No classrooms found inside your scope.')}</div>
        ) : (
          classrooms.map((c) => (
            <div key={c.id} className="magic-card p-4 space-y-2.5 flex flex-col justify-between">
              <div>
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-fg">{c.name}</h3>
                  <span className="magic-pill text-[10px]">{c.is_active ? 'Active' : 'Inactive'}</span>
                </div>
                <p className="text-[11px] text-primary font-medium mt-0.5">{c.subject_name || 'Subject'}</p>
                <p className="text-[11px] text-fg-muted mt-1">
                  {[c.department_name, c.class_name, c.semester_name, c.session_name, c.section_name].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
              <div className="flex items-center justify-between pt-2 border-t border-border text-[11px]">
                <span className="text-fg-subtle font-mono tabular-nums">
                  {c.topics_count || 0} topics · {c.assignments_count || 0} tasks
                </span>
                <button type="button" onClick={() => loadDetail(c.id)} className="text-primary font-medium hover:underline cursor-pointer">
                  {t('Inspect')} →
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
