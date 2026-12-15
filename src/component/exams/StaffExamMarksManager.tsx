'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiAward, FiSave, FiUsers } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function StaffExamMarksManager({ title = 'Exam Mark Entry & Update' }: { title?: string }) {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [academicConfig, setAcademicConfig] = useState<any>({
    use_department: false,
    use_session: true,
    use_class: true,
    use_section: false,
  });
  const [meta, setMeta] = useState<any>({ exams: [], departments: [], sessions: [], classes: [], sections: [], subjects: [], academic_subjects: [], exam_subjects: [] });
  const [examId, setExamId] = useState('');
  const [departmentId, setDepartmentId] = useState('all');
  const [sessionId, setSessionId] = useState('all');
  const [classId, setClassId] = useState('all');
  const [sectionId, setSectionId] = useState('all');
  const [academicSubjectId, setAcademicSubjectId] = useState('');
  const [fullMarks, setFullMarks] = useState('100');
  const [passMarks, setPassMarks] = useState('33');
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    async function loadMeta() {
      const res = await fetch(getApiEndpoint('exams/meta'));
      if (res.ok) {
        const data = await res.json();
        if (data.academic_config) setAcademicConfig(data.academic_config);
        setMeta({
          exams: data.exams || [],
          departments: data.departments || [],
          sessions: data.sessions || [],
          classes: data.classes || [],
          sections: data.sections || [],
          subjects: data.subjects || [],
          academic_subjects: data.academic_subjects || [],
          exam_subjects: data.exam_subjects || [],
        });
        if (data.exams?.[0]) setExamId(String(data.exams[0].id));
      }
    }
    loadMeta();
  }, [getApiEndpoint]);

  const availableSubjects = React.useMemo(() => {
    if (!examId) return meta.academic_subjects || [];
    const examLinked = (meta.exam_subjects || []).filter((es: any) => String(es.exam_id) === String(examId));
    if (examLinked.length > 0) return examLinked;
    const selectedEx = (meta.exams || []).find((ex: any) => String(ex.id) === String(examId));
    return (meta.academic_subjects || []).filter((was: any) =>
      (!selectedEx?.department_id || !was.department_id || String(selectedEx.department_id) === String(was.department_id)) &&
      (!selectedEx?.class_id || !was.class_id || String(selectedEx.class_id) === String(was.class_id))
    );
  }, [examId, meta.academic_subjects, meta.exam_subjects, meta.exams]);

  const selectedAcadSubj = availableSubjects.find(
    (item: any) => String(item.academic_subject_id || item.id) === String(academicSubjectId)
  );

  const loadRoster = useCallback(async () => {
    if (!examId || !academicSubjectId) {
      toast.error('Select Examination and Academic Subject.');
      return;
    }
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        mode: 'roster',
        exam_id: examId,
        academic_subject_id: academicSubjectId,
        department_id: departmentId,
        session_id: sessionId,
        class_id: classId,
        section_id: sectionId,
      });
      if (selectedAcadSubj?.subject_id) {
        qs.set('subject_id', String(selectedAcadSubj.subject_id));
      }
      const res = await fetch(`${getApiEndpoint('exams/marks')}?${qs.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setStudents(data.students || []);
        if (data.subject_defaults?.full_marks !== undefined) setFullMarks(String(data.subject_defaults.full_marks));
        if (data.subject_defaults?.pass_marks !== undefined) setPassMarks(String(data.subject_defaults.pass_marks));
      }
    } finally {
      setLoading(false);
    }
  }, [academicSubjectId, classId, departmentId, examId, getApiEndpoint, sectionId, selectedAcadSubj, sessionId]);

  const handleSave = async () => {
    if (!examId || !academicSubjectId || students.length === 0) return;
    setSaving(true);
    try {
      const payloadMarks = students.map((s: any) => ({
        student_id: s.student_id,
        marks_obtained: s.marks_obtained !== null && s.marks_obtained !== undefined && s.marks_obtained !== '' ? Number(s.marks_obtained) : 0,
        full_marks: Number(s.full_marks || fullMarks || 100),
        pass_marks: Number(s.pass_marks || passMarks || 33),
        is_absent: Boolean(s.is_absent),
        remarks: s.remarks || '',
      }));
      const res = await fetch(getApiEndpoint('exams/marks'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_marks',
          exam_id: Number(examId),
          academic_subject_id: Number(academicSubjectId),
          subject_id: selectedAcadSubj?.subject_id ? Number(selectedAcadSubj.subject_id) : undefined,
          full_marks: Number(fullMarks || 100),
          pass_marks: Number(passMarks || 33),
          marks: payloadMarks,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Marks saved.');
        loadRoster();
      } else {
        toast.error(data.error || 'Failed to save marks.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiAward className="text-primary" /> {title}
          </h1>
          <p className="text-xs text-slate-500">Enter or update student subject marks (manual &amp; online-synced).</p>
        </div>
        {students.length > 0 && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50"
          >
            <FiSave /> {saving ? 'Saving...' : 'Save All Marks'}
          </button>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Examination")}{" *"}</label>
          <select value={examId} onChange={(e) => { setExamId(e.target.value); setAcademicSubjectId(''); setStudents([]); }} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            <option value="">{t("Select Exam")}</option>
            {meta.exams.map((ex: any) => (
              <option key={ex.id} value={ex.id}>{ex.name} ({ex.term} • {ex.exam_category || 'offline'})</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Academic Subject")}{" *"}</label>
          <select
            value={academicSubjectId}
            onChange={(e) => {
              const val = e.target.value;
              setAcademicSubjectId(val);
              const found = availableSubjects.find((item: any) => String(item.academic_subject_id || item.id) === String(val));
              if (found) {
                if (found.full_marks !== undefined) setFullMarks(String(Number(found.full_marks)));
                if (found.pass_marks !== undefined) setPassMarks(String(Number(found.pass_marks)));
              }
            }}
            className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
          >
            <option value="">{t("Select Academic Subject")}</option>
            {availableSubjects.map((sub: any) => {
              const sc = [sub.department_name, sub.class_name, sub.section_name].filter(Boolean).join(' • ');
              return (
                <option key={sub.academic_subject_id || sub.id} value={sub.academic_subject_id || sub.id}>
                  {sub.subject_name} ({sub.subject_code}){sc ? ` — ${sc}` : ''}
                </option>
              );
            })}
          </select>
        </div>

        {academicConfig.use_department && (
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Department")}</label>
            <select value={departmentId} onChange={(e) => setDepartmentId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="all">{t("Exam Default / All")}</option>
              {meta.departments.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
            </select>
          </div>
        )}

        {academicConfig.use_session && (
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Session")}</label>
            <select value={sessionId} onChange={(e) => setSessionId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="all">{t("Exam Default / All")}</option>
              {meta.sessions.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>
        )}

        {academicConfig.use_class && (
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Class")}</label>
            <select value={classId} onChange={(e) => setClassId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="all">{t("Exam Default / All")}</option>
              {meta.classes.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
          </div>
        )}

        {academicConfig.use_section && (
          <div>
            <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Section")}</label>
            <select value={sectionId} onChange={(e) => setSectionId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
              <option value="all">{t("Exam Default / All")}</option>
              {meta.sections.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>
        )}

        <div>
          <label className="block text-[10px] font-semibold uppercase text-slate-400 mb-1">{t("Full / Pass")}</label>
          <div className="flex items-center gap-1">
            <input type="number" value={fullMarks} onChange={(e) => setFullMarks(e.target.value)} className="w-16 text-xs px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
            <input type="number" value={passMarks} onChange={(e) => setPassMarks(e.target.value)} className="w-16 text-xs px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono" />
          </div>
        </div>

        <button onClick={loadRoster} disabled={loading} className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white hover:opacity-90 cursor-pointer">
          <FiUsers /> {loading ? 'Loading...' : 'Load Roster'}
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
            <tr>
              <th className="px-3 py-2.5">{t("Student")}</th>
              <th className="px-3 py-2.5">{t("Scope")}</th>
              <th className="px-3 py-2.5 text-center">{t("Marks Obtained")}</th>
              <th className="px-3 py-2.5 text-center">{t("Absent")}</th>
              <th className="px-3 py-2.5">{t("Grade")}</th>
              <th className="px-3 py-2.5">{t("Source")}</th>
              <th className="px-3 py-2.5">{t("Remarks")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {students.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-3 py-10 text-center text-slate-400">
                  Select Examination &amp; Subject and click &quot;Load Roster&quot;.
                </td>
              </tr>
            ) : (
              students.map((st: any, idx: number) => (
                <tr key={st.student_id}>
                  <td className="px-3 py-2">
                    <div className="font-semibold text-slate-900 dark:text-white">{st.student_name}</div>
                    <div className="text-[10px] font-mono text-slate-400">{t("Roll")}{":"}{' '}{st.roll_no || 'N/A'} {"• "}{t("Reg")}{":"}{' '}{st.registration_no || 'N/A'}</div>
                  </td>
                  <td className="px-3 py-2 text-[11px] text-slate-500">
                    {[st.department_name, st.class_name, st.section_name].filter(Boolean).join(' • ') || 'N/A'}
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      disabled={Boolean(st.is_absent)}
                      value={st.marks_obtained ?? ''}
                      onChange={(e) => {
                        const next = [...students];
                        next[idx] = { ...next[idx], marks_obtained: e.target.value };
                        setStudents(next);
                      }}
                      className="w-20 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-center font-mono font-bold disabled:opacity-40"
                    />
                  </td>
                  <td className="px-3 py-2 text-center">
                    <input
                      type="checkbox"
                      checked={Boolean(st.is_absent)}
                      onChange={(e) => {
                        const next = [...students];
                        next[idx] = { ...next[idx], is_absent: e.target.checked };
                        setStudents(next);
                      }}
                    />
                  </td>
                  <td className="px-3 py-2 font-mono font-bold text-primary">{st.grade_name || '—'}</td>
                  <td className="px-3 py-2">
                    <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase ${st.mark_source === 'online' ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/25' : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
                      {st.mark_source || 'manual'}
                    </span>
                  </td>
                  <td className="px-3 py-2">
                    <input
                      type="text"
                      value={st.remarks || ''}
                      onChange={(e) => {
                        const next = [...students];
                        next[idx] = { ...next[idx], remarks: e.target.value };
                        setStudents(next);
                      }}
                      className="w-full px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
