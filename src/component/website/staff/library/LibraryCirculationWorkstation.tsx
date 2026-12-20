'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
export default function LibraryCirculationWorkstation({ targetType = 'student', defaultTab = 'all', isOfficer = false }: any) {
  const { t: __t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const libPrefix = isOfficer ? 'officer/library' : 'staff-panel/library';
    const isStudent = targetType === 'student';
    const apiBase = getApiEndpoint(isStudent
        ? `${libPrefix}/student-circulation`
        : `${libPrefix}/teacher-circulation`);
    const [activeTab, setActiveTab] = useState<any>(defaultTab);
    const [issues, setIssues] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [issueModalOpen, setIssueModalOpen] = useState<any>(false);
    const [targetSearch, setTargetSearch] = useState<any>('');
    const [targetList, setTargetList] = useState<any>([]);
    const [selectedTarget, setSelectedTarget] = useState<any>(null);
    const [bookSearch, setBookSearch] = useState<any>('');
    const [bookList, setBookList] = useState<any>([]);
    const [selectedBook, setSelectedBook] = useState<any>(null);
    const [dueDate, setDueDate] = useState<any>(() => {
        const d = new Date();
        d.setDate(d.getDate() + 14);
        return d.toISOString().split('T')[0];
    });
    const [remarks, setRemarks] = useState<any>('');
    const [returnModalOpen, setReturnModalOpen] = useState<any>(false);
    const [currentIssueForReturn, setCurrentIssueForReturn] = useState<any>(null);
    const [fineAmount, setFineAmount] = useState<any>('0.00');
    const [fineStatus, setFineStatus] = useState<any>('none');
    const [conditionNote, setConditionNote] = useState<any>('');
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const loadCirculation = useCallback(async () => {
        setLoading(true);
        try {
            const url = `${apiBase}?search=${encodeURIComponent(searchTerm)}&status=${activeTab}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setIssues(data.issues || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load circulation records.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading circulation records.' });
        }
        finally {
            setLoading(false);
        }
    }, [apiBase, searchTerm, activeTab]);
    useEffect(() => {
        loadCirculation();
    }, [loadCirculation]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, activeTab, pageSize]);
    const totalItems = issues.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedIssues = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return issues.slice(start, start + pageSize);
    }, [issues, currentPage, pageSize]);
    useEffect(() => {
        if (!issueModalOpen)
            return;
        const fetchTargets = async () => {
            try {
                const type = isStudent ? 'students' : 'teachers';
                const res = await fetch(getApiEndpoint(`${libPrefix}/search-targets?type=${type}&q=${encodeURIComponent(targetSearch)}`));
                const data = await res.json();
                if (data.success)
                    setTargetList(data.targets || []);
            }
            catch (err: any) {
                console.error('Error searching targets:', err);
            }
        };
        const timer = setTimeout(fetchTargets, 250);
        return () => clearTimeout(timer);
    }, [targetSearch, issueModalOpen, isStudent]);
    useEffect(() => {
        if (!issueModalOpen)
            return;
        const fetchBooks = async () => {
            try {
                const res = await fetch(getApiEndpoint(`${libPrefix}/search-targets?type=books&in_stock_only=true&q=${encodeURIComponent(bookSearch)}`));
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
    const handleOpenIssueModal = () => {
        setSelectedTarget(null);
        setTargetSearch('');
        setSelectedBook(null);
        setBookSearch('');
        setRemarks('');
        const d = new Date();
        d.setDate(d.getDate() + 14);
        setDueDate(d.toISOString().split('T')[0]);
        setIssueModalOpen(true);
    };
    const handleOpenReturnModal = (issue: any) => {
        setCurrentIssueForReturn(issue);
        const overdueDays = issue.days_overdue || 0;
        const suggestedFine = overdueDays > 0 ? (overdueDays * 5).toFixed(2) : '0.00';
        setFineAmount(suggestedFine);
        setFineStatus(overdueDays > 0 ? 'pending' : 'none');
        setConditionNote('Good condition');
        setReturnModalOpen(true);
    };
    const handleSubmitIssue = async (e: any) => {
        e.preventDefault();
        if (!selectedTarget) {
            setFeedback({ type: 'error', message: `Please select a valid ${isStudent ? 'student' : 'teacher'}.` });
            return;
        }
        if (!selectedBook) {
            setFeedback({ type: 'error', message: 'Please select an available book to issue.' });
            return;
        }
        setSubmitting(true);
        setFeedback(null);
        const payload = {
            action: 'issue',
            book_id: selectedBook.id,
            due_date: dueDate,
            remarks,
            ...(isStudent ? { student_id: selectedTarget.id } : { teacher_id: selectedTarget.id }),
        };
        try {
            const res = await fetch(apiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Book "${selectedBook.title}" issued successfully to ${selectedTarget.name}. Remaining available stock: ${data.updated_stock?.available_copies}.`
                });
                setIssueModalOpen(false);
                loadCirculation();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to issue book.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while submitting issue.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleSubmitReturn = async (e: any) => {
        e.preventDefault();
        if (!currentIssueForReturn)
            return;
        setSubmitting(true);
        setFeedback(null);
        const payload = {
            action: 'return',
            issue_id: currentIssueForReturn.id,
            fine_amount: parseFloat(fineAmount) || 0.00,
            fine_status: fineStatus,
            condition_note: conditionNote,
        };
        try {
            const res = await fetch(apiBase, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Book "${currentIssueForReturn.book_title}" returned successfully. Available stock restored to ${data.updated_stock?.available_copies}.`
                });
                setReturnModalOpen(false);
                loadCirculation();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to process return.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while submitting return.' });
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
            const res = await fetch(`${apiBase}?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Issue record deleted.' });
                setDeleteTarget(null);
                loadCirculation();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete issue.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error during deletion.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {__t("Total")}{' '}{isStudent ? 'Student' : 'Faculty'} {__t("Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-slate-900 dark:text-white font-mono">
              {metrics.total_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-slate-500">{__t("All-Time")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {__t("Active Issued Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.active_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("On Loan")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {__t("Overdue Loans")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.overdue_issues || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{__t("Action Required")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">
            {__t("Completed Returns")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {metrics.returned_count || 0}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{__t("Returned")}</span>
          </div>
        </div>
      </div>

      {feedback && (<div className={`p-3 rounded text-xs border flex items-center justify-between ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] uppercase font-mono font-bold hover:underline cursor-pointer">
            {__t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap">
            <div className="inline-flex rounded border border-slate-300 dark:border-slate-700 p-0.5 bg-slate-100 dark:bg-slate-800 text-xs">
              {[
            { key: 'all', label: 'All' },
            { key: 'issued', label: 'Issued' },
            { key: 'overdue', label: 'Overdue' },
            { key: 'returned', label: 'Returned' },
        ].map((tab: any) => (<button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${activeTab === tab.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium shadow-2xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'}`}>
                  {tab.label}
                </button>))}
            </div>

            <button onClick={handleOpenIssueModal} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white transition-colors cursor-pointer shrink-0">
              {"+ "}{__t("Issue Book to")}{' '}{isStudent ? 'Student' : 'Teacher'}
            </button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-semibold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">{__t("Book Title & Accession")}</th>
                <th className="px-3 py-2.5">{isStudent ? 'Student Borrower' : 'Teacher Borrower'}</th>
                <th className="px-3 py-2.5">{__t("Issued By")}</th>
                <th className="px-3 py-2.5">{__t("Issue Date")}</th>
                <th className="px-3 py-2.5">{__t("Due Date")}</th>
                <th className="px-3 py-2.5">{__t("Status")}</th>
                <th className="px-3 py-2.5 text-right">{__t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
              {loading ? (<tr>
                  <td colSpan={7} className="text-center py-12">
                    <div className="flex justify-center items-center py-2">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : issues.length === 0 ? (<tr>
                  <td colSpan={7} className="text-center py-8 text-slate-400">
                    {__t("No circulation records found in this view.")}</td>
                </tr>) : (paginatedIssues.map((row: any) => (<tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-white">{row.book_title}</div>
                      <div className="text-[10px] font-mono text-slate-400">
                        {row.book_isbn && <span>{__t("ISBN")}{":"}{' '}{row.book_isbn} </span>}
                        {row.book_shelf && <span>{__t("Shelf")}{":"}{' '}{row.book_shelf}</span>}
                      </div>
                    </td>

                    <td className="px-3 py-2.5">
                      {isStudent ? (<div>
                          <div className="font-medium text-slate-900 dark:text-white">
                            {row.student_name || 'Student'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {__t("Reg")}{":"}{' '}{row.registration_no} {row.roll_no ? `| Roll: ${row.roll_no}` : ''}
                            {row.class_name ? ` (${row.class_name})` : ''}
                          </div>
                        </div>) : (<div>
                          <div className="font-medium text-slate-900 dark:text-white">
                            {row.teacher_name || 'Faculty Member'}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            {row.teacher_email || row.teacher_phone || ''}
                          </div>
                        </div>)}
                    </td>

                    <td className="px-3 py-2.5 text-slate-600 dark:text-slate-400 text-[11px]">
                      <div>{row.issued_by_name || 'Staff'}</div>
                      <div className="text-[9px] uppercase font-mono text-slate-400">
                        {row.issued_by_type}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                      {row.issue_date ? String(row.issue_date).slice(0, 10) : '—'}
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px]">
                      <div className={row.computed_status === 'overdue' ? 'text-primary font-semibold' : 'text-slate-600 dark:text-slate-400'}>
                        {row.due_date ? String(row.due_date).slice(0, 10) : '—'}
                      </div>
                      {row.computed_status === 'overdue' && (<div className="text-[10px] text-primary font-mono">
                          +{row.days_overdue} {__t("days overdue")}</div>)}
                    </td>

                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${row.computed_status === 'returned'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : row.computed_status === 'overdue'
                    ? 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                    : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
                        {row.computed_status === 'returned'
                ? 'Returned'
                : row.computed_status === 'overdue'
                    ? 'Overdue'
                    : 'Issued'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right space-x-1.5 whitespace-nowrap">
                      {row.status !== 'returned' ? (<button onClick={() => handleOpenReturnModal(row)} className="px-2.5 py-0.5 rounded text-[11px] font-medium bg-secondary hover:bg-secondary-dark text-white cursor-pointer">
                          {__t("Return Book")}</button>) : (<span className="text-[10px] text-slate-400 font-mono">
                          {__t("Ret.")}{' '}{String(row.actual_return_date || row.return_date || '').slice(0, 10)}
                        </span>)}
                      <button onClick={() => setDeleteTarget(row)} className="px-1.5 py-0.5 rounded text-[11px] text-slate-400 hover:text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer" title={__t("Delete Record")}>
                        ✕
                      </button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3.5 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/20 text-xs text-slate-500">
          <div>
            {__t("Showing")}{' '}<span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> {__t("to")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{Math.min(currentPage * pageSize, totalItems)}</span> {__t("of")}{' '}
            <span className="font-semibold text-slate-700 dark:text-slate-300">{totalItems}</span> {__t("records")}</div>

          <div className="flex items-center gap-2">
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2 py-1 text-slate-800 dark:text-slate-200">
              <option value={5}>{__t("5 / page")}</option>
              <option value={10}>{__t("10 / page")}</option>
              <option value={20}>{__t("20 / page")}</option>
              <option value={50}>{__t("50 / page")}</option>
            </select>

            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage <= 1} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {__t("Previous")}</button>
            <span className="px-2 font-medium text-slate-700 dark:text-slate-300">
              {__t("Page")}{' '}{currentPage} {__t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
              {__t("Next")}</button>
          </div>
        </div>
      </div>

      {issueModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4 overflow-y-auto">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-lg w-full p-4 shadow-lg space-y-3 my-8">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {__t("Issue Book to")}{' '}{isStudent ? 'Student' : 'Teacher'}
              </h3>
              <button onClick={() => setIssueModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitIssue} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Step 1: Select")}{' '}{isStudent ? 'Student' : 'Faculty Member'} *
                </label>
                {selectedTarget ? (<div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {selectedTarget.name}
                      </div>
                      <div className="text-[10px] text-slate-500 font-mono">
                        {isStudent
                    ? `Reg: ${selectedTarget.registration_no} | Class: ${selectedTarget.class_name || 'N/A'}`
                    : `${selectedTarget.email || selectedTarget.phone || ''}`}
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedTarget(null)} className="text-xs text-primary hover:underline cursor-pointer">
                      {__t("Change")}</button>
                  </div>) : (<div className="space-y-1">
                    <input type="text" value={targetSearch} onChange={(e: any) => setTargetSearch(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-800">
                      {targetList.length === 0 ? (<div className="p-2 text-[11px] text-slate-400 text-center">
                          {targetSearch ? 'No matches found.' : 'Start typing to search borrower...'}
                        </div>) : (targetList.map((t: any) => (<div key={t.id} onClick={() => setSelectedTarget(t)} className="p-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer flex items-center justify-between">
                            <div>
                              <div className="font-medium text-slate-900 dark:text-white">{t.name}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {isStudent ? `Reg: ${t.registration_no}` : t.email || t.phone}
                              </div>
                            </div>
                            <span className="text-[10px] text-primary font-medium">{__t("Select")}</span>
                          </div>)))}
                    </div>
                  </div>)}
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Step 2: Select Available Book Title")}{" *"}</label>
                {selectedBook ? (<div className="p-2.5 rounded bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-between">
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        {selectedBook.title}
                      </div>
                      <div className="text-[10px] text-secondary dark:text-secondary-light font-mono">
                        {__t("Available Stock")}{":"}{' '}{selectedBook.available_copies} / {selectedBook.total_copies}
                        {selectedBook.shelf_location ? ` | Shelf: ${selectedBook.shelf_location}` : ''}
                      </div>
                    </div>
                    <button type="button" onClick={() => setSelectedBook(null)} className="text-xs text-primary hover:underline cursor-pointer">
                      {__t("Change")}</button>
                  </div>) : (<div className="space-y-1">
                    <input type="text" value={bookSearch} onChange={(e: any) => setBookSearch(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                    <div className="max-h-36 overflow-y-auto border border-slate-200 dark:border-slate-700 rounded divide-y divide-slate-100 dark:divide-slate-800 bg-white dark:bg-slate-800">
                      {bookList.length === 0 ? (<div className="p-2 text-[11px] text-slate-400 text-center">
                          {bookSearch ? 'No available books found.' : 'Start typing to search available books...'}
                        </div>) : (bookList.map((b: any) => (<div key={b.id} onClick={() => setSelectedBook(b)} className="p-2 text-xs hover:bg-slate-50 dark:hover:bg-slate-700/50 cursor-pointer flex items-center justify-between">
                            <div>
                              <div className="font-medium text-slate-900 dark:text-white">{b.title}</div>
                              <div className="text-[10px] text-slate-400 font-mono">
                                {__t("Avail")}{":"}{' '}{b.available_copies}/{b.total_copies} | {b.shelf_location || 'Shelf N/A'}
                              </div>
                            </div>
                            <span className="text-[10px] text-secondary font-medium">{__t("Select")}</span>
                          </div>)))}
                    </div>
                  </div>)}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Due Date")}{" *"}</label>
                  <input type="date" required value={dueDate} onChange={(e: any) => setDueDate(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Remarks / Condition")}</label>
                  <input type="text" value={remarks} onChange={(e: any) => setRemarks(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
                </div>
              </div>

              <div className="p-2.5 rounded bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-[11px] text-primary-dark dark:text-primary-light">
                {__t("Notice: Issuing this title will automatically reduce its available shelf stock by 1 copy.")}</div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIssueModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {__t("Cancel")}</button>
                <button type="submit" disabled={submitting || !selectedTarget || !selectedBook} className="px-3 py-1.5 rounded text-xs font-medium bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white cursor-pointer disabled:opacity-50 min-w-[85px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Issue Book')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {returnModalOpen && currentIssueForReturn && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-md w-full p-4 shadow-lg space-y-3">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {__t("Process Book Return")}</h3>
              <button onClick={() => setReturnModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-white text-xs cursor-pointer">
                ✕
              </button>
            </div>

            <div className="p-3 bg-slate-50 dark:bg-slate-800/50 rounded border border-slate-200 dark:border-slate-800 text-xs space-y-1">
              <div className="font-semibold text-slate-900 dark:text-white">
                {currentIssueForReturn.book_title}
              </div>
              <div className="text-slate-600 dark:text-slate-400">
                {__t("Borrower")}{":"}{' '}<strong>{isStudent ? currentIssueForReturn.student_name : currentIssueForReturn.teacher_name}</strong>
              </div>
              <div className="text-[11px] font-mono text-slate-500">
                {__t("Due")}{":"}{' '}{String(currentIssueForReturn.due_date).slice(0, 10)}
                {currentIssueForReturn.days_overdue > 0 && (<span className="text-primary font-bold ml-2">
                    ({currentIssueForReturn.days_overdue} {__t("days overdue")}{")"}</span>)}
              </div>
            </div>

            <form onSubmit={handleSubmitReturn} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Fine Amount")}</label>
                  <input type="number" step="0.01" min="0" value={fineAmount} onChange={(e: any) => setFineAmount(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {__t("Fine Status")}</label>
                  <select value={fineStatus} onChange={(e: any) => setFineStatus(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="none">{__t("No Fine")}</option>
                    <option value="pending">{__t("Pending Collection")}</option>
                    <option value="paid">Collected (Paid)</option>
                    <option value="waived">{__t("Waived")}</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                  {__t("Book Condition Assessment")}</label>
                <input type="text" value={conditionNote} onChange={(e: any) => setConditionNote(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"/>
              </div>

              <div className="p-2.5 rounded bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-[11px] text-secondary-dark dark:text-secondary-light">
                {__t("Notice: Processing return will immediately increment the available inventory copies by 1 and mark the loan completed.")}</div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setReturnModalOpen(false)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {__t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded text-xs font-medium bg-secondary hover:bg-secondary-dark text-white cursor-pointer disabled:opacity-50 min-w-[105px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Confirm Return')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded max-w-sm w-full p-4 shadow-lg space-y-3">
            <h3 className="text-sm font-semibold text-primary dark:text-primary-light">
              {__t("Confirm Loan Record Deletion")}</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              {__t("Are you sure you want to delete this issue record for")}{' '}<strong>{deleteTarget.book_title}</strong>?
            </p>
            {deleteTarget.status !== 'returned' && (<div className="p-2 rounded bg-primary/10 text-primary-dark dark:bg-primary/15 dark:text-primary-light text-[11px]">
                {__t("Note: Since this book was not yet returned, the copy will automatically be restored to available inventory.")}</div>)}
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                {__t("Cancel")}</button>
              <button type="button" disabled={submitting} onClick={handleDeleteIssue} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white cursor-pointer disabled:opacity-50 min-w-[65px] flex items-center justify-center">
                {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Delete')}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
