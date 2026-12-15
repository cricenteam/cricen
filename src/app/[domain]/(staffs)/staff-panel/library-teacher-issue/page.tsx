'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryTeacherIssuePage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [issues, setIssues] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('issued');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [issueModalOpen, setIssueModalOpen] = useState<any>(false);
    const [targetSearch, setTargetSearch] = useState<any>('');
    const [teacherList, setTeacherList] = useState<any>([]);
    const [selectedTeacher, setSelectedTeacher] = useState<any>(null);
    const [bookSearch, setBookSearch] = useState<any>('');
    const [bookList, setBookList] = useState<any>([]);
    const [selectedBook, setSelectedBook] = useState<any>(null);
    const [dueDate, setDueDate] = useState<any>(() => {
        const d = new Date();
        d.setDate(d.getDate() + 30);
        return d.toISOString().split('T')[0];
    });
    const [remarks, setRemarks] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [returnModalOpen, setReturnModalOpen] = useState<any>(false);
    const [targetIssue, setTargetIssue] = useState<any>(null);
    const [fineAmount, setFineAmount] = useState<any>('0');
    const [fineStatus, setFineStatus] = useState<any>('none');
    const [conditionNote, setConditionNote] = useState<any>('Good condition, verified intact.');
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const loadIssues = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/${domain}/library/teacher-circulation?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setIssues(data.issues || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load faculty issue records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading faculty issues.' });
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
    useEffect(() => {
        if (!issueModalOpen)
            return;
        const fetchTeachers = async () => {
            try {
                const res = await fetch(`/api/${domain}/library/search-targets?type=teachers&q=${encodeURIComponent(targetSearch)}`);
                const data = await res.json();
                if (data.success)
                    setTeacherList(data.targets || []);
            }
            catch (err: any) {
                console.error('Error searching teachers:', err);
            }
        };
        const timer = setTimeout(fetchTeachers, 250);
        return () => clearTimeout(timer);
    }, [targetSearch, issueModalOpen]);
    useEffect(() => {
        if (!issueModalOpen)
            return;
        const fetchBooks = async () => {
            try {
                const res = await fetch(`/api/${domain}/library/search-targets?type=books&in_stock_only=true&q=${encodeURIComponent(bookSearch)}`);
                const data = await res.json();
                if (data.success)
                    setBookList(data.targets || []);
            }
            catch (err: any) {
                console.error('Error searching books:', err);
            }
        };
        const timer = setTimeout(fetchBooks, 250);
        return () => clearTimeout(timer);
    }, [bookSearch, issueModalOpen]);
    const filteredIssues = useMemo(() => {
        return issues.filter((iss: any) => {
            const matchSearch = !searchTerm ||
                (iss.teacher_name && iss.teacher_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.teacher_email && iss.teacher_email.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.teacher_phone && iss.teacher_phone.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.book_title && iss.book_title.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (iss.book_isbn && iss.book_isbn.toLowerCase().includes(searchTerm.toLowerCase()));
            const isOverdue = iss.computed_status === 'overdue';
            const matchStatus = statusFilter === 'all' ||
                (statusFilter === 'issued' && iss.status === 'issued') ||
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
    const handleOpenIssueModal = () => {
        setSelectedTeacher(null);
        setTargetSearch('');
        setSelectedBook(null);
        setBookSearch('');
        setRemarks('');
        const d = new Date();
        d.setDate(d.getDate() + 30);
        setDueDate(d.toISOString().split('T')[0]);
        setIssueModalOpen(true);
    };
    const handleSubmitIssue = async (e: any) => {
        e.preventDefault();
        if (!selectedTeacher) {
            setFeedback({ type: 'error', message: 'Please search and select a valid faculty member.' });
            return;
        }
        if (!selectedBook) {
            setFeedback({ type: 'error', message: 'Please search and select an in-stock book to issue.' });
            return;
        }
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(`/api/${domain}/library/teacher-circulation`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'issue',
                    teacher_id: selectedTeacher.id,
                    book_id: selectedBook.id,
                    due_date: dueDate,
                    remarks,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Book "${selectedBook.title}" issued successfully to ${selectedTeacher.name}. Remaining available stock: ${data.updated_stock?.available_copies}.`
                });
                setIssueModalOpen(false);
                loadIssues();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to issue book.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while issuing book to faculty.' });
        }
        finally {
            setSubmitting(false);
        }
    };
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
        setConditionNote('Returned in good condition.');
        setReturnModalOpen(true);
    };
    const handleSubmitReturn = async (e: any) => {
        e.preventDefault();
        if (!targetIssue)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/library/teacher-circulation`, {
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
                    message: `Book "${targetIssue.book_title}" returned successfully. Available stock restored: ${data.updated_stock?.available_copies}.`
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
            setFeedback({ type: 'error', message: 'Network error while returning book.' });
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
            const res = await fetch(`/api/${domain}/library/teacher-circulation?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Issue record deleted.' });
                setDeleteTarget(null);
                loadIssues();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete record.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error deleting issue record.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Faculty Book Issue Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Borrowing desk for issuing textbooks and research materials to faculty members. Automatically tracks inventory decrement and return windows.")}</p>
        </div>
        <button onClick={handleOpenIssueModal} className="px-3.5 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition cursor-pointer self-start sm:self-auto shadow-2xs">
          {"+ "}{t("Issue Book to Faculty")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Total Faculty Issues")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {metrics.total_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{t("All-Time")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Active Faculty Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.active_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("In Possession")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Overdue Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.overdue_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Past Due")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {t("Successfully Returned")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {metrics.returned_count || 0}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Restored")}</span>
          </div>
        </div>
      </div>

      {feedback && (<div className={`p-2.5 rounded text-xs flex items-center justify-between border ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] font-semibold underline ml-2 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="issued">{t("Active Issued Only")}</option>
              <option value="overdue">{t("Overdue Only")}</option>
              <option value="all">{t("All Faculty Records")}</option>
            </select>

            <button onClick={loadIssues} className="px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{t("Faculty Member")}</th>
                <th className="px-3 py-2">{t("Issued Book Title")}</th>
                <th className="px-3 py-2">{t("Issue Date")}</th>
                <th className="px-3 py-2">{t("Due Date")}</th>
                <th className="px-3 py-2">{t("Days Remaining / Overdue")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={7} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedIssues.length === 0 ? (<tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-xs text-slate-400">
                    {t("No faculty loans found matching the criteria. Click \"+ Issue Book to Faculty\" to create an issue.")}</td>
                </tr>) : (paginatedIssues.map((iss: any) => {
            const isOverdue = iss.status === 'overdue' || (iss.status === 'issued' && iss.days_overdue > 0);
            const isReturned = iss.status === 'returned';
            return (<tr key={iss.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {iss.teacher_name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {iss.teacher_email || iss.teacher_phone || `Teacher #${iss.teacher_id}`}
                        </div>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white">{iss.book_title}</div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {iss.book_isbn ? `ISBN: ${iss.book_isbn}` : ''} {iss.book_shelf ? `• Rack: ${iss.book_shelf}` : ''}
                        </div>
                      </td>

                      <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {iss.issue_date ? new Date(iss.issue_date).toLocaleDateString() : 'N/A'}
                      </td>

                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        <span className={isOverdue && !isReturned ? 'text-primary dark:text-primary-light font-semibold' : 'text-slate-700 dark:text-slate-300'}>
                          {iss.due_date ? new Date(iss.due_date).toLocaleDateString() : 'N/A'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 font-mono text-[11px]">
                        {isReturned ? (<span className="text-secondary dark:text-secondary-light font-sans">
                            {t("Returned")}{' '}{iss.actual_return_date ? new Date(iss.actual_return_date).toLocaleDateString() : ''}
                          </span>) : isOverdue ? (<span className="text-primary dark:text-primary-light font-semibold bg-primary/10 dark:bg-primary/15 px-1.5 py-0.5 rounded border border-primary/30 dark:border-primary/30">
                            {iss.days_overdue} {t("days overdue")}</span>) : (<span className="text-slate-600 dark:text-slate-400">
                            {t("Active loan")}</span>)}
                      </td>

                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${isReturned
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                    : isOverdue
                        ? 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                        : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
                          {isReturned ? 'Returned' : isOverdue ? 'Overdue' : 'Issued'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        {!isReturned && (<button onClick={() => handleOpenReturnModal(iss)} className="px-2 py-0.5 rounded text-[10px] font-medium bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light hover:bg-secondary/10 cursor-pointer">
                            {t("Receive")}</button>)}
                        <button onClick={() => setDeleteTarget(iss)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                          {t("Delete")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("faculty records")}</div>
          <div className="flex items-center gap-1.5 font-mono">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded font-semibold text-slate-900 dark:text-white">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Next")}</button>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="ml-2 text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {issueModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-lg w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Issue Book to Faculty Member")}</h3>
              <button onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitIssue} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("1. Search & Select Faculty Member")}{' '}<span className="text-primary">*</span>
                </label>
                {selectedTeacher ? (<div className="p-2 rounded bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-primary-dark dark:text-primary-light">{selectedTeacher.name}</span>
                      <span className="text-[11px] text-primary-dark dark:text-primary-light font-mono ml-2">
                        {selectedTeacher.email || selectedTeacher.phone || `ID: ${selectedTeacher.id}`}
                      </span>
                    </div>
                    <button type="button" onClick={() => setSelectedTeacher(null)} className="text-[11px] font-medium text-primary hover:underline cursor-pointer">
                      {t("Change")}</button>
                  </div>) : (<div>
                    <input type="text" value={targetSearch} onChange={(e: any) => setTargetSearch(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"/>
                    {teacherList.length > 0 && (<div className="mt-1 max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {teacherList.map((tea: any) => (<div key={tea.id} onClick={() => {
                            setSelectedTeacher(tea);
                            setTeacherList([]);
                        }} className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between">
                            <span className="font-medium text-slate-800 dark:text-slate-200">{tea.name}</span>
                            <span className="font-mono text-[10px] text-slate-500">{tea.email || tea.phone}</span>
                          </div>))}
                      </div>)}
                  </div>)}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("2. Search & Select In-Stock Book")}{' '}<span className="text-primary">*</span>
                </label>
                {selectedBook ? (<div className="p-2 rounded bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-secondary-dark dark:text-secondary-light">{selectedBook.title}</span>
                      <span className="text-[11px] text-secondary-dark dark:text-secondary-light font-mono ml-2">
                        {t("Available")}{":"}{' '}{selectedBook.available_copies}/{selectedBook.total_copies}
                      </span>
                    </div>
                    <button type="button" onClick={() => setSelectedBook(null)} className="text-[11px] font-medium text-primary hover:underline cursor-pointer">
                      {t("Change")}</button>
                  </div>) : (<div>
                    <input type="text" value={bookSearch} onChange={(e: any) => setBookSearch(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden"/>
                    {bookList.length > 0 && (<div className="mt-1 max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 shadow-lg divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                        {bookList.map((bk: any) => (<div key={bk.id} onClick={() => {
                            setSelectedBook(bk);
                            setBookList([]);
                        }} className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between">
                            <span className="font-medium text-slate-800 dark:text-slate-200">{bk.title}</span>
                            <span className="font-mono text-[10px] text-secondary">{t("Stock")}{":"}{' '}{bk.available_copies}</span>
                          </div>))}
                      </div>)}
                  </div>)}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Return Due Date")}{' '}<span className="text-primary">*</span>
                  </label>
                  <input type="date" required value={dueDate} onChange={(e: any) => setDueDate(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Accession / Purpose Remarks")}</label>
                  <input type="text" value={remarks} onChange={(e: any) => setRemarks(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIssueModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition cursor-pointer disabled:opacity-50">
                  {submitting ? 'Issuing...' : 'Confirm Faculty Loan'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {returnModalOpen && targetIssue && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Receive Book from Faculty")}</h3>
              <button onClick={() => setReturnModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">
                {t("&times")}{";"}</button>
            </div>
            <form onSubmit={handleSubmitReturn} className="p-4 space-y-3 text-xs">
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="font-semibold text-slate-900 dark:text-white">{targetIssue.book_title}</div>
                <div className="text-slate-500 text-[11px]">{t("Faculty")}{":"}{' '}{targetIssue.teacher_name}</div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Fine Amount (৳)
                  </label>
                  <input type="number" min="0" step="0.01" value={fineAmount} onChange={(e: any) => setFineAmount(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Fine Status")}</label>
                  <select value={fineStatus} onChange={(e: any) => setFineStatus(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white cursor-pointer">
                    <option value="none">{t("No Fine")}</option>
                    <option value="pending">{t("Pending")}</option>
                    <option value="paid">{t("Paid")}</option>
                    <option value="waived">{t("Waived")}</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {t("Condition Note")}</label>
                <input type="text" placeholder={t("Book condition on return...")} value={conditionNote} onChange={(e: any) => setConditionNote(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white"/>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setReturnModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white font-medium cursor-pointer">
                  {submitting ? 'Processing...' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-xl space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Delete Faculty Issue Record?")}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {t("Are you sure you want to delete loan record for")}{' '}<strong>{deleteTarget.book_title}</strong> {t("issued to")}{' '}<strong>{deleteTarget.teacher_name}</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {t("Cancel")}</button>
              <button onClick={handleDeleteIssue} disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
