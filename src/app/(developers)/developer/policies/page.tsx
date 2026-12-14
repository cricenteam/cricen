'use client';
import { useState, useEffect, useContext, useMemo, useRef } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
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
            const res = await fetch('/api/marketing/developer/policies');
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
        fetch('/api/marketing/developer/policies')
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
            const res = await fetch('/api/marketing/developer/policies', {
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
            const res = await fetch('/api/marketing/developer/policies', {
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
            const res = await fetch(`/api/marketing/developer/policies?id=${id}`, {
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              Company Policies &amp; Compliance
            </h1>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
              Governance
            </span>
            {!canCreate && !canEdit && !canDelete && (<span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-secondary/10 text-secondary border-secondary/25">
                Read-Only
              </span>)}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            Manage public legal standards, terms of service, privacy disclosures, and compliance guidelines.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchPolicies} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors cursor-pointer">
            Refresh
          </button>

          {canCreate && (<button type="button" onClick={() => {
                if (isEditorOpen && !editingPolicy) {
                    closeEditor();
                }
                else {
                    openCreateInPage();
                }
            }} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors cursor-pointer">
              {isEditorOpen && !editingPolicy ? 'Close Form' : 'New Policy'}
            </button>)}
        </div>
      </div>

      {!canCreate && !canEdit && !canDelete && (<div className="bg-secondary/10 border border-secondary/25 text-secondary rounded p-3 text-xs">
          You are currently viewing policies in read-only mode.
        </div>)}

      {feedback.message && (<div className={`p-3 rounded flex items-center justify-between text-xs font-normal ${feedback.type === 'error'
                ? 'bg-secondary/10 text-secondary border border-secondary/25'
                : 'bg-primary/10 text-primary border border-primary/25'}`}>
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback({ type: '', message: '' })} className="text-slate-500 hover:text-slate-800 font-medium cursor-pointer">
            ✕
          </button>
        </div>)}

      {isEditorOpen && (<div ref={editorRef} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {editingPolicy ? `Edit Policy: "${editingPolicy.title}"` : 'Create New Policy Document'}
            </h2>
            <button type="button" onClick={closeEditor} className="text-slate-400 hover:text-slate-600 text-sm cursor-pointer">
              ✕
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Policy Document Title <span className="text-secondary">*</span>
              </label>
              <input type="text" required value={formData.title} onChange={(e: any) => setFormData({ ...formData, title: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Policy Content / Text <span className="text-secondary">*</span>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {formData.description?.length || 0} characters
                </span>
              </div>
              <textarea rows={7} required value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded p-3 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800 leading-relaxed font-sans"/>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input type="checkbox" checked={formData.is_published} onChange={(e: any) => setFormData({ ...formData, is_published: e.target.checked })} className="rounded border-slate-300 dark:border-slate-700 text-slate-900 focus:ring-slate-900 w-4 h-4 cursor-pointer"/>
                <span className="text-xs text-slate-700 dark:text-slate-300 font-normal">
                  Publish publicly on platform website
                </span>
              </label>

              <div className="flex items-center justify-end gap-2">
                <button type="button" onClick={closeEditor} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50 cursor-pointer">
                  {submitting ? 'Saving...' : editingPolicy ? 'Update Policy' : 'Create Policy'}
                </button>
              </div>
            </div>
          </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Search Policies
            </label>
            <div className="relative">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer">
                  ✕
                </button>)}
            </div>
          </div>

          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded self-end">
            {[
            { key: 'ALL', label: `All (${totalCount})` },
            { key: 'PUBLISHED', label: `Published (${publishedCount})` },
            { key: 'DRAFT', label: `Drafts (${draftCount})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setStatusFilter(tab.key)} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${statusFilter === tab.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
                {tab.label}
              </button>))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2">Policy Title &amp; Description</th>
                <th className="pb-2 text-center w-24">Status</th>
                <th className="pb-2 text-center w-24 hidden sm:table-cell">Updated</th>
                <th className="pb-2 text-right w-28">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={5} className="py-8 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading policies..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={5} className="py-8 text-center text-slate-400">
                    No policy documents found.
                  </td>
                </tr>) : (filtered.map((policy: any) => {
            const isCurrentlyEditing = editingPolicy?.id === policy.id && isEditorOpen;
            const formattedDate = policy.updated_at || policy.created_at
                ? new Date(policy.updated_at || policy.created_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={policy.id} className={`hover:bg-slate-50 transition-colors ${isCurrentlyEditing ? 'bg-slate-50 dark:bg-slate-950 font-medium' : ''}`}>
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">
                        #{policy.id}
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-2">
                            {canEdit ? (<button type="button" onClick={() => openEditInPage(policy)} className="text-xs font-semibold text-slate-900 dark:text-white hover:underline text-left cursor-pointer">
                                {policy.title}
                              </button>) : (<span className="text-xs font-semibold text-slate-900 dark:text-white">
                                {policy.title}
                              </span>)}
                            {isCurrentlyEditing && (<span className="text-[9px] font-medium px-1.5 py-0.2 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
                                Editing
                              </span>)}
                          </div>
                          {policy.description && (<p className="text-[11px] text-slate-500 line-clamp-1 max-w-md">
                              {policy.description}
                            </p>)}
                        </div>
                      </td>

                      <td className="py-2.5 text-center">
                        <button type="button" onClick={() => canEdit && handleToggleStatus(policy)} disabled={!canEdit} className={`text-[9px] font-medium px-1.5 py-0.5 rounded border transition-colors ${canEdit ? 'cursor-pointer' : 'cursor-default'} ${policy.is_published !== false
                    ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/10'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 border-slate-200 hover:bg-slate-200'}`}>
                          {policy.is_published !== false ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      <td className="py-2.5 text-center text-xs text-slate-500 hidden sm:table-cell font-mono">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {policy.slug && (<Link href={`/policies?slug=${policy.slug}`} target="_blank" rel="noreferrer" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium">
                              View
                            </Link>)}

                          {canEdit && (<button type="button" onClick={() => openEditInPage(policy)} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium cursor-pointer">
                              Edit
                            </button>)}
                          {canDelete && (confirmInlineDeleteKey === ("handleDelete:" + String(policy.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(policy.id, policy.title); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">Confirm</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 text-[11px] cursor-pointer">Cancel</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(policy.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium cursor-pointer disabled:opacity-50">
                              Delete
                            </button>))}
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
