'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryBookWriterPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [writers, setWriters] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('add');
    const [currentWriter, setCurrentWriter] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        name: '',
        email: '',
        phone: '',
        country: '',
        bio: '',
        is_active: true,
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const loadWriters = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/${domain}/admin-panel/library/writers?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setWriters(data.writers || []);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load authors.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred while fetching authors.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, statusFilter]);
    useEffect(() => {
        loadWriters();
    }, [loadWriters]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, pageSize]);
    const filteredWriters = useMemo(() => {
        return writers.filter((w: any) => {
            const matchSearch = !searchTerm ||
                (w.name && w.name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (w.country && w.country.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (w.email && w.email.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (w.bio && w.bio.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchStatus = statusFilter === 'all' ||
                (statusFilter === 'active' && w.is_active) ||
                (statusFilter === 'inactive' && !w.is_active);
            return matchSearch && matchStatus;
        });
    }, [writers, searchTerm, statusFilter]);
    const totalItems = filteredWriters.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedWriters = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredWriters.slice(start, start + pageSize);
    }, [filteredWriters, currentPage, pageSize]);
    const handleOpenAdd = () => {
        setModalMode('add');
        setCurrentWriter(null);
        setFormData({ name: '', email: '', phone: '', country: '', bio: '', is_active: true });
        setModalOpen(true);
    };
    const handleOpenEdit = (writer: any) => {
        setModalMode('edit');
        setCurrentWriter(writer);
        setFormData({
            name: writer.name || '',
            email: writer.email || '',
            phone: writer.phone || '',
            country: writer.country || '',
            bio: writer.bio || '',
            is_active: writer.is_active ?? true,
        });
        setModalOpen(true);
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        const method = modalMode === 'add' ? 'POST' : 'PUT';
        const payload = modalMode === 'add' ? formData : { ...formData, id: currentWriter.id };
        try {
            const res = await fetch(`/api/${domain}/admin-panel/library/writers`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Author "${data.writer.name}" ${modalMode === 'add' ? 'created' : 'updated'} successfully.`
                });
                setModalOpen(false);
                loadWriters();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save author.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred while saving author.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/library/writers?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Author deleted successfully.' });
                setDeleteTarget(null);
                loadWriters();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete author.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred during deletion.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const totalActive = writers.filter((w: any) => w.is_active).length;
    const totalBooks = writers.reduce((sum: any, w: any) => sum + (w.books_count || 0), 0);
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {t("Authors & Writers Registry")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Manage author profiles, national backgrounds, biographical references, and catalog bibliography links.")}</p>
        </div>
        <button onClick={handleOpenAdd} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer self-start sm:self-auto">
          {"+ "}{t("Add Author / Writer")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Registered Authors")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {writers.length}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Contributing Authors")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Active Authors")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {totalActive}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Available in accession")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Authored Catalog Titles")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {totalBooks}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Books Written")}</span>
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

      <div className="bg-surface border border-border rounded p-3 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
          <div className="flex-1 max-w-sm">
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive Only")}</option>
            </select>

            <button onClick={loadWriters} className="px-2.5 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
              <tr>
                <th className="px-3 py-2">{t("Author Name")}</th>
                <th className="px-3 py-2">{t("Nationality / Country")}</th>
                <th className="px-3 py-2">{t("Contact Details")}</th>
                <th className="px-3 py-2">{t("Catalog Titles")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal">
              {loading ? (<tr>
                  <td colSpan={6} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedWriters.length === 0 ? (<tr>
                  <td colSpan={6} className="px-3 py-6 text-center text-xs text-fg-subtle">
                    {t("No authors found. Click \"+ Add Author / Writer\" to create one.")}</td>
                </tr>) : (paginatedWriters.map((w: any) => (<tr key={w.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-fg">{w.name}</div>
                      {w.bio && (<div className="text-[10px] text-fg-subtle truncate max-w-xs">{w.bio}</div>)}
                    </td>
                    <td className="px-3 py-2.5 text-fg-muted text-fg-subtle">
                      {w.country || '—'}
                    </td>
                    <td className="px-3 py-2.5 text-[11px] text-fg-subtle">
                      {w.email && <div>{w.email}</div>}
                      {w.phone && <div className="font-mono text-[10px]">{w.phone}</div>}
                      {!w.email && !w.phone && '—'}
                    </td>
                    <td className="px-3 py-2.5 font-mono text-fg">
                      <span className="px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-[11px]">
                        {w.books_count || 0} {t("books")}</span>
                    </td>
                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${w.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {w.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      <button onClick={() => handleOpenEdit(w)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">
                        {t("Edit")}</button>
                      <button onClick={() => setDeleteTarget(w)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Delete")}</button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-border text-xs text-fg-subtle">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("authors")}</div>
          <div className="flex items-center gap-1.5 font-mono">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted hover:bg-bg-subtle hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2.5 py-1 bg-surface-muted bg-surface-hover rounded font-semibold text-fg">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted hover:bg-bg-subtle hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Next")}</button>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="ml-2 text-xs px-2 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted cursor-pointer">
              <option value={5}>{t("5 / page")}</option>
              <option value={10}>{t("10 / page")}</option>
              <option value={20}>{t("20 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {modalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-md w-full p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-sm font-semibold text-fg">
                {modalMode === 'add' ? 'Add New Author' : `Edit Author: ${currentWriter?.name}`}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Author / Writer Full Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Country / Nationality")}</label>
                  <input type="text" value={formData.country} onChange={(e: any) => setFormData({ ...formData, country: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Phone / Contact #")}</label>
                  <input type="text" value={formData.phone} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border font-mono"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Email Address")}</label>
                <input type="email" value={formData.email} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Biographical Profile")}</label>
                <textarea rows={2} value={formData.bio} onChange={(e: any) => setFormData({ ...formData, bio: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="writer_active" checked={formData.is_active} onChange={(e: any) => setFormData({ ...formData, is_active: e.target.checked })} className="rounded border-border cursor-pointer"/>
                <label htmlFor="writer_active" className="text-xs text-fg-muted cursor-pointer">
                  {t("Author profile is active for accessioning")}</label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : modalMode === 'add' ? ('Create Author') : ('Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-sm w-full p-4 space-y-3">
            <h4 className="text-sm font-semibold text-fg">
              {t("Delete Author Record?")}</h4>
            <p className="text-xs text-fg-muted text-fg-subtle">
              {t("Are you sure you want to delete author")}{' '}<strong>{deleteTarget.name}</strong>?
              {deleteTarget.books_count > 0 && (<span className="block mt-1 text-primary dark:text-primary-light">
                  {t("Notice")}{":"}{' '}{deleteTarget.books_count} catalog titles currently cite this author.
                </span>)}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                {t("Cancel")}</button>
              <button onClick={handleDelete} disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
