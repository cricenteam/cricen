'use client';
import Link from 'next/link';
import { useState, useEffect, use, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { Context } from 'src/component/helper/Context';
import BlogForm from 'src/component/marketing/developer/forms/BlogForm';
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
export default function BlogDetailPage({ params }: any) {
  const { t } = useTranslation('common');
    const resolvedParams: any = use(params);
    const slug = resolvedParams.slug;
    const router = useRouter();
    const { user } = useContext<any>(Context) || {};
    const { canEdit, canDelete } = getModulePermissions(user, ['blogs', 'blog']);
    const [blog, setBlog] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDeleteEntity, setConfirmDeleteEntity] = useState<boolean>(false);
    const [error, setError] = useState<any>('');
    const fetchBlog = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch(`/api/marketing/developer/blogs/${encodeURIComponent(slug)}`);
            const data = await res.json();
            if (data.success && data.record) {
                setBlog(data.record);
            }
            else {
                setError(data.error || 'Blog article not found');
            }
        }
        catch (err: any) {
            console.error('Error fetching blog details:', err);
            setError(err.message || 'Failed to load article');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let active = true;
        if (!slug)
            return;
        fetch(`/api/marketing/developer/blogs/${encodeURIComponent(slug)}`)
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!active)
                return;
            if (data.success && data.record) {
                setBlog(data.record);
            }
            else {
                setError(data.error || 'Blog article not found');
            }
            setLoading(false);
        })
            .catch((err: any) => {
            if (!active)
                return;
            setError(err.message || 'Failed to load article');
            setLoading(false);
        });
        return () => {
            active = false;
        };
    }, [slug]);
    const handleDelete = async () => {
        if (!canDelete) {
            console.warn('Access denied: Delete permission required for blogs.');
            return;
        }
        
        try {
            setDeleting(true);
            const res = await fetch(`/api/marketing/developer/blogs/${encodeURIComponent(slug)}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                router.push('/developer/blogs');
            }
            else {
                console.warn(data.error || 'Failed to delete blog article');
            }
        }
        catch (err: any) {
            console.warn(err.message || 'Error deleting article');
        }
        finally {
            setDeleting(false);
        }
    };
    const handleUpdateSuccess = (updated: any) => {
        if (updated?.id && String(slug) !== String(updated.id)) {
            router.replace(`/developer/blogs/${updated.id}`);
        }
        else {
            fetchBlog();
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading article form..."/>;
    }
    if (error || !blog) {
        return (<div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 text-center space-y-3">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{t("Article Not Found")}</h2>
        <p className="text-xs text-slate-500 leading-relaxed">
          {error || 'The requested blog article was not found in the system.'}
        </p>
        <Link href="/developer/blogs" className="inline-flex items-center px-3 py-1.5 rounded bg-slate-900 text-white text-xs font-medium">
          {t("Return to Blogs")}</Link>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-slate-500 mb-1">
            <Link href="/developer" className="hover:text-slate-800">{t("Dashboard")}</Link>
            <span>/</span>
            <Link href="/developer/blogs" className="hover:text-slate-800">{t("Blogs")}</Link>
            <span>/</span>
            <span className="text-slate-900 dark:text-white font-medium truncate max-w-[200px]">{blog.title || 'Article'}</span>
          </div>

          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {t("Edit Article")}</h1>
          <p className="text-xs text-slate-500 mt-0.5 truncate max-w-lg">
            {t("Update content, featured media, category, and SEO metadata for")}{" \""}{blog.title}&quot;
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/developer/blogs" className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors">
            {t("All Blogs")}</Link>

          {blog.is_published && (<a href={`/blogs/${blog.slug}`} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 hover:bg-slate-50 text-xs font-medium transition-colors">
              {t("Public View")}</a>)}

          {canDelete && (confirmDeleteEntity ? (<span className="inline-flex items-center gap-1.5"><button type="button" onClick={handleDelete} className="px-2.5 py-1 rounded bg-secondary text-white text-xs font-medium cursor-pointer">{t("Confirm Delete")}</button><button type="button" onClick={() => setConfirmDeleteEntity(false)} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 text-xs cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmDeleteEntity(true)} className="px-3 py-1.5 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
              {t("Delete")}</button>))}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <BlogForm blog={blog} initialData={blog} onSuccess={handleUpdateSuccess} onCancel={() => router.push('/developer/blogs')}/>
      </div>
    </div>);
}
