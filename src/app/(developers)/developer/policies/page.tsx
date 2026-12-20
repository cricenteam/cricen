'use client';
import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function getModulePermissions(user: any, moduleKey: any) {
    if (!user)
        return { canView: false, canCreate: false, canEdit: false, canDelete: false, canManage: false };
    const isOwner = Number(user.id) === 1 || String(user.email || '').toLowerCase() === 'tanvir004006@gmail.com';
    if (isOwner)
        return { canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    const keys = Array.isArray(moduleKey) ? moduleKey : [moduleKey];
    for (const k of keys) {
        const p = user.permissionsMap?.[k];
        if (p) {
            return {
                canView: Boolean(p.can_view),
                canCreate: Boolean(p.can_create),
                canEdit: Boolean(p.can_edit),
                canDelete: Boolean(p.can_delete),
                canManage: Boolean(p.can_create && p.can_edit && p.can_delete),
            };
        }
    }
    const perms = (user.permissions || []).map((x: any) => String(x).toLowerCase().trim());
    const found = keys.some((k: any) => perms.includes(k.toLowerCase()));
    if (found) {
        return { canView: true, canCreate: true, canEdit: true, canDelete: true, canManage: true };
    }
    return { canView: false, canCreate: false, canEdit: false, canDelete: false, canManage: false };
}
export default function DeveloperPoliciesPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const [policies, setPolicies] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [isEditorOpen, setIsEditorOpen] = useState<any>(false);
    const [editingPolicy, setEditingPolicy] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        title: '',
        description: '',
        is_published: true,
    });
    const [submitting, setSubmitting] = useState<any>(false);
    const [deletingId, setDeletingId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>({ type: '', message: '' });
    const editorRef = useRef<any>(null);
    const { canView, canCreate, canEdit, canDelete } = getModulePermissions(user, ['policies', 'policy']);
    const fetchPolicies = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/developer/policies');
            const data = await res.json();
            if (data.success) {
                setPolicies(data.records || []);
            }
        }
        catch (err: any) {
            console.error('Failed to fetch policies:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        fetch('/api/developer/policies')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!active)
                return;
            if (data.success) {
                setPolicies(data.records || []);
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            console.error('Failed to fetch policies:', err);
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, []);
    const openCreateInPage = () => {
        if (!canCreate) {
            console.warn('Access denied: Create permission required for policies.');
            return;
        }
        setEditingPolicy(null);
        setFormData({
            title: '',
            description: '',
            is_published: true,
        });
        setFeedback({ type: '', message: '' });
        setIsEditorOpen(true);
        setTimeout(() => {
            editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    };
    const openEditInPage = (policy: any) => {
        if (!canEdit) {
            console.warn('Access denied: Edit permission required for policies.');
            return;
        }
        setEditingPolicy(policy);
        setFormData({
            title: policy.title || '',
            description: policy.description || '',
            is_published: policy.is_published !== false,
        });
        setFeedback({ type: '', message: '' });
        setIsEditorOpen(true);
        setTimeout(() => {
            editorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 50);
    };
    const closeEditor = () => {
        setIsEditorOpen(false);
        setEditingPolicy(null);
        setFormData({
            title: '',
            description: '',
            is_published: true,
        });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (editingPolicy && !canEdit) {
            setFeedback({ type: 'error', message: 'Access denied: Edit permission required.' });
            return;
        }
        if (!editingPolicy && !canCreate) {
            setFeedback({ type: 'error', message: 'Access denied: Create permission required.' });
            return;
        }
        if (!formData.title.trim() || !formData.description.trim()) {
            setFeedback({ type: 'error', message: 'Please provide both title and policy content.' });
            return;
        }
        setSubmitting(true);
        setFeedback({ type: '', message: '' });
        try {
            const method = editingPolicy ? 'PUT' : 'POST';
            const payload: any = {
                title: formData.title.trim(),
                description: formData.description.trim(),
                is_published: Boolean(formData.is_published),
                id: editingPolicy?.id,
            };
            const res = await fetch('/api/developer/policies', {
                method,
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({
                    type: 'success',
                    message: editingPolicy ? 'Policy document updated successfully.' : 'Policy document created successfully.',
                });
                closeEditor();
                fetchPolicies();
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to save policy document.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Network error occurred.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleToggleStatus = async (policy: any) => {
        if (!canEdit) {
            console.warn('Access denied: Edit permission required.');
            return;
        }
        const nextState = !policy.is_published;
        try {
            const res = await fetch('/api/developer/policies', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: policy.id, is_published: nextState }),
            });
            const data = await res.json();
            if (data.success) {
                setPolicies((prev: any) => prev.map((p: any) => (p.id === policy.id ? { ...p, is_published: nextState, is_active: nextState } : p)));
                setFeedback({
                    type: 'success',
                    message: `"${policy.title}" marked as ${nextState ? 'Published' : 'Draft'}.`,
                });
            }
            else {
                setFeedback({ type: 'error', message: data.error || 'Failed to change status.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', message: err.message || 'Network error.' });
        }
    };
    const handleDelete = async (id: any, title: any) => {
        if (!canDelete) {
            console.warn('Access denied: Delete permission required for policies.');
            return;
        }
        
        setDeletingId(id);
        try {
            const res = await fetch(`/api/developer/policies?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: `Policy "${title}" deleted successfully.` });
                if (editingPolicy?.id === id) {
                    closeEditor();
                }
                fetchPolicies();
            }
            else {
                console.warn(data.error || 'Failed to delete policy.');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Network error occurred.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filtered = useMemo(() => {
        return policies.filter((p: any) => {
            const q = searchTerm.trim().toLowerCase();
            const matchesSearch = !q ||
                p.title?.toLowerCase().includes(q) ||
                p.description?.toLowerCase().includes(q);
            const matchesStatus = statusFilter === 'ALL' ||
                (statusFilter === 'PUBLISHED' && p.is_published !== false) ||
                (statusFilter === 'DRAFT' && p.is_published === false);
            return matchesSearch && matchesStatus;
        });
    }, [policies, searchTerm, statusFilter]);
    const totalCount = policies.length;
    const publishedCount = policies.filter((p: any) => p.is_published !== false).length;
    const draftCount = totalCount - publishedCount;
    return (<div className="w-full space-y-4">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Company Policies & Compliance")}</h1>
            <span className="magic-pill text-[9px]">
              {t("Governance")}</span>
            {!canCreate && !canEdit && !canDelete && (<span className="magic-pill magic-pill-primary text-[9px]">
                {t("Read-Only")}</span>)}
          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Manage public legal standards, terms of service, privacy disclosures, and compliance guidelines.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchPolicies} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
            {t("Refresh")}</button>

          {canCreate && (<button type="button" onClick={() => {
                if (isEditorOpen && !editingPolicy) {
                    closeEditor();
                }
                else {
                    openCreateInPage();
                }
            }} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
              {isEditorOpen && !editingPolicy ? 'Close Form' : 'New Policy'}
            </button>)}
        </div>
      </div>

      {!canCreate && !canEdit && !canDelete && (<div className="bg-primary-soft border border-primary-border text-primary rounded-xl p-3 text-xs font-medium">
          {t("You are currently viewing policies in read-only mode.")}</div>)}

      {feedback.message && (<div className={`p-3 rounded-xl flex items-center justify-between text-xs font-medium ${feedback.type === 'error'
                ? 'bg-primary-soft text-primary border border-primary-border'
                : 'bg-secondary-soft text-secondary border border-secondary-border'}`}>
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback({ type: '', message: '' })} className="text-fg-muted hover:text-fg font-medium cursor-pointer">
            ✕
          </button>
        </div>)}

      {isEditorOpen && (<div ref={editorRef} className="magic-card p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2.5">
            <h2 className="text-sm font-semibold tracking-tight text-fg">
              {editingPolicy ? `Edit Policy: "${editingPolicy.title}"` : 'Create New Policy Document'}
            </h2>
            <button type="button" onClick={closeEditor} className="text-fg-subtle hover:text-fg text-sm cursor-pointer">
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-fg mb-1.5">
                {t("Policy Document Title")}{' '}<span className="text-primary">*</span>
              </label>
              <input type="text" required value={formData.title} onChange={(e: any) => setFormData({ ...formData, title: e.target.value })} className="input-style px-3 py-1.5 text-xs"/>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-fg">
                  {t("Policy Content / Text")}{' '}<span className="text-primary">*</span>
                </label>
                <span className="text-[10px] text-fg-subtle font-mono tabular-nums">
                  {formData.description?.length || 0} {t("characters")}</span>
              </div>
              <textarea rows={7} required value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="input-style p-3 text-xs leading-relaxed font-sans"/>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2.5 border-t border-border">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={formData.is_published} onChange={(e: any) => setFormData({ ...formData, is_published: e.target.checked })} className="rounded border-border text-primary focus:ring-primary w-4 h-4 cursor-pointer"/>
                <span className="text-xs text-fg font-normal">
                  {t("Publish publicly on platform website")}</span>
              </label>

              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={closeEditor} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
                  {submitting ? 'Saving...' : editingPolicy ? 'Update Policy' : 'Create Policy'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <label className="block text-[11px] font-semibold text-fg-muted mb-1">
              {t("Search Policies")}</label>
            <div className="relative">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
              {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg text-xs cursor-pointer">
                  ✕
                </button>)}
            </div>
          </div>

          <div className="flex items-center gap-1 bg-surface-muted border border-border p-1 rounded-lg self-end">
            {[
            { key: 'ALL', label: `All (${totalCount})` },
            { key: 'PUBLISHED', label: `Published (${publishedCount})` },
            { key: 'DRAFT', label: `Drafts (${draftCount})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setStatusFilter(tab.key)} className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer tabular-nums ${statusFilter === tab.key
                ? 'bg-surface text-fg font-medium border border-border'
                : 'text-fg-muted hover:text-fg'}`}>
                {tab.label}
              </button>))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-border text-fg-subtle text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2">{t("Policy Title & Description")}</th>
                <th className="pb-2 text-center w-24">{t("Status")}</th>
                <th className="pb-2 text-center w-24 hidden sm:table-cell">{t("Updated")}</th>
                <th className="pb-2 text-right w-28">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border font-normal text-fg-muted">
              {loading ? (<tr>
                  <td colSpan={5} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading policies..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={5} className="py-8 text-center text-fg-subtle">
                    {t("No policy documents found.")}</td>
                </tr>) : (filtered.map((policy: any) => {
            const isCurrentlyEditing = editingPolicy?.id === policy.id && isEditorOpen;
            const formattedDate = policy.updated_at || policy.created_at
                ? new Date(policy.updated_at || policy.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={policy.id} className={`hover:bg-surface-hover transition-colors ${isCurrentlyEditing ? 'bg-primary-soft/50 font-medium' : ''}`}>
                      <td className="py-2.5 font-mono text-[11px] text-fg-subtle tabular-nums">
                        #{policy.id}
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            {canEdit ? (<button type="button" onClick={() => openEditInPage(policy)} className="text-xs font-semibold text-fg hover:underline text-left cursor-pointer">
                                {policy.title}
                              </button>) : (<span className="text-xs font-semibold text-fg">
                                {policy.title}
                              </span>)}
                            {isCurrentlyEditing && (<span className="magic-pill magic-pill-primary text-[9px]">
                                {t("Editing")}</span>)}
                          </div>
                          {policy.description && (<p className="text-[11px] text-fg-muted line-clamp-1 max-w-md">
                              {policy.description}
                            </p>)}
                        </div>
                      </td>

                      <td className="py-2.5 text-center">
                        <button type="button" onClick={() => canEdit && handleToggleStatus(policy)} disabled={!canEdit} className={`magic-pill text-[9px] transition-colors ${canEdit ? 'cursor-pointer' : 'cursor-default'} ${policy.is_published !== false
                    ? 'magic-pill-secondary'
                    : ''}`}>
                          {policy.is_published !== false ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      <td className="py-2.5 text-center text-xs text-fg-muted hidden sm:table-cell font-mono tabular-nums">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {policy.slug && (<Link href={`/policies?slug=${policy.slug}`} target="_blank" rel="noreferrer" className="magic-btn-secondary px-2 py-1 text-xs">
                              {t("View")}</Link>)}

                          {canEdit && (<button type="button" onClick={() => openEditInPage(policy)} className="magic-btn-secondary px-2 py-1 text-xs cursor-pointer">
                              {t("Edit")}</button>)}
                          {canDelete && (confirmInlineDeleteKey === ("handleDelete:" + String(policy.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(policy.id, policy.title); setConfirmInlineDeleteKey(null); }} className="magic-btn-primary px-2 py-0.5 text-[11px] cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="magic-btn-secondary px-2 py-0.5 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(policy.id))} className="px-2 py-1 rounded-md border border-primary-border bg-primary-soft text-primary hover:bg-primary hover:text-light text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
                              {t("Delete")}</button>))}
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>
    </div>);
}
