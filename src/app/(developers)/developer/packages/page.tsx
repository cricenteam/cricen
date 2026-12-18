'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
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
export default function AdminPackagesPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context) || {};
    const { canView, canCreate, canEdit, canDelete } = getModulePermissions(user, ['packages', 'package']);
    const router = useRouter();
    const [packages, setPackages] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [confirmInlineDeleteKey, setConfirmInlineDeleteKey] = useState<any>(null);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [visibilityFilter, setVisibilityFilter] = useState<any>('ALL');
    const [sortOrder, setSortOrder] = useState<any>('PRICE_ASC');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [togglingId, setTogglingId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>(null);
    const [showCreateForm, setShowCreateForm] = useState<any>(false);
    const fetchPackages = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/packages');
            const data = await res.json();
            if (data.success) {
                setPackages(data.records || []);
            }
        }
        catch (e: any) {
            console.error('Failed to fetch packages:', e);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchPackages();
    }, []);
    const handleToggleStatus = async (pkg: any) => {
        if (!canEdit) {
            showFeedback('Access Denied: Edit permission required to toggle package status.');
            return;
        }
        setTogglingId(pkg.id);
        try {
            const res = await fetch('/api/marketing/developer/packages', {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id: pkg.id }),
            });
            const data = await res.json();
            if (data.success) {
                setPackages((prev: any) => prev.map((item: any) => (item.id === pkg.id ? { ...item, is_active: !item.is_active } : item)));
                showFeedback(`Package "${pkg.name}" status updated.`);
            }
            else {
                console.warn(data.error || 'Failed to toggle status');
            }
        }
        catch (e: any) {
            console.error('Error toggling package status:', e);
        }
        finally {
            setTogglingId(null);
        }
    };
    const handleDelete = async (id: any, name: any) => {
        if (!canDelete) {
            showFeedback('Access Denied: Delete permission required for packages.');
            return;
        }
        
        setDeletingId(id);
        try {
            const res = await fetch('/api/marketing/developer/packages', {
                method: 'DELETE',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id }),
            });
            const data = await res.json();
            if (data.success) {
                setPackages((prev: any) => prev.filter((pkg: any) => pkg.id !== id));
                showFeedback(`Package "${name}" was successfully deleted.`);
            }
            else {
                console.warn(data.error || 'Failed to delete package');
            }
        }
        catch (e: any) {
            console.error('Error deleting package:', e);
        }
        finally {
            setDeletingId(null);
        }
    };
    const showFeedback = (msg: any) => {
        setFeedback(msg);
        setTimeout(() => setFeedback(null), 4000);
    };
    const filtered = useMemo(() => {
        return packages
            .filter((pkg: any) => {
            const matchesSearch = !searchTerm.trim() ||
                pkg.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                pkg.description?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                pkg.tagline?.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (Array.isArray(pkg.home_modules) &&
                    pkg.home_modules.some((m: any) => (m.name || m.slug || '').toLowerCase().includes(searchTerm.toLowerCase()))) ||
                (Array.isArray(pkg.control_modules) &&
                    pkg.control_modules.some((m: any) => (m.name || m.slug || '').toLowerCase().includes(searchTerm.toLowerCase())));
            const matchesStatus = statusFilter === 'ALL' ||
                (statusFilter === 'ACTIVE' && pkg.is_active !== false) ||
                (statusFilter === 'DISABLED' && pkg.is_active === false);
            const matchesVisibility = visibilityFilter === 'ALL' ||
                (visibilityFilter === 'PUBLIC' && pkg.is_public !== false) ||
                (visibilityFilter === 'CUSTOM' && pkg.is_public === false);
            return matchesSearch && matchesStatus && matchesVisibility;
        })
            .sort((a: any, b: any) => {
            if (sortOrder === 'PRICE_ASC') {
                return Number(a.bdt_per_month ?? a.usd_per_month ?? 0) - Number(b.bdt_per_month ?? b.usd_per_month ?? 0);
            }
            if (sortOrder === 'PRICE_DESC') {
                return Number(b.bdt_per_month ?? b.usd_per_month ?? 0) - Number(a.bdt_per_month ?? a.usd_per_month ?? 0);
            }
            if (sortOrder === 'NAME_ASC') {
                return (a.name || '').localeCompare(b.name || '');
            }
            if (sortOrder === 'NEWEST') {
                return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
            }
            return 0;
        });
    }, [packages, searchTerm, statusFilter, visibilityFilter, sortOrder]);
    const activePackages = packages.filter((p: any) => p.is_active !== false).length;
    const avgMonthlyUsd = packages.length
        ? (packages.reduce((acc: any, curr: any) => acc + Number(curr.usd_per_month ?? 0), 0) /
            packages.length).toFixed(2)
        : '0.00';
    const avgMonthlyBdt = packages.length
        ? (packages.reduce((acc: any, curr: any) => acc + Number(curr.bdt_per_month ?? 0), 0) / packages.length).toFixed(2)
        : '0.00';
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("Subscription Packages & Pricing")}</h1>
            <span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700">
              {t("Billing")}</span>
            {!canCreate && !canEdit && !canDelete && (<span className="text-[9px] font-medium px-1.5 py-0.5 rounded border bg-secondary/10 text-secondary border-secondary/25">
                {t("Read-Only")}</span>)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Configure platform subscription tiers, multi-currency pricing models, and module allocations.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchPackages} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-xs transition-colors cursor-pointer">
            {t("Refresh")}</button>

          {canCreate && (<button type="button" onClick={() => setShowCreateForm(!showCreateForm)} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 font-medium text-xs transition-colors cursor-pointer">
              {showCreateForm ? 'Close Form' : 'New Package'}
            </button>)}
        </div>
      </div>

      {!canCreate && !canEdit && !canDelete && (<div className="bg-secondary/10 border border-secondary/25 text-secondary rounded p-3 text-xs">
          {t("You are currently viewing subscription packages in read-only mode.")}</div>)}

      {feedback && (<div className="p-3 bg-primary/10 border border-primary/25 text-primary text-xs rounded font-medium">
          {feedback}
        </div>)}

      {showCreateForm && (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
          <PackageForm onSuccess={(newPkg: any) => {
                setShowCreateForm(false);
                fetchPackages();
                showFeedback(`Package "${newPkg?.name || 'New'}" successfully created.`);
            }} onCancel={() => setShowCreateForm(false)}/>
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Total Plans")}</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white mt-1">{packages.length}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">{t("Configured tiers")}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Active Tiers")}</div>
          <div className="text-base font-semibold text-primary dark:text-primary mt-1">{activePackages}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">{t("Published for checkout")}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Avg USD Monthly")}</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white mt-1 font-mono">${avgMonthlyUsd}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">{t("Average dollar rate")}</p>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3.5">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">{t("Avg BDT Monthly")}</div>
          <div className="text-base font-semibold text-slate-900 dark:text-white mt-1 font-mono">৳{avgMonthlyBdt}</div>
          <p className="text-[11px] text-slate-400 mt-0.5">{t("Average Taka rate")}</p>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="flex-1 max-w-md">
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">
              {t("Search Packages")}</label>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:border-slate-800"/>
          </div>

          <div className="flex items-center gap-2 self-end">
            <select value={visibilityFilter} onChange={(e: any) => setVisibilityFilter(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-slate-800 cursor-pointer" title={t("Filter by visibility")}>
              <option value="ALL">{t("All Visibility")}</option>
              <option value="PUBLIC">{t("Public Only")}</option>
              <option value="CUSTOM">{t("Custom / Private")}</option>
            </select>

            <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-slate-800 cursor-pointer">
              <option value="ALL">{t("All Statuses")}</option>
              <option value="ACTIVE">{t("Active Only")}</option>
              <option value="DISABLED">{t("Disabled Only")}</option>
            </select>

            <select value={sortOrder} onChange={(e: any) => setSortOrder(e.target.value)} className="bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 focus:outline-none focus:border-slate-800 cursor-pointer" title={t("Sort packages order")}>
              <option value="PRICE_ASC">{t("Price: Low to High")}</option>
              <option value="PRICE_DESC">{t("Price: High to Low")}</option>
              <option value="NAME_ASC">Name (A-Z)</option>
              <option value="NEWEST">{t("Newest First")}</option>
            </select>

            <div className="text-xs text-slate-500 font-medium pl-1 hidden sm:block whitespace-nowrap">
              {filtered.length} {t("of")}{' '}{packages.length}
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-semibold">
                <th className="pb-2 whitespace-nowrap">{t("ID")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Package Tier")}</th>
                <th className="pb-2 whitespace-nowrap">USD Pricing ($)</th>
                <th className="pb-2 whitespace-nowrap">BDT Pricing (৳)</th>
                <th className="pb-2 whitespace-nowrap">{t("Capacity & Storage")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Panels & Domain")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Linked Modules")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-2 whitespace-nowrap">{t("Created")}</th>
                <th className="pb-2 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={10} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading packages from database..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 text-xs font-normal">
                    {t("No packages found matching your criteria.")}</td>
                </tr>) : (filtered.map((pkg: any) => {
            const isRowActive = pkg.is_active !== false;
            const homeCount = Array.isArray(pkg.home_modules) ? pkg.home_modules.length : 0;
            const controlCount = Array.isArray(pkg.control_modules) ? pkg.control_modules.length : 0;
            const featuresCount = Array.isArray(pkg.package_features) ? pkg.package_features.length : 0;
            const monthlyUsd = Number(pkg.usd_per_month ?? 0);
            const yearlyUsd = monthlyUsd * 12;
            const monthlyBdt = Number(pkg.bdt_per_month ?? 0);
            const yearlyBdt = monthlyBdt * 12;
            return (<tr key={pkg.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 font-mono font-medium text-slate-400">#{pkg.id}</td>

                      <td className="py-2.5">
                        <div className="flex items-center gap-2">
                          {canEdit ? (<Link href={`/developer/packages/${pkg.slug}`} className="font-medium text-slate-900 dark:text-white hover:underline block truncate" title="Open Plan Workspace">
                              {pkg.name}
                            </Link>) : (<span className="font-medium text-slate-900 dark:text-white block truncate">
                              {pkg.name}
                            </span>)}
                          {pkg.is_public === false ? (<span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary border border-secondary/25">
                              {t("Custom Plan")}</span>) : (<span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                              {t("Public")}</span>)}
                          {pkg.is_trial && (<span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/25">
                              {t("Trial")} ({Number(pkg.trial_days || 14)}d)</span>)}
                          {pkg.is_popular && (<span className="px-1.5 py-0.2 rounded text-[9px] font-medium bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary border border-secondary/25">
                              {t("Popular")}</span>)}
                        </div>
                        {pkg.short_description ? (<div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs mt-0.5">
                            {pkg.short_description}
                          </div>) : pkg.tagline ? (<div className="text-[11px] text-slate-500 line-clamp-1 max-w-xs mt-0.5">
                            {pkg.tagline}
                          </div>) : pkg.description ? (<div className="text-[11px] text-slate-400 line-clamp-1 max-w-xs mt-0.5">
                            {pkg.description}
                          </div>) : null}
                      </td>

                      <td className="py-2.5">
                        <div className="font-mono font-medium text-slate-900 dark:text-white text-xs">
                          ${monthlyUsd.toFixed(2)} {t("USD")}<span className="text-[10px] text-slate-400 font-normal">{"/"}{t("mo")}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ${yearlyUsd.toFixed(2)} {t("USD")}<span className="text-[9px] text-slate-400 font-normal">{"/"}{t("yr")}</span>
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="font-mono font-medium text-slate-900 dark:text-white text-xs">
                          ৳{monthlyBdt.toFixed(2)} {t("BDT")}<span className="text-[10px] text-slate-400 font-normal">{"/"}{t("mo")}</span>
                        </div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          ৳{yearlyBdt.toFixed(2)} {t("BDT")}<span className="text-[9px] text-slate-400 font-normal">{"/"}{t("yr")}</span>
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {Number(pkg.max_students ?? 0).toLocaleString()} {t("Students &bull")}{";"}{' '}
                          {Number(pkg.max_storage_mb ?? 0) >= 1024
                            ? (Number(pkg.max_storage_mb) % 1024 === 0
                                ? `${Number(pkg.max_storage_mb) / 1024} GB`
                                : `${(Number(pkg.max_storage_mb) / 1024).toFixed(1)} GB`)
                            : `${Number(pkg.max_storage_mb ?? 0)} MB`}
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {Number(pkg.max_teachers ?? 0).toLocaleString()} {t("Teachers")} {"•"} {Number(pkg.max_staff ?? 0).toLocaleString()} {t("Staff")} {"•"} {Number(pkg.max_officers ?? 10).toLocaleString()} {t("Officers")} {"•"} {pkg.grace_period ?? 0}{t("d Grace")}</div>
                      </td>

                      <td className="py-2.5">
                        <div className="flex flex-wrap items-center gap-1 max-w-xs">
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_staff_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Staff")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_officer_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Officer")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_student_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Student")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_teacher_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Teacher")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_applicant_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Applicant")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_learner_panel !== false
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Learner")}</span>
                          <span className={`px-1.5 py-0.2 rounded text-[9px] font-medium border ${pkg.is_available_custom_domain
                    ? 'bg-secondary/10 text-secondary border-secondary/25'
                    : 'bg-slate-100 text-slate-400 border-slate-200'}`}>
                            {t("Custom Domain")}</span>
                        </div>
                      </td>

                      <td className="py-2.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 border border-primary/25 dark:border-primary">
                            {controlCount} {t("Control")}</span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 border border-primary/25 dark:border-primary">
                            {homeCount} {t("Home")}</span>
                          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-medium bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 border border-secondary/25 dark:border-secondary">
                            {featuresCount} {t("Features")}</span>
                        </div>
                      </td>

                      <td className="py-2.5">
                        <button type="button" disabled={togglingId === pkg.id || !canEdit} onClick={() => handleToggleStatus(pkg)} className={`inline-flex items-center px-1.5 py-0.2 rounded border text-[9px] font-medium transition-colors ${!canEdit ? 'cursor-not-allowed opacity-75' : 'cursor-pointer'} ${isRowActive
                    ? 'bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary border-primary/25'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200'}`} title={canEdit ? 'Click to toggle status' : 'Edit permission required to toggle status'}>
                          {togglingId === pkg.id ? 'Updating...' : isRowActive ? 'Active' : 'Disabled'}
                        </button>
                      </td>

                      <td className="py-2.5 text-slate-500 text-[11px] font-mono">
                        {pkg.created_at ? new Date(pkg.created_at).toLocaleDateString() : '—'}
                      </td>

                      <td className="py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (<Link href={`/developer/packages/${pkg.slug}`} className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition-colors">
                              {t("Edit")}</Link>)}

                          {canDelete && (confirmInlineDeleteKey === ("handleDelete:" + String(pkg.id)) ? (<span className="inline-flex items-center gap-1"><button type="button" onClick={() => { handleDelete(pkg.id, pkg.name); setConfirmInlineDeleteKey(null); }} className="px-2 py-0.5 rounded bg-secondary text-white text-[11px] font-medium cursor-pointer">{t("Confirm")}</button><button type="button" onClick={() => setConfirmInlineDeleteKey(null)} className="px-2 py-0.5 rounded border border-slate-300 text-slate-600 text-[11px] cursor-pointer">{t("Cancel")}</button></span>) : (<button type="button" onClick={() => setConfirmInlineDeleteKey("handleDelete:" + String(pkg.id))} className="px-2 py-1 rounded border border-secondary/25 text-secondary hover:bg-secondary/10 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50">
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
