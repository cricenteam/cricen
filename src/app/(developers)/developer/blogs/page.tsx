'use client';
import { useState, useEffect, useContext } from 'react';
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
export default function AdminBlogsPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const { canView, canCreate, canEdit, canDelete } = getModulePermissions(user, ['blogs', 'blog']);
    const [blogs, setBlogs] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [filterTab, setFilterTab] = useState<any>('ALL');
    const [selectedCategory, setSelectedCategory] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [togglingId, setTogglingId] = useState<any>(null);
    const [actionError, setActionError] = useState<any>('');
    const fetchBlogs = async () => {
        try {
            setLoading(true);
            setActionError('');
            const res = await fetch('/api/marketing/developer/blogs');
            const data = await res.json();
            if (data.success) {
                setBlogs(data.records || []);
            }
            else {
                setActionError(data.error || 'Failed to fetch blogs');
            }
        }
        catch (e: any) {
            console.error(e);
            setActionError(e.message || 'Error fetching blogs');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchBlogs();
    }, []);
    const handleDelete = async (id: any, title: any) => {
        if (!canDelete) {
            setActionError('Access denied: Delete permission required for blogs.');
            return;
        }
        
        setDeletingId(id);
        setActionError('');
        try {
            const res = await fetch(`/api/marketing/developer/blogs?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setBlogs((prev: any) => prev.filter((b: any) => b.id !== id));
            }
            else {
                setActionError(data.error || 'Failed to delete article');
            }
        }
        catch (err: any) {
            setActionError(err.message || 'Error deleting article');
        }
        finally {
            setDeletingId(null);
        }
    };
    const handleTogglePublish = async (blog: any) => {
        if (!canEdit) {
            setActionError('Access denied: Edit permission required for blogs.');
            return;
        }
        setTogglingId(blog.id);
        setActionError('');
        try {
            const newStatus = !blog.is_published;
            const res = await fetch('/api/marketing/developer/blogs', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: blog.id,
                    is_published: newStatus,
                }),
            });
            const data = await res.json();
            if (data.success && data.record) {
                setBlogs((prev: any) => prev.map((b: any) => (b.id === blog.id ? data.record : b)));
            }
            else {
                setActionError(data.error || 'Failed to update publication status');
            }
        }
        catch (err: any) {
            setActionError(err.message || 'Error updating status');
        }
        finally {
            setTogglingId(null);
        }
    };
    const categories = Array.from(new Set(blogs.map((b: any) => b.category).filter(Boolean)));
    const filtered = blogs.filter((blog: any) => {
        if (filterTab === 'PUBLISHED' && !blog.is_published)
            return false;
        if (filterTab === 'DRAFTS' && blog.is_published)
            return false;
        if (selectedCategory !== 'ALL' && blog.category !== selectedCategory)
            return false;
        if (!searchTerm.trim())
            return true;
        const term = searchTerm.toLowerCase();
        const titleMatch = (blog.title || '').toLowerCase().includes(term);
        const categoryMatch = (blog.category || '').toLowerCase().includes(term);
        const authorMatch = (blog.author_name || '').toLowerCase().includes(term);
        return titleMatch || categoryMatch || authorMatch;
    });
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Platform Blogs & Articles")}</h1>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 border-slate-200">
              {t("Content")}</span>
            {!canCreate && !canEdit && !canDelete && (<span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-secondary/10 text-secondary border-secondary/25">
                {t("Read-Only")}</span>)}
          </div>
          <p className="text-xs text-slate-500 mt-0.5">
            {t("Write company updates, tutorials, and guides published to the public /blogs catalog.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchBlogs} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 font-medium text-xs transition-colors cursor-pointer">
            {t("Refresh")}</button>
          {canCreate && (<Link href="/developer/blogs/create" className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors self-start sm:self-auto">
              {t("Write Article")}</Link>)}
        </div>
      </div>

      {!canCreate && !canEdit && !canDelete && (<div className="bg-secondary/10 border border-secondary/25 text-secondary rounded p-3 text-xs">
          {t("You are currently viewing blogs in read-only mode.")}</div>)}

      {actionError && (<div className="p-3 bg-secondary/10 border border-secondary/25 text-secondary text-xs rounded font-medium flex items-center justify-between">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError('')} className="text-secondary hover:underline font-medium cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t("Search Articles")}</label>
            <div className="relative">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              {searchTerm && (<button type="button" onClick={() => setSearchTerm('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-xs cursor-pointer">
                  ✕
                </button>)}
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap sm:flex-nowrap self-end">
            {categories.length > 0 && (<select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800">
                <option value="ALL">{t("All Categories")}</option>
                {categories.map((c: any) => (<option key={c} value={c}>
                    {c}
                  </option>))}
              </select>)}

            <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded">
              {[
            { key: 'ALL', label: `All (${blogs.length})` },
            { key: 'PUBLISHED', label: `Published (${blogs.filter((b: any) => b.is_published).length})` },
            { key: 'DRAFTS', label: `Drafts (${blogs.filter((b: any) => !b.is_published).length})` },
        ].map((tab: any) => (<button key={tab.key} type="button" onClick={() => setFilterTab(tab.key)} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${filterTab === tab.key
                ? 'bg-white dark:bg-slate-900 text-slate-900 font-medium shadow-xs'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'}`}>
                  {tab.label}
                </button>))}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 w-12">#</th>
                <th className="pb-2 w-14">{t("Image")}</th>
                <th className="pb-2">{t("Title & Category")}</th>
                <th className="pb-2 hidden lg:table-cell">{t("Author")}</th>
                <th className="pb-2 text-center">{t("Status")}</th>
                <th className="pb-2 text-center hidden sm:table-cell">{t("Date")}</th>
                <th className="pb-2 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={7}>
                    <LoadingScreen fullScreen={false} size="sm" label="Loading articles..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    {t("No articles found.")}</td>
                </tr>) : (filtered.map((blog: any) => {
            const isBeingToggled = togglingId === blog.id;
            const formattedDate = blog.published_at
                ? new Date(blog.published_at).toLocaleDateString('en-US', {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric',
                })
                : '—';
            return (<tr key={blog.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 font-mono text-[11px] text-slate-400">
                        #{blog.id}
                      </td>

                      <td className="py-2.5">
                        <div className="w-10 h-7 rounded overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 flex items-center justify-center">
                          {blog.image ? (<img src={blog.image} alt="" className="w-full h-full object-cover" onError={(e: any) => {
                        e.currentTarget.style.display = 'none';
                    }}/>) : (<span className="text-[9px] text-slate-400 font-mono">N/A</span>)}
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="space-y-0.5">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <Link href={`/developer/blogs/${blog.id}`} className="text-xs font-semibold text-slate-900 dark:text-white hover:underline">
                              {blog.title}
                            </Link>
                            {blog.category && (<span className="text-[9px] font-medium px-1.5 py-0.2 rounded border bg-slate-50 dark:bg-slate-950 text-slate-600 border-slate-200">
                                {blog.category}
                              </span>)}
                          </div>
                          {blog.excerpt && (<p className="text-[11px] text-slate-500 line-clamp-1 max-w-md">
                              {blog.excerpt}
                            </p>)}
                        </div>
                      </td>

                      <td className="py-2.5 hidden lg:table-cell">
                        <div className="text-xs text-slate-700 dark:text-slate-300">{blog.author_name || 'Staff'}</div>
                        <div className="text-[10px] text-slate-400 capitalize">{blog.author_role || 'Developer'}</div>
                      </td>

                      <td className="py-2.5 text-center">
                        <button type="button" disabled={isBeingToggled || !canEdit} onClick={() => handleTogglePublish(blog)} className={`text-[9px] font-medium px-1.5 py-0.5 rounded border transition-colors cursor-pointer disabled:opacity-50 ${blog.is_published
                    ? 'bg-primary/10 text-primary border-primary/25 hover:bg-primary/10'
                    : 'bg-secondary/10 text-secondary border-secondary/25 hover:bg-secondary/10'}`}>
                          {blog.is_published ? 'Published' : 'Draft'}
                        </button>
                      </td>

                      <td className="py-2.5 text-center text-xs text-slate-500 hidden sm:table-cell font-mono">
                        {formattedDate}
                      </td>

                      <td className="py-2.5 text-right">
                        <div className="flex items-center justify-end gap-1.5">
                          {blog.is_published && (<a href={`/blogs/${blog.slug}`} target="_blank" rel="noopener noreferrer" className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium">
                              {t("View")}</a>)}

                          <Link href={`/developer/blogs/${blog.id}`} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium">
                            {canEdit ? 'Edit' : 'View'}
                          </Link>

                          {canDelete && (confirmInlineDeleteKey === ("handleDelete:" + String(blog.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(blog.id, blog.title); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(blog.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium cursor-pointer disabled:opacity-50">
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
