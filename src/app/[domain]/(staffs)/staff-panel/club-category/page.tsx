'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import { FiEdit2, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function ClubCategoryPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [categories, setCategories] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [isFormOpen, setIsFormOpen] = useState<any>(false);
    const [editingCategory, setEditingCategory] = useState<any>(null);
    const [formName, setFormName] = useState<any>('');
    const [formDescription, setFormDescription] = useState<any>('');
    const [formIsActive, setFormIsActive] = useState<any>(true);
    const [submitting, setSubmitting] = useState<any>(false);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [toastMessage, setToastMessage] = useState<any>(null);
    const [toastError, setToastError] = useState<any>(null);
    const showToast = (msg: any, isError: any = false) => {
        if (isError) {
            setToastError(msg);
            setTimeout(() => setToastError(null), 4000);
        }
        else {
            setToastMessage(msg);
            setTimeout(() => setToastMessage(null), 4000);
        }
    };
    const fetchCategories = async () => {
        setLoading(true);
        try {
            let url = `/api/${domain}/staff-panel/clubs/category?`;
            if (selectedStatus !== 'all')
                url += `status=${selectedStatus}&`;
            if (searchTerm.trim())
                url += `search=${encodeURIComponent(searchTerm.trim())}&`;
            const res = await fetch(url);
            const data = await res.json();
            if (data.success) {
                setCategories(data.categories || []);
            }
            else {
                showToast(data.error || 'Failed to load categories', true);
            }
        }
        catch (err: any) {
            console.error('Fetch categories error:', err);
            showToast('Network error while loading club categories', true);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchCategories();
    }, [domain, selectedStatus]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchCategories();
    };
    const openCreateForm = () => {
        setEditingCategory(null);
        setFormName('');
        setFormDescription('');
        setFormIsActive(true);
        setIsFormOpen(true);
    };
    const openEditForm = (cat: any) => {
        setEditingCategory(cat);
        setFormName(cat.name || '');
        setFormDescription(cat.description || '');
        setFormIsActive(cat.is_active);
        setIsFormOpen(true);
    };
    const closeForm = () => {
        setIsFormOpen(false);
        setEditingCategory(null);
        setFormName('');
        setFormDescription('');
    };
    const handleSaveCategory = async (e: any) => {
        e.preventDefault();
        if (!formName.trim()) {
            showToast('Category name is required.', true);
            return;
        }
        setSubmitting(true);
        try {
            const payload: any = {
                name: formName.trim(),
                description: formDescription.trim(),
                is_active: formIsActive,
            };
            if (editingCategory) {
                payload.id = editingCategory.id;
            }
            const method = editingCategory ? 'PUT' : 'POST';
            const res = await fetch(`/api/${domain}/staff-panel/clubs/category`, {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                showToast(editingCategory ? 'Category updated successfully.' : 'Category created successfully.');
                closeForm();
                fetchCategories();
            }
            else {
                showToast(data.error || 'Operation failed', true);
            }
        }
        catch (err: any) {
            console.error('Save category error:', err);
            showToast('Network error while saving category.', true);
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDeleteCategory = async (id: any) => {
        setDeletingId(id);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/clubs/category?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                showToast('Category deleted successfully.');
                setConfirmDeleteId(null);
                fetchCategories();
            }
            else {
                showToast(data.error || 'Failed to delete category', true);
            }
        }
        catch (err: any) {
            console.error('Delete error:', err);
            showToast('Network error while deleting category', true);
        }
        finally {
            setDeletingId(null);
        }
    };
    const totalRecords = categories.length;
    const activeRecords = categories.filter((c: any) => c.is_active).length;
    const totalClubsBound = categories.reduce((acc: any, c: any) => acc + (parseInt(c.clubs_count, 10) || 0), 0);
    return (<div className="w-full space-y-4">
      {toastMessage && (<div className="p-3 rounded text-xs bg-secondary/10 dark:bg-secondary/15 border border-secondary/30 dark:border-secondary/30 text-secondary-dark dark:text-secondary-light flex items-center justify-between">
          <span>{toastMessage}</span>
          <span className="text-[10px] font-mono uppercase">{t("OK")}</span>
        </div>)}
      {toastError && (<div className="p-3 rounded text-xs bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 text-primary-dark dark:text-primary-light flex items-center justify-between">
          <span>{toastError}</span>
          <span className="text-[10px] font-mono uppercase">{t("ERROR")}</span>
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Total Categories")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">{totalRecords}</span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Classifications")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Active Status")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-secondary dark:text-secondary-light font-mono">{activeRecords}</span>
            <span className="text-[10px] font-medium text-secondary">{t("Available")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Associated Clubs")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">{totalClubsBound}</span>
            <span className="text-[10px] font-medium text-primary">{t("Enrolled")}</span>
          </div>
        </div>

        <div className="bg-surface border border-border rounded p-3.5">
          <p className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">{t("System Cycle")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold text-fg font-mono">2026-T1</span>
            <span className="text-[10px] font-medium text-fg-subtle">{t("Live Workspace")}</span>
          </div>
        </div>
      </div>

      {isFormOpen && (<div className="bg-surface border border-primary/30 rounded p-4 space-y-3">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <h3 className="text-xs font-semibold text-fg">
              {editingCategory ? `Edit Category: ${editingCategory.name}` : 'Create New Category'}
            </h3>
            <button onClick={closeForm} className="text-xs text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer">
              {t("Cancel")}</button>
          </div>

          <form onSubmit={handleSaveCategory} className="space-y-3">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Category Name")}{" *"}</label>
                <input type="text" required value={formName} onChange={(e: any) => setFormName(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>

              <div>
                <label className="block text-[11px] font-medium text-fg-muted mb-1">
                  {t("Description")}</label>
                <input type="text" value={formDescription} onChange={(e: any) => setFormDescription(e.target.value)} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-bg-subtle bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2">
                <input type="checkbox" id="categoryIsActive" checked={formIsActive} onChange={(e: any) => setFormIsActive(e.target.checked)} className="rounded border-border text-primary focus:ring-primary cursor-pointer"/>
                <label htmlFor="categoryIsActive" className="text-xs text-fg-muted cursor-pointer">
                  {t("Category is Active and available for clubs")}</label>
              </div>

              <div className="flex items-center gap-2">
                <button type="button" onClick={closeForm} className="px-3 py-1.5 rounded border border-border text-xs font-medium text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-light text-xs font-medium cursor-pointer transition disabled:opacity-50">
                  {submitting ? 'Saving...' : editingCategory ? 'Update Category' : 'Save Category'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="bg-surface border border-border rounded p-4 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-border">
          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2 flex-1 max-w-md">
            <input type="text" placeholder={t("Search club category or slug...")} value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs px-3 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-border transition"/>
            <button type="submit" className="px-3 py-1.5 rounded text-xs font-medium border border-border hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted text-fg cursor-pointer">
              {t("Filter")}</button>
          </form>

          <div className="flex items-center gap-2">
            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded border border-border bg-surface bg-surface-hover text-fg-muted text-fg focus:outline-hidden cursor-pointer">
              <option value="all">{t("All Status")}</option>
              <option value="active">{t("Active Only")}</option>
              <option value="inactive">{t("Inactive Only")}</option>
            </select>

            <button onClick={openCreateForm} className="px-3 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light cursor-pointer transition">
              {"+ "}{t("Add Category")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-border rounded">
          <table className="w-full text-left text-xs text-fg-muted divide-y divide-border">
            <thead className="bg-bg-subtle bg-surface-hover text-[10px] uppercase font-semibold text-fg-subtle">
              <tr>
                <th className="px-3 py-2">{t("Category Name")}</th>
                <th className="px-3 py-2">{t("Description")}</th>
                <th className="px-3 py-2 text-center">{t("Clubs Enrolled")}</th>
                <th className="px-3 py-2">{t("Status")}</th>
                <th className="px-3 py-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal">
              {loading ? (<tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-fg-subtle">
                    {t("Loading club categories...")}</td>
                </tr>) : categories.length === 0 ? (<tr>
                  <td colSpan={5} className="px-3 py-8 text-center text-fg-subtle">
                    {t("No club categories registered yet. Click \"+ Add Category\" to create one.")}</td>
                </tr>) : (categories.map((cat: any) => (<tr key={cat.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                    <td className="px-3 py-2 font-medium text-fg">{cat.name}</td>
                    <td className="px-3 py-2 text-fg-muted text-fg-subtle max-w-sm truncate">{cat.description || '—'}</td>
                    <td className="px-3 py-2 text-center font-mono font-medium text-fg">
                      {cat.clubs_count || 0}
                    </td>
                    <td className="px-3 py-2">
                      <span className={`inline-flex items-center px-1.5 py-0.5 rounded text-[9px] font-medium border ${cat.is_active
                ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:bg-secondary/15 dark:text-secondary-light dark:border-secondary/30'
                : 'bg-surface-muted text-fg-muted border-border bg-surface-hover text-fg-subtle'}`}>
                        {cat.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right space-x-1 whitespace-nowrap">
                      {confirmDeleteId === cat.id ? (<div className="inline-flex items-center gap-1.5 bg-primary/10 dark:bg-primary/15 border border-primary/30 dark:border-primary/30 p-1 rounded">
                          <span className="text-[10px] text-primary-dark dark:text-primary-light">{t("Confirm?")}</span>
                          <button onClick={() => handleDeleteCategory(cat.id)} disabled={deletingId === cat.id} className="px-1.5 py-0.5 bg-primary text-light text-[10px] rounded cursor-pointer">
                            {t("Yes")}</button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 border border-border text-fg-muted text-[10px] rounded cursor-pointer">
                            {t("No")}</button>
                        </div>) : (<>
                          <button onClick={() => openEditForm(cat)} className="p-1 rounded text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer inline-flex items-center" title={t("Edit Category")}>
                            <FiEdit2 className="text-xs"/>
                          </button>
                          <button onClick={() => setConfirmDeleteId(cat.id)} className="p-1 rounded text-primary hover:bg-primary/10 dark:hover:bg-primary/15 cursor-pointer inline-flex items-center" title={t("Delete Category")}>
                            <FiTrash2 className="text-xs"/>
                          </button>
                        </>)}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
