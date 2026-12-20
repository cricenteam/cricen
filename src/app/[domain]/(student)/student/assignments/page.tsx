'use client';
import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
import { studentFetch } from '../api';
export default function StudentAssignmentsPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [assignments, setAssignments] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [selectedAssignment, setSelectedAssignment] = useState<any>(null);
    const [submissionText, setSubmissionText] = useState<any>('');
    const [submissionUrl, setSubmissionUrl] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const fetchAssignments = async () => {
        setLoading(true);
        try {
            const res = await studentFetch(getApiEndpoint, 'student/assignments');
            if (res.ok) {
                const data = await res.json();
                setAssignments(data.assignments || data.payload?.assignments || []);
            }
            else {
                toast.error('Failed to load assignments.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error loading assignments.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchAssignments();
    }, [getApiEndpoint]);
    const openSubmitModal = (assign: any) => {
        setSelectedAssignment(assign);
        setSubmissionText(assign.submission_text || '');
        setSubmissionUrl(assign.submission_file_url || '');
    };
    const handleSubmissionSubmit = async (e: any) => {
        e.preventDefault();
        if (!selectedAssignment)
            return;
        if (!submissionText.trim() && !submissionUrl.trim()) {
            toast.error('Please enter your response or attach a solution link.');
            return;
        }
        setSubmitting(true);
        try {
            const res = await studentFetch(getApiEndpoint, 'student/assignments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    assignment_id: selectedAssignment.id,
                    submission_text: submissionText.trim(),
                    file_url: submissionUrl.trim() || undefined,
                }),
            });
            const data = await res.json();
            if (res.ok && data.success) {
                toast.success('Assignment solution submitted successfully!');
                setSelectedAssignment(null);
                fetchAssignments();
            }
            else {
                toast.error(data.error || 'Failed to submit assignment.');
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error('Network error submitting assignment.');
        }
        finally {
            setSubmitting(false);
        }
    };
    const filteredAssignments = assignments.filter((a: any) => {
        const matchesSearch = a.topic_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.subject_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
            a.teacher_name?.toLowerCase().includes(searchTerm.toLowerCase());
        if (statusFilter === 'all')
            return matchesSearch;
        if (statusFilter === 'pending')
            return matchesSearch && !a.is_submitted;
        if (statusFilter === 'submitted')
            return matchesSearch && a.is_submitted && a.submission_status !== 'graded';
        if (statusFilter === 'graded')
            return matchesSearch && a.submission_status === 'graded';
        return matchesSearch;
    });
    const totalCount = assignments.length;
    const pendingCount = assignments.filter((a: any) => !a.is_submitted).length;
    const submittedCount = assignments.filter((a: any) => a.is_submitted && a.submission_status !== 'graded').length;
    const gradedCount = assignments.filter((a: any) => a.submission_status === 'graded').length;
    return (<div className="w-full space-y-4">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-fg tracking-tight">
            {t("Course Assignments & Homework Tasks")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Review assignment deadlines, upload solutions, and track grading feedback.")}</p>
        </div>

        <button type="button" onClick={fetchAssignments} className="magic-btn-secondary text-xs py-1.5 cursor-pointer self-start sm:self-auto">
          {t("Refresh Roster")}</button>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="magic-card p-3.5 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-fg-muted tracking-wider">{t("Total Coursework")}</span>
          <div className="text-lg font-semibold text-fg tabular-nums">{totalCount}</div>
          <span className="text-[11px] text-fg-subtle font-mono">{t("Current academic session")}</span>
        </div>

        <div className="magic-card p-3.5 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-primary tracking-wider">{t("Pending Dues")}</span>
          <div className="text-lg font-semibold text-primary tabular-nums">{pendingCount}</div>
          <span className="text-[11px] text-fg-subtle">{t("Requires submission")}</span>
        </div>

        <div className="magic-card p-3.5 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-primary tracking-wider">{t("Submitted")}</span>
          <div className="text-lg font-semibold text-primary tabular-nums">{submittedCount}</div>
          <span className="text-[11px] text-fg-subtle">{t("Awaiting teacher grading")}</span>
        </div>

        <div className="magic-card p-3.5 space-y-0.5">
          <span className="text-[10px] uppercase font-semibold text-secondary tracking-wider">{t("Evaluated")}</span>
          <div className="text-lg font-semibold text-secondary tabular-nums">{gradedCount}</div>
          <span className="text-[11px] text-fg-subtle">{t("Scores published")}</span>
        </div>
      </div>

      <div className="magic-card p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style sm:max-w-md text-xs py-1.5"/>

        <div className="flex items-center gap-2">
          <span className="text-xs text-fg-muted font-medium">{t("Status")}{":"}</span>
          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="input-style w-auto text-xs py-1.5 cursor-pointer">
            <option value="all">All Assignments ({totalCount})</option>
            <option value="pending">Pending ({pendingCount})</option>
            <option value="submitted">Submitted ({submittedCount})</option>
            <option value="graded">Graded ({gradedCount})</option>
          </select>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-surface-muted border-b border-border text-fg-muted uppercase text-[10px] font-semibold tracking-wider">
              <tr>
                <th className="py-2.5 px-3">{t("Subject & Instructor")}</th>
                <th className="py-2.5 px-3">{t("Topic & Overview")}</th>
                <th className="py-2.5 px-3">{t("Due Date")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3">{t("Marks / Score")}</th>
                <th className="py-2.5 px-3 text-right">{t("Action")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={6} className="py-10 text-center text-fg-subtle font-medium">
                    {t("Loading coursework assignments...")}</td>
                </tr>) : filteredAssignments.length === 0 ? (<tr>
                  <td colSpan={6} className="py-10 text-center text-fg-subtle font-medium">
                    {t("No coursework assignments found matching your filter criteria.")}</td>
                </tr>) : (filteredAssignments.map((a: any) => {
            const isOverdue = !a.is_submitted && new Date(a.submission_date) < new Date();
            return (<tr key={a.id} className="hover:bg-surface-hover/50 transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-fg">
                          {a.subject_name}
                        </div>
                        <div className="text-[11px] text-fg-muted">
                          {a.teacher_name || 'Assigned Instructor'}
                        </div>
                      </td>

                      <td className="py-3 px-3 max-w-xs">
                        <div className="font-medium text-fg truncate">
                          {a.topic_name}
                        </div>
                        {a.description && (<div className="text-[11px] text-fg-muted truncate">
                            {a.description}
                          </div>)}
                        {a.pdf_url && (<a href={a.pdf_url} target="_blank" rel="noreferrer" className="text-[11px] font-medium text-primary hover:underline mt-0.5 inline-block">
                            {t("Attachment Document")}</a>)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap font-mono tabular-nums text-fg-muted">
                        {a.submission_date ? new Date(a.submission_date).toLocaleDateString('en-GB') : 'N/A'}
                        {isOverdue && (<span className="block text-[10px] font-semibold text-primary uppercase">
                            {t("Overdue")}</span>)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {a.is_submitted ? (<span className={`text-[10px] uppercase tracking-wider ${a.submission_status === 'graded'
                        ? 'magic-pill-secondary'
                        : 'magic-pill-primary'}`}>
                            {a.submission_status === 'graded' ? 'Graded' : 'Submitted'}
                          </span>) : (<span className={`text-[10px] uppercase tracking-wider ${isOverdue
                        ? 'magic-pill-primary'
                        : 'magic-pill bg-surface-muted text-fg border-border'}`}>
                            {t("Pending")}</span>)}
                      </td>

                      <td className="py-3 px-3 whitespace-nowrap">
                        {a.submission_status === 'graded' ? (<div>
                            <span className="font-semibold text-secondary text-sm font-mono tabular-nums">
                              {a.marks_obtained !== null ? a.marks_obtained : '--'}
                            </span>
                            {a.feedback && (<div className="text-[10px] text-fg-subtle italic">
                                {t("&ldquo")}{";"}{a.feedback}{t("&rdquo")}{";"}</div>)}
                          </div>) : (<span className="text-fg-subtle text-[11px]">{t("Under Review")}</span>)}
                      </td>

                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        <button type="button" onClick={() => openSubmitModal(a)} className={`text-xs cursor-pointer ${a.is_submitted
                    ? 'magic-btn-secondary px-3 py-1.5'
                    : 'magic-btn-primary px-3 py-1.5'}`}>
                          {a.is_submitted ? 'View / Resubmit' : 'Submit Solution'}
                        </button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>

      {selectedAssignment && (<div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-dark/60 backdrop-blur-xs">
          <div className="magic-card max-w-lg w-full p-5 space-y-4 shadow-lg">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {selectedAssignment.subject_name}
                </span>
                <h3 className="font-semibold text-sm text-fg mt-0.5">
                  {selectedAssignment.topic_name}
                </h3>
              </div>
              <button type="button" onClick={() => setSelectedAssignment(null)} className="px-2 py-1 rounded text-xs text-fg-muted hover:bg-surface-hover cursor-pointer">
                {t("Close")}</button>
            </div>

            {selectedAssignment.submission_status === 'graded' && (<div className="p-3 bg-secondary-soft border border-secondary-border rounded-md space-y-1">
                <div className="text-xs font-semibold text-secondary">
                  {t("Grade Awarded")}{":"}{' '}{selectedAssignment.marks_obtained} {t("Marks")}</div>
                {selectedAssignment.feedback && (<p className="text-[11px] text-secondary">
                    {t("Feedback: &ldquo")}{";"}{selectedAssignment.feedback}{t("&rdquo")}{";"}</p>)}
              </div>)}

            <form onSubmit={handleSubmissionSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-fg">
                  {t("Written Response / Explanation")}</label>
                <textarea value={submissionText} onChange={(e: any) => setSubmissionText(e.target.value)} rows={4} className="input-style text-xs"/>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-fg">
                  Attachment Link (PDF, Google Drive, or Cloud Link)
                </label>
                <input type="url" value={submissionUrl} onChange={(e: any) => setSubmissionUrl(e.target.value)} className="input-style text-xs font-mono"/>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
                <button type="button" onClick={() => setSelectedAssignment(null)} className="magic-btn-secondary px-3.5 py-1.5 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50">
                  {submitting ? 'Submitting...' : 'Confirm Submission'}
                </button>
              </div>
            </form>
          </div>
        </div>)}
    </div>);
}
