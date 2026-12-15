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
            const res = await fetch(`/api/marketing/notice-board?${params.toString()}`);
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
        URGENT: 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary',
        HIGH: 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary dark:border-secondary',
        NORMAL: 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary dark:border-primary',
        LOW: 'bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    };
    const categoryStyles: any = {
        GENERAL: 'bg-slate-100 text-slate-800 dark:bg-slate-800 dark:text-slate-200',
        URGENT: 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary/80',
        MAINTENANCE: 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary/80',
        POLICY: 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary/80',
        RELEASE: 'bg-primary/10 text-primary dark:bg-primary/90 dark:text-primary/80',
    };
    const effectiveDev = currentDeveloper || user;
    return (<div className="w-full space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-medium text-slate-900 dark:text-white tracking-tight">
              {t("Developer Notice Board")}</h1>

          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Internal company notices, technical bulletins, and role-assigned engineering updates.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <button type="button" onClick={fetchNotices} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-normal transition-colors cursor-pointer flex items-center gap-1.5">
            <FiRefreshCw className="text-xs"/>
            <span>{t("Refresh")}</span>
          </button>

          {canManage && (<Link href="/developer/notices" className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-normal transition-colors flex items-center gap-1.5">
              <FiEdit3 className="text-xs"/>
              <span>{t("Manage Notices")}</span>
            </Link>)}
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs">
        <Link href="/developer/notice-board" className="px-3 py-1.5 rounded font-medium bg-slate-900 text-white dark:bg-white dark:text-slate-900">
          {t("Notice Board")}</Link>
        <Link href="/developer/notices" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("Company Notices")}</Link>
        <Link href="/developer/tasks" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("Tasks & Sprints")}</Link>
        <Link href="/developer/chats" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {t("Internal Chat")}</Link>
      </div>

      {effectiveDev && (<div className="bg-slate-50 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-800 rounded p-3 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 flex items-center justify-center font-medium text-xs">
              {effectiveDev.name ? effectiveDev.name.charAt(0).toUpperCase() : 'D'}
            </div>
            <div>
              <div className="font-medium text-slate-900 dark:text-white">
                {effectiveDev.name}
                <span className="text-slate-400 font-normal ml-2">({effectiveDev.email})</span>
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400 font-normal">
                {t("Assigned Role")}{":"}{' '}<span className="font-medium text-slate-800 dark:text-slate-200">{effectiveDev.roleName || 'Platform Developer'}</span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button type="button" onClick={() => {
                setActiveTab('MY_ROLE');
                setSelectedRole('ALL');
            }} className={`px-3 py-1.5 rounded text-xs transition-colors cursor-pointer font-medium ${activeTab === 'MY_ROLE'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'}`}>
              For My Role ({stats.my_role_notices})
            </button>
            <button type="button" onClick={() => {
                setActiveTab('ALL');
                setSelectedRole('ALL');
            }} className={`px-3 py-1.5 rounded text-xs transition-colors cursor-pointer font-normal ${activeTab === 'ALL'
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 border border-slate-200 dark:border-slate-700 hover:bg-slate-100'}`}>
              All Notices ({stats.total_notices})
            </button>
          </div>
        </div>)}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Total Bulletins")}</span>
            <FiBell className="text-primary text-sm"/>
          </div>
          <div className="text-xl font-medium text-slate-900 dark:text-white">
            {stats.total_notices}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Active notices")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Pinned Notices")}</span>
            <FiBookmark className="text-secondary text-sm"/>
          </div>
          <div className="text-xl font-medium text-slate-900 dark:text-white">
            {stats.pinned_notices}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Important announcements")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Urgent Alerts")}</span>
            <FiAlertCircle className="text-secondary text-sm"/>
          </div>
          <div className="text-xl font-medium text-slate-900 dark:text-white">
            {stats.urgent_notices}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Priority bulletins")}</span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 dark:text-slate-400 mb-1">
            <span className="text-xs font-normal">{t("Role Updates")}</span>
            <FiUser className="text-primary text-sm"/>
          </div>
          <div className="text-xl font-medium text-slate-900 dark:text-white">
            {stats.my_role_notices}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{t("Targeted to your role")}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs space-y-3">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1 flex items-center gap-1">
              <FiFilter className="text-xs"/>
              <span>{t("Category")}{":"}</span>
            </span>
            {categories.map((cat: any) => (<button key={cat} type="button" onClick={() => setSelectedCategory(cat)} className={`px-2.5 py-1 rounded text-xs transition-colors cursor-pointer ${selectedCategory === cat
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 font-normal'}`}>
                {cat}
              </button>))}
          </div>

          <form onSubmit={handleSearchSubmit} className="flex items-center gap-2">
            <input type="text" value={searchQuery} onChange={(e: any) => setSearchQuery(e.target.value)} className="w-full sm:w-64 px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"/>
            <button type="submit" className="px-3 py-1.5 rounded bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-xs font-normal hover:bg-slate-800 cursor-pointer">
              {t("Search")}</button>
          </form>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 dark:border-slate-800 text-xs">
          <div className="flex items-center gap-2">
            <label className="text-slate-500 font-normal">{t("Target Role")}{":"}</label>
            <select value={selectedRole} onChange={(e: any) => {
            setSelectedRole(e.target.value);
            setActiveTab('FILTERED');
        }} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-normal text-slate-700 dark:text-slate-300 cursor-pointer">
              <option value="ALL">{t("All Target Roles")}</option>
              {roles.map((r: any) => (<option key={r.slug} value={r.name}>
                  {r.name}
                </option>))}
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label className="text-slate-500 font-normal">{t("Priority Level")}{":"}</label>
            <select value={selectedPriority} onChange={(e: any) => setSelectedPriority(e.target.value)} className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-normal text-slate-700 dark:text-slate-300 cursor-pointer">
              {priorities.map((p: any) => (<option key={p} value={p}>
                  {p}
                </option>))}
            </select>
          </div>
        </div>
      </div>

      {loading && notices.length === 0 ? (<LoadingScreen message="Loading notices..."/>) : notices.length === 0 ? (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-12 text-center space-y-2 shadow-xs">
          <FiBell className="text-3xl text-slate-300 dark:text-slate-600 mx-auto"/>
          <h3 className="text-sm font-medium text-slate-800 dark:text-slate-200">
            {t("No notices found")}</h3>
          <p className="text-xs text-slate-400 font-normal max-w-sm mx-auto">
            {t("There are currently no announcements matching your selected category, role, or search filter.")}</p>
        </div>) : (<div className="space-y-4">
          {notices.map((notice: any) => {
                const isPinned = Boolean(notice.is_pinned);
                const isTargetMyRole = effectiveDev && (notice.target_role === 'ALL' ||
                    String(notice.target_role).toLowerCase() === String(effectiveDev.roleName).toLowerCase() ||
                    String(notice.target_role).toLowerCase() === String(effectiveDev.roleSlug).toLowerCase());
                return (<div key={notice.id} className={`bg-white dark:bg-slate-900 border rounded shadow-xs p-5 transition-all space-y-3 ${isPinned
                        ? 'border-secondary/40 dark:border-secondary ring-1 ring-secondary/25 dark:ring-secondary'
                        : 'border-slate-200 dark:border-slate-800'}`}>
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {isPinned && (<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary/80 text-[10px] font-medium">
                          <FiBookmark className="text-[10px]"/>
                          <span>{t("Pinned Announcement")}</span>
                        </span>)}

                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-normal uppercase ${categoryStyles[notice.category] || categoryStyles.GENERAL}`}>
                        {notice.category}
                      </span>

                      <span className={`inline-block px-2 py-0.5 rounded border text-[10px] font-normal ${priorityStyles[notice.priority] || priorityStyles.NORMAL}`}>
                        {notice.priority}
                      </span>

                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 text-[10px] font-normal">
                        <FiTag className="text-[10px]"/>
                        <span>{t("Target")}{":"}{' '}{notice.target_role || 'All Roles'}</span>
                      </span>

                      {isTargetMyRole && (<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-primary/10 text-primary dark:bg-primary/90 dark:text-primary text-[10px] font-medium">
                          <FiCheck className="text-[10px]"/>
                          <span>{t("For Your Role")}</span>
                        </span>)}
                    </div>

                    <h2 className="text-base sm:text-lg font-medium text-slate-900 dark:text-white pt-1">
                      {notice.title}
                    </h2>
                  </div>

                  <button type="button" onClick={() => handleCopyNotice(notice)} className="self-start px-2 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-normal transition-colors cursor-pointer flex items-center gap-1">
                    {copiedId === notice.id ? (<>
                        <FiCheck className="text-primary text-xs"/>
                        <span className="text-primary">{t("Copied")}</span>
                      </>) : (<>
                        <FiCopy className="text-xs"/>
                        <span>{t("Copy")}</span>
                      </>)}
                  </button>
                </div>

                <div className="text-xs sm:text-sm text-slate-700 dark:text-slate-300 font-normal leading-relaxed prose prose-xs sm:prose-sm dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(notice.content) }}/>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px] text-slate-400 font-normal">
                  <div className="flex items-center gap-2">
                    <FiUser className="text-xs"/>
                    <span>
                      {t("Posted by")}{' '}<strong className="text-slate-600 dark:text-slate-300 font-medium">{notice.author_name || 'Engineering Lead'}</strong> ({notice.author_role})
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="flex items-center gap-1">
                      <FiCalendar className="text-xs"/>
                      <span>{new Date(notice.created_at).toLocaleDateString()}</span>
                    </div>

                    {notice.expires_at && (<div className="flex items-center gap-1 text-secondary">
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
