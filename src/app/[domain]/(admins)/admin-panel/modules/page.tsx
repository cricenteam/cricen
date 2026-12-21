'use client';
import React, { useState, useEffect, useContext, useMemo, useCallback } from 'react';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { toast } from 'react-hot-toast';
import Link from 'next/link';
import useTranslation from 'next-translate/useTranslation';

export default function TenantModulesPage() {
    const { t } = useTranslation('common');
    const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
    const [loading, setLoading] = useState<any>(true);
    const [togglingId, setTogglingId] = useState<any>(null);
    const [controlModules, setControlModules] = useState<any>([]);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [selectedCategory, setSelectedCategory] = useState<any>('all');

    const fetchModules = useCallback(async () => {
        try {
            setLoading(true);
            const endpoint = getApiEndpoint ? getApiEndpoint('admin-panel/modules?type=control&scope=all') : '/api/admin-panel/modules?type=control&scope=all';
            const res = await fetch(endpoint);
            const data = await res.json();
            if (data.success) {
                setControlModules(data.control_modules || []);
            } else {
                toast.error(data.error || 'Failed to load institution control modules.');
            }
        } catch (err: any) {
            console.error('Error fetching modules:', err);
            toast.error('Unable to fetch campus modules catalog.');
        } finally {
            setLoading(false);
        }
    }, [getApiEndpoint]);

    useEffect(() => {
        fetchModules();
    }, [fetchModules]);

    const handleToggle = async (item: any) => {
        const nextActive = !item.is_active;
        setTogglingId(`control-${item.id}`);
        try {
            const endpoint = getApiEndpoint ? getApiEndpoint('admin-panel/modules') : '/api/admin-panel/modules';
            const res = await fetch(endpoint, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: item.id,
                    is_active: nextActive,
                }),
            });
            const data = await res.json();
            if (data.success) {
                toast.success(`${item.name} is now ${nextActive ? 'enabled' : 'disabled'}.`);
                setControlModules((prev: any) => prev.map((m: any) => (m.id === item.id ? { ...m, is_active: nextActive } : m)));
            } else {
                toast.error(data.error || 'Failed to toggle module status.');
            }
        } catch (err: any) {
            console.error('Toggle error:', err);
            toast.error('Error communicating with server.');
        } finally {
            setTogglingId(null);
        }
    };

    const controlCategories = useMemo(() => {
        return Array.from(new Set(controlModules.map((m: any) => m.category).filter(Boolean))).sort();
    }, [controlModules]);

    const filteredControlModules = useMemo(() => {
        return controlModules.filter((m: any) => {
            const matchesSearch = !searchTerm.trim() ||
                m.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                m.slug.toLowerCase().includes(searchTerm.toLowerCase()) ||
                m.path.toLowerCase().includes(searchTerm.toLowerCase()) ||
                (m.description && m.description.toLowerCase().includes(searchTerm.toLowerCase()));
            const matchesCat = selectedCategory === 'all' || m.category === selectedCategory;
            return matchesSearch && matchesCat;
        });
    }, [controlModules, searchTerm, selectedCategory]);

    if (loading) {
        return <TenantLoader fullScreen={false} />;
    }

    const activeCount = controlModules.filter((m: any) => m.is_active).length;

    return (
        <div className="w-full space-y-5">
            <div className="bg-surface border border-border rounded p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                    <h1 className="text-lg font-bold text-fg tracking-tight">
                        {t("School Control Modules Directory")}
                    </h1>
                    <p className="text-xs text-fg-subtle mt-1">
                        {t("Browse and configure administrative control panel workstations enabled on this campus website.")}
                    </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <button type="button" onClick={fetchModules} className="px-4 py-1.5 rounded bg-surface-muted hover:bg-surface-muted bg-surface-hover text-fg-muted text-xs font-semibold transition cursor-pointer">
                        {t("Refresh Catalog")}
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-surface border border-border rounded p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                        {t("Control Workstations")}
                    </div>
                    <div className="text-xl font-bold text-fg">
                        {controlModules.length} {t("Modules")}
                    </div>
                    <div className="text-[11px] text-primary mt-1 font-medium">
                        {activeCount} {t("Active & Ready")}
                    </div>
                </div>

                <div className="bg-surface border border-border rounded p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                        {t("Functional Departments")}
                    </div>
                    <div className="text-xl font-bold text-primary">
                        {controlCategories.length} {t("Categories")}
                    </div>
                    <div className="text-[11px] text-fg-subtle mt-1">{t("SIS, LMS, Exams, Fees, Library, etc.")}</div>
                </div>

                <div className="bg-surface border border-border rounded p-4">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                        {t("Current Filter View")}
                    </div>
                    <div className="text-xl font-bold text-fg">
                        {filteredControlModules.length} {t("Listed")}
                    </div>
                    <div className="text-[11px] text-fg-subtle mt-1">
                        {activeCount} {t("of")} {controlModules.length} {t("active")}
                    </div>
                </div>
            </div>

            <div className="bg-surface border border-border rounded p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
                <div className="flex items-center gap-2 flex-wrap">
                    <label className="text-xs font-semibold text-fg-subtle">{t("Filter Category")}:</label>
                    <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="bg-surface bg-surface-hover border border-border rounded px-2.5 py-1.5 text-xs text-fg">
                        <option value="all">All Categories ({controlCategories.length})</option>
                        {controlCategories.map((cat: any) => (
                            <option key={cat} value={cat}>
                                {cat}
                            </option>
                        ))}
                    </select>
                </div>

                <div className="relative flex-1 max-w-md">
                    <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search modules...")} className="w-full bg-surface bg-surface-hover border border-border rounded px-3 py-1.5 text-xs text-fg placeholder:text-fg-subtle focus:outline-none" />
                </div>
            </div>

            <div className="bg-surface border border-border rounded overflow-hidden">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                        <thead>
                            <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-fg-subtle font-normal uppercase tracking-wider text-[10px]">
                                <th className="px-4 py-3 whitespace-nowrap">#</th>
                                <th className="px-4 py-3 whitespace-nowrap">{t("Module Name")}</th>
                                <th className="px-4 py-3 whitespace-nowrap">{t("Route Path")}</th>
                                <th className="px-4 py-3 whitespace-nowrap">{t("Category")}</th>
                                <th className="px-4 py-3 whitespace-nowrap">{t("Description")}</th>
                                <th className="px-4 py-3 whitespace-nowrap">{t("Status")}</th>
                                <th className="px-4 py-3 text-right whitespace-nowrap">{t("Toggle Action")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-border text-fg-muted">
                            {filteredControlModules.length === 0 ? (
                                <tr>
                                    <td colSpan={7} className="py-16 text-center text-fg-subtle">
                                        {t("No modules match your current search criteria.")}
                                    </td>
                                </tr>
                            ) : (
                                filteredControlModules.map((mod: any, idx: any) => (
                                    <tr key={mod.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                                        <td className="px-4 py-3 text-fg-subtle font-mono text-[11px]">{idx + 1}</td>
                                        <td className="px-4 py-3 font-semibold text-fg whitespace-nowrap">
                                            <div className="flex items-center gap-2">
                                                <span className="w-2 h-2 rounded-full bg-primary"></span>
                                                <span>{mod.name}</span>
                                            </div>
                                        </td>
                                        <td className="px-4 py-3 font-mono text-[11px] text-primary whitespace-nowrap">
                                            {!mod.path || String(mod.path).includes('[') || String(mod.path).includes(']') ? (
                                                <span className="text-fg-subtle" title={t("Dynamic route pattern")}>
                                                    {mod.path || '—'}
                                                </span>
                                            ) : (
                                                <Link href={tenantUrl ? tenantUrl(mod.path) : mod.path} target="_blank" className="hover:underline flex items-center gap-1" title="Open module">
                                                    {mod.path}
                                                </Link>
                                            )}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <span className="text-[10px] font-medium px-2 py-0.5 rounded bg-surface-muted text-fg-muted bg-surface-hover border border-border">
                                                {mod.category}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-fg-subtle max-w-sm truncate text-[11px]" title={mod.description}>
                                            {mod.description || '—'}
                                        </td>
                                        <td className="px-4 py-3 whitespace-nowrap">
                                            <span className={`text-[10px] font-semibold px-2 py-0.5 rounded ${mod.is_active ? 'bg-primary/10 text-primary border border-primary/25' : 'bg-secondary/10 text-secondary border border-secondary/25'}`}>
                                                {mod.is_active ? 'Active' : 'Disabled'}
                                            </span>
                                        </td>
                                        <td className="px-4 py-3 text-right whitespace-nowrap">
                                            <button type="button" disabled={togglingId === `control-${mod.id}`} onClick={() => handleToggle(mod)} className={`px-3 py-1 rounded text-xs font-semibold transition cursor-pointer disabled:opacity-50 ${mod.is_active ? 'bg-surface-muted hover:bg-surface-muted bg-surface-hover text-fg-muted' : 'bg-primary hover:bg-primary-dark text-light'}`}>
                                                {togglingId === `control-${mod.id}` ? 'Updating...' : mod.is_active ? 'Disable' : 'Enable'}
                                            </button>
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
}
