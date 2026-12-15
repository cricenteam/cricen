'use client';
import React, { useEffect, useState, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiAward, FiCheckCircle, FiCpu, FiGlobe, FiPrinter, FiEye, FiX } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { printSingleMarkSheet } from 'src/lib/receipts/singleMarkSheet';
import useTranslation from 'next-translate/useTranslation';

export default function StaffExamResultsManager({
  title = 'Examination Results & Marksheets',
}: {
  title?: string;
}) {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [exams, setExams] = useState<any[]>([]);
  const [grades, setGrades] = useState<any[]>([]);
  const [examId, setExamId] = useState('');
  const [results, setResults] = useState<any[]>([]);
  const [marks, setMarks] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [inspectResult, setInspectResult] = useState<any>(null);

  useEffect(() => {
    async function loadMeta() {
      const res = await fetch(getApiEndpoint('exams/meta'));
      if (res.ok) {
        const data = await res.json();
        setExams(data.exams || []);
        setGrades(data.grades || []);
        if (data.exams?.[0]) setExamId(String(data.exams[0].id));
      }
    }
    loadMeta();
  }, [getApiEndpoint]);

  const loadResults = useCallback(async () => {
    if (!examId) return;
    setLoading(true);
    try {
      const res = await fetch(`${getApiEndpoint('exams/marks')}?mode=mark_sheets&exam_id=${examId}`);
      if (res.ok) {
        const data = await res.json();
        setResults(data.mark_sheets || data.results || []);
        setMarks(data.marks || []);
        if (data.grades) setGrades(data.grades);
      }
    } finally {
      setLoading(false);
    }
  }, [examId, getApiEndpoint]);

  useEffect(() => {
    if (examId) loadResults();
  }, [examId, loadResults]);

  const handleProcessResults = async (publishImmediately = false) => {
    if (!examId) return;
    setProcessing(true);
    try {
      const res = await fetch(getApiEndpoint('exams/marks'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'process_results',
          exam_id: Number(examId),
          publish_immediately: publishImmediately,
        }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message || 'Mark sheets processed.');
        loadResults();
      } else {
        toast.error(data.error || 'Failed to process mark sheets.');
      }
    } finally {
      setProcessing(false);
    }
  };

  const handlePublish = async (publish: boolean) => {
    if (!examId) return;
    setProcessing(true);
    try {
      const res = await fetch(getApiEndpoint('exams/marks'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'publish_results', exam_id: Number(examId), is_published: publish }),
      });
      const data = await res.json();
      if (res.ok && data.success) {
        toast.success(data.message);
        loadResults();
      } else {
        toast.error(data.error || 'Failed to update publish status.');
      }
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiAward className="text-primary" /> {title}
          </h1>
          <p className="text-xs text-slate-500">{t("Compile GPA, merit rank, publish results, and print official student marksheets.")}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select value={examId} onChange={(e) => setExamId(e.target.value)} className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800">
            <option value="">{t("Select Examination")}</option>
            {exams.map((ex: any) => (
              <option key={ex.id} value={ex.id}>{ex.name} ({ex.term} • {ex.exam_category || 'offline'})</option>
            ))}
          </select>
          <button onClick={() => handleProcessResults(false)} disabled={processing || !examId} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50">
            <FiCpu /> {t("Process Mark Sheets")}</button>
          <button onClick={() => handlePublish(true)} disabled={processing || !examId} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-secondary hover:bg-secondary-dark text-white cursor-pointer disabled:opacity-50">
            <FiGlobe /> {t("Publish Results")}</button>
          <button onClick={() => handlePublish(false)} disabled={processing || !examId} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer disabled:opacity-50">
            {t("Unpublish")}</button>
        </div>
      </div>

      {grades.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-[11px] bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl px-3.5 py-2">
          <span className="font-semibold text-slate-500 mr-1">{t("Active Grading Scale")}{":"}</span>
          {grades.map((g: any) => (
            <span key={g.id} className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono">
              {g.grade_name} ({parseFloat(g.point_numeric).toFixed(2)}): {parseFloat(g.mark_from)}-{parseFloat(g.mark_to)}%
            </span>
          ))}
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
          <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
            <tr>
              <th className="px-3 py-2.5">{t("Position")}</th>
              <th className="px-3 py-2.5">{t("Student")}</th>
              <th className="px-3 py-2.5">{t("Scope")}</th>
              <th className="px-3 py-2.5 text-center">{t("Subjects")}</th>
              <th className="px-3 py-2.5 text-center">{t("Obtained / Total")}</th>
              <th className="px-3 py-2.5 text-center">{t("Total Grade & GPA")}</th>
              <th className="px-3 py-2.5">{t("Status")}</th>
              <th className="px-3 py-2.5">{t("Published")}</th>
              <th className="px-3 py-2.5 text-right">{t("Marksheet")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {loading ? (
              <tr><td colSpan={9} className="px-3 py-10 text-center"><div className="loader loader-sm mx-auto" /></td></tr>
            ) : results.length === 0 ? (
              <tr><td colSpan={9} className="px-3 py-10 text-center text-slate-400">{t("No mark sheets processed for this exam yet. Click \"Process Mark Sheets\" after teachers enter all subject marks.")}</td></tr>
            ) : (
              results.map((r: any) => {
                const studentMarks =
                  Array.isArray(r.subjects_marks) && r.subjects_marks.length > 0
                    ? r.subjects_marks
                    : marks.filter((m: any) => String(m.student_id) === String(r.student_id));
                const pos = r.position ?? r.merit_rank;
                const totObt = r.total_obtained_marks ?? r.obtained_marks ?? 0;
                const totFull = r.total_full_marks ?? r.total_marks ?? 0;
                const gpaVal = r.total_gpa ?? r.gpa ?? 0;
                const gradeVal = r.total_grade ?? r.grade_name ?? 'N/A';
                return (
                  <tr key={r.id}>
                    <td className="px-3 py-2 font-mono font-bold">{pos ? `#${pos}` : '—'}</td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-900 dark:text-white">{r.student_name}</div>
                      <div className="text-[10px] font-mono text-slate-400">{t("Roll")}{":"}{' '}{r.roll_no || 'N/A'} {"• "}{t("Reg")}{":"}{' '}{r.registration_no || 'N/A'}</div>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-slate-500">
                      {[r.department_name, r.class_name, r.section_name, r.session_name].filter(Boolean).join(' • ') || 'N/A'}
                    </td>
                    <td className="px-3 py-2 text-center font-mono">{r.total_subjects ?? studentMarks.length}</td>
                    <td className="px-3 py-2 text-center font-mono font-bold">
                      {totObt} / {totFull}
                      {r.percentage !== undefined && <span className="block text-[10px] text-slate-400 font-normal">{Number(r.percentage).toFixed(1)}%</span>}
                    </td>
                    <td className="px-3 py-2 text-center font-mono">
                      <span className="font-bold text-primary">{Number(gpaVal).toFixed(2)}</span> ({gradeVal})
                    </td>
                    <td className="px-3 py-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${r.result_status === 'passed' ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30' : 'bg-primary/10 text-primary-dark dark:text-primary-light border border-primary/25'}`}>
                        {r.result_status}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {r.is_published ? <FiCheckCircle className="text-secondary-dark dark:text-secondary-light" /> : <span className="text-slate-400">{t("Draft")}</span>}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => setInspectResult({ result: r, marks: studentMarks })}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-primary/40 cursor-pointer"
                      >
                        <FiEye /> {t("Breakdown")}</button>
                      <button
                        onClick={() =>
                          printSingleMarkSheet({
                            student: {
                              name: r.student_name,
                              roll: r.roll_no,
                              registration_number: r.registration_no,
                              class_name: r.class_name,
                              section_name: r.section_name,
                              session_name: r.session_name,
                              father_name: r.father_name,
                              mother_name: r.mother_name,
                            },
                            exam: { name: r.exam_name, term: r.exam_term },
                            result: r,
                            marks: studentMarks,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-primary text-white hover:bg-primary-dark cursor-pointer"
                      >
                        <FiPrinter /> {t("Print")}</button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {inspectResult && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 w-full max-w-2xl shadow-xl overflow-hidden max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {t("Subject-wise Result Breakdown")}{" —"}{' '}{inspectResult.result?.student_name}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">
                  {t("Average")}{":"}{' '}{Number(inspectResult.result?.percentage || 0).toFixed(2)}{"% • "}{t("GPA")}{":"}{' '}{Number(inspectResult.result?.total_gpa ?? inspectResult.result?.gpa ?? 0).toFixed(2)} {"• "}{t("Grade")}{":"}{' '}{inspectResult.result?.total_grade ?? inspectResult.result?.grade_name}
                </p>
              </div>
              <button type="button" onClick={() => setInspectResult(null)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX className="w-4 h-4" />
              </button>
            </div>
            <div className="p-4 overflow-y-auto">
              <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800 border border-slate-200 dark:border-slate-800 rounded-lg">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
                  <tr>
                    <th className="px-3 py-2">{t("Subject")}</th>
                    <th className="px-3 py-2 text-center">{t("Obtained")}</th>
                    <th className="px-3 py-2 text-center">{t("Full / Pass")}</th>
                    <th className="px-3 py-2 text-center">{t("Grade")}</th>
                    <th className="px-3 py-2 text-center">{t("Point")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {(inspectResult.marks || []).map((sm: any, idx: number) => (
                    <tr key={idx}>
                      <td className="px-3 py-2 font-medium">
                        {sm.subject_name} <span className="text-[10px] font-mono text-slate-400">{sm.subject_code}</span>
                        {sm.is_optional && <span className="ml-1.5 text-[9px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">{t("Optional")}</span>}
                      </td>
                      <td className="px-3 py-2 text-center font-mono font-bold">{sm.is_absent ? 'ABS' : sm.marks_obtained}</td>
                      <td className="px-3 py-2 text-center font-mono">{sm.full_marks} / {sm.pass_marks}</td>
                      <td className="px-3 py-2 text-center font-mono font-bold text-primary dark:text-primary-light">{sm.grade_name}</td>
                      <td className="px-3 py-2 text-center font-mono">{Number(sm.grade_point || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
