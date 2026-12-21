'use client';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function PortalLibraryView({ role }: { role: 'student' | 'teacher' }) {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'loans' | 'catalog'>('loans');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [loanFilter, setLoanFilter] = useState('all');

  const endpoint = role === 'student' ? 'student/library' : 'teacher/library';

  const loadLibrary = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (searchTerm.trim()) params.set('search', searchTerm.trim());
      if (categoryFilter) params.set('category_id', categoryFilter);
      const res = await fetch(getApiEndpoint(`${endpoint}?${params.toString()}`));
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to load library data.');
      }
      setData(json);
    } catch (err: any) {
      setError(err.message || 'Failed to load library portal.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, endpoint, searchTerm, categoryFilter]);

  useEffect(() => {
    const t = setTimeout(() => loadLibrary(), 150);
    return () => clearTimeout(t);
  }, [loadLibrary]);

  const stats = data?.stats || {};
  const issues = data?.issues || [];
  const books = data?.books || [];
  const categories = data?.categories || [];

  const filteredIssues = useMemo(() => {
    return issues.filter((iss: any) => {
      if (loanFilter === 'active') return iss.computed_status === 'issued';
      if (loanFilter === 'overdue') return iss.computed_status === 'overdue';
      if (loanFilter === 'returned') return iss.status === 'returned';
      return true;
    });
  }, [issues, loanFilter]);

  if (loading && !data) {
    return <TenantLoader fullScreen={false} />;
  }

  return (
    <div className="w-full space-y-4">
      <div className="pb-3 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>

          <h1 className="text-base sm:text-lg font-semibold text-fg">
            {role === 'student' ? 'Student Library & Borrowed Books' : 'Faculty Library & Reference Desk'}
          </h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {__t("Track issued volumes, due dates, overdue fines, and browse available books in the institutional library catalog.")}</p>
        </div>

        <div className="flex items-center gap-2">
          {role === 'student' && data?.student?.card_number && (
            <span className="text-xs font-mono font-semibold px-2.5 py-1 rounded bg-surface-muted bg-surface-hover text-fg-muted border border-border">
              {__t("Card")}{":"}{' '}{data.student.card_number}
            </span>
          )}
          <button
            onClick={loadLibrary}
            disabled={loading}
            className="px-3 py-1.5 rounded text-xs font-medium border border-border bg-surface text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer"
          >
            {loading ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded text-xs bg-primary/10 border border-primary/30 text-primary-dark dark:text-primary-light">
          {error}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{__t("Active Borrowed")}</p>
          <div className="text-lg font-semibold font-mono text-primary dark:text-primary-light mt-1">
            {stats.active_loans ?? 0}
          </div>
          <span className="text-[10px] text-fg-subtle">{__t("Currently in possession")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{__t("Overdue Items")}</p>
          <div className="text-lg font-semibold font-mono text-primary-dark dark:text-primary-light mt-1">
            {stats.overdue_loans ?? 0}
          </div>
          <span className="text-[10px] text-primary">{__t("Please return promptly")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{__t("Returned History")}</p>
          <div className="text-lg font-semibold font-mono text-secondary-dark dark:text-secondary-light mt-1">
            {stats.returned_count ?? 0}
          </div>
          <span className="text-[10px] text-fg-subtle">{__t("Completed loans")}</span>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{__t("Pending Fines")}</p>
          <div className="text-lg font-semibold font-mono text-primary dark:text-primary-light mt-1">
            ৳{Number(stats.pending_fines ?? 0).toFixed(2)}
          </div>
          <span className="text-[10px] text-fg-subtle">{__t("Outstanding library dues")}</span>
        </div>
      </div>

      <div className="flex border-b border-border text-xs font-medium space-x-6">
        <button
          onClick={() => setActiveTab('loans')}
          className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'loans'
              ? 'border-border text-fg dark:border-light font-semibold'
              : 'border-transparent text-fg-subtle hover:text-fg-muted'
          }`}
        >
          My Borrowed Books ({issues.length})
        </button>
        <button
          onClick={() => setActiveTab('catalog')}
          className={`pb-2.5 border-b-2 transition-colors cursor-pointer ${
            activeTab === 'catalog'
              ? 'border-border text-fg dark:border-light font-semibold'
              : 'border-transparent text-fg-subtle hover:text-fg-muted'
          }`}
        >
          Browse Library Catalog ({books.length})
        </button>
      </div>

      {activeTab === 'loans' ? (
        <div className="bg-surface border border-border rounded overflow-hidden space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
              {__t("Circulation & Borrowing Ledger")}</h2>
            <div className="flex items-center gap-1 border border-border rounded p-0.5 bg-bg-subtle bg-surface-hover text-xs">
              {[
                { key: 'all', label: 'All' },
                { key: 'active', label: 'Active' },
                { key: 'overdue', label: 'Overdue' },
                { key: 'returned', label: 'Returned' },
              ].map((t) => (
                <button
                  key={t.key}
                  onClick={() => setLoanFilter(t.key)}
                  className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                    loanFilter === t.key
                      ? 'bg-surface text-fg font-medium'
                      : 'text-fg-subtle hover:text-fg'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2">{__t("Book Title & Author")}</th>
                  <th className="px-3 py-2">{__t("Issue Date")}</th>
                  <th className="px-3 py-2">{__t("Due Date")}</th>
                  <th className="px-3 py-2">{__t("Return / Condition")}</th>
                  <th className="px-3 py-2">{__t("Fine")}</th>
                  <th className="px-3 py-2 text-right">{__t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredIssues.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-3 py-8 text-center text-fg-subtle">
                      {__t("No borrowing records match your current filter.")}</td>
                  </tr>
                ) : (
                  filteredIssues.map((iss: any) => {
                    const isOverdue = iss.computed_status === 'overdue';
                    const isReturned = iss.status === 'returned';
                    return (
                      <tr key={iss.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-fg">{iss.book_title}</div>
                          <div className="text-[10px] text-fg-subtle font-mono">
                            {iss.writer_name ? `${iss.writer_name} • ` : ''}
                            {iss.book_isbn ? `ISBN: ${iss.book_isbn}` : iss.book_call_number || 'Library Volume'}
                          </div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          {iss.issue_date ? new Date(iss.issue_date).toLocaleDateString('en-GB') : '—'}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          <span className={isOverdue ? 'text-primary-dark dark:text-primary-light font-semibold' : ''}>
                            {iss.due_date ? new Date(iss.due_date).toLocaleDateString('en-GB') : '—'}
                          </span>
                          {isOverdue && (
                            <span className="block text-[10px] text-primary">{iss.days_overdue} {__t("days overdue")}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-[11px]">
                          {isReturned ? (
                            <span>
                              {__t("Returned")}{' '}{iss.actual_return_date ? new Date(iss.actual_return_date).toLocaleDateString('en-GB') : ''}
                              {iss.condition_note ? <span className="block text-[10px] text-fg-subtle">{iss.condition_note}</span> : null}
                            </span>
                          ) : (
                            <span className="text-fg-subtle">{__t("With borrower")}</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          {Number(iss.fine_amount || 0) > 0 ? (
                            <span className={iss.fine_status === 'paid' ? 'text-secondary-dark dark:text-secondary-light' : 'text-primary font-semibold'}>
                              ৳{Number(iss.fine_amount).toFixed(2)} ({iss.fine_status})
                            </span>
                          ) : (
                            <span className="text-fg-subtle">—</span>
                          )}
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                              isReturned
                                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                                : isOverdue
                                  ? 'bg-primary/15 text-primary-dark border-primary/30 dark:text-primary-light'
                                  : 'bg-surface-muted text-fg-muted border-border bg-surface-hover'
                            }`}
                          >
                            {isReturned ? 'Returned' : isOverdue ? 'Overdue' : 'Issued'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-surface border border-border rounded p-3.5 space-y-3">
          <div className="flex flex-col sm:flex-row gap-2 justify-between">
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder={__t("Search title, ISBN, author, call number...")}
              className="w-full sm:max-w-sm text-xs px-3 py-1.5 rounded border border-border bg-bg-subtle bg-surface-hover text-fg outline-none focus:border-primary"
            />
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded border border-border bg-bg-subtle bg-surface-hover text-fg cursor-pointer"
            >
              <option value="">{__t("All Categories")}</option>
              {categories.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>

          <div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2">{__t("Book Title & Call No")}</th>
                  <th className="px-3 py-2">{__t("Author & Category")}</th>
                  <th className="px-3 py-2">{__t("Shelf Location")}</th>
                  <th className="px-3 py-2 text-center">{__t("Copies Available")}</th>
                  <th className="px-3 py-2 text-right">{__t("Status")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {books.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-8 text-center text-fg-subtle">
                      {__t("No library books matched your search.")}</td>
                  </tr>
                ) : (
                  books.map((b: any) => {
                    const available = b.is_available && b.available_copies > 0;
                    return (
                      <tr key={b.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2.5">
                          <div className="font-semibold text-fg">{b.title}</div>
                          <div className="text-[10px] text-fg-subtle font-mono">
                            {b.isbn ? `ISBN: ${b.isbn}` : 'No ISBN'} {b.call_number ? `• Call: ${b.call_number}` : ''}
                          </div>
                        </td>
                        <td className="px-3 py-2.5">
                          <div>{b.writer_name || '—'}</div>
                          <div className="text-[10px] text-fg-subtle">{b.category_name || 'General'}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono text-[11px]">
                          {b.shelf_name || 'Main Stack'}
                          {b.shelf_floor || b.shelf_room ? (
                            <span className="block text-[10px] text-fg-subtle">
                              {[b.shelf_floor ? `Floor ${b.shelf_floor}` : '', b.shelf_room ? `Room ${b.shelf_room}` : ''].filter(Boolean).join(' • ')}
                            </span>
                          ) : null}
                        </td>
                        <td className="px-3 py-2.5 text-center font-mono">
                          <span className={available ? 'text-secondary-dark dark:text-secondary-light font-semibold' : 'text-primary'}>
                            {b.available_copies}
                          </span>
                          <span className="text-fg-subtle"> / {b.total_copies}</span>
                        </td>
                        <td className="px-3 py-2.5 text-right">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold border uppercase ${
                              available
                                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                                : 'bg-primary/10 text-primary-dark border-primary/30 dark:text-primary-light'
                            }`}
                          >
                            {available ? 'Available' : 'Checked Out'}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
