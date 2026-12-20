'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import { sanitizeHtml } from 'src/lib/security/sanitizeHtml';
import { FiBell, FiBookmark, FiShield, FiRefreshCw, FiCalendar, FiUser, FiCheckCircle, FiAlertCircle, FiFilter, FiTag, FiArrowRight, FiCopy, FiCheck, FiEdit3 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperNoticeBoardPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const canManage = Boolean(permissions.includes('notices') ||
        permissions.includes('*') ||
        user?.is_owner ||
        Number(user?.role_id) === 1 ||
        Number(user?.id) === 1);
    const [notices, setNotices] = useState<any>([]);
    const [currentDeveloper, setCurrentDeveloper] = useState<any>(null);
    const [roles, setRoles] = useState<any>([]);
    const [stats, setStats] = useState<any>({
        total_notices: 0,
        pinned_notices: 0,
        urgent_notices: 0,
        my_role_notices: 0,
    });
    const [loading, setLoading] = useState<any>(true);
    const [activeTab, setActiveTab] = useState<any>('ALL');
    const [selectedRole, setSelectedRole] = useState<any>('ALL');
    const [selectedCategory, setSelectedCategory] = useState<any>('ALL');
    const [selectedPriority, setSelectedPriority] = useState<any>('ALL');
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [copiedId, setCopiedId] = useState<any>(null);
    const fetchNotices = async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (activeTab === 'MY_ROLE') {
                params.append('role', 'MY_ROLE' as any);
            }
            else if (selectedRole !== 'ALL') {
                params.append('role', selectedRole as any);
            }
            if (selectedCategory !== 'ALL') {
                params.append('category', selectedCategory as any);
            }
            if (selectedPriority !== 'ALL') {
                params.append('priority', selectedPriority as any);
            }
            if (searchQuery.trim()) {
                params.append('search', searchQuery.trim() as any);
            }
            const res = await fetch(`/api/developer/notice-board?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setNotices(data.notices || []);
                setCurrentDeveloper(data.currentDeveloper || null);
                setRoles(data.roles || []);
                setStats(data.stats || {
                    total_notices: 0,
                    pinned_notices: 0,
                    urgent_notices: 0,
                    my_role_notices: 0,
                });
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchNotices();
    }, [activeTab, selectedRole, selectedCategory, selectedPriority]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        fetchNotices();
    };
    const handleCopyNotice = (notice: any) => {
        const text = `${notice.title}\n\n${notice.content}\n\nCategory: ${notice.category} | Priority: ${notice.priority} | Target: ${notice.target_role}`;
        navigator.clipboard.writeText(text);
        setCopiedId(notice.id);
        setTimeout(() => setCopiedId(null), 2500);
    };
    const categories = ['ALL', 'GENERAL', 'URGENT', 'MAINTENANCE', 'POLICY', 'RELEASE'];
    const priorities = ['ALL', 'NORMAL', 'HIGH', 'URGENT', 'LOW'];
    const priorityStyles: any = {
        URGENT: 'magic-pill-primary',
        HIGH: 'magic-pill-primary',
        NORMAL: 'magic-pill-secondary',
        LOW: 'bg-surface-muted text-fg-muted border-border',
    };
    const categoryStyles: any = {
        GENERAL: 'bg-surface-muted text-fg border-border',
        URGENT: 'bg-primary-soft text-primary border-primary-border',
        MAINTENANCE: 'bg-primary-soft text-primary border-primary-border',
        POLICY: 'bg-surface-muted text-fg border-border',
        RELEASE: 'bg-secondary-soft text-secondary border-secondary-border',
    };
    const effectiveDev = currentDeveloper || user;
    return (<div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 magic-card p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight">
              {t("Developer Notice Board")}</h1>

          </div>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Internal company notices, technical bulletins, and role-assigned engineering updates.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={fetchNotices} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
            <FiRefreshCw className="text-xs"/>
            <span>{t("Refresh")}</span>
          </button>

          {canManage && (<Link href="/developer/notices" className="magic-btn-primary py-1.5 px-3 text-xs">
              <FiEdit3 className="text-xs"/>
              <span>{t("Manage Notices")}</span>
            </Link>)}
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-2.5 overflow-x-auto text-xs">
        <Link href="/developer/notice-board" className="px-3 py-1.5 rounded-md font-medium bg-primary text-light">
          {t("Notice Board")}</Link>
        <Link href="/developer/notices" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("Company Notices")}</Link>
        <Link href="/developer/tasks" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("Tasks & Sprints")}</Link>
        <Link href="/developer/chats" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {t("Internal Chat")}</Link>
      </div>

      {effectiveDev && (<div className="magic-card bg-bg-subtle p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary text-light flex items-center justify-center font-semibold text-xs">
              {effectiveDev.name ? effectiveDev.name.charAt(0).toUpperCase() : 'D'}
            </div>
            <div>
              <div className="font-medium text-fg">
                {effectiveDev.name}
                <span className="text-fg-muted font-normal ml-2">({effectiveDev.email})</span>
              </div>
              <div className="text-[11px] text-fg-muted font-normal">
                {t("Assigned Role")}{":"}{' '}<span className="font-medium text-fg">{effectiveDev.roleName || 'Platform Developer'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => {
                setActiveTab('MY_ROLE');
                setSelectedRole('ALL');
            }} className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer font-medium tabular-nums ${activeTab === 'MY_ROLE'
                ? 'bg-primary text-light'
                : 'bg-surface text-fg border border-border hover:bg-surface-hover'}`}>
              For My Role ({stats.my_role_notices})
            </button>
            <button type="button" onClick={() => {
                setActiveTab('ALL');
                setSelectedRole('ALL');
            }} className={`px-3 py-1.5 rounded-md text-xs transition-colors cursor-pointer tabular-nums ${activeTab === 'ALL'
                ? 'bg-primary text-light font-medium'
                : 'bg-surface text-fg border border-border hover:bg-surface-hover font-normal'}`}>
              All Notices ({stats.total_notices})
            </button>
          </div>
        </div>)}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Total Bulletins")}</span>
            <FiBell className="text-secondary text-sm"/>
          </div>
          <div className="text-xl font-semibold text-fg tabular-nums">
            {stats.total_notices}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Active notices")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Pinned Notices")}</span>
            <FiBookmark className="text-primary text-sm"/>
          </div>
          <div className="text-xl font-semibold text-fg tabular-nums">
            {stats.pinned_notices}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Important announcements")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Urgent Alerts")}</span>
            <FiAlertCircle className="text-primary text-sm"/>
          </div>
          <div className="text-xl font-semibold text-fg tabular-nums">
            {stats.urgent_notices}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Priority bulletins")}</span>
        </div>

        <div className="magic-card p-4">
          <div className="flex items-center justify-between text-fg-muted mb-1">
            <span className="text-xs font-normal">{t("Role Updates")}</span>
            <FiUser className="text-secondary text-sm"/>
          </div>
          <div className="text-xl font-semibold text-fg tabular-nums">
            {stats.my_role_notices}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal">{t("Targeted to your role")}</span>
        </div>
      </div>

      <div className="magic-card p-4 space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-fg-muted mr-1 flex items-center gap-1">
              <FiFilter className="text-xs"/>
              <span>{t("Category")}{":"}</span>
            </span>
            {categories.map((cat: any) => (<button key={cat} type="button" onClick={() => setSelectedCategory(cat)} className={`px-2.5 py-1 rounded-md text-xs transition-colors cursor-pointer ${selectedCategory === cat
                ? 'bg-primary text-light font-medium'
                : 'bg-surface-muted text-fg-muted hover:text-fg hover:bg-surface-hover font-normal'}`}>
                {cat}
              </button>))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="input-style w-full sm:w-64 py-1.5 text-xs"/>
            <button type="submit" className="magic-btn-primary py-1.5 px-3 text-xs cursor-pointer">
              {t("Search")}</button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-border text-xs">
          <div className="flex items-center gap-2">
            <label className="text-fg-muted font-normal">{t("Target Role")}{":"}</label>
            <select value={selectedRole} onChange={(e: any) => {
            setSelectedRole(e.target.value);
            setActiveTab('FILTERED');
        }} className="input-style w-auto py-1 px-2.5 text-xs cursor-pointer">
              <option value="ALL">{t("All Target Roles")}</option>
              {roles.map((r: any) => (<option key={r.slug} value={r.name}>
                  {r.name}
                </option>))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-fg-muted font-normal">{t("Priority Level")}{":"}</label>
            <select value={selectedPriority} onChange={(e: any) => setSelectedPriority(e.target.value)} className="input-style w-auto py-1 px-2.5 text-xs cursor-pointer">
              {priorities.map((p: any) => (<option key={p} value={p}>
                  {p}
                </option>))}
            </select>
          </div>
        </div>
      </div>

      {loading && notices.length === 0 ? (<LoadingScreen message="Loading notices..."/>) : notices.length === 0 ? (<div className="magic-card p-12 text-center space-y-2">
          <FiBell className="text-3xl text-fg-subtle mx-auto"/>
          <h3 className="text-sm font-medium text-fg">
            {t("No notices found")}</h3>
          <p className="text-xs text-fg-muted font-normal max-w-sm mx-auto">
            {t("There are currently no announcements matching your selected category, role, or search filter.")}</p>
        </div>) : (<div className="space-y-4">
          {notices.map((notice: any) => {
                const isPinned = Boolean(notice.is_pinned);
                const isTargetMyRole = effectiveDev && (notice.target_role === 'ALL' ||
                    String(notice.target_role).toLowerCase() === String(effectiveDev.roleName).toLowerCase() ||
                    String(notice.target_role).toLowerCase() === String(effectiveDev.roleSlug).toLowerCase());
                return (<div key={notice.id} className={`magic-card p-5 space-y-3 ${isPinned
                        ? 'border-primary-border bg-primary-soft/40'
                        : ''}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isPinned && (<span className="magic-pill magic-pill-primary text-[10px]">
                          <FiBookmark className="text-[10px]"/>
                          <span>{t("Pinned Announcement")}</span>
                        </span>)}

                      <span className={`magic-pill text-[10px] uppercase ${categoryStyles[notice.category] || categoryStyles.GENERAL}`}>
                        {notice.category}
                      </span>

                      <span className={`magic-pill text-[10px] ${priorityStyles[notice.priority] || priorityStyles.NORMAL}`}>
                        {notice.priority}
                      </span>

                      <span className="magic-pill text-[10px]">
                        <FiTag className="text-[10px]"/>
                        <span>{t("Target")}{":"}{' '}{notice.target_role || 'All Roles'}</span>
                      </span>

                      {isTargetMyRole && (<span className="magic-pill magic-pill-secondary text-[10px]">
                          <FiCheck className="text-[10px]"/>
                          <span>{t("For Your Role")}</span>
                        </span>)}
                    </div>

                    <h2 className="text-base sm:text-lg font-semibold tracking-tight text-fg pt-1">
                      {notice.title}
                    </h2>
                  </div>

                  <button type="button" onClick={() => handleCopyNotice(notice)} className="self-start magic-btn-secondary py-1 px-2.5 text-[11px] cursor-pointer">
                    {copiedId === notice.id ? (<>
                        <FiCheck className="text-secondary text-xs"/>
                        <span className="text-secondary">{t("Copied")}</span>
                      </>) : (<>
                        <FiCopy className="text-xs"/>
                        <span>{t("Copy")}</span>
                      </>)}
                  </button>
                </div>

                <div className="text-xs sm:text-sm text-fg font-normal leading-relaxed prose prose-xs sm:prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(notice.content) }}/>

                <div className="pt-3 border-t border-border flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-fg-muted font-normal">
                  <div className="flex items-center gap-2">
                    <FiUser className="text-xs"/>
                    <span>
                      {t("Posted by")}{' '}<strong className="text-fg font-medium">{notice.author_name || 'Engineering Lead'}</strong> ({notice.author_role})
                    </span>
                  </div>

                  <div className="flex items-center gap-3 tabular-nums">
                    <div className="flex items-center gap-1">
                      <FiCalendar className="text-xs"/>
                      <span>{new Date(notice.created_at).toLocaleDateString()}</span>
                    </div>

                    {notice.expires_at && (<div className="flex items-center gap-1 text-primary">
                        <FiAlertCircle className="text-xs"/>
                        <span>{t("Valid until")}{":"}{' '}{new Date(notice.expires_at).toLocaleDateString()}</span>
                      </div>)}
                  </div>
                </div>
              </div>);
            })}
        </div>)}
    </div>);
}
