'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function ManagementLibraryPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [stats, setStats] = useState<any>(null);
    const [recentStudentCirc, setRecentStudentCirc] = useState<any>([]);
    const [recentTeacherCirc, setRecentTeacherCirc] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>(null);
    const [activeLedgerTab, setActiveLedgerTab] = useState<any>('student');
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const loadDashboardData = useCallback(async () => {
        setLoading(true);
        setError(null);
        try {
            const [statsRes, studentRes, teacherRes] = await Promise.all([
                fetch(getApiEndpoint('library/stats')),
                fetch(getApiEndpoint('library/student-circulation?limit=100')),
                fetch(getApiEndpoint('library/teacher-circulation?limit=100')),
            ]);
            const [statsData, studentData, teacherData] = await Promise.all([
                statsRes.json(),
                studentRes.json(),
                teacherRes.json(),
            ]);
            if (statsData.success)
                setStats(statsData.stats);
            if (studentData.success)
                setRecentStudentCirc(studentData.issues || []);
            if (teacherData.success)
                setRecentTeacherCirc(teacherData.issues || []);
        }
        catch {
            setError('Network error while retrieving library management dashboard metrics.');
        }
        finally {
            setLoading(false);
        }
    }, [getApiEndpoint]);
    useEffect(() => {
        loadDashboardData();
    }, [loadDashboardData]);
    useEffect(() => {
        setCurrentPage(1);
    }, [activeLedgerTab, pageSize, searchTerm]);
    const activeRecords = activeLedgerTab === 'student' ? recentStudentCirc : recentTeacherCirc;
    const filteredRecords = useMemo(() => {
        if (!searchTerm)
            return activeRecords;
        const term = searchTerm.toLowerCase();
        return activeRecords.filter((rec: any) => {
            const titleMatch = rec.book_title && rec.book_title.toLowerCase().includes(term);
            const nameMatch = activeLedgerTab === 'student'
                ? (rec.student_name && rec.student_name.toLowerCase().includes(term)) || (rec.student_reg && rec.student_reg.toLowerCase().includes(term))
                : (rec.teacher_name && rec.teacher_name.toLowerCase().includes(term)) || (rec.teacher_email && rec.teacher_email.toLowerCase().includes(term));
            return titleMatch || nameMatch;
        });
    }, [activeRecords, searchTerm, activeLedgerTab]);
    const totalItems = filteredRecords.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedRecords = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredRecords.slice(start, start + pageSize);
    }, [filteredRecords, currentPage, pageSize]);
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Library Management & Executive Hub")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Central operational overview for campus library inventory, shelf rack capacities, circulation metrics, and quick desk access.")}</p>
        </div>
        <button onClick={loadDashboardData} disabled={loading} className="inline-flex items-center px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded hover:bg-slate-50 dark:hover:bg-slate-700/50 transition-colors shadow-2xs self-start sm:self-auto cursor-pointer">
          {loading ? 'Refreshing...' : 'Refresh Statistics'}
        </button>
      </div>

      {error && (<div className="p-2.5 rounded text-xs bg-primary/10 text-primary-dark border border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30">
          {error}
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Catalog Titles")}</p>
          <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono mt-0.5">
            {stats ? stats.total_books : '—'}
          </div>
          <span className="text-[10px] text-slate-500">{t("Unique accessions")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Copies")}</p>
          <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono mt-0.5">
            {stats ? stats.total_copies : '—'}
          </div>
          <span className="text-[10px] text-slate-500">{t("Physical volumes")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Available on Shelf")}</p>
          <div className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono mt-0.5">
            {stats ? stats.available_copies : '—'}
          </div>
          <span className="text-[10px] text-secondary dark:text-secondary-light">{t("Ready to borrow")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Books Borrowed")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-0.5">
            {stats ? stats.borrowed_copies : '—'}
          </div>
          <span className="text-[10px] text-primary dark:text-primary-light">{t("Active loans")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Overdue Holds")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-0.5">
            {stats ? (Number(stats.student_overdue_issues || 0) + Number(stats.teacher_overdue_issues || 0)) : '—'}
          </div>
          <span className="text-[10px] text-primary dark:text-primary-light">{t("Past return deadline")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 tracking-wider">{t("Shelf Racks")}</p>
          <div className="text-lg font-semibold text-slate-900 dark:text-white font-mono mt-0.5">
            {stats ? stats.total_shelves || '—' : '—'}
          </div>
          <span className="text-[10px] text-slate-500">{t("Capacity")}{":"}{' '}{stats?.total_shelf_capacity || 0}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5 shadow-2xs space-y-3">
        <h2 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
          {t("Dedicated Workstation Desks")}</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <Link href={tenantUrl('/staff-panel/library-books')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Books & Catalog")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Add catalog titles, ISBN, barcodes, call numbers, and adjust stock copies.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-bookshelf')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Book Shelves & Racks")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Manage physical shelf racks, room locations, capacities, and live occupancy bars.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-student-issue')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Student Issue Desk")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Autocomplete student checkouts, due date enforcement, and stock decrement.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-student-return')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Student Return Desk")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Check in returned volumes, inspect physical condition, assess fines, restore stock.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-teacher-issue')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Faculty Issue Desk")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Issue syllabus and reference books to faculty members with custom borrowing windows.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-teacher-return')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Faculty Return Desk")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Process faculty check-ins and return logs, incrementing shelf inventory.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-book-category')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-slate-400 dark:hover:border-slate-500 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Book Categories")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Subject classifications, Dewey decimal sections, and genre taxonomies.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-book-writer')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-primary/40 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Writers & Authors")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Author registry, biographies, nationalities, and linked publication records.")}</p>
          </Link>

          <Link href={tenantUrl('/staff-panel/library-books-publishers')} className="p-3 rounded border border-slate-200 dark:border-slate-700 hover:border-primary/40 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-slate-50 dark:hover:bg-slate-800 transition block group">
            <div className="font-semibold text-xs text-slate-900 dark:text-white group-hover:text-primary dark:group-hover:text-primary-light flex items-center justify-between">
              <span>{t("Publishers & Presses")}</span>
              <span className="text-[10px] font-mono text-slate-400">→</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              {t("Publisher directory, contacts, addresses, and publishing house catalogs.")}</p>
          </Link>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-2xs overflow-hidden">
        <div className="p-3 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              {t("Circulation Ledger Activity")}</h3>
            <div className="flex items-center border border-slate-200 dark:border-slate-700 rounded p-0.5 bg-slate-50 dark:bg-slate-800 text-xs">
              <button onClick={() => setActiveLedgerTab('student')} className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${activeLedgerTab === 'student'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium shadow-2xs'
            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
                Students ({recentStudentCirc.length})
              </button>
              <button onClick={() => setActiveLedgerTab('teacher')} className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${activeLedgerTab === 'teacher'
            ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white font-medium shadow-2xs'
            : 'text-slate-500 hover:text-slate-900 dark:hover:text-white'}`}>
                Faculty ({recentTeacherCirc.length})
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input type="text" placeholder={t("Search borrower, title, ISBN...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden"/>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="text-xs px-2 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-[11px] font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                <th className="py-2.5 px-3">{t("Borrower")}</th>
                <th className="py-2.5 px-3">{t("Book Title")}</th>
                <th className="py-2.5 px-3">{t("Issue Date")}</th>
                <th className="py-2.5 px-3">{t("Due Date")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Return / Notes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {loading ? (<tr>
                  <td colSpan={6} className="py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedRecords.length === 0 ? (<tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-slate-500">
                    {t("No circulation activity records found.")}</td>
                </tr>) : (paginatedRecords.map((item: any) => {
            const isOverdue = item.computed_status === 'overdue';
            const isReturned = item.status === 'returned';
            return (<tr key={item.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 dark:text-white">
                          {activeLedgerTab === 'student' ? item.student_name : item.teacher_name}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {activeLedgerTab === 'student'
                    ? `Reg: ${item.student_reg || 'N/A'}`
                    : item.teacher_email || item.teacher_phone || 'Faculty'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900 dark:text-white max-w-[200px] truncate">
                          {item.book_title}
                        </div>
                        <div className="text-[10px] text-slate-400 font-mono">
                          {item.book_isbn ? `ISBN: ${item.book_isbn}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 dark:text-slate-400">
                        {item.issue_date ? new Date(item.issue_date).toLocaleDateString('en-GB') : 'N/A'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-[11px]">
                        <span className={isOverdue && !isReturned ? 'text-primary dark:text-primary-light font-semibold' : 'text-slate-600 dark:text-slate-400'}>
                          {item.due_date ? new Date(item.due_date).toLocaleDateString('en-GB') : 'N/A'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {isReturned ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30">
                            {t("Returned")}</span>) : isOverdue ? (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/15 text-primary-dark dark:text-primary-light border border-primary/30">
                            {t("Overdue")}</span>) : (<span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                            {t("Issued")}</span>)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        {isReturned ? (<span className="text-[11px] text-secondary-dark dark:text-secondary-light font-mono">
                            {item.actual_return_date ? new Date(item.actual_return_date).toLocaleDateString('en-GB') : 'Restored'}
                          </span>) : (<span className="text-slate-400 text-[11px]">{t("Pending return")}</span>)}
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
    </div>);
}
