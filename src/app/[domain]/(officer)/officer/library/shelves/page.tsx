'use client';
import React, { useState, useEffect, useCallback, useMemo } from 'react';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerLibraryShelvesPage() {
  const { t } = useTranslation('common');
    const { tenantUrl, getApiEndpoint } = useTenantWebsite();
    const [shelves, setShelves] = useState<any>([]);
    const [metrics, setMetrics] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [feedback, setFeedback] = useState<any>(null);
    const [currentPage, setCurrentPage] = useState<any>(1);
    const [pageSize, setPageSize] = useState<any>(10);
    const [modalOpen, setModalOpen] = useState<any>(false);
    const [modalMode, setModalMode] = useState<any>('add');
    const [currentItem, setCurrentItem] = useState<any>(null);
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
            const url = getApiEndpoint(`officer/library/shelves?search=${encodeURIComponent(searchTerm)}&status=${statusFilter}`);
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setShelves(data.shelves || []);
                if (data.metrics)
                    setMetrics(data.metrics);
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to load shelves.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while fetching library shelves.' });
        }
        finally {
            setLoading(false);
        }
    }, [searchTerm, statusFilter, getApiEndpoint]);
    useEffect(() => {
        loadShelves();
    }, [loadShelves]);
    useEffect(() => {
        setCurrentPage(1);
    }, [searchTerm, statusFilter, pageSize]);
    const filteredShelves = useMemo(() => {
        return shelves.filter((s: any) => {
            const matchSearch = !searchTerm ||
                s.shelf_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.shelf_code?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.room?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.floor?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                s.section?.toLowerCase().includes(searchTerm.toLowerCase());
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
        setCurrentItem(null);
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
    const handleOpenEdit = (s: any) => {
        setModalMode('edit');
        setCurrentItem(s);
        setFormData({
            id: s.id,
            shelf_name: s.shelf_name || '',
            shelf_code: s.shelf_code || '',
            floor: s.floor || '',
            room: s.room || '',
            section: s.section || '',
            capacity: s.capacity || 50,
            description: s.description || '',
            is_active: s.is_active !== false,
        });
        setModalOpen(true);
    };
    const handleSaveShelf = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const method = modalMode === 'add' ? 'POST' : 'PUT';
            const res = await fetch(getApiEndpoint('officer/library/shelves'), {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: modalMode === 'add' ? 'Shelf rack registered successfully.' : 'Shelf rack updated.',
                });
                setModalOpen(false);
                loadShelves();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save shelf rack.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while saving shelf rack.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleOpenRoster = async (shelf: any) => {
        setRosterShelf(shelf);
        setRosterLoading(true);
        try {
            const res = await fetch(getApiEndpoint(`officer/library/shelves?shelf_id=${shelf.id}`));
            const data = await res.json();
            if (data.success) {
                setRosterBooks(data.books || []);
            }
        }
        catch (err: any) {
            console.error('Error fetching shelf roster:', err);
        }
        finally {
            setRosterLoading(false);
        }
    };
    const handleDeleteShelf = async () => {
        if (!deleteTarget)
            return;
        setSubmitting(true);
        try {
            const res = await fetch(getApiEndpoint(`officer/library/shelves?id=${deleteTarget.id}`), { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: 'Shelf rack deleted successfully.' });
                setDeleteTarget(null);
                loadShelves();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to delete shelf rack.' });
            }
        }
        catch {
            setFeedback({ type: 'error', message: 'Network error while deleting shelf rack.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="pb-2 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Link href={tenantUrl('/officer/library')} className="text-xs text-fg-subtle hover:text-fg-muted">
              {"← "}{t("Officer Library")}</Link>
            <span className="text-fg-muted">•</span>
            <span className="text-xs font-semibold text-fg">{t("Book Shelves")}</span>
          </div>
          <h1 className="text-base font-semibold text-fg mt-1">
            {t("Officer Book Shelves & Racks Desk")}</h1>
          <p className="text-xs text-fg-subtle mt-0.5">
            {t("Configure library bookshelf racks, assign floor/room locations, set physical capacities, and inspect books placed on each rack.")}</p>
        </div>
        <button onClick={handleOpenAdd} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer self-start sm:self-auto">
          {"+ "}{t("Add Shelf Rack")}</button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Shelf Racks")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">
              {metrics.total_shelves || shelves.length}
            </span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Storage Units")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Total Capacity")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary dark:text-primary-light font-mono">
              {metrics.total_capacity || 0}
            </span>
            <span className="text-[10px] font-medium text-primary dark:text-primary-light">{t("Total volume slots")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Placed Books")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary-dark dark:text-secondary-light font-mono">
              {metrics.total_books_on_shelves ?? metrics.total_books_placed ?? 0}
            </span>
            <span className="text-[10px] font-medium text-secondary-dark dark:text-secondary-light">{t("Occupied volume slots")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
            {t("Remaining Available Space")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-primary-dark dark:text-primary-light font-mono">
              {metrics.remaining_capacity ?? Math.max(0, (metrics.total_capacity || 0) - (metrics.total_books_on_shelves || 0))}
            </span>
            <span className="text-[10px] font-medium text-primary-dark dark:text-primary-light">{t("Slots open")}</span>
          </div>
        </div>
      </div>

      {feedback && (<div className={`p-2.5 rounded text-xs flex items-center justify-between border ${feedback.type === 'success'
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                : 'bg-primary/10 text-primary-dark border-primary/30 dark:text-primary-light'}`}>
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
              <option value="all">{t("All Shelves")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive Only")}</option>
            </select>

            <button onClick={loadShelves} className="px-2.5 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
              {t("Refresh")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
              <tr>
                <th className="px-3 py-2">{t("Shelf Rack & Code")}</th>
                <th className="px-3 py-2">{t("Location")}</th>
                <th className="px-3 py-2 text-center">{t("Occupancy & Bar")}</th>
                <th className="px-3 py-2 text-center">{t("Titles")}</th>
                <th className="px-3 py-2 text-center">{t("Books / Capacity")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal">
              {loading ? (<tr>
                  <td colSpan={7} className="px-3 py-10 text-center">
                    <div className="flex justify-center items-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : paginatedShelves.length === 0 ? (<tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-xs text-fg-subtle">
                    {t("No shelf racks found. Click \"+ Add Shelf Rack\" to register your first rack.")}</td>
                </tr>) : (paginatedShelves.map((s: any) => {
            const pct = Math.min(100, Math.round(s.occupancy_percentage || 0));
            return (<tr key={s.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                      <td className="px-3 py-2.5">
                        <div className="font-semibold text-fg flex items-center gap-1.5">
                          <span>{s.shelf_name}</span>
                          {s.shelf_code && (<span className="text-[10px] font-mono px-1 py-0.2 rounded bg-surface-muted bg-surface-hover text-fg-muted">
                              {s.shelf_code}
                            </span>)}
                        </div>
                        {s.description && <div className="text-[10px] text-fg-subtle truncate max-w-xs">{s.description}</div>}
                      </td>

                      <td className="px-3 py-2.5">
                        <div className="text-fg">
                          {s.room ? `Room ${s.room}` : ''} {s.floor ? `• ${s.floor}` : ''}
                        </div>
                        <div className="text-[10px] text-fg-subtle">{s.section ? `Section: ${s.section}` : 'General Section'}</div>
                      </td>

                      <td className="px-3 py-2.5 w-40">
                        <div className="flex items-center justify-between text-[10px] font-mono mb-1">
                          <span>{pct}{"% "}{t("Full")}</span>
                          <span className="text-fg-subtle">{s.remaining_capacity} {t("free")}</span>
                        </div>
                        <div className="w-full bg-surface-muted bg-surface-hover rounded-full h-1.5 overflow-hidden">
                          <div className={`h-1.5 rounded-full transition-all duration-300 ${pct >= 90 ? 'bg-primary' : pct >= 70 ? 'bg-primary' : 'bg-secondary'}`} style={{ width: `${pct}%` }}/>
                        </div>
                      </td>

                      <td className="px-3 py-2.5 text-center font-mono font-medium text-fg">
                        {s.titles_count || 0}
                      </td>

                      <td className="px-3 py-2.5 text-center font-mono">
                        <span className="font-semibold text-fg">{s.total_books_count || 0}</span>
                        <span className="text-fg-subtle mx-1">/</span>
                        <span className="text-fg-muted text-fg-subtle">{s.capacity}</span>
                      </td>

                      <td className="px-3 py-2.5">
                        <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${s.is_active
                    ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                    : 'bg-bg-subtle text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                          {s.is_active ? 'Active' : 'Archived'}
                        </span>
                      </td>

                      <td className="px-3 py-2.5 text-right space-x-1 whitespace-nowrap">
                        <button onClick={() => handleOpenRoster(s)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                          {t("View Books")}</button>
                        <button onClick={() => handleOpenEdit(s)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                          {t("Edit")}</button>
                        <button onClick={() => setDeleteTarget(s)} className="px-2 py-0.5 rounded text-[10px] font-medium border border-primary/30 dark:border-primary/30 text-primary dark:text-primary-light hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer">
                          {t("Delete")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-2 pt-2 border-t border-border text-xs text-fg-subtle">
          <div>
            {t("Showing")}{' '}{totalItems === 0 ? 0 : (currentPage - 1) * pageSize + 1} {t("to")}{' '}
            {Math.min(currentPage * pageSize, totalItems)} {t("of")}{' '}{totalItems} {t("shelf racks")}</div>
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
                {modalMode === 'add' ? 'Add New Shelf Rack' : 'Edit Shelf Rack'}
              </h3>
              <button onClick={() => setModalOpen(false)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveShelf} className="space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-0.5">
                    {t("Shelf Name")}{' '}<span className="text-primary">*</span>
                  </label>
                  <input type="text" required value={formData.shelf_name} onChange={(e: any) => setFormData({ ...formData, shelf_name: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-0.5">
                    {t("Shelf Code / Tag")}</label>
                  <input type="text" value={formData.shelf_code} onChange={(e: any) => setFormData({ ...formData, shelf_code: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden font-mono"/>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-0.5">{t("Floor")}</label>
                  <input type="text" value={formData.floor} onChange={(e: any) => setFormData({ ...formData, floor: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-0.5">{t("Room")}</label>
                  <input type="text" value={formData.room} onChange={(e: any) => setFormData({ ...formData, room: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted mb-0.5">{t("Section")}</label>
                  <input type="text" value={formData.section} onChange={(e: any) => setFormData({ ...formData, section: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden"/>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-0.5">
                  {t("Physical Book Capacity")}{' '}<span className="text-primary">*</span>
                </label>
                <input type="number" min="1" required value={formData.capacity} onChange={(e: any) => setFormData({ ...formData, capacity: Number(e.target.value) })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden font-mono"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-0.5">{t("Description")}</label>
                <textarea rows={2} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden"/>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-border">
                <button type="button" onClick={() => setModalOpen(false)} className="px-3 py-1.5 rounded text-xs font-medium border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-3.5 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light text-fg hover:bg-surface transition cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Save Shelf'}
                </button>
              </div>
            </form>
          </div>
        </div>)}

      {rosterShelf && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-lg w-full p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-border pb-2">
              <div>
                <h3 className="text-sm font-semibold text-fg">
                  {t("Books on Rack")}{":"}{' '}{rosterShelf.shelf_name}
                </h3>
                <p className="text-[10px] text-fg-subtle">
                  {t("Capacity")}{":"}{' '}{rosterShelf.capacity} {"• "}{t("Placed")}{":"}{' '}{rosterShelf.total_books_count || 0} {t("books")}</p>
              </div>
              <button onClick={() => setRosterShelf(null)} className="text-fg-subtle hover:text-fg-muted hover:text-fg text-sm font-bold cursor-pointer">
                ✕
              </button>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-border">
              {rosterLoading ? (<div className="py-12 flex justify-center items-center">
                  <div className="loader loader-sm"/>
                </div>) : rosterBooks.length === 0 ? (<div className="py-8 text-center text-xs text-fg-subtle">
                  {t("No books are currently assigned to this shelf rack.")}</div>) : (rosterBooks.map((bk: any) => (<div key={bk.id} className="py-2 flex items-center justify-between text-xs">
                    <div>
                      <div className="font-semibold text-fg">{bk.title}</div>
                      <div className="text-[10px] text-fg-subtle font-mono">
                        {bk.isbn ? `ISBN: ${bk.isbn}` : ''} {bk.call_number ? `• Call: ${bk.call_number}` : ''}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px]">
                      <span className="text-secondary dark:text-secondary-light font-semibold">{bk.available_copies}</span>
                      <span className="text-fg-subtle"> / {bk.total_copies}</span>
                    </div>
                  </div>)))}
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <button onClick={() => setRosterShelf(null)} className="px-3 py-1.5 rounded text-xs font-medium bg-primary text-light text-fg cursor-pointer">
                {t("Close")}</button>
            </div>
          </div>
        </div>)}

      {deleteTarget && (<div className="fixed inset-0 z-50 flex items-center justify-center bg-dark/60 backdrop-blur-xs p-4">
          <div className="bg-surface border border-border rounded max-w-sm w-full p-4 space-y-3">
            <h4 className="text-sm font-semibold text-fg">
              {t("Delete Shelf Rack?")}</h4>
            <p className="text-xs text-fg-muted text-fg-subtle">
              {t("Are you sure you want to delete shelf rack")}{' '}<strong>{deleteTarget.shelf_name}</strong>{t("? Any books currently assigned to this rack will have their shelf assignment unlinked.")}</p>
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
