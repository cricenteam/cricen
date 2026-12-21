'use client';
import { useState, useEffect, useContext, useMemo } from 'react';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminDatabaseModulesPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context) || {};
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isAdminUser = Boolean(permissions.includes('modules'));
    const [viewMode, setViewMode] = useState<any>('control');
    const [modules, setModules] = useState<any>([]);
    const [counts, setCounts] = useState<any>({ total: 0, website: 0, platform: 0, legacy: 0, control_modules: 0, developer_modules: 0 });
    const [loading, setLoading] = useState<any>(true);
    const [activeFilter, setActiveFilter] = useState<any>('all');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [controlModules, setControlModules] = useState<any>([]);
    const [developerModules, setDeveloperModules] = useState<any>([]);
    const [selectedCategory, setSelectedCategory] = useState<any>('all');
    const [togglingId, setTogglingId] = useState<any>(null);
    const [inspectingTable, setInspectingTable] = useState<any>(null);
    const [inspectData, setInspectData] = useState<any>(null);
    const [inspectTab, setInspectTab] = useState<any>('schema');
    const [loadingSchema, setLoadingSchema] = useState<any>(false);
    const fetchModules = async () => {
        try {
            setLoading(true);
            const res = await fetch(`/api/developer/modules?filter=all`);
            const data = await res.json();
            if (data.success) {
                setModules(data.modules || []);
                if (data.counts) {
                    setCounts(data.counts);
                }
                if (Array.isArray(data.control_modules)) {
                    setControlModules(data.control_modules);
                }
                if (Array.isArray(data.developer_modules)) {
                    setDeveloperModules(data.developer_modules);
                }
            }
        }
        catch (err: any) {
            console.error('Failed to fetch database modules:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchModules();
    }, []);
    const handleInspectTable = async (tableName: any) => {
        setInspectingTable(tableName);
        setLoadingSchema(true);
        setInspectData(null);
        setInspectTab('schema');
        try {
            const res = await fetch(`/api/developer/modules?table=${encodeURIComponent(tableName)}`);
            const data = await res.json();
            if (data.success) {
                setInspectData(data);
            }
        }
        catch (e: any) {
            console.error('Error fetching table schema & preview:', e);
        }
        finally {
            setLoadingSchema(false);
        }
    };
    const handleToggleModule = async (type: any, item: any) => {
        const nextActive = !item.is_active;
        setTogglingId(`${type}-${item.id}`);
        try {
            const res = await fetch('/api/developer/tenant-modules', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    type,
                    id: item.id,
                    is_active: nextActive,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setControlModules((prev: any) => prev.map((m: any) => (m.id === item.id ? { ...m, is_active: nextActive } : m)));
            }
        }
        catch (err: any) {
            console.error('Failed to toggle module:', err);
        }
        finally {
            setTogglingId(null);
        }
    };
    const filteredTables = useMemo(() => {
        return modules.filter((mod: any) => {
            const matchesSearch = !searchTerm.trim() ||
                mod.table_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                mod.module_title.toLowerCase().includes(searchTerm.toLowerCase());
            const matchesCategory = activeFilter === 'all' || mod.category === activeFilter;
            return matchesSearch && matchesCategory;
        });
    }, [modules, searchTerm, activeFilter]);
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
    const filteredDeveloperModules = useMemo(() => {
        return developerModules.filter((m: any) => {
            const q = searchTerm.toLowerCase();
            return (!searchTerm.trim() ||
                m.name?.toLowerCase().includes(q) ||
                m.slug?.toLowerCase().includes(q) ||
                m.module_key?.toLowerCase().includes(q) ||
                m.page_path?.toLowerCase().includes(q) ||
                m.api_path?.toLowerCase().includes(q) ||
                (m.description && m.description.toLowerCase().includes(q)));
        });
    }, [developerModules, searchTerm]);
    const totalTables = modules.length;
    const websiteModules = modules.filter((m: any) => m.category === 'website').length;
    const platformTables = modules.filter((m: any) => m.category === 'platform').length;
    const legacyTables = modules.filter((m: any) => m.category === 'legacy').length;
    const totalControlCount = controlModules.length;
    const totalDevModules = developerModules.length;
    if (!isAdminUser) {
        return (<div className="magic-card w-full p-6 text-center">
        <h2 className="text-base font-medium text-fg">{t("Permission Required")}</h2>
        <p className="text-xs text-fg-muted mt-1 leading-relaxed">
          {t("The Database Modules & Tables Inspector requires the")}{' '}<span className="font-mono font-normal">{t("modules")}</span> {t("permission.")}</p>
      </div>);
    }
    return (<div className="w-full space-y-4">
      <div className="magic-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <h1 className="text-xl sm:text-2xl font-medium text-fg tracking-tight">
              {t("Website & Control Modules Manager")}</h1>
            <span className="magic-pill magic-pill-primary text-[10px] font-medium uppercase tracking-wider tabular-nums">
              {totalControlCount} {t("Control Modules")}</span>
            <span className="magic-pill magic-pill-secondary text-[10px] font-medium uppercase tracking-wider tabular-nums">
              {totalDevModules} {t("Developer Modules")}</span>
            <span className="magic-pill text-[10px] font-medium uppercase tracking-wider tabular-nums">
              {totalTables} {t("DB Tables")}</span>
          </div>
          <p className="text-xs text-fg-muted">
            {t("Introspection and active status management across all tenant public frontend routes, staff workstation control panels, developer panel pages & APIs, and underlying PostgreSQL tables.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchModules} className="magic-btn-secondary px-3 py-1.5 cursor-pointer text-xs font-normal">
            {t("Refresh Modules & Schema")}</button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-2 flex-wrap">
        <button type="button" onClick={() => {
            setViewMode('control');
            setSelectedCategory('all');
            setSearchTerm('');
        }} className={`px-4 py-2 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${viewMode === 'control'
            ? 'bg-primary text-light'
            : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'}`}>
          <span>Control Modules (Staff Workstations)</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums ${viewMode === 'control' ? 'bg-surface/20 text-light' : 'bg-surface-muted text-fg'}`}>
            {totalControlCount}
          </span>
        </button>

        <button type="button" onClick={() => {
            setViewMode('developer');
            setSearchTerm('');
        }} className={`px-4 py-2 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${viewMode === 'developer'
            ? 'bg-primary text-light'
            : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'}`}>
          <span>{t("Developer Modules & APIs")}</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums ${viewMode === 'developer' ? 'bg-surface/20 text-light' : 'bg-secondary-soft text-secondary'}`}>
            {totalDevModules}
          </span>
        </button>

        <button type="button" onClick={() => {
            setViewMode('tables');
            setActiveFilter('all');
            setSearchTerm('');
        }} className={`px-4 py-2 rounded-md text-xs font-semibold transition-all cursor-pointer flex items-center gap-2 ${viewMode === 'tables'
            ? 'bg-primary text-light'
            : 'bg-surface text-fg-muted border border-border hover:bg-surface-hover hover:text-fg'}`}>
          <span>Database Tables (Catalog Schema)</span>
          <span className={`text-[10px] px-1.5 py-0.5 rounded tabular-nums ${viewMode === 'tables' ? 'bg-surface/20 text-light' : 'bg-surface-muted text-fg-muted'}`}>
            {totalTables}
          </span>
        </button>
      </div>

      {viewMode === 'control' && (<div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Total Control Modules")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">{totalControlCount}</div>
              <p className="text-[11px] text-fg-subtle">{t("Scanned from [domain]/admin-panel")}{"/*"}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Active Modules")}</span>
              <div className="text-xl font-semibold text-secondary tabular-nums">
                {controlModules.filter((m: any) => m.is_active).length}
              </div>
              <p className="text-[11px] text-fg-subtle">{t("Ready for staff workstation use")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Functional Categories")}</span>
              <div className="text-xl font-semibold text-primary tabular-nums">{controlCategories.length}</div>
              <p className="text-[11px] text-fg-subtle">{t("SIS, LMS, Exams, Fees, Routine, etc.")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Status Filter")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">
                {filteredControlModules.length}
              </div>
              <p className="text-[11px] text-fg-subtle">{t("Matching current filter")}</p>
            </div>
          </div>

          <div className="magic-card p-4 flex flex-col md:flex-row gap-4 items-stretch md:items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-semibold text-fg-muted">{t("Category")}{":"}</span>
              <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="input-style px-2.5 py-1.5 text-xs w-auto">
                <option value="all">All Functional Categories ({controlCategories.length})</option>
                {controlCategories.map((cat: any) => (<option key={cat} value={cat}>
                    {cat} ({controlModules.filter((m: any) => m.category === cat).length})
                  </option>))}
              </select>
            </div>

            <div className="relative flex-1 max-w-md">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs">
              </input>
            </div>
          </div>

          <div className="magic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle text-fg-subtle font-normal uppercase tracking-wider text-[10px]">
                    <th className="px-4 py-3 whitespace-nowrap">#</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Module Name")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Route Path")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Category")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Description")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Status")}</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg-muted">
                  {loading ? (<tr>
                      <td colSpan={7} className="py-16 text-center">
                        <LoadingScreen fullScreen={false} size="sm" label="Loading control modules..."/>
                      </td>
                    </tr>) : filteredControlModules.length === 0 ? (<tr>
                      <td colSpan={7} className="py-16 text-center text-fg-subtle">
                        {t("No control modules match your search.")}</td>
                    </tr>) : (filteredControlModules.map((mod: any, idx: any) => (<tr key={mod.id} className="hover:bg-surface-hover transition-colors">
                        <td className="px-4 py-3 text-fg-subtle font-mono text-[11px] tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-3 font-medium text-fg whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-primary"></span>
                            <span>{mod.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-primary whitespace-nowrap">
                          {mod.path}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="magic-pill text-[10px] font-medium">
                            {mod.category}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-fg-muted max-w-sm truncate text-[11px]" title={mod.description}>
                          {mod.description || '—'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`magic-pill text-[10px] font-semibold ${mod.is_active
                    ? 'magic-pill-secondary'
                    : 'magic-pill-primary'}`}>
                            {mod.is_active ? 'Active' : 'Disabled'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button type="button" disabled={togglingId === `control-${mod.id}`} onClick={() => handleToggleModule('control', mod)} className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${mod.is_active
                    ? 'magic-btn-secondary'
                    : 'magic-btn-primary'}`}>
                            {togglingId === `control-${mod.id}`
                    ? 'Saving...'
                    : mod.is_active
                        ? 'Disable'
                        : 'Enable'}
                          </button>
                        </td>
                      </tr>)))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}

      {viewMode === 'developer' && (<div className="space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Platform Developer Modules")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">{totalDevModules}</div>
              <p className="text-[11px] text-fg-subtle">{t("Stored in modules table")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Developer Panel Pages")}</span>
              <div className="text-xl font-semibold text-secondary tabular-nums">
                {developerModules.filter((m: any) => m.page_path).length}
              </div>
              <p className="text-[11px] text-fg-subtle">{t("Routes under /developer")}{"/*"}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Backend API Routes")}</span>
              <div className="text-xl font-semibold text-primary tabular-nums">
                {developerModules.filter((m: any) => m.api_path).length}
              </div>
              <p className="text-[11px] text-fg-subtle">{t("Secured via developer middleware")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Filtered Modules")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">
                {filteredDeveloperModules.length}
              </div>
              <p className="text-[11px] text-fg-subtle">{t("Matching search criteria")}</p>
            </div>
          </div>

          <div className="magic-card p-4 flex flex-col sm:flex-row gap-4 items-stretch sm:items-center justify-between">
            <p className="text-xs text-fg-muted">
              {t("Platform developer panel pages and REST API routes assigned to developer roles via")}{' '}<span className="font-mono text-fg">{t("developer_role_permissions")}</span>.
            </p>

            <div className="relative flex-1 max-w-md">
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
            </div>
          </div>

          <div className="magic-card overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle text-fg-subtle font-normal uppercase tracking-wider text-[10px]">
                    <th className="px-4 py-3 whitespace-nowrap">#</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Module Name")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Module Key")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Developer Page Route")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("API Endpoint Path")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Description")}</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">{t("Action")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg-muted">
                  {loading ? (<tr>
                      <td colSpan={7} className="py-16 text-center">
                        <LoadingScreen fullScreen={false} size="sm" label="Loading developer modules..."/>
                      </td>
                    </tr>) : filteredDeveloperModules.length === 0 ? (<tr>
                      <td colSpan={7} className="py-16 text-center text-fg-subtle">
                        {t("No developer modules match your search.")}</td>
                    </tr>) : (filteredDeveloperModules.map((mod: any, idx: any) => (<tr key={mod.id || mod.slug || mod.module_key} className="hover:bg-surface-hover transition-colors">
                        <td className="px-4 py-3 text-fg-subtle font-mono text-[11px] tabular-nums">{idx + 1}</td>
                        <td className="px-4 py-3 font-medium text-fg whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-secondary"></span>
                            <span>{mod.name}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-fg-muted whitespace-nowrap">
                          {mod.slug || mod.module_key}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-secondary whitespace-nowrap">
                          {mod.page_path ? (<a href={mod.page_path} className="hover:underline flex items-center gap-1">
                              <span>{mod.page_path}</span>
                              <span className="text-[10px] text-fg-subtle">↗</span>
                            </a>) : (<span className="text-fg-subtle italic">{t("No direct page")}</span>)}
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-primary whitespace-nowrap">
                          {mod.api_path || '—'}
                        </td>
                        <td className="px-4 py-3 text-fg-muted max-w-xs truncate text-[11px]" title={mod.description}>
                          {mod.description || '—'}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {mod.page_path ? (<a href={mod.page_path} className="magic-btn-secondary px-2.5 py-1 text-xs inline-block">
                              {t("Open Panel")}</a>) : (<span className="text-fg-subtle text-xs italic">{t("API Only")}</span>)}
                        </td>
                      </tr>)))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}

      {viewMode === 'tables' && (<div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Total Tables")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">{totalTables}</div>
              <p className="text-[11px] text-fg-subtle">{t("PostgreSQL catalog tables")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Website Modules")}</span>
              <div className="text-xl font-semibold text-primary tabular-nums">{websiteModules}</div>
              <p className="text-[11px] text-fg-subtle">{t("Multi-tenant website tables")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Platform Core")}</span>
              <div className="text-xl font-semibold text-fg tabular-nums">{platformTables}</div>
              <p className="text-[11px] text-fg-subtle">{t("Modern SaaS platform core")}</p>
            </div>

            <div className="magic-card p-4 space-y-1">
              <span className="text-[10px] font-medium uppercase tracking-wider text-fg-subtle block">
                {t("Legacy & Old Tables")}</span>
              <div className="text-xl font-semibold text-secondary tabular-nums">{legacyTables}</div>
              <p className="text-[11px] text-fg-subtle">{t("Preserved prior system tables")}</p>
            </div>
          </div>

          <div className="magic-card overflow-hidden">
            <div className="p-4 border-b border-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-bg-subtle">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button type="button" onClick={() => setActiveFilter('all')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${activeFilter === 'all'
                ? 'bg-primary text-light'
                : 'bg-surface border border-border text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                  All Tables ({totalTables})
                </button>
                <button type="button" onClick={() => setActiveFilter('website')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${activeFilter === 'website'
                ? 'bg-primary text-light'
                : 'bg-surface border border-border text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                  Website Modules ({websiteModules})
                </button>
                <button type="button" onClick={() => setActiveFilter('platform')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${activeFilter === 'platform'
                ? 'bg-primary text-light'
                : 'bg-surface border border-border text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                  Platform Core ({platformTables})
                </button>
                <button type="button" onClick={() => setActiveFilter('legacy')} className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer tabular-nums ${activeFilter === 'legacy'
                ? 'bg-primary text-light'
                : 'bg-surface border border-border text-fg-muted hover:bg-surface-hover hover:text-fg'}`}>
                  Legacy Archive ({legacyTables})
                </button>
              </div>

              <div className="relative flex-1 max-w-sm">
                <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="input-style px-3 py-1.5 text-xs"/>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-border bg-bg-subtle text-fg-subtle font-normal uppercase tracking-wider text-[10px]">
                    <th className="px-4 py-3 whitespace-nowrap">{t("Table Name")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Mapped Module Title")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Category")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Columns")}</th>
                    <th className="px-4 py-3 whitespace-nowrap">Rows (Est.)</th>
                    <th className="px-4 py-3 whitespace-nowrap">{t("Integration Status")}</th>
                    <th className="px-4 py-3 text-right whitespace-nowrap">{t("Actions")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border text-fg-muted">
                  {loading ? (<tr>
                      <td colSpan={7} className="py-16 text-center">
                        <LoadingScreen fullScreen={false} size="sm" label="Querying PostgreSQL catalog..."/>
                      </td>
                    </tr>) : filteredTables.length === 0 ? (<tr>
                      <td colSpan={7} className="py-16 text-center text-fg-subtle">
                        <span className="text-xs font-normal">{t("No database tables match your filter.")}</span>
                      </td>
                    </tr>) : (filteredTables.map((mod: any) => (<tr key={mod.table_name} className="hover:bg-surface-hover transition-colors">
                        <td className="px-4 py-3 font-mono text-[11px] font-medium text-fg whitespace-nowrap">
                          {mod.table_name}
                        </td>
                        <td className="px-4 py-3 font-medium text-fg whitespace-nowrap">
                          {mod.module_title}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className={`magic-pill text-[10px] font-medium ${mod.category === 'website'
                    ? 'magic-pill-primary'
                    : mod.category === 'legacy'
                        ? 'magic-pill-secondary'
                        : ''}`}>
                            {mod.category === 'website'
                    ? 'Website Module'
                    : mod.category === 'legacy'
                        ? 'Legacy Archive'
                        : 'Platform Core'}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-fg-subtle whitespace-nowrap tabular-nums">
                          {mod.columns_count} {t("cols")}</td>
                        <td className="px-4 py-3 font-mono text-fg-subtle whitespace-nowrap tabular-nums">
                          ~{mod.estimated_rows}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          {mod.is_primary_module ? (<span className="text-[11px] text-primary font-medium">
                              {t("Package-Selectable")}</span>) : mod.is_legacy ? (<span className="text-[11px] text-secondary font-medium">
                              {t("Archived System Table")}</span>) : (<span className="text-[11px] text-fg-subtle italic">
                              {mod.is_child_table ? 'Sub-entity / Relation' : 'Internal System Table'}
                            </span>)}
                        </td>

                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button type="button" onClick={() => handleInspectTable(mod.table_name)} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
                            {t("Inspect & Preview")}</button>
                        </td>
                      </tr>)))}
                </tbody>
              </table>
            </div>
          </div>
        </div>)}

      {inspectingTable && (<div className="magic-card w-full flex flex-col overflow-hidden">
            <div className="p-4 border-b border-border flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-base font-medium text-fg font-mono">
                    {inspectingTable}
                  </h3>
                  {inspectData && (<span className="text-xs text-fg-muted font-medium">
                      ({inspectData.module_title})
                    </span>)}
                  {inspectData?.is_legacy && (<span className="magic-pill magic-pill-secondary text-[10px] font-medium uppercase tracking-wider">
                      {t("Legacy Archive")}</span>)}
                  {inspectData && (<span className="magic-pill text-[10px] font-mono font-medium tabular-nums">
                      {inspectData.total_rows} {t("total rows")}</span>)}
                </div>
                <p className="text-xs text-fg-subtle mt-0.5">{t("PostgreSQL definition and real-time records introspection")}</p>
              </div>

              <button type="button" onClick={() => setInspectingTable(null)} className="text-fg-subtle hover:text-fg p-1 rounded text-xs cursor-pointer">
                ✕
              </button>
            </div>

            <div className="px-4 pt-3 pb-0 border-b border-border flex gap-4">
              <button type="button" onClick={() => setInspectTab('schema')} className={`pb-2 text-xs font-medium transition-all border-b-2 cursor-pointer tabular-nums ${inspectTab === 'schema'
                ? 'border-primary text-fg'
                : 'border-transparent text-fg-subtle hover:text-fg'}`}>
                Column Schema ({inspectData?.columns?.length || 0})
              </button>
              <button type="button" onClick={() => setInspectTab('preview')} className={`pb-2 text-xs font-medium transition-all border-b-2 cursor-pointer tabular-nums ${inspectTab === 'preview'
                ? 'border-primary text-fg'
                : 'border-transparent text-fg-subtle hover:text-fg'}`}>
                Live Data Preview (Top {inspectData?.sample_rows?.length || 0})
              </button>
            </div>

            <div className="p-4 overflow-y-auto flex-1">
              {loadingSchema ? (<div className="py-12">
                  <LoadingScreen fullScreen={false} size="sm" label="Reading columns and records from PostgreSQL..."/>
                </div>) : inspectTab === 'schema' ? (inspectData?.columns && inspectData.columns.length > 0 ? (<div className="border border-border rounded-lg overflow-hidden">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-bg-subtle text-fg-subtle font-normal uppercase text-[10px] border-b border-border">
                          <th className="px-3 py-2">#</th>
                          <th className="px-3 py-2">{t("Column Name")}</th>
                          <th className="px-3 py-2">{t("Data Type")}</th>
                          <th className="px-3 py-2">{t("Nullable")}</th>
                          <th className="px-3 py-2">{t("Default Value")}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border font-mono">
                        {inspectData.columns.map((col: any, idx: any) => (<tr key={col.column_name} className="hover:bg-surface-hover">
                            <td className="px-3 py-1.5 text-fg-subtle text-[11px] tabular-nums">{idx + 1}</td>
                            <td className="px-3 py-1.5 font-medium text-fg">{col.column_name}</td>
                            <td className="px-3 py-1.5 text-fg-muted font-normal">{col.data_type}</td>
                            <td className="px-3 py-1.5">
                              <span className={`magic-pill text-[10px] font-medium ${col.is_nullable === 'YES'
                        ? 'magic-pill-secondary'
                        : ''}`}>
                                {col.is_nullable === 'YES' ? 'NULL' : 'NOT NULL'}
                              </span>
                            </td>
                            <td className="px-3 py-1.5 text-fg-subtle text-[10px] truncate max-w-xs">
                              {col.column_default || '—'}
                            </td>
                          </tr>))}
                      </tbody>
                    </table>
                  </div>) : (<p className="text-xs text-fg-subtle text-center py-6">{t("No columns found for this table.")}</p>)) : (inspectData?.sample_rows && inspectData.sample_rows.length > 0 ? (<div className="border border-border rounded-lg overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="bg-bg-subtle text-fg-subtle font-normal uppercase text-[10px] border-b border-border">
                          {Object.keys(inspectData.sample_rows[0]).map((k: any) => (<th key={k} className="px-3 py-2 whitespace-nowrap font-mono">{k}</th>))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border font-mono text-[11px]">
                        {inspectData.sample_rows.map((row: any, rIdx: any) => (<tr key={rIdx} className="hover:bg-surface-hover">
                            {Object.keys(inspectData.sample_rows[0]).map((k: any) => {
                        const val = row[k];
                        const displayVal = val === null || val === undefined
                            ? 'NULL'
                            : typeof val === 'object'
                                ? JSON.stringify(val)
                                : String(val);
                        return (<td key={k} className="px-3 py-1.5 text-fg-muted whitespace-nowrap max-w-xs truncate" title={displayVal}>
                                  {val === null || val === undefined ? (<span className="text-fg-subtle italic">NULL</span>) : (displayVal)}
                                </td>);
                    })}
                          </tr>))}
                      </tbody>
                    </table>
                  </div>) : (<div className="py-12 text-center text-fg-subtle">
                    <p className="text-xs font-normal">{t("Table currently has 0 rows recorded.")}</p>
                  </div>))}
            </div>

            <div className="p-4 border-t border-border flex justify-end">
              <button type="button" onClick={() => setInspectingTable(null)} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
                {t("Close Inspector")}</button>
            </div>
        </div>)}
    </div>);
}
