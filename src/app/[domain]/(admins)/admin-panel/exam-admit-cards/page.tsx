'use client';
import React, { useState, useEffect, useCallback, Suspense } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import { FiSearch, FiCheckCircle, FiXCircle, FiFileText, FiEdit2, FiTrash2, FiUsers, FiClock, FiPrinter, FiPlus, FiAlertCircle, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
function ExamAdmitCardsContent() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const initialExam = searchParams.get('exam_id') || 'all';
    const [candidates, setCandidates] = useState<any>([]);
    const [meta, setMeta] = useState<any>({ classes: [], exams: [], exam_subjects: [] });
    const [studentsList, setStudentsList] = useState<any[]>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedExam, setSelectedExam] = useState<any>(initialExam);
    const [selectedClass, setSelectedClass] = useState<any>('all');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingCand, setEditingCand] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [deleting, setDeleting] = useState<boolean>(false);
    const [submitting, setSubmitting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);

    // Inline registration panel (Individual or Auto-Bulk Eligible)
    const [regPanelOpen, setRegPanelOpen] = useState(false);
    const [regMode, setRegMode] = useState<'single' | 'bulk_eligible'>('single');
    const [regExamId, setRegExamId] = useState(initialExam !== 'all' ? initialExam : '');
    const [regStudentId, setRegStudentId] = useState('');
    const [regSubjectIds, setRegSubjectIds] = useState<number[]>([]);
    const [regStatus, setRegStatus] = useState<'approved' | 'admit_issued' | 'pending'>('approved');
    const [regNotify, setRegNotify] = useState(true);
    const [regSubmitting, setRegSubmitting] = useState(false);
    const [regFeedback, setRegFeedback] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        id: '',
        candidate_status: 'approved',
        admit_card_number: '',
        remarks: '',
        auto_generate_admit: false
    });
    useEffect(() => {
        if (!domain) return;
        async function loadMeta() {
            try {
                const [res, stuRes] = await Promise.all([
                    fetch(`/api/${domain}/admin-panel/exams/meta`),
                    fetch(`/api/${domain}/admin-panel/students?limit=200`).catch(() => null),
                ]);
                if (res.ok) {
                    const data = await res.json();
                    setMeta({
                        classes: data.classes || [],
                        exams: data.exams || [],
                        exam_subjects: data.exam_subjects || [],
                    });
                    if (!regExamId && data.exams?.[0]?.id) {
                        setRegExamId(String(data.exams[0].id));
                    }
                }
                if (stuRes && stuRes.ok) {
                    const stuData = await stuRes.json();
                    setStudentsList(stuData.students || stuData.data || []);
                }
            }
            catch (err: any) {
                console.error('Failed to load metadata:', err);
            }
        }
        loadMeta();
    }, [domain]);

    useEffect(() => {
        if (!regExamId) {
            setRegSubjectIds([]);
            return;
        }
        const matched = (meta.exam_subjects || [])
            .filter((s: any) => String(s.exam_id) === String(regExamId))
            .map((s: any) => Number(s.academic_subject_id))
            .filter(Boolean);
        setRegSubjectIds(matched);
    }, [regExamId, meta.exam_subjects]);

    const handleRegisterCandidates = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!regExamId) return;
        setRegSubmitting(true);
        setRegFeedback(null);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/candidates`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    exam_id: Number(regExamId),
                    mode: regMode,
                    student_id: regMode === 'single' ? Number(regStudentId) : undefined,
                    academic_subject_ids: regSubjectIds,
                    candidate_status: regStatus,
                    notify_students: regNotify,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setRegFeedback({ type: 'error', text: data.error || 'Registration failed.' });
            } else {
                setRegFeedback({ type: 'success', text: data.message || 'Candidate(s) registered successfully.' });
                setRegStudentId('');
                fetchCandidates(1);
            }
        } catch {
            setRegFeedback({ type: 'error', text: 'Network error during registration.' });
        } finally {
            setRegSubmitting(false);
        }
    };
    const fetchCandidates = useCallback(async (page: any = 1) => {
        if (!domain) return;
        setLoading(true);
        try {
            const qParams = new URLSearchParams({
                page: page.toString(),
                limit: '10'
            });
            if (searchTerm)
                qParams.append('search', searchTerm as any);
            if (selectedExam !== 'all')
                qParams.append('exam_id', selectedExam as any);
            if (selectedClass !== 'all')
                qParams.append('class_id', selectedClass as any);
            if (selectedStatus !== 'all')
                qParams.append('candidate_status', selectedStatus as any);
            const res = await fetch(`/api/${domain}/admin-panel/exams/candidates?${qParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setCandidates(data.candidates || []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching candidates:', err);
        }
        finally {
            setLoading(false);
        }
    }, [domain, searchTerm, selectedExam, selectedClass, selectedStatus]);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchCandidates(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchCandidates]);
    const handleOpenEdit = (cand: any) => {
        setEditingCand(cand);
        setFormData({
            id: cand.id,
            candidate_status: cand.candidate_status || 'pending',
            admit_card_number: cand.admit_card_number || '',
            remarks: cand.remarks || '',
            auto_generate_admit: false
        });
        setIsModalOpen(true);
    };
    const handleQuickStatus = async (id: any, status: any, autoAdmit: any = false) => {
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/candidates`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id,
                    candidate_status: status,
                    auto_generate_admit: autoAdmit
                })
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                fetchCandidates(pagination.page);
            }
            else {
                console.warn(resData.error || 'Action failed');
            }
        }
        catch (err: any) {
            console.warn('Error updating candidate');
        }
    };
    const handleSaveModal = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/candidates`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const resData = await res.json();
            if (!res.ok || !resData.success) {
                setFeedback({ type: 'error', text: resData.error || 'Failed to update candidate.' });
            }
            else {
                setFeedback({ type: 'success', text: resData.message || 'Candidate updated successfully.' });
                setTimeout(() => {
                    setIsModalOpen(false);
                    setFeedback(null);
                    fetchCandidates(pagination.page);
                }, 700);
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', text: 'Network connection error.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleConfirmDelete = async () => {
        if (!deleteTarget) return;
        setDeleting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/exams/candidates?id=${deleteTarget.id}`, { method: 'DELETE' });
            const resData = await res.json();
            if (res.ok && resData.success) {
                setDeleteTarget(null);
                fetchCandidates(pagination.page);
            }
        }
        finally {
            setDeleting(false);
        }
    };
    const approvedCount = candidates.filter((c: any) => c.candidate_status === 'approved').length;
    const admitIssuedCount = candidates.filter((c: any) => c.candidate_status === 'admit_issued').length;
    const pendingCount = candidates.filter((c: any) => c.candidate_status === 'pending').length;
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Total Candidates")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono">{pagination.total}</span>
            <span className="text-[11px] font-semibold text-secondary-dark dark:text-secondary-light">{t("Total Enrolled")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Admit Cards Issued")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary-dark dark:text-secondary-light font-mono">{admitIssuedCount}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t("Admit Active")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Approved Candidates")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{approvedCount}</span>
            <span className="text-[11px] font-medium text-primary/80 dark:text-primary-light/80">{t("Ready for Admit")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded-xl p-3.5">
          <p className="text-[10px] uppercase font-bold text-fg-subtle tracking-wider">{t("Pending Review")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-fg font-mono">{pendingCount}</span>
            <span className="text-[11px] font-medium text-fg-subtle">{t("Action needed")}</span>
          </div>
        </div>
      </div>

      <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-border">
          <div className="flex flex-wrap items-center gap-2 flex-1">
            <div className="relative min-w-[200px] flex-1 max-w-xs">
              <FiSearch className="absolute left-3 top-2.5 text-fg-subtle text-xs"/>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border transition"/>
            </div>

            <select value={selectedExam} onChange={(e: any) => setSelectedExam(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Examinations")}</option>
              {meta.exams.map((ex: any) => (<option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>))}
            </select>

            <select value={selectedClass} onChange={(e: any) => setSelectedClass(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Classes")}</option>
              {meta.classes.map((c: any) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>

            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Candidate Status")}</option>
              <option value="pending">{t("Pending")}</option>
              <option value="approved">{t("Approved")}</option>
              <option value="admit_issued">{t("Admit Issued")}</option>
              <option value="rejected">{t("Rejected")}</option>
            </select>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setRegPanelOpen((p) => !p)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer">
              <FiPlus className="text-sm" /> {t("Register Candidates")}
            </button>
          </div>
        </div>

        {regPanelOpen && (() => {
          const activeRegExam = (meta.exams || []).find((ex: any) => String(ex.id) === String(regExamId));
          const activeExamSubjects = (meta.exam_subjects || []).filter((s: any) => String(s.exam_id) === String(regExamId));
          const estFee = Number(activeRegExam?.base_fee || 0) + regSubjectIds.length * Number(activeRegExam?.per_subject_fee || 0);
          return (
            <form onSubmit={handleRegisterCandidates} className="p-4 rounded-xl border border-primary/30 bg-bg-subtle space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-border">
                <div>
                  <h3 className="text-xs font-bold text-fg">{t("Register Exam Candidates (Individual or All Eligible)")}</h3>
                  <p className="text-[11px] text-fg-subtle">
                    Automatically computes Base Fee ({Number(activeRegExam?.base_fee || 0)}) + {regSubjectIds.length} × Per-Subject ({Number(activeRegExam?.per_subject_fee || 0)}) = <strong className="font-mono text-fg">{estFee.toFixed(2)}</strong>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button type="button" onClick={() => setRegMode('single')} className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${regMode === 'single' ? 'bg-primary text-light border-primary' : 'bg-surface border-border'}`}>
                    {t("Individual Student")}
                  </button>
                  <button type="button" onClick={() => setRegMode('bulk_eligible')} className={`px-2.5 py-1 rounded text-[11px] border cursor-pointer ${regMode === 'bulk_eligible' ? 'bg-primary text-light border-primary' : 'bg-surface border-border'}`}>
                    {t("Auto-Register All Eligible")}
                  </button>
                  <button type="button" onClick={() => setRegPanelOpen(false)} className="p-1 text-fg-subtle hover:text-fg cursor-pointer"><FiX /></button>
                </div>
              </div>

              {regFeedback && (
                <div className={`p-2.5 rounded-lg text-xs font-medium flex items-center gap-2 ${regFeedback.type === 'error' ? 'bg-primary/10 text-primary border border-primary/25' : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'}`}>
                  {regFeedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{regFeedback.text}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <select required value={regExamId} onChange={(e) => setRegExamId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg">
                  <option value="">{t("Select Examination")} *</option>
                  {(meta.exams || []).map((ex: any) => (
                    <option key={ex.id} value={ex.id}>{ex.name} ({ex.term})</option>
                  ))}
                </select>

                {regMode === 'single' && (
                  <select required value={regStudentId} onChange={(e) => setRegStudentId(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg">
                    <option value="">{t("Select Student")} *</option>
                    {studentsList.map((st: any) => (
                      <option key={st.id} value={st.id}>{st.name || st.student_name || `Student #${st.id}`} ({st.roll_no || st.registration_no || st.id})</option>
                    ))}
                  </select>
                )}

                <select value={regStatus} onChange={(e: any) => setRegStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface text-fg">
                  <option value="approved">{t("Approved")}</option>
                  <option value="admit_issued">{t("Issue Admit Immediately")}</option>
                  <option value="pending">{t("Pending Review")}</option>
                </select>

                <label className="inline-flex items-center gap-1.5 text-xs px-2 cursor-pointer">
                  <input type="checkbox" checked={regNotify} onChange={(e) => setRegNotify(e.target.checked)} className="rounded accent-primary" />
                  <span>{t("Notify Student via SMS/Email")}</span>
                </label>
              </div>

              {activeExamSubjects.length > 0 && (
                <div>
                  <p className="text-[10px] font-semibold uppercase text-fg-subtle mb-1">{t("Subjects to Register")} ({regSubjectIds.length})</p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeExamSubjects.map((s: any) => {
                      const idNum = Number(s.academic_subject_id);
                      const checked = regSubjectIds.includes(idNum);
                      return (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setRegSubjectIds((prev) => checked ? prev.filter((x) => x !== idNum) : [...prev, idNum])}
                          className={`px-2 py-0.5 rounded text-[11px] border cursor-pointer ${checked ? 'bg-primary text-light border-primary' : 'bg-surface border-border'}`}
                        >
                          {s.subject_name} ({s.subject_code})
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex justify-end">
                <button type="submit" disabled={regSubmitting} className="px-4 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light cursor-pointer disabled:opacity-50">
                  {regSubmitting ? 'Processing...' : regMode === 'bulk_eligible' ? 'Auto-Register All Eligible & Bill' : 'Register Student & Bill'}
                </button>
              </div>
            </form>
          );
        })()}

        <div className="overflow-x-auto border border-border rounded-lg">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-bold text-fg-subtle">
              <tr>
                <th className="px-3 py-2.5">{t("Candidate / Student")}</th>
                <th className="px-3 py-2.5">{t("Roll & Registration")}</th>
                <th className="px-3 py-2.5">{t("Examination")}</th>
                <th className="px-3 py-2.5">{t("Class / Session")}</th>
                <th className="px-3 py-2.5">{t("Admit Card No")}</th>
                <th className="px-3 py-2.5">{t("Fee Status")}</th>
                <th className="px-3 py-2.5">{t("Candidate Status")}</th>
                <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={8} className="px-3 py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : candidates.length === 0 ? (<tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-fg-subtle">
                    {t("No candidates found matching your search criteria.")}</td>
                </tr>) : (candidates.map((row: any) => (<tr key={row.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg">{row.student_name || 'Student #' + row.student_id}</div>
                      <div className="text-[10px] text-fg-subtle font-mono">{t("ID")}{":"}{' '}{row.student_id}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div className="font-semibold text-fg">{t("Roll")}{":"}{' '}{row.roll_no || 'N/A'}</div>
                      <div className="text-fg-subtle text-[10px]">{t("Reg")}{":"}{' '}{row.registration_no || 'N/A'}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-fg">{row.exam_name}</div>
                      <div className="text-[10px] text-fg-subtle">{row.exam_term}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="font-medium text-fg-muted">{row.class_name}</span>
                      <div className="text-[10px] text-fg-subtle">{row.session_name}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono font-bold">
                      {row.admit_card_number ? (<span className="text-primary dark:text-primary-light bg-primary/10 px-2 py-0.5 rounded text-[10px] border border-primary/25">
                          {row.admit_card_number}
                        </span>) : (<span className="text-fg-subtle italic text-[10px]">{t("Not Issued")}</span>)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${row.payment_status === 'paid'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                : row.payment_status === 'partially_paid'
                    ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
                    : 'bg-surface-muted text-fg-muted border-border bg-surface-hover'}`}>
                        {row.payment_status}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider border ${row.candidate_status === 'admit_issued'
                ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
                : row.candidate_status === 'approved'
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                    : 'bg-surface-muted text-fg-muted border-border bg-surface-hover'}`}>
                        {row.candidate_status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      {row.candidate_status !== 'admit_issued' && (<button onClick={() => handleQuickStatus(row.id, 'admit_issued', true)} title={t("Generate & Issue Admit Card")} className="px-2 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-light transition cursor-pointer">
                          {t("Issue Admit")}</button>)}
                      {row.candidate_status === 'pending' && (<button onClick={() => handleQuickStatus(row.id, 'approved')} title={t("Approve Candidate")} className="px-2 py-1 rounded text-[10px] font-semibold bg-secondary hover:bg-secondary-dark text-light transition cursor-pointer">
                          {t("Approve")}</button>)}
                      <button onClick={() => handleOpenEdit(row)} title={t("Edit / Review")} className="p-1 rounded text-fg-muted hover:bg-surface-muted hover:bg-surface-hover hover:text-primary transition cursor-pointer">
                        <FiEdit2 className="text-xs"/>
                      </button>
                      <button onClick={() => setDeleteTarget(row)} title={t("Delete Candidate")} className="p-1 rounded text-fg-subtle hover:text-primary-dark hover:bg-primary/10 transition cursor-pointer">
                        <FiTrash2 className="text-xs"/>
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] text-fg-subtle pt-2 border-t border-border">
          <span>
            {t("Showing")}{' '}{candidates.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} {t("to")}{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} {t("of")}{' '}{pagination.total} {t("entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => fetchCandidates(pagination.page - 1)} disabled={pagination.page <= 1} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2 py-1 bg-surface-muted bg-surface-hover rounded font-bold text-fg">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button onClick={() => fetchCandidates(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-border text-fg-muted text-fg-subtle hover:bg-bg-subtle hover:bg-surface-hover disabled:opacity-40 cursor-pointer">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="bg-surface rounded-xl border border-primary/30 w-full overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-border">
              <h3 className="font-bold text-fg text-base">
                {t("Review Candidate Registration")}</h3>
              <button type="button" onClick={() => setIsModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="p-6 space-y-4">
              {feedback && (<div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${feedback.type === 'error'
                    ? 'bg-primary/5 text-primary-dark border border-primary/25 dark:text-primary-light'
                    : 'bg-secondary/10 text-secondary-dark border border-secondary/30 dark:text-secondary-light'}`}>
                  {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{feedback.text}</span>
                </div>)}

              <div className="p-3 bg-bg-subtle bg-surface-hover rounded-xl flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-fg">
                  {editingCand?.student_name}
                </div>
                <div className="text-[11px] text-fg-subtle">
                  {t("Exam")}{":"}{' '}<strong className="text-fg-muted">{editingCand?.exam_name}</strong> {"| "}{t("Class")}{":"}{' '}{editingCand?.class_name} {"| "}{t("Roll")}{":"}{' '}{editingCand?.roll_no}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Candidate Status")}{" *"}</label>
                  <select value={formData.candidate_status} onChange={(e: any) => setFormData({ ...formData, candidate_status: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg">
                    <option value="pending">{t("Pending")}</option>
                    <option value="approved">{t("Approved")}</option>
                    <option value="admit_issued">{t("Admit Card Issued")}</option>
                    <option value="rejected">{t("Rejected")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Admit Card Number")}</label>
                  <input type="text" value={formData.admit_card_number} onChange={(e: any) => setFormData({ ...formData, admit_card_number: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-fg-muted mb-1">
                    {t("Admin Remarks")}</label>
                  <textarea rows={2} value={formData.remarks} onChange={(e: any) => setFormData({ ...formData, remarks: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-border bg-surface bg-surface-hover text-fg"></textarea>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-fg-muted hover:bg-surface-muted hover:bg-surface-hover transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Update Status'}
                </button>
              </div>
            </form>
        </div>)}

      {deleteTarget && (<div className="bg-surface rounded-xl border border-primary/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-fg">{t("Remove Candidate Registration")}</h3>
              <p className="text-xs text-fg-muted text-fg-subtle">
                {t("Remove")}{' '}<strong>{deleteTarget.student_name || `Student #${deleteTarget.student_id}`}</strong> {t("from this exam?")}</p>
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3.5 py-1.5 rounded-lg text-xs border border-border text-fg-muted cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={handleConfirmDelete} disabled={deleting} className="px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-light disabled:opacity-50 cursor-pointer">
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
        </div>)}
    </div>);
}

export default function ExamAdmitCardsPage() {
    return (
        <Suspense fallback={<div className="w-full py-12 flex justify-center"><div className="loader loader-sm" /></div>}>
            <ExamAdmitCardsContent />
        </Suspense>
    );
}
