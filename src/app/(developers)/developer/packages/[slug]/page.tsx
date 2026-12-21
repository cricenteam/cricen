'use client';
import { useState, useEffect, use, useContext } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import PackageForm from 'src/component/marketing/developer/forms/PackageForm';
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
export default function PackageDetailPage({ params }: any) {
  const { t } = useTranslation('common');
    const resolvedParams: any = use(params);
    const slug = resolvedParams.slug;
    const router = useRouter();
    const { user } = useContext<any>(Context) || {};
    const { canEdit, canDelete } = getModulePermissions(user, ['packages', 'package']);
    const [pkg, setPkg] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [deleting, setDeleting] = useState<any>(false);
    const [confirmDelete, setConfirmDelete] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [actionMessage, setActionMessage] = useState<any>('');
    const fetchPackage = async () => {
        try {
            setLoading(true);
            setError('');
            const res = await fetch(`/api/developer/packages/${encodeURIComponent(slug)}`);
            const data = await res.json();
            if (data.success && data.record) {
                setPkg(data.record);
            }
            else {
                setError(data.error || 'Package plan not found');
            }
        }
        catch (err: any) {
            setError(err.message || 'Failed to load package');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let isMounted = true;
        fetch(`/api/developer/packages/${encodeURIComponent(slug)}`)
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!isMounted)
                return;
            if (data.success && data.record) {
                setPkg(data.record);
            }
            else {
                setError(data.error || 'Package plan not found');
            }
        })
            .catch((err: any) => {
            if (!isMounted)
                return;
            setError(err.message || 'Failed to load package');
        })
            .finally(() => {
            if (isMounted)
                setLoading(false);
        });
        return () => {
            isMounted = false;
        };
    }, [slug]);
    const handleExecuteDelete = async () => {
        if (!canDelete) {
            setError('Access denied: Delete permission required for packages.');
            setConfirmDelete(false);
            return;
        }
        try {
            setDeleting(true);
            setError('');
            const res = await fetch(`/api/developer/packages/${encodeURIComponent(slug)}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                router.push('/developer/packages');
            }
            else {
                setError(data.error || 'Failed to delete package');
            }
        }
        catch (err: any) {
            setError(err.message || 'Error deleting package');
        }
        finally {
            setDeleting(false);
            setConfirmDelete(false);
        }
    };
    const handleUpdateSuccess = (updated: any) => {
        setActionMessage('Package updated successfully.');
        if (updated?.slug && updated.slug !== slug) {
            router.push(`/developer/packages/${encodeURIComponent(updated.slug)}`);
        }
        else {
            fetchPackage();
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading subscription tier..."/>;
    }
    if (error && !pkg) {
        return (<div className="magic-card w-full p-6 text-center space-y-3">
        <h2 className="text-base font-semibold text-fg">{t("Package Not Found")}</h2>
        <p className="text-xs text-fg-muted">
          {error || `No subscription package matching slug "${slug}" exists.`}
        </p>
        <Link href="/developer/packages" className="magic-btn-primary px-3 py-1.5 text-xs">
          {t("Return to Packages")}</Link>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="magic-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
        <div>
          <div className="flex items-center gap-1.5 mb-1 text-xs text-fg-subtle">
            <Link href="/developer" className="hover:underline hover:text-fg">{t("Dashboard")}</Link>
            <span>/</span>
            <Link href="/developer/packages" className="hover:underline hover:text-fg">{t("Packages")}</Link>
            <span>/</span>
            <span className="text-fg font-medium">{pkg?.name || 'Package'}</span>
          </div>

          <div>
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Edit Package")}{":"}{' '}{pkg?.name}
            </h1>
            <p className="text-xs text-fg-muted mt-0.5">
              {t("Manage quotas, pricing models, and module entitlements for")}{" \""}{pkg?.name}&quot;
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/developer/packages" className="magic-btn-secondary px-3 py-1.5 text-xs">
            {t("All Packages")}</Link>

          {canDelete && !confirmDelete && (<button type="button" disabled={deleting} onClick={() => setConfirmDelete(true)} className="px-3 py-1.5 rounded-md border border-primary-border text-primary hover:bg-primary-soft text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
              {t("Delete")}</button>)}
        </div>
      </div>

      {confirmDelete && (<div className="p-4 rounded-lg border border-primary-border bg-primary-soft flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-primary">
              {t("Permanently delete")}{" \""}{pkg?.name}&quot;?
            </div>
            <div className="text-[11px] text-primary mt-0.5">
              {t("This action cannot be undone. Any websites or subscriptions linked to this package may be affected.")}</div>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" disabled={deleting} onClick={handleExecuteDelete} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50">
              {deleting ? 'Deleting...' : 'Yes, Delete Permanently'}
            </button>
            <button type="button" disabled={deleting} onClick={() => setConfirmDelete(false)} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>
          </div>
        </div>)}

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {error}
        </div>)}

      {actionMessage && (<div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-medium">
          {actionMessage}
        </div>)}

      {pkg && (<PackageForm key={pkg.id || pkg.slug} initialData={pkg} apiEndpoint={`/api/developer/packages/${encodeURIComponent(slug)}`} onSuccess={handleUpdateSuccess} onCancel={() => router.push('/developer/packages')}/>)}
    </div>);
}
