'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { useParams } from 'next/navigation';
import useTranslation from 'next-translate/useTranslation';
export default function LibraryBookshelfPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [shelves, setShelves] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [viewMode, setViewMode] = useState<any>('cards');
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(12);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('add');
    const [currentShelf, setCurrentShelf] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        shelf_name: '',
        shelf_code: '',
        floor: '',
        room: '',
        section: '',
        capacity: 50,
        description: '',
        is_active: true,
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [rosterShelf, setRosterShelf] = useState<any>(null);
    const [rosterBooks, setRosterBooks] = useState<any>([]);
    const [rosterLoading, setRosterLoading] = useState<any>(false);
    const [deleteTarget, setDeleteTarget] = useState<any>(null);
    const loadShelves = useCallback(async () => {
        setLoading(true);
        try {
            const url = `/api/${domain}/staff-panel/library/shelves?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setShelves(data.shelves || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load book shelves.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred while fetching book shelves.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, statusFilter]);
    useEffect(() => {
        loadShelves();
    }, [loadShelves]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, pageSize]);
    const filteredShelves = useMemo(() => {
        return shelves.filter((s: any) => {
            const matchSearch = !searchTerm ||
                (s.shelf_name && s.shelf_name.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (s.shelf_code && s.shelf_code.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (s.room && s.room.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (s.floor && s.floor.toLowerCase().includes(searchTerm.toLowerCase())) ||
                (s.section && s.section.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchStatus = statusFilter === 'all' ||
                (statusFilter === 'active' && s.is_active) ||
                (statusFilter === 'inactive' && !s.is_active);
            return matchSearch && matchStatus;
        });
    }, [shelves, searchTerm, statusFilter]);
    const totalItems = filteredShelves.length;
    const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
    const paginatedShelves = useMemo(() => {
        const start = (currentPage - 1) * pageSize;
        return filteredShelves.slice(start, start + pageSize);
    }, [filteredShelves, currentPage, pageSize]);
    const handleOpenAdd = () => {
        setModalMode('add');
        setCurrentShelf(null);
        setFormData({
            shelf_name: '',
            shelf_code: '',
            floor: '',
            room: '',
            section: '',
            capacity: 50,
            description: '',
            is_active: true,
        });
        setModalOpen(true);
    };
    const handleOpenEdit = (shelf: any) => {
        setModalMode('edit');
        setCurrentShelf(shelf);
        setFormData({
            shelf_name: shelf.shelf_name || '',
            shelf_code: shelf.shelf_code || '',
            floor: shelf.floor || '',
            room: shelf.room || '',
            section: shelf.section || '',
            capacity: shelf.capacity ?? 50,
            description: shelf.description || '',
            is_active: shelf.is_active ?? true,
        });
        setModalOpen(true);
    };
    const handleOpenRoster = async (shelf: any) => {
        setRosterShelf(shelf);
        setRosterLoading(true);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/library/shelves?shelf_id=${shelf.id}`);
            const data = await res.json();
            if (data.success) {
                setRosterShelf(data.shelf || shelf);
                setRosterBooks(data.books || []);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load shelf books.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while loading shelf books.' });
        }
        finally {
            setRosterLoading(false);
        }
    };
    const handleSubmitForm = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        const method = modalMode === 'add' ? 'POST' : 'PUT';
        const payload = modalMode === 'add' ? formData : { ...formData, id: currentShelf.id };
        try {
            const res = await fetch(`/api/${domain}/staff-panel/library/shelves`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: `Shelf "${data.shelf.shelf_name}" ${modalMode === 'add' ? 'created' : 'updated'} successfully.`
                });
                setModalOpen(false);
                loadShelves();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save shelf.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error occurred while saving shelf.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteShelf = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/library/shelves?id=${deleteTarget.id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message || 'Shelf deleted successfully.' });
                setDeleteTarget(null);
                if (rosterShelf?.id === deleteTarget.id)
                    setRosterShelf(null);
                loadShelves();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete shelf.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error during shelf deletion.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const getOccupancyColor = (percentage: any) => {
        if (percentage >= 100)
            return 'text-primary dark:text-primary-light bg-primary/10 dark:bg-primary/15 border-primary/30 dark:border-primary/30';
        if (percentage >= 80)
            return 'text-primary dark:text-primary-light bg-primary/10 dark:bg-primary/15 border-primary/30 dark:border-primary/30';
        return 'text-secondary dark:text-secondary-light bg-secondary/10 dark:bg-secondary/15 border-secondary/30 dark:border-secondary/30';
    };
    const getBarColor = (percentage: any) => {
        if (percentage >= 100)
            return 'bg-primary dark:bg-primary';
        if (percentage >= 80)
            return 'bg-primary dark:bg-primary-light';
        return 'bg-secondary dark:bg-secondary';
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-fg">
            {t("Book Shelf Racks & Capacity Desk")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Monitor shelf volume occupancy, track how many books are placed on each rack, and configure shelf dimensions.")}</p>
        </div>
        <button onClick={handleOpenAdd} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer self-start sm:self-auto">
          {"+ "}{t("New Shelf Rack")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Shelves & Racks")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {metrics.total_shelves ?? shelves.length}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Configured Racks")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Holding Capacity")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {metrics.total_capacity ?? 0}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Book Slots")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Books Placed on Shelves")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.total_books_on_shelves ?? 0}
            </span>
            <span className="text-[10px] font-medium text-secondary dark:text-secondary-light">
              {metrics.total_available_on_shelves ?? 0} {t("In Stock")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Shelves at 100% Capacity")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className={`text-lg font-semibold font-mono ${metrics.full_shelves_count > 0 ? 'text-primary dark:text-primary-light' : 'text-fg'}`}>
              {metrics.full_shelves_count ?? 0}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Fully Occupied")}</span>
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
            <input type="text" placeholder={t("Search shelf name, code, room, floor...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary"/>
          </div>

          <div className="flex items-center gap-2">
            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive Only")}</option>
            </select>

            <div className="flex items-center rounded border border-border p-0.5 bg-bg-subtle bg-surface-hover">
              <button onClick={() => setViewMode('cards')} className={`px-2 py-1 text-[11px] rounded font-medium transition cursor-pointer ${viewMode === 'cards'
            ? 'bg-surface text-fg'
            : 'text-fg-subtle hover:text-fg'}`}>
                {t("Cards")}</button>
              <button onClick={() => setViewMode('table')} className={`px-2 py-1 text-[11px] rounded font-medium transition cursor-pointer ${viewMode === 'table'
            ? 'bg-surface text-fg'
            : 'text-fg-subtle hover:text-fg'}`}>
                {t("Table")}</button>
            </div>

            <button onClick={loadShelves} className="px-2.5 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        {loading ? (<div className="py-12 flex justify-center items-center">
            <div className="loader loader-md"/>
          </div>) : paginatedShelves.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle">
            {t("No shelves found matching criteria. Click \"+ New Shelf Rack\" to register one.")}</div>) : viewMode === 'cards' ? (<div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 pt-1">
            {paginatedShelves.map((shelf: any) => {
                const occupancy = shelf.occupancy_percentage || 0;
                const booksCount = shelf.total_books_count || 0;
                const capacity = shelf.capacity || 0;
                const availableCount = shelf.available_books_count || 0;
                const borrowedCount = shelf.borrowed_books_count || 0;
                return (<div key={shelf.id} className="bg-surface border border-border rounded p-3.5 flex flex-col justify-between space-y-3 hover:border-border-hover transition">
                  <div>
                    <div className="flex items-start justify-between gap-1.5">
                      <div>
                        <h4 className="text-xs font-semibold text-fg truncate" title={shelf.shelf_name}>
                          {shelf.shelf_name}
                        </h4>
                        {shelf.shelf_code && (<p className="text-[10px] font-mono text-fg-subtle">{shelf.shelf_code}</p>)}
                      </div>
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${shelf.is_active
                        ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                        : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {shelf.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    {(shelf.room || shelf.floor || shelf.section) && (<div className="mt-2 text-[10px] text-fg-subtle flex flex-wrap gap-1">
                        {shelf.room && <span className="bg-surface-muted bg-surface-hover px-1.5 py-0.5 rounded">{shelf.room}</span>}
                        {shelf.floor && <span className="bg-surface-muted bg-surface-hover px-1.5 py-0.5 rounded">{shelf.floor}</span>}
                        {shelf.section && <span className="bg-surface-muted bg-surface-hover px-1.5 py-0.5 rounded">{shelf.section}</span>}
                      </div>)}

                    <div className="mt-3 space-y-1">
                      <div className="flex items-baseline justify-between text-xs">
                        <span className="font-semibold text-fg font-mono">
                          {booksCount} <span className="text-[10px] font-normal text-fg-subtle">/ {capacity} {t("books")}</span>
                        </span>
                        <span className={`text-[10px] font-semibold px-1 rounded border ${getOccupancyColor(occupancy)}`}>
                          {occupancy}{"% "}{t("Full")}</span>
                      </div>

                      <div className="w-full bg-surface-muted bg-surface-hover h-2 rounded overflow-hidden">
                        <div className={`h-full transition-all duration-300 ${getBarColor(occupancy)}`} style={{ width: `${Math.min(100, Math.max(0, occupancy))}%` }}/>
                      </div>

                      <div className="flex justify-between text-[10px] text-fg-subtle pt-0.5">
                        <span>{shelf.titles_count || 0} {t("unique titles")}</span>
                        <span>{shelf.remaining_capacity || 0} {t("slots left")}</span>
                      </div>
                    </div>

                    <div className="mt-2 grid grid-cols-2 gap-1.5 text-[10px] bg-bg-subtle bg-surface-hover p-1.5 rounded">
                      <div>
                        <span className="text-fg-subtle">{t("On Shelf")}{":"}</span>{' '}
                        <span className="font-semibold text-secondary dark:text-secondary-light">{availableCount}</span>
                      </div>
                      <div>
                        <span className="text-fg-subtle">{t("Borrowed")}{":"}</span>{' '}
                        <span className="font-semibold text-primary dark:text-primary-light">{borrowedCount}</span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-border flex items-center justify-between gap-1">
                    <button onClick={() => handleOpenRoster(shelf)} className="text-[11px] font-medium text-fg hover:underline cursor-pointer">
                      View Books ({booksCount})
                    </button>

                    <div className="flex items-center gap-1">
                      <button onClick={() => handleOpenEdit(shelf)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                        {t("Edit")}</button>
                      <button onClick={() => setDeleteTarget(shelf)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                        {t("Delete")}</button>
                    </div>
                  </div>
                </div>);
            })}
          </div>) : (<div className="overflow-x-auto border border-border rounded">
            <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
              <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
                <tr>
                  <th className="px-3 py-2">{t("Shelf Rack Name & Code")}</th>
                  <th className="px-3 py-2">{t("Location")}</th>
                  <th className="px-3 py-2">{t("Books on Shelf")}</th>
                  <th className="px-3 py-2">{t("Physical In-Stock")}</th>
                  <th className="px-3 py-2">{t("Occupancy")}</th>
                  <th className="px-3 py-2">{t("Status")}</th>
                  <th className="px-3 py-2 text-right">{t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {paginatedShelves.map((shelf: any) => {
                const occupancy = shelf.occupancy_percentage || 0;
                const booksCount = shelf.total_books_count || 0;
                const capacity = shelf.capacity || 0;
                return (<tr key={shelf.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-medium text-fg">{shelf.shelf_name}</div>
                        {shelf.shelf_code && (<div className="text-[10px] font-mono text-fg-subtle">{shelf.shelf_code}</div>)}
                      </td>
                      <td className="px-3 py-2.5 text-[11px] text-fg-subtle">
                        {[shelf.room, shelf.floor, shelf.section].filter(Boolean).join(' • ') || '—'}
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="font-mono font-semibold text-fg">
                          {booksCount} / {capacity}
                        </div>
                        <div className="text-[10px] text-fg-subtle">{shelf.titles_count || 0} {t("distinct titles")}</div>
                      </td>
                      <td className="px-3 py-2.5 text-[11px]">
                        <span className="text-secondary dark:text-secondary-light font-medium">
                          {shelf.available_books_count || 0} {t("In Stock")}</span>{' '}
                        / <span className="text-primary dark:text-primary-light">{shelf.borrowed_books_count || 0} {t("Borrowed")}</span>
                      </td>
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <div className="w-14 bg-surface-muted bg-surface-hover h-1.5 rounded overflow-hidden">
                            <div className={`h-full ${getBarColor(occupancy)}`} style={{ width: `${Math.min(100, Math.max(0, occupancy))}%` }}/>
                          </div>
                          <span className={`text-[10px] font-semibold px-1 rounded border ${getOccupancyColor(occupancy)}`}>
                            {occupancy}%
                          </span>
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${shelf.is_active
                        ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                        : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                          {shelf.is_active ? 'Active' : 'Inactive'}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        <button onClick={() => handleOpenRoster(shelf)} className="px-2 py-0.5 rounded text-[10px] font-medium bg-surface-muted bg-surface-hover text-fg hover:bg-surface-muted cursor-pointer">
                          Books ({booksCount})
                        </button>
                        <button onClick={() => handleOpenEdit(shelf)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer">
                          {t("Edit")}</button>
                        <button onClick={() => setDeleteTarget(shelf)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                          {t("Delete")}</button>
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-border text-xs text-fg-subtle">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("shelves")}</div>
          <div className="flex items-center gap-1.5 font-mono">
            <button onClick={() => setCurrentPage((p: any) => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted hover:bg-bg-subtle hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2.5 py-1 bg-surface-muted bg-surface-hover rounded font-semibold text-fg">
              {t("Page")}{' '}{currentPage} {t("of")}{' '}{totalPages}
            </span>
            <button onClick={() => setCurrentPage((p: any) => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages} className="px-2.5 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted hover:bg-bg-subtle hover:bg-surface-muted disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer">
              {t("Next")}</button>
            <select value={pageSize} onChange={(e: any) => setPageSize(Number(e.target.value))} className="ml-2 text-xs px-2 py-1 rounded border border-border bg-surface bg-surface-hover text-fg-muted cursor-pointer">
              <option value={6}>{t("6 / page")}</option>
              <option value={12}>{t("12 / page")}</option>
              <option value={24}>{t("24 / page")}</option>
              <option value={48}>{t("48 / page")}</option>
            </select>
          </div>
        </div>
      </div>

      {rosterShelf && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4 overflow-y-auto">
          <div className="bg-surface border border-border rounded max-w-2xl w-full p-4 space-y-4 max-h-[90vh] flex flex-col">
            <div className="flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-sm font-semibold text-fg flex items-center gap-2">
                  <span>{t("Books on")}{' '}{rosterShelf.shelf_name}</span>
                  {rosterShelf.shelf_code && (<span className="text-xs font-mono text-fg-subtle">({rosterShelf.shelf_code})</span>)}
                </h3>
                <p className="text-xs text-fg-subtle mt-0.5">
                  {[rosterShelf.room, rosterShelf.floor, rosterShelf.section].filter(Boolean).join(' • ') || 'General Location'} {"— "}{t("Max Capacity")}{":"}{' '}{rosterShelf.capacity}
                </p>
              </div>
              <button onClick={() => setRosterShelf(null)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <div className="p-2.5 rounded bg-bg-subtle bg-surface-hover border border-border space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="font-medium text-fg-muted">
                  {t("Total Allocated")}{":"}{' '}<strong className="font-mono text-fg">{rosterShelf.total_books_count || 0}</strong> / {rosterShelf.capacity} {t("copies")}</span>
                <span className="font-semibold text-secondary dark:text-secondary-light">
                  {rosterShelf.available_books_count || 0} {t("available on shelf")}</span>
              </div>
              <div className="w-full bg-surface-muted h-2 rounded overflow-hidden">
                <div className={`h-full ${getBarColor(rosterShelf.occupancy_percentage || 0)}`} style={{ width: `${Math.min(100, Math.max(0, rosterShelf.occupancy_percentage || 0))}%` }}/>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto border border-border rounded">
              {rosterLoading ? (<div className="p-8 flex justify-center items-center">
                  <div className="loader loader-sm"/>
                </div>) : rosterBooks.length === 0 ? (<div className="p-6 text-center text-xs text-fg-subtle">
                  {t("No books are currently assigned to this shelf rack.")}</div>) : (<table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
                  <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle sticky top-0">
                    <tr>
                      <th className="px-3 py-2">{t("Book Title")}</th>
                      <th className="px-3 py-2">{t("Author / Category")}</th>
                      <th className="px-3 py-2">{t("Call No. / ISBN")}</th>
                      <th className="px-3 py-2 text-right">Copies (Avail/Total)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rosterBooks.map((b: any) => (<tr key={b.id} className="hover:bg-bg-subtle hover:bg-surface-hover">
                        <td className="px-3 py-2">
                          <span className="font-medium text-fg">{b.title}</span>
                          {b.edition && <span className="text-[10px] text-fg-subtle ml-1">({b.edition})</span>}
                        </td>
                        <td className="px-3 py-2 text-[11px] text-fg-subtle">
                          {b.writer_name || '—'} {b.category_name ? `• ${b.category_name}` : ''}
                        </td>
                        <td className="px-3 py-2 font-mono text-[11px] text-fg-subtle">
                          {b.call_number || b.isbn || '—'}
                        </td>
                        <td className="px-3 py-2 text-right font-mono">
                          <span className="font-semibold text-secondary dark:text-secondary-light">{b.available_copies}</span>
                          {' '}/ {b.total_copies}
                        </td>
                      </tr>))}
                  </tbody>
                </table>)}
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <button onClick={() => setRosterShelf(null)} className="px-3 py-1.5 rounded text-xs font-medium bg-primary text-light text-fg cursor-pointer">
                {t("Close")}</button>
            </div>
          </div>
        </div>)}

      {modalOpen && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-md w-full p-4 space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <h3 className="text-sm font-semibold text-fg">
                {modalMode === 'add' ? 'Add New Shelf Rack' : `Edit Shelf: ${currentShelf?.shelf_name}`}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSubmitForm} className="space-y-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Shelf / Rack Name")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="text" required value={formData.shelf_name} onChange={(e: any) => setFormData({ ...formData, shelf_name: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Shelf Code / Tag")}</label>
                  <input type="text" value={formData.shelf_code} onChange={(e: any) => setFormData({ ...formData, shelf_code: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    Holding Capacity (Max Books) <span className="text-primary">*</span>
                  </label>
                  <input type="number" min="1" required value={formData.capacity} onChange={(e: any) => setFormData({ ...formData, capacity: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border font-mono"/>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Floor")}</label>
                  <input type="text" value={formData.floor} onChange={(e: any) => setFormData({ ...formData, floor: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Room / Hall")}</label>
                  <input type="text" value={formData.room} onChange={(e: any) => setFormData({ ...formData, room: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-1">
                    {t("Section")}</label>
                  <input type="text" value={formData.section} onChange={(e: any) => setFormData({ ...formData, section: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Description / Location Notes")}</label>
                <textarea rows={2} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-border"/>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input type="checkbox" id="shelf_page_active" checked={formData.is_active} onChange={(e: any) => setFormData({ ...formData, is_active: e.target.checked })} className="rounded border-border cursor-pointer"/>
                <label htmlFor="shelf_page_active" className="text-xs text-fg-muted cursor-pointer">
                  {t("Rack is active for accessioning and shelving")}</label>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer disabled:opacity-50 min-w-[100px] flex items-center justify-center">
                  {submitting ? (<div className="loader loader-sm loader-white"/>) : modalMode === 'add' ? ('Create Shelf') : ('Save Changes')}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-sm w-full p-4 space-y-3">
            <h4 className="text-sm font-semibold text-fg">
              {t("Delete Shelf Rack?")}</h4>
            <p className="text-xs text-fg-muted text-fg-subtle">
              {t("Are you sure you want to delete")}{' '}<strong>{deleteTarget.shelf_name}</strong>?
              {deleteTarget.total_books_count > 0 && (<span className="block mt-1 text-primary dark:text-primary-light font-medium">
                  {t("Notice")}{":"}{' '}{deleteTarget.total_books_count} books are currently shelved on this rack. Deleting will safely unlink their shelf location.
                </span>)}
            </p>
            <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                {t("Cancel")}</button>
              <button onClick={handleDeleteShelf} disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light transition cursor-pointer disabled:opacity-50">
                {submitting ? 'Deleting...' : 'Confirm Delete'}
              </button>
            </div>
          </div>
        </div>)}
    </div>);
}
