'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryStudentReturnPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [issues, setIssues] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [returnModalOpen, setReturnModalOpen] = useState<any>(false);
    const [targetIssue, setTargetIssue] = useState<any>(null);
    const [fineAmount, setFineAmount] = useState<any>('0');
    const [fineStatus, setFineStatus] = useState<any>('none');
    const [conditionNote, setConditionNote] = useState<any>('Good condition, verified intact.');
    const [submitting, setSubmitting] = useState<any>(false);
    const [detailsModalOpen, setDetailsModalOpen] = useState<any>(false);
    const [selectedRecord, setSelectedRecord] = useState<any>(null);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const loadIssues = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/${domain}/library/student-circulation?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setIssues(data.issues || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load student return records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading student return records.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, statusFilter]);
    useEffect(() => {
        loadIssues();
    }, [loadIssues]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, pageSize]);
    const filteredIssues = useMemo(() => {
        return issues.filter((iss: any) => {
            const matchSearch = !searchTerm ||
                (iss.student_name && iss.student_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.student_reg && iss.student_reg.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.book_title && iss.book_title.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.book_isbn && iss.book_isbn.toLowerCase().includes(searchTerm.toLowerCase()));
            const isOverdue = iss.computed_status === 'overdue';
            const matchStatus = statusFilter === 'all' ||
                (statusFilter === 'issued' && iss.status === 'issued') ||
                (statusFilter === 'returned' && iss.status === 'returned') ||
                (statusFilter === 'overdue' && isOverdue);
            return matchSearch && matchStatus;
        });
    }, [issues, searchTerm, statusFilter]);
    const totalItems = filteredIssues.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedIssues = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredIssues.slice(start, start + pageSize);
    }, [filteredIssues, currentPage, pageSize]);
    const handleOpenReturnModal = (iss: any) => {
        setTargetIssue(iss);
        const overdueDays = Number(iss.days_overdue || 0);
        if (iss.computed_status === 'overdue' || overdueDays > 0) {
            setFineAmount(((overdueDays > 0 ? overdueDays : 1) * 5).toString());
            setFineStatus('pending');
        }
        else {
            setFineAmount('0');
            setFineStatus('none');
        }
        setConditionNote('Good condition, verified intact.');
        setReturnModalOpen(true);
    };
    const handleSubmitReturn = async (e: any) => {
        e.preventDefault();
        if (!targetIssue)
            return;
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(`/api/${domain}/library/student-circulation`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'return',
                    issue_id: targetIssue.id,
                    fine_amount: parseFloat(fineAmount) || 0,
                    fine_status: fineStatus,
                    condition_note: conditionNote,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Book "${targetIssue.book_title}" returned successfully by ${targetIssue.student_name}. Available stock restored: ${data.updated_stock?.available_copies}.`
                });
                setReturnModalOpen(false);
                setTargetIssue(null);
                loadIssues();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to process return.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while processing return.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteIssue = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/library/student-circulation?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Record deleted successfully.' });
                setDeleteTarget(null);
                loadIssues();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete record.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error deleting circulation record.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Student Book Return Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Process student volume check-ins, inspect physical conditions, assess late fines, and increment available stock.")}</p>
        </div>
        <button onClick={loadIssues} disabled={loading} className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors shadow-2xs self-start sm:self-auto cursor-pointer">
          {loading ? 'Refreshing...' : 'Refresh Desk'}
        </button>
      </div>

      {feedback && (<div className={`px-3 py-2 text-xs rounded border flex items-center justify-between ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="ml-2 font-bold cursor-pointer opacity-70 hover:opacity-100">
            {t("&times")}{";"}</button>
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total Issues")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {metrics.total_issues || issues.length}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("Student loans")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Awaiting Return")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.active_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Currently borrowed")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Overdue Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.overdue_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Past due date")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Completed Returns")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {metrics.returned_count || 0}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Stock incremented")}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-3 rounded shadow-2xs">
        <div className="flex flex-1 items-center gap-2">
          <div className="relative flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-hidden focus:ring-1 focus:ring-slate-400 text-slate-900 dark:text-white"/>
            {searchTerm && (<button onClick={() => setSearchTerm('')} className="absolute right-2 top-1.5 text-xs text-slate-400 hover:text-slate-600 cursor-pointer">
                {t("&times")}{";"}</button>)}
          </div>

          <div className="flex items-center space-x-1 border border-slate-200 dark:border-slate-700 rounded p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
            {[
            { id: 'all', label: 'All Records' },
            { id: 'issued', label: 'Issued' },
            { id: 'overdue', label: 'Overdue' },
            { id: 'returned', label: 'Returned' },
        ].map((f: any) => (<button key={f.id} onClick={() => setStatusFilter(f.id)} className={`px-2 py-1 rounded transition-colors cursor-pointer ${statusFilter === f.id
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium shadow-2xs'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
                {f.label}
              </button>))}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span>{t("Show")}{":"}</span>
          <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-slate-800 dark:text-slate-200">
            <option value={5}>5</option>
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-3">{t("Student")}</th>
                <th className="py-2.5 px-3">{t("Book Title & ISBN")}</th>
                <th className="py-2.5 px-3">{t("Issue Date")}</th>
                <th className="py-2.5 px-3">{t("Due Date")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3">{t("Return Info")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (<tr>
                  <td colSpan={7} className="py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedIssues.length === 0 ? (<tr>
                  <td colSpan={7} className="py-8 text-center text-xs text-slate-500">
                    {t("No circulation records found matching the current search criteria.")}</td>
                </tr>) : (paginatedIssues.map((iss: any) => {
            const isOverdue = iss.computed_status === 'overdue';
            const isReturned = iss.status === 'returned';
            return (<tr key={iss.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {iss.student_name || 'Student #' + iss.student_id}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {t("Reg")}{":"}{' '}{iss.student_reg || 'N/A'} {iss.student_roll ? `• Roll: ${iss.student_roll}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 dark:text-white max-w-[220px] truncate" title={iss.book_title}>
                          {iss.book_title}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {t("ISBN")}{":"}{' '}{iss.book_isbn || 'N/A'} {iss.book_shelf ? `• Rack: ${iss.book_shelf}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 font-mono text-[11px]">
                        {iss.issue_date ? new Date(iss.issue_date).toLocaleDateString() : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`font-mono text-[11px] ${isOverdue && !isReturned
                    ? 'text-primary dark:text-primary-light font-semibold'
                    : 'text-slate-600 dark:text-slate-300'}`}>
                          {iss.due_date ? new Date(iss.due_date).toLocaleDateString() : 'N/A'}
                        </span>
                        {isOverdue && !isReturned && (<div className="text-[10px] text-primary font-medium">{t("Overdue")}</div>)}
                      </td>
                      <td className="py-2.5 px-3">
                        {isReturned ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary/10 text-secondary-dark dark:bg-secondary/15 dark:text-secondary-light border border-secondary/30 dark:border-secondary/30">
                            {t("Returned")}</span>) : isOverdue ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary-dark dark:bg-primary/15 dark:text-primary-light border border-primary/30 dark:border-primary/30">
                            {t("Overdue Hold")}</span>) : (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary-dark dark:bg-primary/15 dark:text-primary-light border border-primary/30 dark:border-primary/30">
                            {t("Issued")}</span>)}
                      </td>
                      <td className="py-2.5 px-3">
                        {isReturned ? (<div className="text-[11px]">
                            <span className="font-mono text-secondary dark:text-secondary-light">
                              {iss.actual_return_date ? new Date(iss.actual_return_date).toLocaleDateString() : 'Yes'}
                            </span>
                            {Number(iss.fine_amount) > 0 && (<div className="text-[10px] text-primary dark:text-primary-light font-mono">
                                {t("Fine: ৳")}{iss.fine_amount} ({iss.fine_status})
                              </div>)}
                          </div>) : (<span className="text-slate-400 text-[11px]">{"— "}{t("In loan")}</span>)}
                      </td>
                      <td className="py-2.5 px-3 text-right space-x-1 whitespace-nowrap">
                        {!isReturned ? (<button onClick={() => handleOpenReturnModal(iss)} className="px-2.5 py-1 text-xs font-medium text-secondary-dark dark:text-secondary-light bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 rounded hover:bg-secondary/10 transition-colors cursor-pointer">
                            {t("Receive Book")}</button>) : (<button onClick={() => {
                        setSelectedRecord(iss);
                        setDetailsModalOpen(true);
                    }} className="px-2 py-1 text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-100 transition-colors cursor-pointer">
                            {t("Receipt")}</button>)}
                        <button onClick={() => setDeleteTarget(iss)} className="px-2 py-1 text-xs text-primary hover:text-primary-dark dark:text-primary-light rounded hover:bg-primary/10 dark:hover:bg-primary/15 transition-colors cursor-pointer" title={t("Delete entry")}>
                          {t("Delete")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 text-xs text-slate-500">
          <div>
            {t("Showing")}{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> {t("to")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{Math.min(currentPage * pageSize, totalItems)}</span> {t("of")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems}</span> {t("records")}</div>

          <div className="flex items-center gap-1.5">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage <= 1} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {t("Previous")}</button>
            <span className="px-2 font-medium text-slate-700 dark:text-slate-300">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {returnModalOpen && targetIssue && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/50">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Process Student Book Return")}</h2>
              <button onClick={() => setReturnModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">
                {t("&times")}{";"}</button>
            </div>

            <form onSubmit={handleSubmitReturn} className="p-4 space-y-3.5 text-xs">
              <div className="bg-slate-50 dark:bg-slate-800/60 p-3 rounded border border-slate-200 dark:border-slate-700 space-y-1">
                <div className="font-semibold text-slate-900 dark:text-white">
                  {targetIssue.book_title}
                </div>
                <div className="text-[11px] text-slate-500">
                  {t("Student")}{":"}{' '}<span className="font-medium text-slate-700 dark:text-slate-300">{targetIssue.student_name}</span> {"("}{t("Reg")}{":"}{' '}{targetIssue.student_reg || 'N/A'})
                </div>
                <div className="text-[11px] text-slate-500 flex justify-between pt-1 border-t border-slate-200 dark:border-slate-700">
                  <span>{t("Due")}{":"}{' '}{targetIssue.due_date ? new Date(targetIssue.due_date).toLocaleDateString() : 'N/A'}</span>
                  {new Date(targetIssue.due_date) < new Date() && (<span className="text-primary dark:text-primary-light font-semibold">{t("Overdue Assessment")}</span>)}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Physical Condition Inspection")}</label>
                <input type="text" value={conditionNote} onChange={(e: any) => setConditionNote(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-hidden focus:ring-1 focus:ring-slate-400 text-slate-900 dark:text-white"/>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Overdue / Damage Fine (৳)
                  </label>
                  <input type="number" min="0" step="0.01" value={fineAmount} onChange={(e: any) => setFineAmount(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-hidden focus:ring-1 focus:ring-slate-400 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Fine Payment Status")}</label>
                  <select value={fineStatus} onChange={(e: any) => setFineStatus(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white">
                    <option value="none">None (0.00)</option>
                    <option value="pending">{t("Pending Collection")}</option>
                    <option value="paid">{t("Paid & Cleared")}</option>
                    <option value="waived">{t("Waived by Admin")}</option>
                  </select>
                </div>
              </div>

              <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setReturnModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white font-medium disabled:opacity-50 transition-colors cursor-pointer">
                  {submitting ? 'Restoring Stock...' : 'Confirm Return & Restore Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {detailsModalOpen && selectedRecord && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Circulation Return Receipt")}</h2>
              <button onClick={() => setDetailsModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">
                {t("&times")}{";"}</button>
            </div>
            <div className="p-4 space-y-2.5 text-xs text-slate-600 dark:text-slate-300">
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">{t("Book Title")}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{selectedRecord.book_title}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Student")}</span>
                  <span className="font-medium text-slate-900 dark:text-white">{selectedRecord.student_name}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Reg Number")}</span>
                  <span className="font-mono">{selectedRecord.student_reg || 'N/A'}</span>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-slate-200 dark:border-slate-800">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Issue Date")}</span>
                  <span className="font-mono">{selectedRecord.issue_date ? new Date(selectedRecord.issue_date).toLocaleDateString() : 'N/A'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Return Date")}</span>
                  <span className="font-mono text-secondary dark:text-secondary-light">{selectedRecord.actual_return_date ? new Date(selectedRecord.actual_return_date).toLocaleDateString() : 'N/A'}</span>
                </div>
              </div>
              <div>
                <span className="text-[10px] uppercase text-slate-400 block">{t("Condition Note")}</span>
                <span>{selectedRecord.condition_note || 'None recorded'}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Fine Assessment")}</span>
                  <span className="font-mono font-semibold">৳{selectedRecord.fine_amount || '0'}</span>
                </div>
                <div>
                  <span className="text-[10px] uppercase text-slate-400 block">{t("Fine Status")}</span>
                  <span className="uppercase text-[11px] font-medium">{selectedRecord.fine_status || 'none'}</span>
                </div>
              </div>
              <div className="pt-2 text-right">
                <button onClick={() => setDetailsModalOpen(false)} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 text-xs font-medium cursor-pointer">
                  {t("Close Receipt")}</button>
              </div>
            </div>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-lg shadow-xl p-4 text-xs space-y-3">
            <h2 className="text-sm font-semibold text-primary dark:text-primary-light">
              {t("Delete Circulation Record")}</h2>
            <p className="text-slate-600 dark:text-slate-300">
              {t("Are you sure you want to delete this circulation record for book")}{' '}
              <strong className="text-slate-900 dark:text-white">"{deleteTarget.book_title}"</strong>{t("? If this book was actively issued, removing the issue will restore the catalog copy.")}</p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={handleDeleteIssue} disabled={submitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white font-medium disabled:opacity-50 cursor-pointer">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
