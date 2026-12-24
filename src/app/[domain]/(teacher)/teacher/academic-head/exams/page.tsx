'use client';

import React, { useContext, useEffect, useState, useCallback } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { teacherFetch } from '../../api';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { FiPlus, FiCalendar, FiUsers, FiBookOpen, FiTrash2, FiEdit2, FiCheckCircle, FiX } from 'react-icons/fi';

export default function AcademicHeadExamsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scope, setScope] = useState<any>(null);
  const [options, setOptions] = useState<any>({ departments: [], sessions: [], semesters: [], classes: [], sections: [] });
  const [exams, setExams] = useState<any[]>([]);
  const [detail, setDetail] = useState<any>(null);

  // Inline create/edit exam form
  const [showExamForm, setShowExamForm] = useState(false);
  const [editingExam, setEditingExam] = useState<any>(null);
  const [savingExam, setSavingExam] = useState(false);
  const [examForm, setExamForm] = useState<any>({
    name: '',
    term: 'Final Term',
    exam_category: 'offline',
    exam_type: 'regular',
    allow_irregular: false,
    department_id: '',
    session_id: '',
    semester_id: '',
    class_id: '',
    section_id: '',
    base_fee: '0',
    per_subject_fee: '0',
    registration_mode: 'both',
    start_date: new Date().toISOString().split('T')[0],
    end_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
    application_start_date: new Date().toISOString().split('T')[0],
    application_end_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
    status: 'upcoming',
    is_published: true,
    notify_students: true,
    description: '',
  });

  // Inline routine form inside exam detail
  const [routineForm, setRoutineForm] = useState<any>({
    academic_subject_id: '',
    subject_id: '',
    exam_date: new Date().toISOString().split('T')[0],
    start_time: '10:00 AM',
    end_time: '01:00 PM',
    room_number: 'Hall 101',
    invigilator_teacher_id: '',
    full_marks: '100',
    pass_marks: '33',
  });

  // Inline candidate registration inside exam detail
  const [regMode, setRegMode] = useState<'single' | 'bulk_eligible'>('single');
  const [regStudentId, setRegStudentId] = useState('');
  const [regSubjectIds, setRegSubjectIds] = useState<number[]>([]);
  const [regStatus, setRegStatus] = useState<'approved' | 'admit_issued' | 'pending'>('approved');
  const [regNotify, setRegNotify] = useState(true);
  const [registering, setRegistering] = useState(false);

  const [addSubjectId, setAddSubjectId] = useState('');

  const loadExams = useCallback(async () => {
    try {
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/exams');
      const data = await res.json();
      if (data?.success) {
        setScope(data.scope);
        setExams(data.exams || []);
        if (data.options) setOptions(data.options);
      } else {
        setError(data?.error || 'Failed to load exams.');
      }
    } catch {
      setError('Network error loading exams.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadExams();
  }, [loadExams]);

  const inspectExam = async (id: number) => {
    setError('');
    try {
      const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/exams?exam_id=${id}`);
      const data = await res.json();
      if (data?.success) {
        setDetail(data);
        const subjIds = (data.subjects || []).map((s: any) => Number(s.academic_subject_id)).filter(Boolean);
        setRegSubjectIds(subjIds);
        setRoutineForm((prev: any) => ({
          ...prev,
          exam_date: data.exam?.start_date ? String(data.exam.start_date).slice(0, 10) : prev.exam_date,
        }));
      } else {
        setError(data?.error || 'Unable to inspect exam.');
      }
    } catch {
      setError('Network error loading exam schedule.');
    }
  };

  const openCreateExam = () => {
    setEditingExam(null);
    const col = scope?.scopeColumn || 'class_id';
    setExamForm({
      name: '',
      term: 'Final Term',
      exam_category: 'offline',
      exam_type: 'regular',
      allow_irregular: false,
      department_id: col === 'department_id' ? String(scope?.primaryScopeId || '') : '',
      session_id: col === 'session_id' ? String(scope?.primaryScopeId || '') : (options.sessions?.[0]?.id || ''),
      semester_id: col === 'semester_id' ? String(scope?.primaryScopeId || '') : '',
      class_id: col === 'class_id' ? String(scope?.primaryScopeId || '') : '',
      section_id: col === 'section_id' ? String(scope?.primaryScopeId || '') : '',
      base_fee: '0',
      per_subject_fee: '0',
      registration_mode: 'both',
      start_date: new Date().toISOString().split('T')[0],
      end_date: new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      application_start_date: new Date().toISOString().split('T')[0],
      application_end_date: new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      status: 'upcoming',
      is_published: true,
      notify_students: true,
      description: '',
    });
    setShowExamForm(true);
  };

  const openEditExam = (ex: any) => {
    setEditingExam(ex);
    setExamForm({
      name: ex.name || '',
      term: ex.term || '',
      exam_category: ex.exam_category || 'offline',
      exam_type: ex.exam_type || 'regular',
      allow_irregular: Boolean(ex.allow_irregular),
      department_id: ex.department_id || '',
      session_id: ex.session_id || '',
      semester_id: ex.semester_id || '',
      class_id: ex.class_id || '',
      section_id: ex.section_id || '',
      base_fee: ex.base_fee !== undefined ? String(ex.base_fee) : '0',
      per_subject_fee: ex.per_subject_fee !== undefined ? String(ex.per_subject_fee) : '0',
      registration_mode: ex.registration_mode || 'both',
      start_date: ex.start_date ? String(ex.start_date).slice(0, 10) : '',
      end_date: ex.end_date ? String(ex.end_date).slice(0, 10) : '',
      application_start_date: ex.application_start_date ? String(ex.application_start_date).slice(0, 10) : '',
      application_end_date: ex.application_end_date ? String(ex.application_end_date).slice(0, 10) : '',
      status: ex.status || 'upcoming',
      is_published: ex.is_published ?? true,
      notify_students: false,
      description: ex.description || '',
    });
    setShowExamForm(true);
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingExam(true);
    setError('');
    setNotice('');
    try {
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/exams', {
        method: editingExam ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingExam ? { ...examForm, id: editingExam.id } : { ...examForm, action: 'create_exam' }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Failed to save exam.');
      } else {
        setNotice(data.message || 'Examination saved.');
        setShowExamForm(false);
        await loadExams();
        if (data.exam?.id && !editingExam) inspectExam(Number(data.exam.id));
      }
    } catch {
      setError('Network error saving exam.');
    } finally {
      setSavingExam(false);
    }
  };

  const handleDeleteExam = async (examId: number) => {
    const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/exams?exam_id=${examId}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data?.success) {
      if (detail?.exam?.id === examId) setDetail(null);
      setNotice('Examination removed.');
      await loadExams();
    } else {
      setError(data?.error || 'Delete failed.');
    }
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.exam?.id) return;
    setError('');
    const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'save_routine',
        exam_id: detail.exam.id,
        ...routineForm,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      setNotice('Routine entry saved.');
      await inspectExam(detail.exam.id);
      await loadExams();
    } else {
      setError(data?.error || 'Failed to save routine.');
    }
  };

  const handleDeleteRoutine = async (routineId: number) => {
    const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/exams?routine_id=${routineId}`, { method: 'DELETE' });
    if (res.ok && detail?.exam?.id) {
      await inspectExam(detail.exam.id);
      await loadExams();
    }
  };

  const handleAttachSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.exam?.id || !addSubjectId) return;
    const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/exams', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'add_subject',
        exam_id: detail.exam.id,
        academic_subject_id: addSubjectId,
      }),
    });
    const data = await res.json();
    if (res.ok && data?.success) {
      setAddSubjectId('');
      await inspectExam(detail.exam.id);
    } else {
      setError(data?.error || 'Failed to attach subject.');
    }
  };

  const handleRemoveSubject = async (examSubjectId: number) => {
    const res = await teacherFetch(getApiEndpoint, `teacher/academic-head/exams?exam_subject_id=${examSubjectId}`, { method: 'DELETE' });
    if (res.ok && detail?.exam?.id) {
      await inspectExam(detail.exam.id);
    }
  };

  const handleRegisterCandidates = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!detail?.exam?.id) return;
    setRegistering(true);
    setError('');
    setNotice('');
    try {
      const res = await teacherFetch(getApiEndpoint, 'teacher/academic-head/exams', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'register_candidates',
          exam_id: detail.exam.id,
          mode: regMode,
          student_id: regMode === 'single' ? regStudentId : undefined,
          academic_subject_ids: regSubjectIds,
          candidate_status: regStatus,
          notify_students: regNotify,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        setError(data?.error || 'Registration failed.');
      } else {
        setNotice(data.message || 'Candidate registration completed.');
        setRegStudentId('');
        await inspectExam(detail.exam.id);
        await loadExams();
      }
    } finally {
      setRegistering(false);
    }
  };

  if (loading && !scope) return <LoadingScreen fullScreen={false} size="sm" label={t('Loading exams...')} />;

  const ac = scope?.academicConfig || {};
  const primaryCol = scope?.scopeColumn || 'class_id';

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-base font-semibold tracking-tight text-fg">{t('Academic Head Examination Desk')}</h1>
          <p className="text-fg-muted text-xs mt-0.5">
            {scope?.primaryLabel || 'Scope'}: {(scope?.assignedScopes || []).map((s: any) => s.scopeName).join(', ')}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="magic-pill tabular-nums">{exams.length} {t('Exams')}</span>
          <button type="button" onClick={openCreateExam} className="magic-btn-primary text-xs cursor-pointer inline-flex items-center gap-1">
            <FiPlus /> {t('Create Exam')}
          </button>
        </div>
      </div>

      {error && <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary">{error}</div>}
      {notice && (
        <div className="p-3 rounded-lg bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center gap-2">
          <FiCheckCircle /> <span>{notice}</span>
        </div>
      )}

      {showExamForm && (
        <form onSubmit={handleSaveExam} className="magic-card p-4 space-y-3 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-sm font-semibold text-fg">
              {editingExam ? `Edit Exam: ${editingExam.name}` : `Create Exam (${scope?.primaryLabel})`}
            </h2>
            <button type="button" onClick={() => setShowExamForm(false)} className="p-1 text-fg-muted hover:text-fg cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Exam Title')} *</label>
              <input type="text" required value={examForm.name} onChange={(e) => setExamForm({ ...examForm, name: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Term')} *</label>
              <input type="text" required value={examForm.term} onChange={(e) => setExamForm({ ...examForm, term: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Exam Type')}</label>
              <select value={examForm.exam_type} onChange={(e) => setExamForm({ ...examForm, exam_type: e.target.value })} className="input-style text-xs">
                <option value="regular">{t('Regular')}</option>
                <option value="improvement">{t('Improvement')}</option>
                <option value="retake">{t('Retake')}</option>
                <option value="supplementary">{t('Supplementary')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Category')}</label>
              <select value={examForm.exam_category} onChange={(e) => setExamForm({ ...examForm, exam_category: e.target.value })} className="input-style text-xs">
                <option value="offline">{t('Offline')}</option>
                <option value="online">{t('Online')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Registration Mode')}</label>
              <select value={examForm.registration_mode} onChange={(e) => setExamForm({ ...examForm, registration_mode: e.target.value })} className="input-style text-xs">
                <option value="both">{t('Both (Student & Auto)')}</option>
                <option value="manual">{t('Student Self-Register')}</option>
                <option value="auto">{t('Academic Head / Admin Auto')}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Base Fee')}</label>
              <input type="number" step="0.01" min="0" value={examForm.base_fee} onChange={(e) => setExamForm({ ...examForm, base_fee: e.target.value })} className="input-style text-xs font-mono" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Per-Subject Fee')}</label>
              <input type="number" step="0.01" min="0" value={examForm.per_subject_fee} onChange={(e) => setExamForm({ ...examForm, per_subject_fee: e.target.value })} className="input-style text-xs font-mono" />
            </div>

            {ac.use_department && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Department')}</label>
                <select value={examForm.department_id} onChange={(e) => setExamForm({ ...examForm, department_id: e.target.value })} className="input-style text-xs">
                  {primaryCol !== 'department_id' && <option value="">{t('All Departments')}</option>}
                  {(primaryCol === 'department_id'
                    ? (options.departments || []).filter((d: any) => (scope?.primaryScopeIds || []).includes(Number(d.id)))
                    : (options.departments || [])
                  ).map((d: any) => <option key={d.id} value={d.id}>{d.name}</option>)}
                </select>
              </div>
            )}
            {ac.use_class && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Class')}</label>
                <select value={examForm.class_id} onChange={(e) => setExamForm({ ...examForm, class_id: e.target.value })} className="input-style text-xs">
                  {primaryCol !== 'class_id' && <option value="">{t('All Classes')}</option>}
                  {(primaryCol === 'class_id'
                    ? (options.classes || []).filter((c: any) => (scope?.primaryScopeIds || []).includes(Number(c.id)))
                    : (options.classes || [])
                  ).map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>
            )}
            {ac.use_semester && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Semester')}</label>
                <select value={examForm.semester_id} onChange={(e) => setExamForm({ ...examForm, semester_id: e.target.value })} className="input-style text-xs">
                  {primaryCol !== 'semester_id' && <option value="">{t('All Semesters')}</option>}
                  {(primaryCol === 'semester_id'
                    ? (options.semesters || []).filter((s: any) => (scope?.primaryScopeIds || []).includes(Number(s.id)))
                    : (options.semesters || [])
                  ).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            {ac.use_session && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Session')}</label>
                <select value={examForm.session_id} onChange={(e) => setExamForm({ ...examForm, session_id: e.target.value })} className="input-style text-xs">
                  {primaryCol !== 'session_id' && <option value="">{t('All Sessions')}</option>}
                  {(options.sessions || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            {ac.use_section && (
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Section')}</label>
                <select value={examForm.section_id} onChange={(e) => setExamForm({ ...examForm, section_id: e.target.value })} className="input-style text-xs">
                  {primaryCol !== 'section_id' && <option value="">{t('All Sections')}</option>}
                  {(options.sections || []).map((s: any) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              </div>
            )}
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Start Date')} *</label>
              <input type="date" required value={examForm.start_date} onChange={(e) => setExamForm({ ...examForm, start_date: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('End Date')} *</label>
              <input type="date" required value={examForm.end_date} onChange={(e) => setExamForm({ ...examForm, end_date: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Application Deadline')}</label>
              <input type="date" value={examForm.application_end_date} onChange={(e) => setExamForm({ ...examForm, application_end_date: e.target.value })} className="input-style text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Status')}</label>
              <select value={examForm.status} onChange={(e) => setExamForm({ ...examForm, status: e.target.value })} className="input-style text-xs">
                <option value="upcoming">{t('Upcoming')}</option>
                <option value="current">{t('Current')}</option>
                <option value="published">{t('Published')}</option>
                <option value="completed">{t('Completed')}</option>
                <option value="cancelled">{t('Cancelled')}</option>
              </select>
            </div>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer">
                <input type="checkbox" checked={Boolean(examForm.is_published)} onChange={(e) => setExamForm({ ...examForm, is_published: e.target.checked })} />
                <span>{t('Publish Immediately')}</span>
              </label>
              {!editingExam && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input type="checkbox" checked={Boolean(examForm.notify_students)} onChange={(e) => setExamForm({ ...examForm, notify_students: e.target.checked })} />
                  <span>{t('Notify Eligible Students via SMS/Email')}</span>
                </label>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowExamForm(false)} className="magic-btn-secondary text-xs cursor-pointer">{t('Cancel')}</button>
              <button type="submit" disabled={savingExam} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">
                {savingExam ? 'Saving...' : editingExam ? 'Update Exam' : 'Create & Auto-Attach Subjects'}
              </button>
            </div>
          </div>
        </form>
      )}

      {detail?.exam && (
        <div className="magic-card p-4 space-y-4 border-primary/40">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <div>
              <h2 className="text-sm font-semibold text-fg">{detail.exam.name} ({detail.exam.term} · {detail.exam.exam_type})</h2>
              <p className="text-[11px] text-fg-muted">
                {detail.subjects?.length || 0} subjects · {detail.routines?.length || 0} routine dates · {detail.candidates?.length || 0} registered students
                {(Number(detail.exam.base_fee || 0) > 0 || Number(detail.exam.per_subject_fee || 0) > 0) && (
                  <span className="ml-2 font-mono text-primary">Fee: {Number(detail.exam.base_fee || 0)} base + {Number(detail.exam.per_subject_fee || 0)}/subject</span>
                )}
              </p>
            </div>
            <button type="button" onClick={() => setDetail(null)} className="magic-btn-secondary text-xs cursor-pointer">
              {t('Close')}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Attached Subjects */}
            <div className="space-y-2 border border-border rounded-lg p-3">
              <p className="text-[11px] font-semibold uppercase text-fg-subtle flex items-center gap-1"><FiBookOpen /> {t('Exam Subjects')}</p>
              <form onSubmit={handleAttachSubject} className="flex gap-2">
                <select value={addSubjectId} onChange={(e) => setAddSubjectId(e.target.value)} className="flex-1 input-style text-xs py-1">
                  <option value="">{t('Attach another academic subject...')}</option>
                  {(detail.academic_subjects || []).map((w: any) => (
                    <option key={w.id} value={w.id}>{w.subject_name} ({w.subject_code})</option>
                  ))}
                </select>
                <button type="submit" disabled={!addSubjectId} className="magic-btn-primary text-xs py-1 px-2.5 cursor-pointer disabled:opacity-50">{t('Add')}</button>
              </form>
              <div className="space-y-1 max-h-48 overflow-y-auto">
                {(detail.subjects || []).map((s: any) => (
                  <div key={s.id} className="p-2 rounded border border-border bg-bg-subtle flex justify-between items-center">
                    <span>{s.subject_name} <span className="font-mono text-fg-subtle">({s.subject_code})</span></span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-fg-muted">{s.full_marks}m</span>
                      <button type="button" onClick={() => handleRemoveSubject(s.id)} className="text-fg-subtle hover:text-primary cursor-pointer"><FiTrash2 /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Routine Builder */}
            <div className="space-y-2 border border-border rounded-lg p-3">
              <p className="text-[11px] font-semibold uppercase text-fg-subtle flex items-center gap-1"><FiCalendar /> {t('Exam Routine & Invigilators')}</p>
              <form onSubmit={handleSaveRoutine} className="grid grid-cols-2 gap-2">
                <select
                  required
                  value={routineForm.academic_subject_id}
                  onChange={(e) => {
                    const val = e.target.value;
                    const matched = (detail.subjects || []).find((s: any) => String(s.academic_subject_id) === val);
                    setRoutineForm({
                      ...routineForm,
                      academic_subject_id: val,
                      subject_id: matched?.subject_id || '',
                      full_marks: matched?.full_marks ?? routineForm.full_marks,
                      pass_marks: matched?.pass_marks ?? routineForm.pass_marks,
                    });
                  }}
                  className="col-span-2 input-style text-xs py-1"
                >
                  <option value="">{t('Select Subject')} *</option>
                  {(detail.subjects || []).map((s: any) => (
                    <option key={s.academic_subject_id || s.id} value={s.academic_subject_id}>{s.subject_name} ({s.subject_code})</option>
                  ))}
                </select>
                <input type="date" required value={routineForm.exam_date} onChange={(e) => setRoutineForm({ ...routineForm, exam_date: e.target.value })} className="input-style text-xs py-1" />
                <input type="text" placeholder={t('Room / Venue')} value={routineForm.room_number} onChange={(e) => setRoutineForm({ ...routineForm, room_number: e.target.value })} className="input-style text-xs py-1" />
                <input type="text" required placeholder="10:00 AM" value={routineForm.start_time} onChange={(e) => setRoutineForm({ ...routineForm, start_time: e.target.value })} className="input-style text-xs py-1" />
                <input type="text" required placeholder="01:00 PM" value={routineForm.end_time} onChange={(e) => setRoutineForm({ ...routineForm, end_time: e.target.value })} className="input-style text-xs py-1" />
                <select value={routineForm.invigilator_teacher_id} onChange={(e) => setRoutineForm({ ...routineForm, invigilator_teacher_id: e.target.value })} className="input-style text-xs py-1">
                  <option value="">{t('Invigilator Teacher (Optional)')}</option>
                  {(detail.teachers || []).map((tr: any) => <option key={tr.id} value={tr.id}>{tr.name}</option>)}
                </select>
                <button type="submit" className="magic-btn-primary text-xs py-1 cursor-pointer">+ {t('Save Routine')}</button>
              </form>
              <div className="space-y-1 max-h-40 overflow-y-auto">
                {(detail.routines || []).map((r: any) => (
                  <div key={r.id} className="p-2 rounded border border-border bg-bg-subtle flex justify-between items-center">
                    <div>
                      <span className="font-medium">{r.subject_name}</span>
                      <span className="ml-2 text-fg-muted font-mono">{new Date(r.exam_date).toLocaleDateString()} · {r.start_time}–{r.end_time}</span>
                      <span className="ml-2 text-fg-subtle">{r.room_number || ''} {r.invigilator_name ? `(${r.invigilator_name})` : ''}</span>
                    </div>
                    <button type="button" onClick={() => handleDeleteRoutine(r.id)} className="text-fg-subtle hover:text-primary cursor-pointer"><FiTrash2 /></button>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Individual & Auto Bulk Student Registration */}
          <div className="border border-border rounded-lg p-3 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[11px] font-semibold uppercase text-fg-subtle flex items-center gap-1"><FiUsers /> {t('Candidate Registration & Exam Fee Billing')}</p>
              <div className="flex items-center gap-1.5">
                <button type="button" onClick={() => setRegMode('single')} className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${regMode === 'single' ? 'bg-primary text-light border-primary' : 'border-border'}`}>
                  {t('Individual Student')}
                </button>
                <button type="button" onClick={() => setRegMode('bulk_eligible')} className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${regMode === 'bulk_eligible' ? 'bg-primary text-light border-primary' : 'border-border'}`}>
                  {t('Auto-Register All Eligible')}
                </button>
              </div>
            </div>

            <form onSubmit={handleRegisterCandidates} className="space-y-3 bg-bg-subtle p-3 rounded-lg border border-border">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {regMode === 'single' && (
                  <select required value={regStudentId} onChange={(e) => setRegStudentId(e.target.value)} className="input-style text-xs py-1">
                    <option value="">{t('Select Student')} *</option>
                    {(detail.eligible_students || []).map((st: any) => (
                      <option key={st.id} value={st.id}>{st.name} (Roll: {st.roll_no || st.registration_no})</option>
                    ))}
                  </select>
                )}
                <select value={regStatus} onChange={(e: any) => setRegStatus(e.target.value)} className="input-style text-xs py-1">
                  <option value="approved">{t('Approved')}</option>
                  <option value="admit_issued">{t('Issue Admit Immediately')}</option>
                  <option value="pending">{t('Pending')}</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-xs cursor-pointer">
                  <input type="checkbox" checked={regNotify} onChange={(e) => setRegNotify(e.target.checked)} />
                  <span>{t('Send SMS / Email Invoice')}</span>
                </label>
              </div>

              <div>
                <p className="text-[10px] font-semibold uppercase text-fg-subtle mb-1">
                  Subjects ({regSubjectIds.length} selected · Computed Fee: {(Number(detail.exam.base_fee || 0) + regSubjectIds.length * Number(detail.exam.per_subject_fee || 0)).toFixed(2)})
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {(detail.subjects || []).map((s: any) => {
                    const idNum = Number(s.academic_subject_id);
                    const checked = regSubjectIds.includes(idNum);
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => setRegSubjectIds((prev) => checked ? prev.filter((x) => x !== idNum) : [...prev, idNum])}
                        className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${checked ? 'bg-primary text-light border-primary' : 'bg-surface border-border'}`}
                      >
                        {s.subject_name}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end">
                <button type="submit" disabled={registering} className="magic-btn-primary text-xs cursor-pointer disabled:opacity-50">
                  {registering ? 'Registering...' : regMode === 'bulk_eligible' ? 'Auto-Register All Eligible & Bill' : 'Register Student & Bill'}
                </button>
              </div>
            </form>

            {(detail.candidates || []).length > 0 && (
              <div className="overflow-x-auto max-h-48 overflow-y-auto border border-border rounded">
                <table className="w-full text-left text-[11px] divide-y divide-border">
                  <thead className="bg-bg-subtle text-fg-subtle uppercase text-[10px]">
                    <tr>
                      <th className="py-1.5 px-2.5">{t('Student')}</th>
                      <th className="py-1.5 px-2.5">{t('Invoice')}</th>
                      <th className="py-1.5 px-2.5">{t('Fee')}</th>
                      <th className="py-1.5 px-2.5">{t('Status')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {detail.candidates.map((c: any) => (
                      <tr key={c.id}>
                        <td className="py-1.5 px-2.5 font-medium">{c.student_name} <span className="font-mono text-fg-subtle">({c.roll_no || c.registration_no})</span></td>
                        <td className="py-1.5 px-2.5 font-mono">{c.invoice_no || '—'}</td>
                        <td className="py-1.5 px-2.5 font-mono">{Number(c.total_fee || 0).toFixed(2)} ({c.payment_status})</td>
                        <td className="py-1.5 px-2.5 capitalize">{c.candidate_status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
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
                <th className="py-2.5 px-3">{t('Scope & Fees')}</th>
                <th className="py-2.5 px-3">{t('Dates')}</th>
                <th className="py-2.5 px-3">{t('Counts')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Actions')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {exams.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-fg-muted">{t('No exams found inside your assigned scope.')}</td>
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
                      <div>{[ex.department_name, ex.class_name, ex.semester_name, ex.session_name, ex.section_name].filter(Boolean).join(' · ') || '—'}</div>
                      {(Number(ex.base_fee || 0) > 0 || Number(ex.per_subject_fee || 0) > 0) && (
                        <div className="text-[10px] font-mono text-primary">Base {Number(ex.base_fee || 0)} + {Number(ex.per_subject_fee || 0)}/subj</div>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-[11px] tabular-nums">
                      {new Date(ex.start_date).toLocaleDateString()} – {new Date(ex.end_date).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 px-3 text-[11px] font-mono">
                      {ex.subjects_count || 0} subj · {ex.routines_count || 0} rt · {ex.candidates_count || 0} cand
                    </td>
                    <td className="py-2.5 px-3"><span className="magic-pill text-[10px] capitalize">{ex.status}</span></td>
                    <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                      <button type="button" onClick={() => inspectExam(ex.id)} className="text-primary hover:underline font-medium cursor-pointer">
                        {t('Manage')} →
                      </button>
                      <button type="button" onClick={() => openEditExam(ex)} className="p-1 text-fg-muted hover:text-primary cursor-pointer"><FiEdit2 /></button>
                      <button type="button" onClick={() => handleDeleteExam(ex.id)} className="p-1 text-fg-muted hover:text-primary cursor-pointer"><FiTrash2 /></button>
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
