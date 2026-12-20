'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import NoticeEditor from 'src/component/marketing/developer/NoticeEditor';
import { sanitizeHtml } from 'src/lib/security/sanitizeHtml';
import { FiBell, FiPlus, FiTrash2, FiBookmark, FiShield, FiArrowLeft, FiRefreshCw, FiAlertCircle, FiCheckCircle, FiInfo, FiCalendar, FiUser, FiExternalLink } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperNoticesPage() {
  const { t } = useTranslation('common');
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Boolean(user?.is_owner) || Number(user?.id) === 1 || Number(user?.role_id) === 1 || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('notices') || permissions.includes('notice');
    const [confirmDeleteNoticeId, setConfirmDeleteNoticeId] = useState<any>(null);
    const [notices, setNotices] = useState<any>([]);
    const [canManage, setCanManage] = useState<any>(false);
    const [loading, setLoading] = useState<any>(true);
    const [categoryFilter, setCategoryFilter] = useState<any>('ALL');
    const [showCreatePanel, setShowCreatePanel] = useState<any>(false);
    const [createForm, setCreateForm] = useState<any>({
        title: '',
        content: '',
        priority: 'NORMAL',
        category: 'GENERAL',
        is_pinned: false,
        target_role: 'ALL',
    });
    const [savingNotice, setSavingNotice] = useState<any>(false);
    const fetchNotices = async (showLoading: any = true) => {
        try {
            if (showLoading)
                setLoading(true);
            const res = await fetch('/api/developer/notices');
            const data = await res.json();
            if (data.success) {
                setNotices(data.notices || []);
                setCanManage(Boolean(data.canManage));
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
        if (isAuthorized) {
            fetchNotices();
        }
    }, [isAuthorized]);
    const handleCreateNotice = async (e: any) => {
        e.preventDefault();
        try {
            setSavingNotice(true);
            const res = await fetch('/api/developer/notices', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(createForm),
            });
            const data = await res.json();
            if (data.success) {
                setShowCreatePanel(false);
                setCreateForm({
                    title: '',
                    content: '',
                    priority: 'NORMAL',
                    category: 'GENERAL',
                    is_pinned: false,
                    target_role: 'ALL',
                });
                fetchNotices(false);
            }
            else {
                console.warn(data.error || 'Failed to post notice');
            }
        }
        catch (err: any) {
            console.warn(err.message);
        }
        finally {
            setSavingNotice(false);
        }
    };
    const handleTogglePin = async (notice: any) => {
        try {
            const res = await fetch(`/api/developer/notices/${notice.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ is_pinned: !notice.is_pinned }),
            });
            const data = await res.json();
            if (data.success) {
                fetchNotices(false);
            }
        }
        catch (err: any) {
            console.error(err);
        }
    };
    const handleDeleteNotice = async (id: any) => {
        try {
            const res = await fetch(`/api/developer/notices/${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setConfirmDeleteNoticeId(null);
                fetchNotices(false);
            }
            else {
                console.warn(data.error || 'Failed to delete notice');
            }
        }
        catch (err: any) {
            console.warn(err.message);
        }
    };
    const getPriorityStyle = (priority: any) => {
        switch (String(priority || '').toUpperCase()) {
            case 'URGENT':
                return 'magic-pill-primary';
            case 'HIGH':
                return 'magic-pill-primary';
            case 'NORMAL':
                return 'magic-pill-secondary';
            case 'LOW':
                return 'bg-surface-muted text-fg-muted border-border';
            default:
                return 'bg-surface-muted text-fg-muted border-border';
        }
    };
    if (!isAuthorized && user) {
        return (<div className="min-h-[60vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full magic-card border-primary-border p-6 text-center">
          <div className="w-12 h-12 mx-auto mb-3 rounded-full bg-primary-soft text-primary border border-primary-border flex items-center justify-center text-xl">
            <FiShield />
          </div>
          <h2 className="text-base font-semibold tracking-tight text-fg mb-1">{t("Access Restricted")}</h2>
          <p className="text-xs text-fg-muted mb-4">{t("You require notices permissions to view company announcements.")}</p>
          <Link href="/developer/overview" className="magic-btn-primary py-1.5 px-3 text-xs">
            <FiArrowLeft /> {t("Return to Overview")}</Link>
        </div>
      </div>);
    }
    const filteredNotices = notices.filter((n: any) => {
        if (categoryFilter === 'ALL')
            return true;
        return String(n.category || '').toUpperCase() === categoryFilter;
    });
    const pinnedNotices = filteredNotices.filter((n: any) => Boolean(n.is_pinned));
    const regularNotices = filteredNotices.filter((n: any) => !n.is_pinned);
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 magic-card p-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t("Company Notices & Bulletins")}</h1>

          </div>
          <p className="text-xs text-fg-muted">
            {t("Internal engineering announcements, maintenance schedules, and operational notices.")}</p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <Link href="/developer/notice-board" className="magic-btn-secondary py-1.5 px-3 text-xs">
            <FiExternalLink />
            <span>{t("Notice Board")}</span>
          </Link>

          <button type="button" onClick={() => fetchNotices(true)} className="magic-btn-secondary p-1.5 text-xs cursor-pointer" title={t("Refresh Notices")}>
            <FiRefreshCw />
          </button>

          {canManage && (<button type="button" onClick={() => setShowCreatePanel(!showCreatePanel)} className="magic-btn-primary py-1.5 px-3 text-xs cursor-pointer">
              <FiPlus />
              <span>{showCreatePanel ? 'Close Form' : 'Publish Notice'}</span>
            </button>)}
        </div>
      </div>

      {showCreatePanel && (<div className="magic-card p-5 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-border">
            <div>
              <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Publish New Company Notice")}</h3>
              <p className="text-[11px] text-fg-muted">{t("Post an official memo or maintenance bulletin for the team")}</p>
            </div>
            <button type="button" onClick={() => setShowCreatePanel(false)} className="text-fg-muted hover:text-fg text-xs cursor-pointer">
              {t("Close")}</button>
          </div>

          <form onSubmit={handleCreateNotice} className="space-y-3 text-xs">
            <div>
              <label className="block text-xs font-medium text-fg mb-1">
                {t("Notice Title")}{" *"}</label>
              <input type="text" required value={createForm.title} onChange={(e: any) => setCreateForm({ ...createForm, title: e.target.value })} className="input-style py-1.5 text-xs"/>
            </div>

            <div>
              <label className="block text-xs font-medium text-fg mb-1">
                {t("Content & Message")}{" *"}</label>
              <NoticeEditor value={createForm.content} onChange={(html: any) => setCreateForm({ ...createForm, content: html })}/>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-fg mb-1">{t("Category")}</label>
                <select value={createForm.category} onChange={(e: any) => setCreateForm({ ...createForm, category: e.target.value })} className="input-style py-1.5 text-xs">
                  <option value="GENERAL">{t("General")}</option>
                  <option value="ANNOUNCEMENT">{t("Announcement")}</option>
                  <option value="MAINTENANCE">{t("Maintenance")}</option>
                  <option value="SECURITY">{t("Security")}</option>
                  <option value="POLICY">{t("Policy")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-fg mb-1">{t("Priority")}</label>
                <select value={createForm.priority} onChange={(e: any) => setCreateForm({ ...createForm, priority: e.target.value })} className="input-style py-1.5 text-xs">
                  <option value="LOW">{t("Low")}</option>
                  <option value="NORMAL">{t("Normal")}</option>
                  <option value="HIGH">{t("High")}</option>
                  <option value="URGENT">{t("Urgent")}</option>
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input type="checkbox" id="pinNotice" checked={createForm.is_pinned} onChange={(e: any) => setCreateForm({ ...createForm, is_pinned: e.target.checked })} className="rounded border-border accent-primary w-4 h-4 cursor-pointer"/>
              <label htmlFor="pinNotice" className="text-xs text-fg cursor-pointer">
                {t("Pin this notice as an alert banner at the top of the board")}</label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-border">
              <button type="button" onClick={() => setShowCreatePanel(false)} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
                {t("Cancel")}</button>
              <button type="submit" disabled={savingNotice} className="magic-btn-primary py-1.5 px-4 text-xs disabled:opacity-50 cursor-pointer">
                {savingNotice ? 'Posting...' : 'Publish Notice'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="magic-card p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-semibold text-fg-muted">{t("Category")}{":"}</span>
          {['ALL', 'ANNOUNCEMENT', 'MAINTENANCE', 'SECURITY', 'GENERAL'].map((cat: any) => (<button key={cat} type="button" onClick={() => setCategoryFilter(cat)} className={`px-2.5 py-1 rounded-md font-medium transition-colors cursor-pointer ${categoryFilter === cat
                ? 'bg-primary text-light'
                : 'bg-surface-muted text-fg-muted hover:text-fg hover:bg-surface-hover'}`}>
              {cat === 'ALL' ? 'All Bulletins' : cat.charAt(0) + cat.slice(1).toLowerCase()}
            </button>))}
        </div>

        <div className="text-xs text-fg-muted font-mono tabular-nums">
          {filteredNotices.length} {t("notices")}</div>
      </div>

      {loading ? (<div className="py-16 text-center">
          <LoadingScreen fullScreen={false} size="sm" label="Loading notices..."/>
        </div>) : (<div className="space-y-4">
          {pinnedNotices.length > 0 && (<div className="space-y-3">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary">
                <FiBookmark className="text-sm"/>
                <span>Pinned Announcements ({pinnedNotices.length})</span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {pinnedNotices.map((n: any) => (<div key={n.id} className="p-4 rounded-xl border border-primary-border bg-primary-soft/50 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-xs text-fg">{n.title}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {canManage && (<button type="button" onClick={() => handleTogglePin(n)} className="text-primary hover:opacity-80 p-1 cursor-pointer" title={t("Unpin notice")}>
                            <FiBookmark className="fill-current text-xs"/>
                          </button>)}
                        {canManage && (confirmDeleteNoticeId === n.id ? (<span className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleDeleteNotice(n.id)} className="magic-btn-primary py-0.5 px-1.5 text-[10px] cursor-pointer">
                              {t("Confirm")}</button>
                            <button type="button" onClick={() => setConfirmDeleteNoticeId(null)} className="magic-btn-secondary py-0.5 px-1.5 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </span>) : (<button type="button" onClick={() => setConfirmDeleteNoticeId(n.id)} className="text-primary hover:opacity-80 p-1 cursor-pointer" title={t("Delete notice")}>
                            <FiTrash2 className="text-xs"/>
                          </button>))}
                      </div>
                    </div>

                    <div className="text-xs text-fg leading-relaxed font-normal prose prose-xs dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.content) }}/>

                    <div className="flex items-center justify-between pt-2 border-t border-primary-border text-[10px] text-fg-muted font-mono tabular-nums">
                      <span>{n.creator_name || 'Engineering Staff'}</span>
                      <span>{new Date(n.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>))}
              </div>
            </div>)}

          <div className="space-y-3">
            {pinnedNotices.length > 0 && (<div className="text-xs font-bold uppercase tracking-wider text-fg-muted">
                {t("Recent Notices")}</div>)}

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {regularNotices.length === 0 && pinnedNotices.length === 0 ? (<div className="col-span-full py-16 text-center text-fg-subtle text-xs">
                  {t("No company notices found matching this category.")}</div>) : (regularNotices.map((n: any) => (<div key={n.id} className="magic-card p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className={`magic-pill text-[9px] font-bold uppercase ${getPriorityStyle(n.priority)}`}>
                          {n.priority}
                        </span>
                        <span className="font-semibold text-xs text-fg">{n.title}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        {canManage && (<button type="button" onClick={() => handleTogglePin(n)} className="text-fg-muted hover:text-fg p-1 cursor-pointer" title={t("Pin notice to top")}>
                            <FiBookmark className="text-xs"/>
                          </button>)}
                        {canManage && (confirmDeleteNoticeId === n.id ? (<span className="inline-flex items-center gap-1">
                            <button type="button" onClick={() => handleDeleteNotice(n.id)} className="magic-btn-primary py-0.5 px-1.5 text-[10px] cursor-pointer">
                              {t("Confirm")}</button>
                            <button type="button" onClick={() => setConfirmDeleteNoticeId(null)} className="magic-btn-secondary py-0.5 px-1.5 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </span>) : (<button type="button" onClick={() => setConfirmDeleteNoticeId(n.id)} className="text-primary hover:opacity-80 p-1 cursor-pointer" title={t("Delete notice")}>
                            <FiTrash2 className="text-xs"/>
                          </button>))}
                      </div>
                    </div>

                    <div className="text-xs text-fg-muted leading-relaxed font-normal prose prose-xs dark:prose-invert max-w-none" dangerouslySetInnerHTML={{ __html: sanitizeHtml(n.content) }}/>

                    <div className="flex items-center justify-between pt-2 border-t border-border text-[10px] text-fg-subtle font-mono tabular-nums">
                      <span>{n.creator_name || 'Staff'}</span>
                      <span>{new Date(n.created_at).toLocaleDateString()}</span>
                    </div>
                  </div>)))}
            </div>
          </div>
        </div>)}
    </div>);
}
