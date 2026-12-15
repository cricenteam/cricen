'use client';
import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import {
  FiFileText,
  FiCalendar,
  FiPlus,
  FiPrinter,
  FiTrash2,
  FiEdit2,
  FiEye,
  FiLock,
  FiGlobe,
  FiCheckCircle,
  FiUsers,
  FiX,
} from 'react-icons/fi';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { printExamPaper } from 'src/lib/receipts/examPaperPrint';
import useTranslation from 'next-translate/useTranslation';

export default function ExamPapersRoutinesManager({
  mode = 'staff',
}: {
  mode: 'staff' | 'teacher';
}) {
  const { t } = useTranslation('common');
  const { getApiEndpoint, website } = useTenantWebsite();
  const [activeTab, setActiveTab] = useState<'papers' | 'routines'>('papers');
  const [loading, setLoading] = useState(true);
  const [academicConfig, setAcademicConfig] = useState<any>({
    use_department: false,
    use_session: true,
    use_class: true,
    use_section: false,
  });
  const [exams, setExams] = useState<any[]>([]);
  const [routines, setRoutines] = useState<any[]>([]);
  const [papers, setPapers] = useState<any[]>([]);
  const [departments, setDepartments] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [classes, setClasses] = useState<any[]>([]);
  const [sections, setSections] = useState<any[]>([]);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [academicSubjects, setAcademicSubjects] = useState<any[]>([]);
  const [teachers, setTeachers] = useState<any[]>([]);

  // Paper Creation / Edit Modal
  const [paperModalOpen, setPaperModalOpen] = useState(false);
  const [editingPaper, setEditingPaper] = useState<any>(null);
  const [paperForm, setPaperForm] = useState<any>({
    title: '',
    exam_id: '',
    teacher_id: '',
    department_id: '',
    session_id: '',
    class_id: '',
    section_id: '',
    subject_id: '',
    exam_category: 'offline',
    visibility: 'private',
    duration_minutes: 60,
    total_marks: 100,
    pass_marks: 40,
    instructions: '',
    status: 'published',
  });

  // Question Builder Drawer / Modal
  const [activePaperDetail, setActivePaperDetail] = useState<any>(null);
  const [paperQuestions, setPaperQuestions] = useState<any[]>([]);
  const [paperAttempts, setPaperAttempts] = useState<any[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [qForm, setQForm] = useState<any>({
    question_text: '',
    latex_formula: '',
    question_type: 'mcq',
    marks: 1,
    negative_marks: 0,
    explanation: '',
    options: [
      { text: '', is_correct: true },
      { text: '', is_correct: false },
      { text: '', is_correct: false },
      { text: '', is_correct: false },
    ],
  });

  // Attempt grading state
  const [gradingAttempt, setGradingAttempt] = useState<any>(null);
  const [manualScores, setManualScores] = useState<Record<string, string>>({});

  // Routine Form (staff)
  const [routineExamId, setRoutineExamId] = useState('');
  const [routineForm, setRoutineForm] = useState<any>({
    academic_subject_id: '',
    subject_id: '',
    exam_date: new Date().toISOString().split('T')[0],
    start_time: '10:00 AM',
    end_time: '01:00 PM',
    room_number: 'Hall 101',
    full_marks: 100,
    pass_marks: 33,
  });

  const apiBase = mode === 'teacher' ? getApiEndpoint('teacher/exams') : getApiEndpoint('staff/panel/cbt-exams');

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const requests: Promise<Response>[] = [fetch(apiBase)];
      if (mode === 'staff') {
        requests.push(fetch(getApiEndpoint('exams/routines')));
        requests.push(fetch(getApiEndpoint('exams/meta')));
      }
      const [mainRes, rtRes, metaRes] = await Promise.all(requests);
      if (mainRes.ok) {
        const data = await mainRes.json();
        if (data.academic_config) setAcademicConfig(data.academic_config);
        setExams(data.exams || []);
        setPapers(data.exam_papers || data.papers || []);
        setDepartments(data.departments || []);
        setSessions(data.sessions || []);
        setClasses(data.classes || []);
        setSections(data.sections || []);
        setSubjects(data.subjects || []);
        setTeachers(data.teachers || []);
        if (mode === 'teacher') {
          setRoutines(data.routines || data.schedules || []);
        }
        if (data.exams?.length > 0 && !routineExamId) {
          setRoutineExamId(String(data.exams[0].id));
        }
      }
      if (rtRes && rtRes.ok) {
        const rtData = await rtRes.json();
        setRoutines(rtData.routines || []);
      }
      if (metaRes && metaRes.ok) {
        const metaData = await metaRes.json();
        if (metaData.academic_subjects) setAcademicSubjects(metaData.academic_subjects);
      }
    } catch {
      toast.error('Failed to load exam papers and routines.');
    } finally {
      setLoading(false);
    }
  }, [apiBase, getApiEndpoint, mode, routineExamId]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const openPaperQuestions = async (paper: any) => {
    setActivePaperDetail(paper);
    setLoadingDetail(true);
    try {
      const res = await fetch(`${apiBase}?paper_id=${paper.id}`);
      if (res.ok) {
        const data = await res.json();
        setActivePaperDetail(data.paper || paper);
        setPaperQuestions(data.questions || []);
        setPaperAttempts(data.attempts || []);
      }
    } finally {
      setLoadingDetail(false);
    }
  };

  const handlePrintPaper = async (paper: any, includeAnswerKey: boolean) => {
    let qs = paperQuestions;
    let targetPaper = paper;
    if (!activePaperDetail || activePaperDetail.id !== paper.id) {
      const res = await fetch(`${apiBase}?paper_id=${paper.id}`);
      if (res.ok) {
        const data = await res.json();
        targetPaper = data.paper || paper;
        qs = data.questions || [];
      }
    }
    printExamPaper({
      institutionName: website?.name || 'Educational Institution',
      paper: targetPaper,
      questions: qs,
      includeAnswerKey,
    });
  };

  const openCreatePaper = () => {
    setEditingPaper(null);
    setPaperForm({
      title: '',
      exam_id: exams[0]?.id || '',
      teacher_id: teachers[0]?.id || '',
      department_id: departments[0]?.id || '',
      session_id: sessions[0]?.id || '',
      class_id: classes[0]?.id || '',
      section_id: '',
      subject_id: subjects[0]?.id || '',
      exam_category: 'offline',
      visibility: 'private',
      duration_minutes: 60,
      total_marks: 100,
      pass_marks: 40,
      instructions: '',
      status: 'published',
    });
    setPaperModalOpen(true);
  };

  const openEditPaper = (p: any) => {
    setEditingPaper(p);
    setPaperForm({
      title: p.title || '',
      exam_id: p.exam_id || '',
      teacher_id: p.teacher_id || '',
      department_id: p.department_id || '',
      session_id: p.session_id || '',
      class_id: p.class_id || '',
      section_id: p.section_id || '',
      subject_id: p.subject_id || '',
      exam_category: p.exam_category || 'offline',
      visibility: p.visibility || 'private',
      duration_minutes: p.duration_minutes || 60,
      total_marks: p.total_marks || 100,
      pass_marks: p.pass_marks || 40,
      instructions: p.instructions || '',
      status: p.status || 'published',
    });
    setPaperModalOpen(true);
  };

  const handleSavePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch(apiBase, {
      method: editingPaper ? 'PUT' : 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: editingPaper ? 'update_paper' : 'create_paper',
        ...(editingPaper ? { id: editingPaper.id } : {}),
        ...paperForm,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      toast.error(data.error || 'Failed to save exam paper.');
      return;
    }
    toast.success(editingPaper ? 'Exam paper updated.' : 'Exam paper created.');
    setPaperModalOpen(false);
    loadOverview();
  };

  const handleDeletePaper = async (paperId: number) => {
    const res = await fetch(`${apiBase}?paper_id=${paperId}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Exam paper deleted.');
      if (activePaperDetail?.id === paperId) setActivePaperDetail(null);
      loadOverview();
    }
  };

  const handleAddQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePaperDetail) return;
    const payloadOptions =
      qForm.question_type === 'short_answer' || qForm.question_type === 'essay'
        ? []
        : qForm.question_type === 'true_false'
          ? [
              { text: 'True', is_correct: qForm.options[0]?.is_correct !== false },
              { text: 'False', is_correct: qForm.options[0]?.is_correct === false },
            ]
          : qForm.options.filter((o: any) => String(o.text).trim() !== '');

    const res = await fetch(apiBase, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'create_question',
        paper_id: activePaperDetail.id,
        question_text: qForm.question_text,
        latex_formula: qForm.latex_formula,
        question_type: qForm.question_type,
        marks: qForm.marks,
        negative_marks: qForm.negative_marks,
        explanation: qForm.explanation,
        options: payloadOptions,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      toast.error(data.error || 'Failed to add question.');
      return;
    }
    toast.success('Question added.');
    setQForm({
      question_text: '',
      latex_formula: '',
      question_type: qForm.question_type,
      marks: 1,
      negative_marks: 0,
      explanation: '',
      options: [
        { text: '', is_correct: true },
        { text: '', is_correct: false },
        { text: '', is_correct: false },
        { text: '', is_correct: false },
      ],
    });
    openPaperQuestions(activePaperDetail);
    loadOverview();
  };

  const handleDeleteQuestion = async (questionId: number) => {
    const res = await fetch(`${apiBase}?question_id=${questionId}`, { method: 'DELETE' });
    if (res.ok && activePaperDetail) {
      toast.success('Question removed.');
      openPaperQuestions(activePaperDetail);
      loadOverview();
    }
  };

  const handleEvaluateAttempt = async () => {
    if (!gradingAttempt) return;
    const res = await fetch(apiBase, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'evaluate_attempt',
        attempt_id: gradingAttempt.id,
        manual_scores: manualScores,
      }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      toast.success('Evaluation saved and synced to exam marks.');
      setGradingAttempt(null);
      if (activePaperDetail) openPaperQuestions(activePaperDetail);
    } else {
      toast.error(data.error || 'Failed to evaluate attempt.');
    }
  };

  const handleSaveRoutine = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!routineExamId || (!routineForm.academic_subject_id && !routineForm.subject_id)) {
      toast.error('Select both exam and academic subject.');
      return;
    }
    const res = await fetch(getApiEndpoint('exams/routines'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...routineForm, exam_id: routineExamId }),
    });
    const data = await res.json();
    if (res.ok && data.success) {
      toast.success('Exam routine saved.');
      loadOverview();
    } else {
      toast.error(data.error || 'Failed to save routine.');
    }
  };

  const handleDeleteRoutine = async (id: number) => {
    const res = await fetch(`${getApiEndpoint('exams/routines')}?id=${id}`, { method: 'DELETE' });
    if (res.ok) {
      toast.success('Routine entry removed.');
      loadOverview();
    }
  };

  const filteredRoutines = routineExamId
    ? routines.filter((r: any) => String(r.exam_id) === String(routineExamId))
    : routines;

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiFileText className="text-primary" />
            {mode === 'teacher' ? 'Examinations, Routines & Question Papers' : 'Exam Routines & Question Papers Studio'}
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Create public online exam papers (with auto-tracked student marks) or private offline printable papers, and view schedules.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-slate-100 dark:bg-slate-800 p-1 rounded-lg">
            <button
              onClick={() => setActiveTab('papers')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition ${
                activeTab === 'papers' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              }`}
            >
              Exam Papers ({papers.length})
            </button>
            <button
              onClick={() => setActiveTab('routines')}
              className={`px-3 py-1 rounded-md text-xs font-semibold cursor-pointer transition ${
                activeTab === 'routines' ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-2xs' : 'text-slate-500'
              }`}
            >
              Exam Routines ({routines.length})
            </button>
          </div>
          {activeTab === 'papers' && (
            <button
              onClick={openCreatePaper}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer"
            >
              <FiPlus /> {t("New Paper")}</button>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : activeTab === 'papers' ? (
        <div className="space-y-4">
          {papers.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl py-12 text-center text-xs text-slate-400">
              {t("No exam papers created yet. Click \"New Paper\" to build a public online exam or private printable question paper.")}</div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {papers.map((p: any) => {
                const isPublic = p.visibility === 'public';
                return (
                  <div
                    key={p.id}
                    className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 shadow-2xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white">{p.title}</h3>
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              isPublic
                                ? 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'
                                : 'bg-primary/10 text-primary-dark border border-primary/25 dark:text-primary-light'
                            }`}
                          >
                            {isPublic ? <FiGlobe className="text-[9px]" /> : <FiLock className="text-[9px]" />}
                            {p.visibility}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                            {p.exam_category}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {p.subject_name ? `${p.subject_name}${p.subject_code ? ` (${p.subject_code})` : ''}` : 'General Subject'}
                          {p.exam_name ? ` • Exam: ${p.exam_name}` : ''}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-0.5">
                          {[p.department_name, p.session_name, p.class_name, p.section_name].filter(Boolean).join(' • ') || 'All Academic Scope'}
                        </p>
                      </div>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 uppercase">
                        {p.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-800/50 rounded-lg p-2 text-[11px]">
                      <div>
                        <span className="block text-[9px] uppercase text-slate-400">{t("Questions")}</span>
                        <strong className="font-mono">{p.question_count || 0}</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-slate-400">{t("Full Marks")}</span>
                        <strong className="font-mono">{p.total_marks}</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-slate-400">{t("Duration")}</span>
                        <strong className="font-mono">{p.duration_minutes}m</strong>
                      </div>
                      <div>
                        <span className="block text-[9px] uppercase text-slate-400">{t("Attempts")}</span>
                        <strong className="font-mono">{p.attempt_count || 0}</strong>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-slate-100 dark:border-slate-800">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          onClick={() => openPaperQuestions(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-semibold bg-primary text-white hover:opacity-90 cursor-pointer"
                        >
                          <FiEye className="text-xs" /> {t("Questions & Tracking")}</button>
                        <button
                          onClick={() => handlePrintPaper(p, false)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          <FiPrinter className="text-xs" /> {t("Print Paper")}</button>
                        <button
                          onClick={() => handlePrintPaper(p, true)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                        >
                          {t("Answer Key")}</button>
                      </div>
                      <div className="flex items-center gap-1">
                        <button onClick={() => openEditPaper(p)} className="p-1.5 text-slate-500 hover:text-primary cursor-pointer">
                          <FiEdit2 className="text-xs" />
                        </button>
                        <button onClick={() => handleDeletePaper(p.id)} className="p-1.5 text-slate-500 hover:text-primary-dark cursor-pointer">
                          <FiTrash2 className="text-xs" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {activePaperDetail && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <h2 className="text-base font-bold text-slate-900 dark:text-white">
                    {activePaperDetail.title} {"— "}{t("Builder & Marks Tracking")}</h2>
                  <p className="text-xs text-slate-500">
                    {activePaperDetail.visibility === 'public' && activePaperDetail.exam_category === 'online'
                      ? 'Public Online Paper: Students take this paper online in Student Portal and scores auto-sync to marks.'
                      : 'Private / Offline Paper: Hidden from student online exams; ready for printing.'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handlePrintPaper(activePaperDetail, false)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
                  >
                    <FiPrinter /> {t("Print Question Paper")}</button>
                  <button
                    onClick={() => setActivePaperDetail(null)}
                    className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                  >
                    <FiX />
                  </button>
                </div>
              </div>

              {loadingDetail ? (
                <div className="py-8 flex justify-center"><div className="loader loader-sm" /></div>
              ) : (
                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                      Add Question to Paper ({paperQuestions.length})
                    </h3>
                    <form onSubmit={handleAddQuestion} className="space-y-3 p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700">
                      <textarea
                        rows={2}
                        required
                        placeholder={t("Question text...")}
                        value={qForm.question_text}
                        onChange={(e) => setQForm({ ...qForm, question_text: e.target.value })}
                        className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                      />
                      <div className="grid grid-cols-3 gap-2">
                        <select
                          value={qForm.question_type}
                          onChange={(e) => setQForm({ ...qForm, question_type: e.target.value })}
                          className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        >
                          <option value="mcq">MCQ (Single)</option>
                          <option value="multiple_select">{t("Multiple Select")}</option>
                          <option value="true_false">{t("True / False")}</option>
                          <option value="short_answer">{t("Short Answer")}</option>
                          <option value="essay">{t("Essay / Written")}</option>
                        </select>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          placeholder={t("Marks")}
                          value={qForm.marks}
                          onChange={(e) => setQForm({ ...qForm, marks: e.target.value })}
                          className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                        <input
                          type="number"
                          step="0.25"
                          min="0"
                          placeholder={t("Neg. Marks")}
                          value={qForm.negative_marks}
                          onChange={(e) => setQForm({ ...qForm, negative_marks: e.target.value })}
                          className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                        />
                      </div>

                      {(qForm.question_type === 'mcq' || qForm.question_type === 'multiple_select') && (
                        <div className="space-y-1.5">
                          <span className="text-[10px] font-semibold uppercase text-slate-500">Options (check correct)</span>
                          {qForm.options.map((opt: any, idx: number) => (
                            <div key={idx} className="flex items-center gap-2">
                              <input
                                type={qForm.question_type === 'mcq' ? 'radio' : 'checkbox'}
                                name="correctOption"
                                checked={Boolean(opt.is_correct)}
                                onChange={() => {
                                  const next = qForm.options.map((o: any, oi: number) =>
                                    qForm.question_type === 'mcq'
                                      ? { ...o, is_correct: oi === idx }
                                      : oi === idx
                                        ? { ...o, is_correct: !o.is_correct }
                                        : o
                                  );
                                  setQForm({ ...qForm, options: next });
                                }}
                              />
                              <input
                                type="text"
                                placeholder={`Option ${idx + 1}`}
                                value={opt.text}
                                onChange={(e) => {
                                  const next = [...qForm.options];
                                  next[idx] = { ...next[idx], text: e.target.value };
                                  setQForm({ ...qForm, options: next });
                                }}
                                className="flex-1 text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {qForm.question_type === 'true_false' && (
                        <div className="flex items-center gap-4 text-xs">
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="radio"
                              checked={qForm.options[0]?.is_correct !== false}
                              onChange={() =>
                                setQForm({
                                  ...qForm,
                                  options: [
                                    { text: 'True', is_correct: true },
                                    { text: 'False', is_correct: false },
                                  ],
                                })
                              }
                            />
                            {t("Correct: True")}</label>
                          <label className="flex items-center gap-1.5 cursor-pointer">
                            <input
                              type="radio"
                              checked={qForm.options[0]?.is_correct === false}
                              onChange={() =>
                                setQForm({
                                  ...qForm,
                                  options: [
                                    { text: 'True', is_correct: false },
                                    { text: 'False', is_correct: true },
                                  ],
                                })
                              }
                            />
                            {t("Correct: False")}</label>
                        </div>
                      )}

                      <button type="submit" className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer">
                        {"+ "}{t("Save Question")}</button>
                    </form>

                    <div className="space-y-2 max-h-96 overflow-y-auto pr-1">
                      {paperQuestions.map((q: any, idx: number) => (
                        <div key={q.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1.5 text-xs">
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-semibold text-slate-900 dark:text-white">
                              {idx + 1}. {q.question_text}
                            </p>
                            <div className="flex items-center gap-2 shrink-0">
                              <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800">
                                {q.marks}m ({q.question_type})
                              </span>
                              <button onClick={() => handleDeleteQuestion(q.id)} className="text-slate-500 hover:text-primary-dark cursor-pointer">
                                <FiTrash2 className="text-xs" />
                              </button>
                            </div>
                          </div>
                          {Array.isArray(q.options) && q.options.length > 0 && (
                            <div className="grid grid-cols-2 gap-1 pl-3 text-[11px]">
                              {q.options.map((opt: any) => (
                                <span
                                  key={opt.id}
                                  className={opt.is_correct ? 'font-semibold text-secondary-dark dark:text-secondary-light' : 'text-slate-500'}
                                >
                                  {opt.is_correct ? '✓ ' : '• '}
                                  {opt.option_text}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                      <FiUsers /> Online Attempts &amp; Marks Tracking ({paperAttempts.length})
                    </h3>
                    {paperAttempts.length === 0 ? (
                      <div className="p-6 text-center text-xs text-slate-400 border border-slate-200 dark:border-slate-800 rounded-xl">
                        {t("No student attempts recorded for this paper yet.")}</div>
                    ) : (
                      <div className="border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
                        <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
                          <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
                            <tr>
                              <th className="px-3 py-2">{t("Student")}</th>
                              <th className="px-3 py-2 text-center">{t("Score")}</th>
                              <th className="px-3 py-2 text-center">{t("Correct / Wrong")}</th>
                              <th className="px-3 py-2">{t("Status")}</th>
                              <th className="px-3 py-2 text-right">{t("Grade")}</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {paperAttempts.map((att: any) => (
                              <tr key={att.id}>
                                <td className="px-3 py-2">
                                  <div className="font-semibold">{att.student_name}</div>
                                  <div className="text-[10px] font-mono text-slate-400">
                                    {t("Roll")}{":"}{' '}{att.roll_no || 'N/A'} {"• "}{t("Reg")}{":"}{' '}{att.registration_no || 'N/A'}
                                  </div>
                                </td>
                                <td className="px-3 py-2 text-center font-mono font-bold text-primary dark:text-primary-light">
                                  {att.score_obtained} / {activePaperDetail.total_marks}
                                </td>
                                <td className="px-3 py-2 text-center font-mono text-[11px]">
                                  {att.total_correct}✓ / {att.total_wrong}✕
                                </td>
                                <td className="px-3 py-2">
                                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${att.is_evaluated ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light' : 'bg-primary/10 text-primary-dark dark:text-primary-light'}`}>
                                    {att.is_evaluated ? att.status : 'Needs Grading'}
                                  </span>
                                </td>
                                <td className="px-3 py-2 text-right">
                                  <button
                                    onClick={() => {
                                      setGradingAttempt(att);
                                      const init: Record<string, string> = {};
                                      const det = att.evaluation_details || {};
                                      for (const k of Object.keys(det)) {
                                        if (det[k]?.needs_manual_grading) init[k] = String(det[k]?.awarded_marks || 0);
                                      }
                                      setManualScores(init);
                                    }}
                                    className="px-2 py-1 rounded text-[10px] font-semibold bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 cursor-pointer"
                                  >
                                    {t("Review / Grade")}</button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FiCalendar className="text-primary" />
                <span className="text-xs font-bold uppercase text-slate-600">{t("Filter by Examination")}</span>
              </div>
              <select
                value={routineExamId}
                onChange={(e) => setRoutineExamId(e.target.value)}
                className="text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
              >
                <option value="">{t("All Examinations")}</option>
                {exams.map((ex: any) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.name} ({ex.term} • {ex.exam_category || 'offline'})
                  </option>
                ))}
              </select>
            </div>

            {mode === 'staff' && (
              <form onSubmit={handleSaveRoutine} className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <select
                  required
                  value={routineForm.academic_subject_id || routineForm.subject_id}
                  onChange={(e) => {
                    const val = e.target.value;
                    const found = academicSubjects.find((w: any) => String(w.id) === String(val));
                    if (found) {
                      setRoutineForm({
                        ...routineForm,
                        academic_subject_id: String(found.id),
                        subject_id: String(found.subject_id),
                        full_marks: found.full_marks ?? routineForm.full_marks,
                        pass_marks: found.pass_marks ?? routineForm.pass_marks,
                      });
                    } else {
                      setRoutineForm({ ...routineForm, academic_subject_id: '', subject_id: val });
                    }
                  }}
                  className="col-span-2 text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                >
                  <option value="">{t("Select Academic Subject")}{" *"}</option>
                  {academicSubjects.length > 0
                    ? academicSubjects.map((w: any) => {
                        const sc = [w.department_name, w.class_name, w.section_name].filter(Boolean).join(' • ');
                        return (
                          <option key={w.id} value={w.id}>
                            {w.subject_name} ({w.subject_code}){sc ? ` — ${sc}` : ''}
                          </option>
                        );
                      })
                    : subjects.map((s: any) => (
                        <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                      ))}
                </select>
                <input
                  type="date"
                  required
                  value={routineForm.exam_date}
                  onChange={(e) => setRoutineForm({ ...routineForm, exam_date: e.target.value })}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  required
                  placeholder={t("Start (10:00 AM)")}
                  value={routineForm.start_time}
                  onChange={(e) => setRoutineForm({ ...routineForm, start_time: e.target.value })}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  required
                  placeholder={t("End (01:00 PM)")}
                  value={routineForm.end_time}
                  onChange={(e) => setRoutineForm({ ...routineForm, end_time: e.target.value })}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <input
                  type="text"
                  placeholder={t("Room")}
                  value={routineForm.room_number}
                  onChange={(e) => setRoutineForm({ ...routineForm, room_number: e.target.value })}
                  className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                />
                <button type="submit" className="px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer">
                  {"+ "}{t("Save Routine")}</button>
              </form>
            )}
          </div>

          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs divide-y divide-slate-200 dark:divide-slate-800">
              <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500">
                <tr>
                  <th className="px-4 py-2.5">{t("Exam")}</th>
                  <th className="px-4 py-2.5">{t("Date")}</th>
                  <th className="px-4 py-2.5">{t("Subject")}</th>
                  <th className="px-4 py-2.5">{t("Time")}</th>
                  <th className="px-4 py-2.5">{t("Room / Hall")}</th>
                  <th className="px-4 py-2.5">{t("Full / Pass Marks")}</th>
                  {mode === 'staff' && <th className="px-4 py-2.5 text-right">{t("Action")}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {filteredRoutines.length === 0 ? (
                  <tr>
                    <td colSpan={mode === 'staff' ? 7 : 6} className="px-4 py-10 text-center text-slate-400">
                      {t("No exam routine schedules found.")}</td>
                  </tr>
                ) : (
                  filteredRoutines.map((rt: any) => (
                    <tr key={rt.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                      <td className="px-4 py-2.5 font-medium">
                        {rt.exam_name}
                        <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9px] uppercase bg-slate-100 dark:bg-slate-800">
                          {rt.exam_category || 'offline'}
                        </span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">
                        {rt.exam_date ? new Date(rt.exam_date).toLocaleDateString() : 'TBA'}
                      </td>
                      <td className="px-4 py-2.5 font-semibold">
                        {rt.subject_name} <span className="font-mono text-[10px] text-slate-400">{rt.subject_code}</span>
                      </td>
                      <td className="px-4 py-2.5 font-mono">{rt.start_time} – {rt.end_time}</td>
                      <td className="px-4 py-2.5">{rt.room_number || 'Exam Hall'}</td>
                      <td className="px-4 py-2.5 font-mono">{rt.full_marks} / {rt.pass_marks}</td>
                      {mode === 'staff' && (
                        <td className="px-4 py-2.5 text-right">
                          <button onClick={() => handleDeleteRoutine(rt.id)} className="text-slate-500 hover:text-primary-dark cursor-pointer">
                            <FiTrash2 className="text-xs" />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {paperModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-xl shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {editingPaper ? 'Edit Exam Paper' : 'Create Exam Paper'}
              </h3>
              <button onClick={() => setPaperModalOpen(false)} className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer">
                <FiX />
              </button>
            </div>
            <form onSubmit={handleSavePaper} className="p-6 space-y-3 overflow-y-auto">
              <div>
                <label className="block text-[11px] font-semibold mb-1">{t("Paper Title")}{" *"}</label>
                <input
                  type="text"
                  required
                  value={paperForm.title}
                  onChange={(e) => setPaperForm({ ...paperForm, title: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Visibility")}{" *"}</label>
                  <select
                    value={paperForm.visibility}
                    onChange={(e) => setPaperForm({ ...paperForm, visibility: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="private">Private (Printable / Offline Only)</option>
                    <option value="public">Public (Online Exam on Student Portal)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Exam Category")}{" *"}</label>
                  <select
                    value={paperForm.exam_category}
                    onChange={(e) => setPaperForm({ ...paperForm, exam_category: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="offline">{t("Offline")}</option>
                    <option value="online">{t("Online")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Linked Examination")}</label>
                  <select
                    value={paperForm.exam_id}
                    onChange={(e) => setPaperForm({ ...paperForm, exam_id: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">{t("Standalone Paper")}</option>
                    {exams.map((ex: any) => (
                      <option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Subject")}</label>
                  <select
                    value={paperForm.subject_id}
                    onChange={(e) => setPaperForm({ ...paperForm, subject_id: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="">{t("General")}</option>
                    {subjects.map((s: any) => (
                      <option key={s.id} value={s.id}>{s.name} ({s.code})</option>
                    ))}
                  </select>
                </div>
                {academicConfig.use_department && (
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">{t("Department")}</label>
                    <select
                      value={paperForm.department_id}
                      onChange={(e) => setPaperForm({ ...paperForm, department_id: e.target.value })}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">{t("All Departments")}</option>
                      {departments.map((d: any) => (<option key={d.id} value={d.id}>{d.name}</option>))}
                    </select>
                  </div>
                )}
                {academicConfig.use_session && (
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">{t("Session")}</label>
                    <select
                      value={paperForm.session_id}
                      onChange={(e) => setPaperForm({ ...paperForm, session_id: e.target.value })}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">{t("All Sessions")}</option>
                      {sessions.map((s: any) => (<option key={s.id} value={s.id}>{s.name}</option>))}
                    </select>
                  </div>
                )}
                {academicConfig.use_class && (
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">{t("Class")}</label>
                    <select
                      value={paperForm.class_id}
                      onChange={(e) => setPaperForm({ ...paperForm, class_id: e.target.value })}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">{t("All Classes")}</option>
                      {classes.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                    </select>
                  </div>
                )}
                {academicConfig.use_section && (
                  <div>
                    <label className="block text-[11px] font-semibold mb-1">{t("Section")}</label>
                    <select
                      value={paperForm.section_id}
                      onChange={(e) => setPaperForm({ ...paperForm, section_id: e.target.value })}
                      className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                    >
                      <option value="">{t("All Sections")}</option>
                      {sections.map((sec: any) => (<option key={sec.id} value={sec.id}>{sec.name}</option>))}
                    </select>
                  </div>
                )}
                <div>
                  <label className="block text-[11px] font-semibold mb-1">Duration (Minutes)</label>
                  <input
                    type="number"
                    min="1"
                    value={paperForm.duration_minutes}
                    onChange={(e) => setPaperForm({ ...paperForm, duration_minutes: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Total Marks")}</label>
                  <input
                    type="number"
                    step="0.5"
                    value={paperForm.total_marks}
                    onChange={(e) => setPaperForm({ ...paperForm, total_marks: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Pass Marks")}</label>
                  <input
                    type="number"
                    step="0.5"
                    value={paperForm.pass_marks}
                    onChange={(e) => setPaperForm({ ...paperForm, pass_marks: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1">{t("Status")}</label>
                  <select
                    value={paperForm.status}
                    onChange={(e) => setPaperForm({ ...paperForm, status: e.target.value })}
                    className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="draft">{t("Draft")}</option>
                    <option value="published">{t("Published")}</option>
                    <option value="scheduled">{t("Scheduled")}</option>
                    <option value="ongoing">{t("Ongoing")}</option>
                    <option value="completed">{t("Completed")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold mb-1">{t("Instructions")}</label>
                <textarea
                  rows={2}
                  value={paperForm.instructions}
                  onChange={(e) => setPaperForm({ ...paperForm, instructions: e.target.value })}
                  className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setPaperModalOpen(false)} className="px-4 py-1.5 rounded-lg text-xs border border-slate-300 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary-dark cursor-pointer">
                  {t("Save Exam Paper")}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {gradingAttempt && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 w-full max-w-lg shadow-xl overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-sm">{t("Evaluate Attempt")}{":"}{' '}{gradingAttempt.student_name}</h3>
              <button onClick={() => setGradingAttempt(null)} className="p-1 cursor-pointer"><FiX /></button>
            </div>
            <div className="p-6 space-y-3 overflow-y-auto text-xs">
              {paperQuestions.map((q: any, idx: number) => {
                const det = gradingAttempt.evaluation_details?.[String(q.id)];
                const isManual = q.question_type === 'short_answer' || q.question_type === 'essay';
                return (
                  <div key={q.id} className="p-3 rounded-lg border border-slate-200 dark:border-slate-800 space-y-1">
                    <p className="font-semibold">{idx + 1}. {q.question_text} ({q.marks}m)</p>
                    {isManual ? (
                      <div className="space-y-2">
                        <p className="p-2 rounded bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {t("Student Answer")}{":"}{' '}{det?.student_answer || <em>{t("No answer")}</em>}
                        </p>
                        <div className="flex items-center gap-2">
                          <label className="text-[11px] font-semibold">Award Marks (0 – {q.marks}):</label>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            max={q.marks}
                            value={manualScores[String(q.id)] ?? String(det?.awarded_marks ?? 0)}
                            onChange={(e) => setManualScores({ ...manualScores, [String(q.id)]: e.target.value })}
                            className="w-24 px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 font-mono"
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[11px] text-slate-500">
                        {t("Auto-graded")}{":"}{' '}<strong>{det?.awarded_marks ?? 0}</strong> marks ({det?.is_correct ? 'Correct' : 'Incorrect/Skipped'})
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="flex justify-end gap-2 px-6 py-3 border-t border-slate-100 dark:border-slate-800">
              <button onClick={() => setGradingAttempt(null)} className="px-4 py-1.5 rounded-lg text-xs border border-slate-300 cursor-pointer">{t("Close")}</button>
              <button onClick={handleEvaluateAttempt} className="inline-flex items-center gap-1 px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white cursor-pointer">
                <FiCheckCircle /> {t("Save Evaluation & Sync Marks")}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
