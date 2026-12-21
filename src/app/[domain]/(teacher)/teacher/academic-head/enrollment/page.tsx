'use client';

import React, { useContext, useEffect, useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';

export default function AcademicHeadEnrollmentPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [options, setOptions] = useState<any>({});
  const [recent, setRecent] = useState<any[]>([]);

  const [form, setForm] = useState<Record<string, string>>({
    registration_no: '',
    roll_no: '',
    name: '',
    email: '',
    phone: '',
    gender: 'Male',
    student_type: 'regular',
    department_id: '',
    session_id: '',
    semester_id: '',
    class_id: '',
    section_id: '',
    father_name: '',
    mother_name: '',
    guardian_phone: '',
    present_address: '',
  });

  const loadMeta = async () => {
    try {
      setLoading(true);
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/enrollment');
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setOptions(data.options || {});
        setRecent(data.recentEnrollments || []);
        const pCol = data.scope?.scopeColumn;
        const firstId = data.scope?.primaryScopeId ? String(data.scope.primaryScopeId) : '';
        if (pCol && firstId) {
          setForm((prev) => ({ ...prev, [pCol]: prev[pCol] || firstId }));
        }
      } else {
        setError(data?.error || 'Unable to load enrollment workspace.');
      }
    } catch {
      setError('Network error loading enrollment form.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    setSuccess('');
    try {
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/enrollment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (data?.success) {
        setSuccess(data.message || 'Student enrolled successfully.');
        setForm((prev) => ({
          ...prev,
          registration_no: '',
          roll_no: '',
          name: '',
          email: '',
          phone: '',
          father_name: '',
          mother_name: '',
          guardian_phone: '',
          present_address: '',
        }));
        await loadMeta();
      } else {
        setError(data?.error || 'Failed to enroll student.');
      }
    } catch {
      setError('Network error submitting student enrollment.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading enrollment workstation...')} />;

  const cfg = scope?.academicConfig || {};
  const primaryColKey = scope?.scopeColumn;

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Student Registration & Enrollment')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {t('Restricted strictly to')} {scope?.primaryLabel}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium">{error}</div>}
      {success && <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium">{success}</div>}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <form onSubmit={handleSubmit} className="lg:col-span-2 magic-card p-4 space-y-3">
          <h2 className="text-sm font-semibold text-fg border-b border-border pb-2">{t('Register New Student')}</h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Registration No')} *</label>
              <input type="text" required value={form.registration_no} onChange={(e) => setForm({ ...form, registration_no: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Roll No')}</label>
              <input type="text" value={form.roll_no} onChange={(e) => setForm({ ...form, roll_no: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Student Type')}</label>
              <select value={form.student_type} onChange={(e) => setForm({ ...form, student_type: e.target.value })} className="input-style text-xs">
                <option value="regular">{t('Regular')}</option>
                <option value="irregular">{t('Irregular')}</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Full Name')} *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Email')}</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Phone')}</label>
              <input type="text" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="input-style text-xs" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cfg.use_department && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {cfg.labels?.department || 'Department'} {primaryColKey === 'department_id' ? '*' : ''}
                </label>
                <select
                  required={primaryColKey === 'department_id'}
                  value={form.department_id}
                  onChange={(e) => setForm({ ...form, department_id: e.target.value })}
                  className="input-style text-xs"
                >
                  <option value="">Select</option>
                  {(options.departments || []).map((o: any) => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
            {cfg.use_class && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {cfg.labels?.class || 'Class'} {primaryColKey === 'class_id' ? '*' : ''}
                </label>
                <select
                  required={primaryColKey === 'class_id'}
                  value={form.class_id}
                  onChange={(e) => setForm({ ...form, class_id: e.target.value })}
                  className="input-style text-xs"
                >
                  <option value="">Select</option>
                  {(options.classes || []).map((o: any) => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
            {cfg.use_session && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {cfg.labels?.session || 'Academic Year'} {primaryColKey === 'session_id' ? '*' : ''}
                </label>
                <select
                  required={primaryColKey === 'session_id'}
                  value={form.session_id}
                  onChange={(e) => setForm({ ...form, session_id: e.target.value })}
                  className="input-style text-xs"
                >
                  <option value="">Select</option>
                  {(options.sessions || []).map((o: any) => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
            {cfg.use_semester && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {cfg.labels?.semester || 'Semester'} {primaryColKey === 'semester_id' ? '*' : ''}
                </label>
                <select
                  required={primaryColKey === 'semester_id'}
                  value={form.semester_id}
                  onChange={(e) => setForm({ ...form, semester_id: e.target.value })}
                  className="input-style text-xs"
                >
                  <option value="">Select</option>
                  {(options.semesters || []).map((o: any) => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
            {cfg.use_section && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {cfg.labels?.section || 'Section'} {primaryColKey === 'section_id' ? '*' : ''}
                </label>
                <select
                  required={primaryColKey === 'section_id'}
                  value={form.section_id}
                  onChange={(e) => setForm({ ...form, section_id: e.target.value })}
                  className="input-style text-xs"
                >
                  <option value="">Select</option>
                  {(options.sections || []).map((o: any) => (
                    <option key={o.id} value={String(o.id)}>{o.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Father Name')}</label>
              <input type="text" value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Mother Name')}</label>
              <input type="text" value={form.mother_name} onChange={(e) => setForm({ ...form, mother_name: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Guardian Phone')}</label>
              <input type="text" value={form.guardian_phone} onChange={(e) => setForm({ ...form, guardian_phone: e.target.value })} className="input-style text-xs" />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Present Address')}</label>
            <input type="text" value={form.present_address} onChange={(e) => setForm({ ...form, present_address: e.target.value })} className="input-style text-xs" />
          </div>

          <div className="pt-2 border-t border-border flex justify-end">
            <button type="submit" disabled={submitting} className="magic-btn-primary text-xs px-4 py-2 cursor-pointer disabled:opacity-50">
              {submitting ? t('Enrolling...') : t('Register Student')}
            </button>
          </div>
        </form>

        <div className="magic-card p-4 space-y-2.5">
          <h2 className="text-sm font-semibold text-fg border-b border-border pb-2">{t('Recent Enrollments')}</h2>
          <div className="space-y-2">
            {recent.length === 0 ? (
              <p className="text-fg-muted">{t('No students registered yet.')}</p>
            ) : (
              recent.map((st) => (
                <div key={st.id} className="p-2.5 rounded-lg border border-border bg-bg-subtle">
                  <div className="font-medium text-fg">{st.name}</div>
                  <div className="text-[11px] font-mono text-fg-muted">
                    {st.registration_no}{st.roll_no ? ` · Roll ${st.roll_no}` : ''}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
