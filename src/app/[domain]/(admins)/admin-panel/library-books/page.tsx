'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryBooksPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [books, setBooks] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [categories, setCategories] = useState<any>([]);
    const [writers, setWriters] = useState<any>([]);
    const [publishers, setPublishers] = useState<any>([]);
    const [shelves, setShelves] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedCategory, setSelectedCategory] = useState<any>('');
    const [selectedShelf, setSelectedShelf] = useState<any>('');
    const [selectedAvailability, setSelectedAvailability] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [bookModalOpen, setBookModalOpen] = useState<any>(false);
    const [bookModalMode, setBookModalMode] = useState<any>('add');
    const [currentBook, setCurrentBook] = useState<any>(null);
    const [bookForm, setBookForm] = useState<any>({});
    const [stockModalOpen, setStockModalOpen] = useState<any>(false);
    const [stockBook, setStockBook] = useState<any>(null);
    const [stockForm, setStockForm] = useState<any>({ total_copies: 1, available_copies: 1, is_available: true });
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const loadLookups = useCallback(async () => {
        try {
            const [catRes, wriRes, pubRes, shelfRes] = await Promise.all([
                fetch(`/api/${domain}/admin-panel/library/categories?status=active`).then((r: any) => r.json()),
                fetch(`/api/${domain}/admin-panel/library/writers?status=active`).then((r: any) => r.json()),
                fetch(`/api/${domain}/admin-panel/library/publishers?status=active`).then((r: any) => r.json()),
                fetch(`/api/${domain}/admin-panel/library/shelves?status=active`).then((r: any) => r.json()),
            ]);
            if (catRes.success)
                setCategories(catRes.categories || []);
            if (wriRes.success)
                setWriters(wriRes.writers || []);
            if (pubRes.success)
                setPublishers(pubRes.publishers || []);
            if (shelfRes.success)
                setShelves(shelfRes.shelves || []);
        }
        catch (err: any) {
            console.error('Error fetching lookups:', err);
        }
    }, []);
    const loadBooks = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/${domain}/admin-panel/library/books?search=${encodeURIComponent(searchTerm)}&category_id=${selectedCategory}&shelf_id=${selectedShelf}&availability=${selectedAvailability}&limit=500`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setBooks(data.books || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load books.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while fetching books.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, selectedCategory, selectedShelf, selectedAvailability]);
    useEffect(() => {
        loadLookups();
    }, [loadLookups]);
    useEffect(() => {
        loadBooks();
    }, [loadBooks]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, selectedCategory, selectedShelf, selectedAvailability, pageSize]);
    const totalItems = books.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedBooks = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return books.slice(start, start + pageSize);
    }, [books, currentPage, pageSize]);
    const handleOpenAdd = () => {
        setBookModalMode('add');
        setCurrentBook(null);
        setBookForm({
            title: '',
            isbn: '',
            edition: '',
            category_id: categories[0]?.id || '',
            writer_id: writers[0]?.id || '',
            publisher_id: publishers[0]?.id || '',
            shelf_id: '',
            call_number: '',
            shelf_location: '',
            price: 0,
            total_copies: 1,
            available_copies: 1,
            is_available: true,
            description: '',
        });
        setBookModalOpen(true);
    };
    const handleOpenEdit = (b: any) => {
        setBookModalMode('edit');
        setCurrentBook(b);
        setBookForm({
            id: b.id,
            title: b.title || '',
            isbn: b.isbn || '',
            edition: b.edition || '',
            category_id: b.category_id || '',
            writer_id: b.writer_id || '',
            publisher_id: b.publisher_id || '',
            shelf_id: b.shelf_id || '',
            call_number: b.call_number || '',
            shelf_location: b.shelf_name || b.shelf_location || '',
            price: b.price || 0,
            total_copies: b.total_copies ?? 1,
            available_copies: b.available_copies ?? 1,
            is_available: b.is_available ?? true,
            description: b.description || '',
            cover_image_url: b.cover_image_url || '',
        });
        setBookModalOpen(true);
    };
    const handleOpenQuickStock = (b: any) => {
        setStockBook(b);
        setStockForm({
            total_copies: b.total_copies,
            available_copies: b.available_copies,
            is_available: b.is_available,
        });
        setStockModalOpen(true);
    };
    const handleSaveBook = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        const method = bookModalMode === 'add' ? 'POST' : 'PUT';
        try {
            const res = await fetch(`/api/${domain}/admin-panel/library/books`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(bookForm),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Book "${data.book.title}" ${bookModalMode === 'add' ? 'created' : 'updated'} successfully.`
                });
                setBookModalOpen(false);
                loadBooks();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save book.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error saving book record.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleSaveQuickStock = async (e: any) => {
        e.preventDefault();
        if (!stockBook)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/library/books`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: stockBook.id,
                    total_copies: parseInt(stockForm.total_copies, 10),
                    available_copies: parseInt(stockForm.available_copies, 10),
                    is_available: Boolean(stockForm.is_available),
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Stock updated for "${stockBook.title}": Available ${data.book.available_copies}/${data.book.total_copies}.`
                });
                setStockModalOpen(false);
                loadBooks();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to update stock.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error updating book stock.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteBook = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/admin-panel/library/books?id=${deleteTarget.id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Book deleted successfully.' });
                setDeleteTarget(null);
                loadBooks();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete book.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error deleting book.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {t("Library Books Catalog & Inventory Desk")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Accession cataloged volumes, adjust physical inventory stock, assign shelf racks, and monitor active borrowings.")}</p>
        </div>
        <button onClick={handleOpenAdd} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer self-start sm:self-auto">
          {"+ "}{t("Add New Book")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Catalog Titles")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {metrics.total_titles || 0}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Distinct Editions")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Physical Volume Inventory")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {metrics.sum_total_copies || 0}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Total Copies")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Available on Shelves")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">
              {metrics.sum_available_copies || 0}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">{t("Ready to Loan")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Currently Issued")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {Math.max(0, (metrics.sum_total_copies || 0) - (metrics.sum_available_copies || 0))}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("On Loan")}</span>
          </div>
        </div>
      </div>

      {feedback && (<div className={`p-3 rounded text-xs border flex items-center justify-between ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'}`}>
          <span>{feedback.message}</span>
          <button onClick={() => setFeedback(null)} className="text-[10px] uppercase font-mono font-bold hover:underline cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-surface border border-border rounded p-3 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div className="flex-1 max-w-sm">
            <input type="text" placeholder={t("Search title, ISBN, call number, writer...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary"/>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="">{t("All Categories")}</option>
              {categories.map((c: any) => (<option key={c.id} value={c.id}>
                  {c.name}
                </option>))}
            </select>

            <select value={selectedShelf} onChange={(e: any) => setSelectedShelf(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="">{t("All Shelves")}</option>
              {shelves.map((s: any) => (<option key={s.id} value={s.id}>
                  {s.shelf_name} {s.shelf_code ? `(${s.shelf_code})` : ''}
                </option>))}
            </select>

            <select value={selectedAvailability} onChange={(e: any) => setSelectedAvailability(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Availability")}</option>
              <option value="available">{t("In Stock & Available")}</option>
              <option value="out_of_stock">{t("Out of Stock")}</option>
              <option value="disabled">Unavailable (Disabled)</option>
            </select>

            <button onClick={loadBooks} className="px-2.5 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
              <tr>
                <th className="px-3 py-2">{t("Book Title & Details")}</th>
                <th className="px-3 py-2">{t("Author & Publisher")}</th>
                <th className="px-3 py-2">{t("Category")}</th>
                <th className="px-3 py-2">{t("Shelf Rack")}</th>
                <th className="px-3 py-2 text-center">Stock (Avail / Total)</th>
                <th className="px-3 py-2 text-center">{t("Active Loans")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal">
              {loading ? (<tr>
                  <td colSpan={8} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedBooks.length === 0 ? (<tr>
                  <td colSpan={8} className="px-3 py-8 text-center text-xs text-fg-subtle">
                    {t("No books found matching the current search criteria.")}</td>
                </tr>) : (paginatedBooks.map((b: any) => (<tr key={b.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-fg flex items-center gap-1.5">
                        <span>{b.title}</span>
                        {b.edition && (<span className="text-[10px] font-normal text-fg-subtle">({b.edition})</span>)}
                      </div>
                      <div className="text-[10px] text-fg-subtle font-mono flex items-center gap-2 mt-0.5">
                        {b.isbn && <span>{t("ISBN")}{":"}{' '}{b.isbn}</span>}
                        {b.call_number && <span>{t("Call")}{":"}{' '}{b.call_number}</span>}
                      </div>
                    </td>

                    <td className="px-3 py-2.5 text-fg-muted text-fg-subtle">
                      <div>{b.writer_name || '—'}</div>
                      <div className="text-[10px] text-fg-subtle">{b.publisher_name || '—'}</div>
                    </td>

                    <td className="px-3 py-2.5 text-fg-muted text-fg-subtle">
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] bg-surface-muted bg-surface-hover">
                        {b.category_name || 'Uncategorized'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 font-mono text-[11px] text-fg-muted text-fg-subtle">
                      {b.shelf_name ? (<span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] bg-surface-muted bg-surface-hover text-fg font-sans">
                          <span>{b.shelf_name}</span>
                          {b.shelf_code && <span className="font-mono text-fg-subtle">({b.shelf_code})</span>}
                        </span>) : b.shelf_location ? (<span>{b.shelf_location}</span>) : (<span className="text-fg-subtle italic">{t("Unassigned")}</span>)}
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono">
                      <button onClick={() => handleOpenQuickStock(b)} title={t("Click to adjust stock or toggle availability")} className="px-2 py-0.5 rounded hover:bg-surface-muted hover:bg-surface-hover border border-transparent hover:border-border-hover transition cursor-pointer">
                        <span className={`font-semibold ${b.available_copies === 0
                ? 'text-primary dark:text-primary-light'
                : 'text-secondary dark:text-secondary-light'}`}>
                          {b.available_copies}
                        </span>
                        <span className="text-fg-subtle"> / {b.total_copies}</span>
                      </button>
                    </td>

                    <td className="px-3 py-2.5 text-center font-mono text-fg-muted">
                      {b.total_active_issues > 0 ? (<span className="px-1.5 py-0.5 rounded text-[10px] bg-primary/10 text-primary-dark dark:bg-primary/15 dark:text-primary-light font-medium">
                          {b.total_active_issues} {t("on loan")}</span>) : (<span className="text-fg-subtle text-[11px]">0</span>)}
                    </td>

                    <td className="px-3 py-2.5">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${b.is_available && b.available_copies > 0
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : b.available_copies === 0
                    ? 'bg-primary/10 text-primary-dark border-primary/30 dark:bg-primary/15 dark:text-primary-light dark:border-primary/30'
                    : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {b.is_available && b.available_copies > 0
                ? 'Available'
                : b.available_copies === 0
                    ? 'Out of Stock'
                    : 'Unavailable'}
                      </span>
                    </td>

                    <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                      <button onClick={() => handleOpenQuickStock(b)} className="px-2 py-0.5 rounded text-[11px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Stock")}</button>
                      <button onClick={() => handleOpenEdit(b)} className="px-2 py-0.5 rounded text-[11px] font-medium border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">
                        {t("Edit")}</button>
                      <button onClick={() => setDeleteTarget(b)} className="px-2 py-0.5 rounded text-[11px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Delete")}</button>
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-border text-xs text-fg-subtle">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("titles")}</div>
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
              <option value={25}>{t("25 / page")}</option>
              <option value={50}>{t("50 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {stockModalOpen && stockBook && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-sm w-full p-4 space-y-3">
            <h3 className="text-sm font-semibold text-fg">
              {t("Update Stock")}{":"}{' '}{stockBook.title}
            </h3>

            <form onSubmit={handleSaveQuickStock} className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Total Copies")}</label>
                  <input type="number" min="0" required value={stockForm.total_copies} onChange={(e: any) => setStockForm({ ...stockForm, total_copies: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Available Copies")}</label>
                  <input type="number" min="0" required value={stockForm.available_copies} onChange={(e: any) => setStockForm({ ...stockForm, available_copies: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="quick_is_available" checked={stockForm.is_available} onChange={(e: any) => setStockForm({ ...stockForm, is_available: e.target.checked })} className="rounded border-border cursor-pointer"/>
                <label htmlFor="quick_is_available" className="text-xs text-fg-muted cursor-pointer">
                  {t("Available for circulation loans")}</label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button type="button" onClick={() => setStockModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer disabled:opacity-50">
                  {submitting ? 'Updating...' : 'Save Stock'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {bookModalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-surface border border-border rounded max-w-xl w-full p-4 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-sm font-semibold text-fg">
                {bookModalMode === 'add' ? 'Accession New Catalog Book' : `Edit Book: ${currentBook?.title}`}
              </h3>
              <button onClick={() => setBookModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveBook} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Book Title")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={bookForm.title || ''} onChange={(e: any) => setBookForm({ ...bookForm, title: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("ISBN")}</label>
                  <input type="text" value={bookForm.isbn || ''} onChange={(e: any) => setBookForm({ ...bookForm, isbn: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Edition / Volume")}</label>
                  <input type="text" value={bookForm.edition || ''} onChange={(e: any) => setBookForm({ ...bookForm, edition: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg"/>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Category")}</label>
                  <select value={bookForm.category_id || ''} onChange={(e: any) => setBookForm({ ...bookForm, category_id: e.target.value })} className="w-full text-xs px-2 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg">
                    <option value="">{t("None")}</option>
                    {categories.map((c: any) => (<option key={c.id} value={c.id}>
                        {c.name}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Author / Writer")}</label>
                  <select value={bookForm.writer_id || ''} onChange={(e: any) => setBookForm({ ...bookForm, writer_id: e.target.value })} className="w-full text-xs px-2 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg">
                    <option value="">{t("None")}</option>
                    {writers.map((w: any) => (<option key={w.id} value={w.id}>
                        {w.name}
                      </option>))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Publisher")}</label>
                  <select value={bookForm.publisher_id || ''} onChange={(e: any) => setBookForm({ ...bookForm, publisher_id: e.target.value })} className="w-full text-xs px-2 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg">
                    <option value="">{t("None")}</option>
                    {publishers.map((p: any) => (<option key={p.id} value={p.id}>
                        {p.name}
                      </option>))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Shelf Rack Allocation")}</label>
                  {shelves.length > 0 ? (<select value={bookForm.shelf_id || ''} onChange={(e: any) => {
                    const selId = e.target.value;
                    const selShelf = shelves.find((s: any) => String(s.id) === String(selId));
                    setBookForm({
                        ...bookForm,
                        shelf_id: selId,
                        shelf_location: selShelf ? selShelf.shelf_name : '',
                    });
                }} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg">
                      <option value="">Unassigned (No Shelf)</option>
                      {shelves.map((s: any) => (<option key={s.id} value={s.id}>
                          {s.shelf_name} {s.shelf_code ? `(${s.shelf_code})` : ''} [{s.total_books_count || 0}/{s.capacity} {t("books")}{"]"}</option>))}
                    </select>) : (<input type="text" value={bookForm.shelf_location || ''} onChange={(e: any) => setBookForm({ ...bookForm, shelf_location: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg"/>)}
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Call / Accession #")}</label>
                  <input type="text" value={bookForm.call_number || ''} onChange={(e: any) => setBookForm({ ...bookForm, call_number: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg font-mono"/>
                </div>
              </div>

              <div className="p-3 bg-bg-subtle bg-surface-hover rounded border border-border space-y-2">
                <span className="text-[11px] font-semibold text-fg block">
                  {t("Inventory Stock & Availability")}</span>
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10px] text-fg-subtle mb-0.5">{t("Total Physical Copies")}{" *"}</label>
                    <input type="number" min="0" required value={bookForm.total_copies ?? 1} onChange={(e: any) => setBookForm({ ...bookForm, total_copies: e.target.value })} className="w-full text-xs px-2.5 py-1 rounded border border-border bg-surface text-fg font-mono"/>
                  </div>
                  <div>
                    <label className="block text-[10px] text-fg-subtle mb-0.5">{t("Available for Circulation")}{" *"}</label>
                    <input type="number" min="0" required value={bookForm.available_copies ?? 1} onChange={(e: any) => setBookForm({ ...bookForm, available_copies: e.target.value })} className="w-full text-xs px-2.5 py-1 rounded border border-border bg-surface text-fg font-mono"/>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <input type="checkbox" id="form_book_available" checked={bookForm.is_available !== false} onChange={(e: any) => setBookForm({ ...bookForm, is_available: e.target.checked })} className="rounded border-border cursor-pointer"/>
                  <label htmlFor="form_book_available" className="text-xs text-fg-muted cursor-pointer">
                    {t("Book is marked available for borrowing")}</label>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Description / Synopsis")}</label>
                <textarea rows={2} value={bookForm.description || ''} onChange={(e: any) => setBookForm({ ...bookForm, description: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button type="button" onClick={() => setBookModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer disabled:opacity-50 min-w-[110px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : bookModalMode === 'add' ? ('Accession Book') : ('Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-sm w-full p-4 space-y-3">
            <h4 className="text-sm font-semibold text-fg">
              {t("Delete Book from Catalog?")}</h4>
            <p className="text-xs text-fg-muted text-fg-subtle">
              {t("Are you sure you want to delete")}{' '}<strong>{deleteTarget.title}</strong>{t("? This action cannot be undone.")}</p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                {t("Cancel")}</button>
              <button onClick={handleDeleteBook} disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
