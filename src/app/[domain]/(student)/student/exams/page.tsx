'use client';
import React, { useEffect, useState, useCallback } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { FiCalendar, FiClock, FiCheckCircle, FiPlay, FiAward, FiBook, FiX } from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function StudentExamsPage() {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [exams, setExams] = useState<any[]>([]);
  const [routines, setRoutines] = useState<any[]>([]);
  const [onlinePapers, setOnlinePapers] = useState<any[]>([]);
  const [student, setStudent] = useState<any>(null);
  const [loading, setLoading] = useState<any>(true);
  const [applyingExamId, setApplyingExamId] = useState<any>(null);
  const [retakeExam, setRetakeExam] = useState<any>(null);
  const [selectedSubjectIds, setSelectedSubjectIds] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<any>(null);

  // Online Exam Runner state
  const [activeRunner, setActiveRunner] = useState<any>(null);
  const [runnerAnswers, setRunnerAnswers] = useState<Record<string, any>>({});
  const [submittingExam, setSubmittingExam] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState<number | null>(null);

  const fetchStudentExams = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint('student/exams'));
      if (res.ok) {
        const data = await res.json();
        setExams(data.exams || []);
        setRoutines(data.routines || []);
        setOnlinePapers(data.online_papers || []);
        setStudent(data.student || null);
      }
    } catch (error) {
      console.error('Error fetching student exams:', error);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    fetchStudentExams();
  }, [fetchStudentExams]);

  useEffect(() => {
    if (!activeRunner || activeRunner.is_finished || secondsLeft === null) return;
    if (secondsLeft <= 0) return;
    const t = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(t);
  }, [activeRunner, secondsLeft]);

  const handleApply = async (examId: any, academicSubjectIds?: number[]) => {
    setApplyingExamId(examId);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('student/exams/apply'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          exam_id: examId,
          academic_subject_ids: academicSubjectIds && academicSubjectIds.length > 0 ? academicSubjectIds : undefined,
        }),
      });
      const resData = await res.json();
      if (!res.ok || !resData.success) {
        setFeedback({ type: 'error', examId, text: resData.error || 'Failed to register for examination.' });
      } else {
        setFeedback({
          type: 'success',
          examId,
          text: resData.message || 'Registration submitted successfully!',
        });
        setRetakeExam(null);
        setSelectedSubjectIds([]);
        await fetchStudentExams();
      }
    } catch {
      setFeedback({ type: 'error', examId, text: 'Network connection error while submitting registration.' });
    } finally {
      setApplyingExamId(null);
    }
  };

  const openRetakeSelector = (exam: any) => {
    setRetakeExam(exam);
    const defaultIds = (exam.exam_subjects || []).map((s: any) => Number(s.academic_subject_id)).filter(Boolean);
    setSelectedSubjectIds(defaultIds);
  };

  const openOnlinePaper = async (paperId: number) => {
    try {
      const res = await fetch(`${getApiEndpoint('student/exams/attempt')}?paper_id=${paperId}`);
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Unable to open online exam.');
        return;
      }
      setActiveRunner(data);
      setRunnerAnswers(data.attempt?.answers || {});
      if (!data.is_finished && data.paper?.duration_minutes) {
        const startedAt = data.attempt?.started_at ? new Date(data.attempt.started_at).getTime() : Date.now();
        const totalSec = Number(data.paper.duration_minutes) * 60;
        const elapsed = Math.floor((Date.now() - startedAt) / 1000);
        setSecondsLeft(Math.max(0, totalSec - elapsed));
      } else {
        setSecondsLeft(null);
      }
    } catch {
      toast.error('Failed to start online exam.');
    }
  };

  const handleSubmitOnlineExam = async () => {
    if (!activeRunner?.paper?.id) return;
    setSubmittingExam(true);
    try {
      const res = await fetch(getApiEndpoint('student/exams/attempt'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'submit',
          paper_id: activeRunner.paper.id,
          answers: runnerAnswers,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'Submission failed.');
        return;
      }
      toast.success(data.message || 'Online exam submitted!');
      await openOnlinePaper(activeRunner.paper.id);
      await fetchStudentExams();
    } finally {
      setSubmittingExam(false);
    }
  };

  if (loading) {
    return <TenantLoader fullScreen={false} />;
  }

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  return (
    <div className="w-full space-y-5 pb-8">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-border gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg tracking-tight">
            {__t("Examinations, Routines & Online Papers")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {[student?.department_name, student?.class_name, student?.semester_name, student?.section_name, student?.session_name].filter(Boolean).join(' • ') || 'Student Portal'} {"— "}{__t("Register for exams, view routines, and take public online exams")}{"."}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={tenantUrl('/student/cards')}
            className="magic-btn-secondary py-1.5 px-3 text-xs font-medium cursor-pointer"
          >
            {__t("Admit Cards Desk")}</Link>
          <Link
            href={tenantUrl('/student/fees')}
            className="magic-btn-primary py-1.5 px-3 text-xs font-medium cursor-pointer shadow-xs"
          >
            {__t("Pay Exam Fees")}</Link>
        </div>
      </div>

      {feedback && (
        <div
          className={`w-full px-3 py-2 rounded-md text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-secondary-soft text-secondary-dark border-secondary-border dark:text-secondary-light'
              : 'bg-primary-soft text-primary-dark border-primary-border dark:text-primary-light'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Inline Online Exam Runner */}
      {activeRunner && (
        <div className="magic-card border-primary-border w-full shadow-xs overflow-hidden">
          <div className="flex items-center justify-between px-5 py-3.5 border-b border-border bg-surface-muted">
            <div>
              <h3 className="text-sm font-bold text-fg">{activeRunner.paper?.title}</h3>
              <p className="text-[11px] text-fg-muted tabular-nums">
                {activeRunner.paper?.subject_name || 'Online Exam'} {"• "}{__t("Total Marks")}{":"}{' '}{activeRunner.paper?.total_marks}
              </p>
            </div>
            <div className="flex items-center gap-3">
              {secondsLeft !== null && !activeRunner.is_finished && (
                <span className="magic-pill-primary font-mono tabular-nums text-xs font-bold">
                  <FiClock className="inline mr-1" /> {formatTimer(secondsLeft)}
                </span>
              )}
              <button type="button" onClick={() => setActiveRunner(null)} className="p-1 text-fg-muted hover:text-fg cursor-pointer">
                <FiX className="text-lg" />
              </button>
            </div>
          </div>

          {activeRunner.is_finished && (
            <div className="px-5 py-3 bg-secondary-soft border-b border-secondary-border flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="font-semibold text-secondary-dark dark:text-secondary-light tabular-nums">
                {__t("Score Obtained")}{":"}{' '}<strong className="font-mono text-sm">{activeRunner.attempt?.score_obtained}</strong> / {activeRunner.paper?.total_marks}
                {' '}{"• "}{__t("Correct")}{":"}{' '}{activeRunner.attempt?.total_correct} {"• "}{__t("Wrong")}{":"}{' '}{activeRunner.attempt?.total_wrong}
              </div>
              <span className="magic-pill font-semibold uppercase text-[10px]">
                {activeRunner.attempt?.is_evaluated ? 'Evaluated & Synced' : 'Pending Written Grading'}
              </span>
            </div>
          )}

          <div className="p-5 space-y-4">
            {activeRunner.paper?.instructions && (
              <div className="p-3 rounded-lg bg-surface-muted border border-border text-xs text-fg">
                <strong>{__t("Instructions")}{":"}</strong> {activeRunner.paper.instructions}
              </div>
            )}

            {(activeRunner.questions || []).map((q: any, idx: number) => {
              const qKey = String(q.id);
              const val = runnerAnswers[qKey];
              const isWritten = q.question_type === 'short_answer' || q.question_type === 'essay';
              const isMulti = q.question_type === 'multiple_select';

              return (
                <div key={q.id} className="p-4 rounded-xl border border-border space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-xs font-semibold text-fg">
                      {idx + 1}. {q.question_text}
                    </p>
                    <span className="text-[10px] font-mono tabular-nums text-fg-muted shrink-0">{q.marks}m</span>
                  </div>

                  {isWritten ? (
                    <textarea
                      rows={q.question_type === 'essay' ? 4 : 2}
                      disabled={activeRunner.is_finished}
                      placeholder={__t("Write your answer here...")}
                      value={typeof val === 'string' ? val : val?.text_answer || ''}
                      onChange={(e) => setRunnerAnswers({ ...runnerAnswers, [qKey]: e.target.value })}
                      className="input-style text-xs"
                    />
                  ) : (
                    <div className="space-y-1.5">
                      {(q.options || []).map((opt: any) => {
                        const selectedIds: number[] = isMulti
                          ? Array.isArray(val)
                            ? val.map(Number)
                            : Array.isArray(val?.option_ids)
                              ? val.option_ids.map(Number)
                              : []
                          : [];
                        const isChecked = isMulti
                          ? selectedIds.includes(Number(opt.id))
                          : Number(val?.option_id ?? val) === Number(opt.id);

                        return (
                          <label
                            key={opt.id}
                            className={`flex items-center gap-2.5 p-2 rounded-lg border text-xs cursor-pointer transition ${
                              activeRunner.is_finished && opt.is_correct
                                ? 'border-secondary-border bg-secondary-soft'
                                : isChecked
                                  ? 'border-primary-border bg-primary-soft'
                                  : 'border-border hover:bg-surface-hover'
                            }`}
                          >
                            <input
                              type={isMulti ? 'checkbox' : 'radio'}
                              name={`q-${q.id}`}
                              disabled={activeRunner.is_finished}
                              checked={isChecked}
                              onChange={() => {
                                if (isMulti) {
                                  const nextIds = isChecked
                                    ? selectedIds.filter((id) => id !== Number(opt.id))
                                    : [...selectedIds, Number(opt.id)];
                                  setRunnerAnswers({ ...runnerAnswers, [qKey]: nextIds });
                                } else {
                                  setRunnerAnswers({ ...runnerAnswers, [qKey]: Number(opt.id) });
                                }
                              }}
                            />
                            <span className="flex-1 text-fg">{opt.option_text}</span>
                            {activeRunner.is_finished && opt.is_correct && (
                              <span className="text-[10px] font-bold text-secondary-dark dark:text-secondary-light">{__t("Correct Answer")}</span>
                            )}
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {!activeRunner.is_finished && (
            <div className="flex items-center justify-end gap-2 px-5 py-3 border-t border-border">
              <button
                type="button"
                onClick={() => setActiveRunner(null)}
                className="magic-btn-secondary py-1.5 text-xs cursor-pointer"
              >
                {__t("Save & Close")}</button>
              <button
                type="button"
                onClick={handleSubmitOnlineExam}
                disabled={submittingExam}
                className="px-4 py-1.5 rounded-md text-xs font-semibold bg-secondary hover:bg-secondary-dark text-light cursor-pointer disabled:opacity-50 transition-colors"
              >
                {submittingExam ? 'Submitting...' : 'Submit Final Answers'}
              </button>
            </div>
          )}
        </div>
      )}

      {/* Online Public Exam Papers */}
      {onlinePapers.length > 0 && (
        <div className="w-full magic-card p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5">
                <FiAward className="text-primary" /> {__t("Public Online Exam Papers")}</h2>
              <p className="text-xs text-fg-muted">{__t("Take published online assessments directly in your portal with instant score tracking.")}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {onlinePapers.map((p: any) => {
              const isSubmitted = p.attempt_status === 'submitted' || p.attempt_status === 'evaluated';
              return (
                <div key={p.id} className="border border-border rounded-lg p-3.5 space-y-2.5 bg-surface hover:border-border-hover transition-colors">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-xs font-bold text-fg">{p.title}</h3>
                      <p className="text-[11px] text-fg-muted">
                        {p.subject_name || 'Subject'} {p.exam_name ? `• ${p.exam_name}` : ''}
                      </p>
                    </div>
                    <span className="magic-pill-primary text-[10px] font-semibold uppercase tabular-nums">
                      {p.duration_minutes} {__t("mins")}</span>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-fg-muted tabular-nums">
                    <span>{__t("Questions")}{":"}{' '}<strong className="font-mono text-fg">{p.question_count}</strong></span>
                    <span>{__t("Marks")}{":"}{' '}<strong className="font-mono text-fg">{p.total_marks}</strong> {"("}{__t("Pass")}{' '}{p.pass_marks})</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-border">
                    {isSubmitted ? (
                      <div className="flex items-center gap-2 text-xs">
                        <span className="inline-flex items-center gap-1 text-secondary-dark dark:text-secondary-light font-semibold tabular-nums">
                          <FiCheckCircle /> {__t("Score")}{":"}{' '}<strong className="font-mono">{p.score_obtained} / {p.total_marks}</strong>
                        </span>
                        {!p.is_evaluated && <span className="text-[10px] text-primary">{"("}{__t("Pending teacher review")}{")"}</span>}
                      </div>
                    ) : (
                      <span className="text-[11px] text-fg-subtle">
                        {p.attempt_status === 'in_progress' ? 'Attempt in progress' : 'Ready to attempt'}
                      </span>
                    )}

                    <button
                      onClick={() => openOnlinePaper(p.id)}
                      className="magic-btn-primary py-1 px-3 text-xs font-semibold cursor-pointer"
                    >
                      <FiPlay className="text-[10px]" />
                      {isSubmitted ? 'View Result' : p.attempt_status === 'in_progress' ? 'Resume Exam' : 'Start Exam'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Examinations List */}
      {exams.length === 0 ? (
        <div className="w-full magic-card p-8 text-center space-y-1">
          <p className="text-xs font-medium text-fg">{__t("No Examinations Scheduled")}</p>
          <p className="text-xs text-fg-subtle">{__t("There are currently no active or published examinations for your academic scope.")}</p>
        </div>
      ) : (
        <div className="w-full magic-card p-4 sm:p-5 space-y-3">
          <div className="pb-1 border-b border-border">
            <h2 className="text-sm font-semibold text-fg">{__t("Scheduled Assessments Roster")}</h2>
            <p className="text-xs text-fg-muted mt-0.5">
              {__t("Review examination dates, category (online/offline), candidate status, and fee clearance.")}</p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-fg-muted bg-surface-muted">
                  <th className="py-2.5 px-3 font-medium">{__t("Exam Name")}</th>
                  <th className="py-2.5 px-3 font-medium">{__t("Category")}</th>
                  <th className="py-2.5 px-3 font-medium">{__t("Term")}</th>
                  <th className="py-2.5 px-3 font-medium">{__t("Start – End Date")}</th>
                  <th className="py-2.5 px-3 font-medium">{__t("Exam Fee")}</th>
                  <th className="py-2.5 px-3 font-medium text-center">{__t("Registration")}</th>
                  <th className="py-2.5 px-3 text-right font-medium">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {exams.map((exam: any) => {
                  const isRegistered = Boolean(exam.candidate_id);
                  const isFeePaid = (exam.payment_status || '').toLowerCase() === 'paid';
                  const baseFee = parseFloat(exam.base_fee_amount || 0);
                  const perSubFee = parseFloat(exam.per_subject_fee_amount || 0);
                  const feeAmount = parseFloat(exam.exam_fee_amount || 0);
                  const isRetakeOrIrregular = Boolean(exam.allow_irregular) || ['improvement', 'retake', 'supplementary'].includes(exam.exam_type || '');
                  const hasSubjectsToChoose = exam.registration_mode !== 'auto' && Array.isArray(exam.exam_subjects) && exam.exam_subjects.length > 0;
                  const canSelfRegister = exam.registration_mode !== 'auto';
                  return (
                    <tr key={exam.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3 font-medium text-fg">
                        <div>{exam.name}</div>
                        <div className="text-[10px] text-fg-muted">
                          {exam.exam_type && exam.exam_type !== 'regular' ? <span className="uppercase font-semibold text-primary mr-1.5">{exam.exam_type}</span> : null}
                          {[exam.class_name, exam.semester_name].filter(Boolean).join(' • ')}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={exam.exam_category === 'online' ? 'magic-pill-primary text-[10px] font-semibold uppercase' : 'magic-pill text-[10px] font-semibold uppercase'}>
                          {exam.exam_category || 'offline'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="magic-pill-primary text-[10px] font-medium">
                          {exam.term || 'Term Final'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-fg-muted whitespace-nowrap">
                        {exam.start_date ? new Date(exam.start_date).toLocaleDateString('en-GB') : 'TBA'} –{' '}
                        {exam.end_date ? new Date(exam.end_date).toLocaleDateString('en-GB') : 'TBA'}
                      </td>
                      <td className="py-2.5 px-3 font-mono tabular-nums text-fg">
                        {isRegistered
                          ? feeAmount > 0 ? `৳${feeAmount.toFixed(2)}` : 'Free / Included'
                          : perSubFee > 0
                            ? `${baseFee > 0 ? `৳${baseFee.toFixed(0)} + ` : ''}৳${perSubFee.toFixed(0)}/subj`
                            : baseFee > 0
                              ? `৳${baseFee.toFixed(2)}`
                              : 'Free / Included'}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {isRegistered ? (
                          <span className="magic-pill-secondary text-[10px] font-medium">
                            {__t("Registered")}</span>
                        ) : (
                          <span className="magic-pill text-[10px] font-medium">
                            {__t("Not Registered")}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {!isRegistered ? (
                            canSelfRegister ? (
                              <button
                                type="button"
                                disabled={applyingExamId === exam.id}
                                onClick={() => hasSubjectsToChoose ? openRetakeSelector(exam) : handleApply(exam.id)}
                                className="px-3 py-1 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-medium cursor-pointer shadow-xs transition disabled:opacity-50"
                              >
                                {applyingExamId === exam.id ? 'Registering...' : hasSubjectsToChoose ? 'Select Subjects & Register' : 'Register'}
                              </button>
                            ) : (
                              <span className="text-[10px] font-medium text-fg-subtle">
                                {__t("Admin / Head Auto-Assigned")}
                              </span>
                            )
                          ) : !isFeePaid && feeAmount > 0 ? (
                            <Link
                              href={tenantUrl('/student/fees')}
                              className="px-2.5 py-1 rounded border border-primary-border text-primary bg-primary-soft hover:opacity-90 text-xs font-medium transition"
                            >
                              {__t("Pay Fee")}</Link>
                          ) : (
                            <Link
                              href={tenantUrl('/student/cards')}
                              className="magic-btn-secondary py-1 px-2.5 text-xs font-medium"
                            >
                              {__t("Admit Card")}</Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Inline Improvement / Retake Subject Selection Panel */}
      {retakeExam && (
        <div className="w-full magic-card border-primary-border p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h2 className="text-sm font-semibold text-fg">
                {__t("Select Subjects for")}{' '}{retakeExam.name}
              </h2>
              <p className="text-xs text-fg-muted mt-0.5">
                Choose subjects to register for ({retakeExam.exam_type || 'retake'}). Total calculated fee:{' '}
                <strong className="font-mono tabular-nums text-fg">
                  ৳{(parseFloat(retakeExam.base_fee_amount || 0) + parseFloat(retakeExam.per_subject_fee_amount || 0) * selectedSubjectIds.length).toFixed(2)}
                </strong>
              </p>
            </div>
            <button type="button" onClick={() => setRetakeExam(null)} className="p-1 text-fg-muted hover:text-fg cursor-pointer">
              <FiX className="text-lg" />
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {(retakeExam.exam_subjects || []).map((sub: any) => {
              const idNum = Number(sub.academic_subject_id);
              const checked = selectedSubjectIds.includes(idNum);
              return (
                <label
                  key={sub.id}
                  className={`flex items-center gap-2 p-2.5 rounded-lg border text-xs cursor-pointer ${
                    checked ? 'border-primary-border bg-primary-soft' : 'border-border'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() =>
                      setSelectedSubjectIds((prev) =>
                        checked ? prev.filter((x) => x !== idNum) : [...prev, idNum]
                      )
                    }
                    className="rounded accent-primary"
                  />
                  <span className="font-medium text-fg">{sub.subject_name}</span>
                  <span className="text-[10px] font-mono text-fg-subtle">({sub.subject_code})</span>
                </label>
              );
            })}
          </div>
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
            <button type="button" onClick={() => setRetakeExam(null)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
              {__t("Cancel")}</button>
            <button
              type="button"
              disabled={selectedSubjectIds.length === 0 || applyingExamId === retakeExam.id}
              onClick={() => handleApply(retakeExam.id, selectedSubjectIds)}
              className="px-4 py-1.5 rounded-md bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50 transition-colors"
            >
              {applyingExamId === retakeExam.id ? 'Registering...' : `Confirm Registration (${selectedSubjectIds.length} Subjects)`}
            </button>
          </div>
        </div>
      )}

      {/* Real Exam Routines Table */}
      {routines.length > 0 && (
        <div className="w-full magic-card p-4 sm:p-5 space-y-3">
          <div className="pb-1 border-b border-border">
            <h2 className="text-sm font-semibold text-fg flex items-center gap-1.5">
              <FiCalendar className="text-primary" /> {__t("Subject Exam Routine")}</h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border text-fg-muted bg-surface-muted">
                  <th className="py-2 px-3">{__t("Date")}</th>
                  <th className="py-2 px-3">{__t("Exam")}</th>
                  <th className="py-2 px-3">{__t("Subject")}</th>
                  <th className="py-2 px-3">{__t("Time")}</th>
                  <th className="py-2 px-3">{__t("Room / Hall")}</th>
                  <th className="py-2 px-3">{__t("Invigilator")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {routines.map((rt: any) => (
                  <tr key={rt.id} className="hover:bg-surface-hover">
                    <td className="py-2 px-3 font-mono tabular-nums font-semibold text-fg">
                      {rt.exam_date ? new Date(rt.exam_date).toLocaleDateString('en-GB') : 'TBA'}
                    </td>
                    <td className="py-2 px-3 text-fg">{rt.exam_name}</td>
                    <td className="py-2 px-3 font-semibold text-fg">
                      <span className="inline-flex items-center gap-1"><FiBook className="text-[10px] text-fg-subtle" /> {rt.subject_name}</span>
                      {rt.subject_code && <span className="ml-1 font-mono text-[10px] text-fg-subtle">({rt.subject_code})</span>}
                    </td>
                    <td className="py-2 px-3 font-mono tabular-nums text-fg-muted">
                      <span className="inline-flex items-center gap-1"><FiClock className="text-[10px] text-fg-subtle" /> {rt.start_time} – {rt.end_time}</span>
                    </td>
                    <td className="py-2 px-3 text-fg-muted">{rt.room_number || 'Exam Hall'}</td>
                    <td className="py-2 px-3 text-fg-muted">{rt.invigilator_name || 'TBA'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
