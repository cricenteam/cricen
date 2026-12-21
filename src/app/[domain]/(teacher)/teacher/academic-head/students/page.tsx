'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadStudentsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [students, setStudents] = useState<any[]>([]);
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [search, setSearch] = useState('');

  const loadStudents = async () => {
    try {
      setLoading(true);
      setError('');
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/students?${params.toString()}`);
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setStudents(data.students || []);
      } else {
        setError(data?.error || 'Failed to load students.');
      }
    } catch {
      setError('Network error loading students.');
    } finally {
      setLoading(false);
    }
  };

  const inspectStudent = async (id: number) => {
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/students?student_id=${id}`);
      const data = await res.json();
      if (data?.success && data.student) {
        setSelectedStudent(data.student);
      } else {
        setError(data?.error || 'Unable to load student profile.');
      }
    } catch {
      setError('Network error loading student profile.');
    }
  };

  useEffect(() => {
    loadStudents();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading students...')} />;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Students Information')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('Search name, registration no, roll, email...')}
            className="input-style text-xs w-56"
          />
          <button type="button" onClick={loadStudents} className="magic-btn-primary text-xs px-3 cursor-pointer">
            {t('Search')}
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}

      {selectedStudent && (
        <div className="magic-card p-4 space-y-2 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{selectedStudent.name}</h2>
              <p className="text-[11px] font-mono text-fg-muted">
                Reg: {selectedStudent.registration_no} · Roll: {selectedStudent.roll_no || '—'} · Type: {selectedStudent.student_type}
              </p>
            </div>
            <button type="button" onClick={() => setSelectedStudent(null)} className="magic-btn-secondary text-xs cursor-pointer">
              {t('Close')}
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px]">
            <div><span className="text-fg-subtle">Email:</span> {selectedStudent.email || '—'}</div>
            <div><span className="text-fg-subtle">Phone:</span> {selectedStudent.phone || '—'}</div>
            <div><span className="text-fg-subtle">Status:</span> {selectedStudent.verification_status || 'pending'}</div>
          </div>
        </div>
      )}

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-border bg-bg-subtle text-[10px] uppercase font-semibold text-fg-subtle">
                <th className="py-2.5 px-3">{t('Student')}</th>
                <th className="py-2.5 px-3">{t('Reg / Roll')}</th>
                <th className="py-2.5 px-3">{t('Academic Placement')}</th>
                <th className="py-2.5 px-3">{t('Type')}</th>
                <th className="py-2.5 px-3 text-right">{t('Profile')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {students.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-fg-muted">{t('No students found inside your assigned scope.')}</td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr key={st.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-fg">{st.name}</div>
                      <div className="text-[11px] text-fg-muted">{st.email || st.phone || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      <div>{st.registration_no}</div>
                      <div className="text-[11px] text-fg-subtle">Roll: {st.roll_no || '—'}</div>
                    </td>
                    <td className="py-2.5 px-3 text-fg-muted">
                      {[st.department_name, st.class_name, st.semester_name, st.session_name, st.section_name].filter(Boolean).join(' · ') || '—'}
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="magic-pill text-[10px] capitalize">{st.student_type || 'regular'}</span>
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <button type="button" onClick={() => inspectStudent(st.id)} className="text-primary hover:underline font-medium cursor-pointer">
                        {t('Details')} →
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
