'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerTeacherCirculationPage() {
  const { t: __t } = useTranslation('common');
    const { tenantUrl, getApiEndpoint } = useTenantWebsite();
    const [issues, setIssues] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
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
    const [returnModalOpen, setReturnModalOpen] = useState<any>(false);
    const [targetIssue, setTargetIssue] = useState<any>(null);
    const [fineAmount, setFineAmount] = useState<any>('0');
    const [fineStatus, setFineStatus] = useState<any>('none');
    const [conditionNote, setConditionNote] = useState<any>('Good condition, verified intact.');
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const loadIssues = useCallback(async () => {
        setLoading(true);
        try {
            const url = getApiEndpoint(`library/teacher-circulation?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setIssues(data.issues || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load faculty circulation records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading faculty circulation.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, statusFilter, getApiEndpoint]);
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
                const res = await fetch(getApiEndpoint(`library/search-targets?type=teachers&q=${encodeURIComponent(targetSearch)}`));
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
    }, [targetSearch, issueModalOpen, getApiEndpoint]);
    useEffect(() => {
        if (!issueModalOpen)
            return;
        const fetchBooks = async () => {
            try {
                const res = await fetch(getApiEndpoint(`library/search-targets?type=books&in_stock_only=true&q=${encodeURIComponent(bookSearch)}`));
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
    }, [bookSearch, issueModalOpen, getApiEndpoint]);
    const filteredIssues = useMemo(() => {
        return issues.filter((iss: any) => {
            const matchSearch = !searchTerm ||
                iss.teacher_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                iss.teacher_email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                iss.teacher_phone?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                iss.book_title?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                iss.book_isbn?.toLowerCase().includes(searchTerm.toLowerCase());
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
        if (!selectedTeacher || !selectedBook)
            return;
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(getApiEndpoint('library/teacher-circulation'), {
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
                setFeedback({ type: 'success', message: `Book issued successfully to faculty member ${selectedTeacher.name}.` });
                setIssueModalOpen(false);
                loadIssues();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to issue book.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while issuing book.' });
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
            const res = await fetch(getApiEndpoint('library/teacher-circulation'), {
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
                setFeedback({ type: 'success', message: 'Faculty book return logged and stock restored.' });
                setReturnModalOpen(false);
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
            const res = await fetch(getApiEndpoint(`library/teacher-circulation?id=${deleteTarget.id}`), { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: 'Record deleted successfully.' });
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
          <div className="flex items-center gap-2">
            <Link href={tenantUrl('/officer/library')} className="text-xs text-slate-500 hover:text-slate-700 dark:hover:text-slate-300">
              {"← "}{__t("Officer Library")}</Link>
            <span className="text-slate-300 dark:text-slate-700">•</span>
            <span className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Faculty Circulation")}</span>
          </div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
            {__t("Officer Faculty Book Circulation Desk")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {__t("Borrowing desk for issuing syllabus and research textbooks to teachers. Automatically manages stock decrement and return check-ins.")}</p>
        </div>
        <button onClick={handleOpenIssueModal} className="px-3.5 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition cursor-pointer self-start sm:self-auto shadow-2xs">
          {"+ "}{__t("Issue Book to Faculty")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Total Loans")}</p>
          <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono mt-1">{metrics.total_issues || issues.length}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Active Faculty Loans")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-1">{metrics.active_issues || 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Overdue")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-1">{metrics.overdue_issues || 0}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{__t("Returned")}</p>
          <div className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono mt-1">{metrics.returned_count || 0}</div>
        </div>
      </div>

      {feedback && (<div className={`p-2.5 rounded text-xs flex items-center justify-between border ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] font-semibold underline ml-2 cursor-pointer">
            {__t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 focus:outline-hidden cursor-pointer">
              <option value="all">{__t("All Records")}</option>
              <option value="issued">{__t("Issued Only")}</option>
              <option value="overdue">{__t("Overdue Only")}</option>
              <option value="returned">{__t("Returned Only")}</option>
            </select>

            <button onClick={loadIssues} className="px-2.5 py-1.5 rounded text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
              {__t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2">{__t("Faculty Member")}</th>
                <th className="px-3 py-2">{__t("Book Title")}</th>
                <th className="px-3 py-2">{__t("Issue Date")}</th>
                <th className="px-3 py-2">{__t("Due Date")}</th>
                <th className="px-3 py-2">{__t("Status")}</th>
                <th className="px-3 py-2 text-right">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={6} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedIssues.length === 0 ? (<tr>
                  <td colSpan={6} className="px-3 py-8 text-center text-xs text-slate-400">
                    {__t("No faculty circulation records found.")}</td>
                </tr>) : (paginatedIssues.map((iss: any) => {
            const isOverdue = iss.computed_status === 'overdue';
            const isReturned = iss.status === 'returned';
            return (<tr key={iss.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-slate-900 dark:text-white">{iss.teacher_name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">{iss.teacher_email || iss.teacher_phone || 'Teacher'}</div>
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-white max-w-[200px] truncate">{iss.book_title}</div>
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
                            {__t("Receive")}</button>)}
                        <button onClick={() => setDeleteTarget(iss)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                          {__t("Delete")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
          <div>
            {__t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {__t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {__t("of")}{' '}{totalItems} {__t("faculty loans")}</div>
          <div className="flex items-center gap-1.5 font-mono">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {__t("Previous")}</button>
            <span className="px-2.5 py-1 bg-slate-100 dark:bg-slate-800 rounded font-semibold text-slate-900 dark:text-white">
              {__t("Page")}{' '}{currentPage} {__t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {__t("Next")}</button>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="ml-2 text-xs px-2 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">
              <option value={5}>{__t("5 / page")}</option>
              <option value={10}>{__t("10 / page")}</option>
              <option value={20}>{__t("20 / page")}</option>
              <option value={50}>{__t("50 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {issueModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-lg w-full p-4 shadow-xl space-y-3">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Issue Book to Faculty Member")}</h3>
              <button onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">✕</button>
            </div>
            <form onSubmit={handleSubmitIssue} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Select Faculty Member")}</label>
                {selectedTeacher ? (<div className="p-2 rounded bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-primary-dark dark:text-primary-light">{selectedTeacher.name}</span>
                      <span className="text-[11px] text-primary-dark dark:text-primary-light font-mono ml-2">{selectedTeacher.email || selectedTeacher.phone}</span>
                    </div>
                    <button type="button" onClick={() => setSelectedTeacher(null)} className="text-[11px] text-primary hover:underline cursor-pointer">{__t("Change")}</button>
                  </div>) : (<div>
                    <input type="text" value={targetSearch} onChange={(e: any) => setTargetSearch(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    {teacherList.length > 0 && (<div className="mt-1 max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 text-xs">
                        {teacherList.map((t: any) => (<div key={t.id} onClick={() => { setSelectedTeacher(t); setTeacherList([]); }} className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between">
                            <span>{t.name}</span>
                            <span className="font-mono text-slate-500">{t.email || t.phone}</span>
                          </div>))}
                      </div>)}
                  </div>)}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Select In-Stock Book")}</label>
                {selectedBook ? (<div className="p-2 rounded bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 flex items-center justify-between text-xs">
                    <div>
                      <span className="font-semibold text-secondary-dark dark:text-secondary-light">{selectedBook.title}</span>
                      <span className="text-[11px] text-secondary-dark dark:text-secondary-light font-mono ml-2">{__t("Stock")}{":"}{' '}{selectedBook.available_copies}</span>
                    </div>
                    <button type="button" onClick={() => setSelectedBook(null)} className="text-[11px] text-primary hover:underline cursor-pointer">{__t("Change")}</button>
                  </div>) : (<div>
                    <input type="text" value={bookSearch} onChange={(e: any) => setBookSearch(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    {bookList.length > 0 && (<div className="mt-1 max-h-32 overflow-y-auto border border-slate-200 dark:border-slate-800 rounded bg-white dark:bg-slate-900 text-xs">
                        {bookList.map((b: any) => (<div key={b.id} onClick={() => { setSelectedBook(b); setBookList([]); }} className="p-1.5 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer flex justify-between">
                            <span>{b.title}</span>
                            <span className="font-mono text-secondary">{__t("Stock")}{":"}{' '}{b.available_copies}</span>
                          </div>))}
                      </div>)}
                  </div>)}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Due Date")}</label>
                  <input type="date" required value={dueDate} onChange={(e: any) => setDueDate(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Remarks")}</label>
                  <input type="text" value={remarks} onChange={(e: any) => setRemarks(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setIssueModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">{__t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-xs font-medium cursor-pointer">
                  {submitting ? 'Issuing...' : 'Issue to Faculty'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {returnModalOpen && targetIssue && (<div className="fixed inset-0 z-50 flex items-center justify-center p-3 bg-slate-950/60 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xl overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Receive Book from Faculty")}</h3>
              <button onClick={() => setReturnModalOpen(false)} className="text-slate-400 hover:text-slate-600 text-sm font-bold cursor-pointer">{__t("&times")}{";"}</button>
            </div>
            <form onSubmit={handleSubmitReturn} className="p-4 space-y-3 text-xs">
              <div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700">
                <div className="font-semibold text-slate-900 dark:text-white">{targetIssue.book_title}</div>
                <div className="text-slate-500 text-[11px]">{__t("Faculty")}{":"}{' '}{targetIssue.teacher_name} ({targetIssue.teacher_email || targetIssue.teacher_phone || 'Teacher'})</div>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Condition Note")}</label>
                <input type="text" value={conditionNote} onChange={(e: any) => setConditionNote(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white"/>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">Fine (৳)</label>
                  <input type="number" min="0" step="0.01" value={fineAmount} onChange={(e: any) => setFineAmount(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 font-mono text-slate-900 dark:text-white"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Fine Status")}</label>
                  <select value={fineStatus} onChange={(e: any) => setFineStatus(e.target.value)} className="w-full text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white">
                    <option value="none">{__t("None")}</option>
                    <option value="pending">{__t("Pending")}</option>
                    <option value="paid">{__t("Paid")}</option>
                    <option value="waived">{__t("Waived")}</option>
                  </select>
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setReturnModalOpen(false)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 cursor-pointer">{__t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white font-medium cursor-pointer">
                  {submitting ? 'Restoring Stock...' : 'Confirm Return'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-xl space-y-3">
            <h4 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Delete Faculty Issue Record?")}</h4>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {__t("Are you sure you want to delete loan record for")}{' '}<strong>{deleteTarget.book_title}</strong> {__t("issued to")}{' '}<strong>{deleteTarget.teacher_name}</strong>?
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">{__t("Cancel")}</button>
              <button onClick={handleDeleteIssue} disabled={submitting} className="px-3.5 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
