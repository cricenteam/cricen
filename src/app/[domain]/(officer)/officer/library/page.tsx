'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerLibraryPage() {
  const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useTenantWebsite();
    const [activeTab, setActiveTab] = useState<any>('overview');
    const [stats, setStats] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [feedback, setFeedback] = useState<any>(null);
    const [books, setBooks] = useState<any>([]);
    const [shelves, setShelves] = useState<any>([]);
    const [studentCirc, setStudentCirc] = useState<any>([]);
    const [teacherCirc, setTeacherCirc] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const loadInitialData = useCallback(async () => {
        setLoading(true);
        try {
            const [statsRes, booksRes, shelvesRes, studentRes, teacherRes] = await Promise.all([
                fetch(getApiEndpoint('officer/library/stats')).then((r: any) => r.json()),
                fetch(getApiEndpoint('officer/library/books?limit=100')).then((r: any) => r.json()),
                fetch(getApiEndpoint('officer/library/shelves?limit=100')).then((r: any) => r.json()),
                fetch(getApiEndpoint('officer/library/student-circulation?limit=100')).then((r: any) => r.json()),
                fetch(getApiEndpoint('officer/library/teacher-circulation?limit=100')).then((r: any) => r.json()),
            ]);
            if (statsRes.success)
                setStats(statsRes.stats);
            if (booksRes.success)
                setBooks(booksRes.books || []);
            if (shelvesRes.success)
                setShelves(shelvesRes.shelves || []);
            if (studentRes.success)
                setStudentCirc(studentRes.issues || []);
            if (teacherRes.success)
                setTeacherCirc(teacherRes.issues || []);
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading officer library statistics.' });
        }
        finally {
            setLoading(false);
        }
    }, [getApiEndpoint]);
    useEffect(() => {
        loadInitialData();
    }, [loadInitialData]);
    useEffect(() => {
        setCurrentPage(1);
        setSearchTerm('');
    }, [activeTab, pageSize]);
    const activeDataset = useMemo(() => {
        if (activeTab === 'books')
            return books;
        if (activeTab === 'shelves')
            return shelves;
        if (activeTab === 'students')
            return studentCirc;
        if (activeTab === 'faculty')
            return teacherCirc;
        return [];
    }, [activeTab, books, shelves, studentCirc, teacherCirc]);
    const filteredDataset = useMemo(() => {
        if (!searchTerm)
            return activeDataset;
        const term = searchTerm.toLowerCase();
        return activeDataset.filter((item: any) => {
            if (activeTab === 'books') {
                return item.title?.toLowerCase().includes(term) || item.isbn?.toLowerCase().includes(term) || item.writer_name?.toLowerCase().includes(term);
            }
            if (activeTab === 'shelves') {
                return item.shelf_name?.toLowerCase().includes(term) || item.shelf_code?.toLowerCase().includes(term) || item.room?.toLowerCase().includes(term);
            }
            if (activeTab === 'students') {
                return item.student_name?.toLowerCase().includes(term) || item.student_reg?.toLowerCase().includes(term) || item.book_title?.toLowerCase().includes(term);
            }
            if (activeTab === 'faculty') {
                return item.teacher_name?.toLowerCase().includes(term) || item.book_title?.toLowerCase().includes(term) || item.teacher_email?.toLowerCase().includes(term);
            }
            return true;
        });
    }, [activeDataset, searchTerm, activeTab]);
    const totalItems = filteredDataset.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedDataset = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredDataset.slice(start, start + pageSize);
    }, [filteredDataset, currentPage, pageSize]);
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {t("Officer Library Operations Portal")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Operational center for catalog titles, inventory copies, rack allocations, and student/faculty borrowing desks.")}</p>
        </div>
        <button onClick={loadInitialData} disabled={loading} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-fg-muted text-fg bg-surface bg-surface-hover border border-border rounded hover:bg-bg-subtle hover:bg-surface-muted transition-colors self-start sm:self-auto cursor-pointer">
          <svg className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
          </svg>
          {t("Refresh Data")}</button>
      </div>

      {feedback && (<div className="p-2.5 rounded text-xs bg-primary/10 text-primary-dark border border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30">
          {feedback.message}
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Catalog Titles")}</p>
          <div className="text-lg font-semibold text-fg font-mono mt-0.5">
            {stats ? stats.total_books : books.length}
          </div>
          <span className="text-[10px] text-fg-subtle">{t("Accession Items")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Total Copies")}</p>
          <div className="text-lg font-semibold text-fg font-mono mt-0.5">
            {stats ? stats.total_copies : '—'}
          </div>
          <span className="text-[10px] text-fg-subtle">{t("Physical Stock")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Available")}</p>
          <div className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono mt-0.5">
            {stats ? stats.available_copies : '—'}
          </div>
          <span className="text-[10px] text-secondary dark:text-secondary-light">{t("On Shelves")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Borrowed")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-0.5">
            {stats ? stats.borrowed_copies : '—'}
          </div>
          <span className="text-[10px] text-primary dark:text-primary-light">{t("In Circulation")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Overdue")}</p>
          <div className="text-lg font-semibold text-primary dark:text-primary-light font-mono mt-0.5">
            {stats ? (Number(stats.student_overdue_issues || 0) + Number(stats.teacher_overdue_issues || 0)) : '—'}
          </div>
          <span className="text-[10px] text-primary dark:text-primary-light">{t("Late Returns")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Racks")}</p>
          <div className="text-lg font-semibold text-fg font-mono mt-0.5">
            {stats ? stats.total_shelves : shelves.length}
          </div>
          <span className="text-[10px] text-fg-subtle">{t("Cap")}{":"}{' '}{stats?.total_shelf_capacity || '—'}</span>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
        <Link href={tenantUrl('/officer/library/books')} className="p-2.5 rounded border border-border bg-surface hover:border-primary transition block group">
          <div className="font-semibold text-xs text-fg group-hover:text-primary">
            {t("Catalog & Stock")}{" →"}</div>
          <span className="text-[10px] text-fg-subtle">{t("Add titles & adjust stock")}</span>
        </Link>
        <Link href={tenantUrl('/officer/library/shelves')} className="p-2.5 rounded border border-border bg-surface hover:border-primary transition block group">
          <div className="font-semibold text-xs text-fg group-hover:text-primary">
            {t("Racks & Shelves")}{" →"}</div>
          <span className="text-[10px] text-fg-subtle">{t("Track book capacity")}</span>
        </Link>
        <Link href={tenantUrl('/officer/library/student-circulation')} className="p-2.5 rounded border border-border bg-surface hover:border-primary transition block group">
          <div className="font-semibold text-xs text-fg group-hover:text-primary">
            {t("Student Desk")}{" →"}</div>
          <span className="text-[10px] text-fg-subtle">{t("Issue & returns check-in")}</span>
        </Link>
        <Link href={tenantUrl('/officer/library/teacher-circulation')} className="p-2.5 rounded border border-border bg-surface hover:border-primary transition block group">
          <div className="font-semibold text-xs text-fg group-hover:text-primary">
            {t("Faculty Desk")}{" →"}</div>
          <span className="text-[10px] text-fg-subtle">{t("Teacher borrowing")}</span>
        </Link>
        <Link href={tenantUrl('/officer/library/setup')} className="p-2.5 rounded border border-border bg-surface hover:border-primary transition block group">
          <div className="font-semibold text-xs text-fg group-hover:text-primary">
            {t("Classifications")}{" →"}</div>
          <span className="text-[10px] text-fg-subtle">{t("Categories & authors")}</span>
        </Link>
      </div>

      <div className="flex border-b border-border text-xs font-medium space-x-6">
        {[
            { key: 'overview', label: 'Executive Ledger' },
            { key: 'books', label: `Books Catalog (${books.length})` },
            { key: 'shelves', label: `Shelf Racks (${shelves.length})` },
            { key: 'students', label: `Student Loans (${studentCirc.length})` },
            { key: 'faculty', label: `Faculty Loans (${teacherCirc.length})` },
        ].map((tab: any) => (<button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`pb-2.5 transition-colors border-b-2 cursor-pointer ${activeTab === tab.key
                ? 'border-border text-fg border-fg font-semibold'
                : 'border-transparent text-fg-subtle hover:text-fg-muted'}`}>
            {tab.label}
          </button>))}
      </div>

      <div className="bg-surface border border-border rounded overflow-hidden space-y-0">
        <div className="p-3 border-b border-border flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex items-center gap-2">
            <h3 className="text-xs font-semibold text-fg uppercase tracking-wider">
              {activeTab === 'overview'
            ? 'Recent Operations Activity'
            : activeTab === 'books'
                ? 'Catalog Titles'
                : activeTab === 'shelves'
                    ? 'Library Shelves'
                    : activeTab === 'students'
                        ? 'Student Borrowing Records'
                        : 'Faculty Borrowing Records'}
            </h3>
          </div>

          <div className="flex items-center gap-2">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden"/>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="text-xs px-2 py-1.5 rounded border border-border bg-surface-hover text-fg-muted cursor-pointer">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-border bg-surface-hover text-[11px] font-semibold text-fg-subtle uppercase tracking-wider">
                {activeTab === 'books' && (<>
                    <th className="py-2.5 px-3">{t("Title & ISBN")}</th>
                    <th className="py-2.5 px-3">{t("Author & Category")}</th>
                    <th className="py-2.5 px-3">{t("Shelf Location")}</th>
                    <th className="py-2.5 px-3 text-center">{t("Available / Total")}</th>
                    <th className="py-2.5 px-3 text-right">{t("Action")}</th>
                  </>)}

                {activeTab === 'shelves' && (<>
                    <th className="py-2.5 px-3">{t("Rack & Code")}</th>
                    <th className="py-2.5 px-3">{t("Location")}</th>
                    <th className="py-2.5 px-3 text-center">{t("Occupancy")}</th>
                    <th className="py-2.5 px-3 text-center">{t("Books / Cap")}</th>
                    <th className="py-2.5 px-3 text-right">{t("Action")}</th>
                  </>)}

                {(activeTab === 'students' || activeTab === 'faculty' || activeTab === 'overview') && (<>
                    <th className="py-2.5 px-3">{t("Borrower")}</th>
                    <th className="py-2.5 px-3">{t("Book Title")}</th>
                    <th className="py-2.5 px-3">{t("Issue Date")}</th>
                    <th className="py-2.5 px-3">{t("Due Date")}</th>
                    <th className="py-2.5 px-3">{t("Status")}</th>
                    <th className="py-2.5 px-3 text-right">{t("Return Date")}</th>
                  </>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {loading ? (<tr>
                  <td colSpan={6} className="py-8 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : activeTab === 'overview' ? (studentCirc.slice(0, pageSize).map((iss: any) => (<tr key={'stu-' + iss.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{iss.student_name}</div>
                      <div className="text-[10px] text-fg-subtle font-mono">{t("Student • Reg")}{":"}{' '}{iss.student_reg || 'N/A'}</div>
                    </td>
                    <td className="py-2.5 px-3">{iss.book_title}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{iss.issue_date}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{iss.due_date}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium border ${iss.status === 'returned' ? 'bg-secondary/10 text-secondary-dark border-secondary/30' : 'bg-primary/10 text-primary-dark border-primary/30'}`}>
                        {iss.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[11px] text-fg-subtle">
                      {iss.actual_return_date ? new Date(iss.actual_return_date).toLocaleDateString() : '—'}
                    </td>
                  </tr>))) : paginatedDataset.length === 0 ? (<tr>
                  <td colSpan={6} className="py-8 text-center text-xs text-fg-subtle">
                    {t("No records found matching criteria.")}</td>
                </tr>) : activeTab === 'books' ? (paginatedDataset.map((b: any) => (<tr key={b.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{b.title}</div>
                      <div className="text-[10px] text-fg-subtle font-mono">{b.isbn || 'No ISBN'}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div>{b.writer_name || '—'}</div>
                      <div className="text-[10px] text-fg-subtle">{b.category_name}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <span className="font-mono text-[11px]">{b.shelf_name || b.shelf_location || 'Unassigned'}</span>
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      <span className="text-secondary font-semibold">{b.available_copies}</span> / {b.total_copies}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Link href={tenantUrl('/officer/library/books')} className="text-primary hover:underline text-xs">
                        {t("Manage")}{" →"}</Link>
                    </td>
                  </tr>))) : activeTab === 'shelves' ? (paginatedDataset.map((s: any) => (<tr key={s.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">{s.shelf_name}</div>
                      <div className="text-[10px] font-mono text-fg-subtle">{s.shelf_code}</div>
                    </td>
                    <td className="py-2.5 px-3">{t("Room")}{' '}{s.room || '—'} {"• "}{t("Floor")}{' '}{s.floor || '—'}</td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {Math.round(s.occupancy_percentage || 0)}%
                    </td>
                    <td className="py-2.5 px-3 text-center font-mono">
                      {s.total_books_count || 0} / {s.capacity}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <Link href={tenantUrl('/officer/library/shelves')} className="text-primary hover:underline text-xs">
                        {t("Manage")}{" →"}</Link>
                    </td>
                  </tr>))) : (paginatedDataset.map((iss: any) => (<tr key={iss.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-fg">
                        {activeTab === 'students' ? iss.student_name : iss.teacher_name}
                      </div>
                      <div className="text-[10px] text-fg-subtle font-mono">
                        {activeTab === 'students' ? `Reg: ${iss.student_reg || 'N/A'}` : iss.teacher_email || 'Faculty'}
                      </div>
                    </td>
                    <td className="py-2.5 px-3">{iss.book_title}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{iss.issue_date}</td>
                    <td className="py-2.5 px-3 font-mono text-[11px]">{iss.due_date}</td>
                    <td className="py-2.5 px-3">
                      <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium border ${iss.status === 'returned' ? 'bg-secondary/10 text-secondary-dark border-secondary/30' : 'bg-primary/10 text-primary-dark border-primary/30'}`}>
                        {iss.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono text-[11px] text-fg-subtle">
                      {iss.actual_return_date ? new Date(iss.actual_return_date).toLocaleDateString() : 'In Loan'}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        {activeTab !== 'overview' && (<div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-3.5 py-2.5 border-t border-border bg-surface-hover text-xs text-fg-subtle">
            <div>
              {t("Showing")}{' '}<span className="font-semibold text-fg-muted">{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> {t("to")}{' '}
              <span className="font-semibold text-fg-muted">{Math.min(currentPage * pageSize, totalItems)}</span> {t("of")}{' '}
              <span className="font-semibold text-fg-muted">{totalItems}</span> {t("records")}</div>

            <div className="flex items-center gap-1.5">
              <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage <= 1} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg hover:bg-bg-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                {t("Previous")}</button>
              <span className="px-2 font-medium text-fg-muted">
                {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
              </span>
              <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg hover:bg-bg-subtle disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors">
                {t("Next")}</button>
            </div>
          </div>)}
      </div>
    </div>);
}
