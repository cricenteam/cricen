'use client';
import { useState, useEffect, useContext, useCallback } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import { SITE_NAME } from 'src/lib/database/secret';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

const formatDateTime = (val: any) => {
    if (!val) return '-';
    try {
        const d = new Date(val);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        });
    } catch {
        return '-';
    }
};

const formatDate = (val: any) => {
    if (!val) return '-';
    try {
        const d = new Date(val);
        if (isNaN(d.getTime())) return '-';
        return d.toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
        });
    } catch {
        return '-';
    }
};

const priorityClass = (priority: any) => {
    const p = String(priority || '').toLowerCase();
    if (p === 'urgent' || p === 'high' || p === 'medium') {
        return 'bg-primary-soft text-primary border-primary-border';
    }
    return 'bg-surface-muted text-fg-muted border-border';
};

const statusClass = (status: any) => {
    const s = String(status || '').toLowerCase();
    if (s === 'completed' || s === 'done' || s === 'success' || s === 'in_progress' || s === 'in-progress' || s === 'review') {
        return 'bg-secondary-soft text-secondary border-secondary-border';
    }
    if (s === 'failed' || s === 'failed_login') {
        return 'bg-primary-soft text-primary border-primary-border';
    }
    return 'bg-surface-muted text-fg-muted border-border';
};

export default function DeveloperConsolePage() {
  const { t: __t } = useTranslation('common');
    const { user: contextUser } = useContext<any>(Context) || {};
    const [developer, setDeveloper] = useState<any>(contextUser || null);
    const [sessions, setSessions] = useState<any[]>([]);
    const [loginActivities, setLoginActivities] = useState<any[]>([]);
    const [notices, setNotices] = useState<any[]>([]);
    const [pendingChats, setPendingChats] = useState<any[]>([]);
    const [tasks, setTasks] = useState<any[]>([]);
    const [activityLogs, setActivityLogs] = useState<any[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [refreshing, setRefreshing] = useState<boolean>(false);

    const loadConsole = useCallback(async (isRefresh = false) => {
        if (isRefresh) setRefreshing(true);
        else setLoading(true);
        try {
            const res = await fetch('/api/developer/console');
            const json = await res.json();
            if (json?.success) {
                if (json.developer) setDeveloper(json.developer);
                setSessions(Array.isArray(json.sessions) ? json.sessions : []);
                setLoginActivities(Array.isArray(json.loginActivities) ? json.loginActivities : []);
                setNotices(Array.isArray(json.notices) ? json.notices : []);
                setPendingChats(Array.isArray(json.pendingChats) ? json.pendingChats : []);
                setTasks(Array.isArray(json.tasks) ? json.tasks : []);
                setActivityLogs(Array.isArray(json.activityLogs) ? json.activityLogs : []);
            }
        } catch (err) {
            console.error('Error loading developer console:', err);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        loadConsole(false);
    }, [loadConsole]);

    const activeDev = developer || contextUser;

    if (loading && !activeDev) {
        return <LoadingScreen fullScreen={false} label="Loading developer console..."/>;
    }

    if (!activeDev) {
        return (
            <div className="w-full magic-card p-6 text-center space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-fg">{__t("Session Unavailable")}</h2>
                <p className="text-fg-muted font-normal">
                    {__t("Unable to locate active developer credentials. Please login to continue.")}</p>
                <div>
                    <Link href="/developer-auth/login" className="magic-btn-primary text-xs">
                        {__t("Go to Login")}</Link>
                </div>
            </div>
        );
    }

    const roleName = activeDev.role_name || activeDev.roleName || activeDev.role || 'Developer';
    const isActive = activeDev.isActive !== false && activeDev.is_active !== false;
    const isVerified = Boolean(activeDev.isVerified || activeDev.email_verified || activeDev.is_verified);
    const twoFactorEnabled = Boolean(activeDev.two_factor_enabled);
    const openTasksCount = tasks.filter((t) => !['completed', 'done', 'closed'].includes(String(t.status || '').toLowerCase())).length;
    const totalUnreadChats = pendingChats.reduce((sum, c) => sum + Number(c.unread_count || 0), 0);

    return (
        <div className="w-full space-y-4 text-xs text-fg">
            <div className="magic-card p-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`magic-pill text-[10px] ${isActive ? 'magic-pill-secondary' : 'magic-pill-primary'}`}>
                                {isActive ? 'Active' : 'Inactive'}
                            </span>
                            {isVerified && (
                                <span className="magic-pill text-[10px]">{__t("Verified")}</span>
                            )}
                            <span className="magic-pill text-[10px]">
                                {__t("2FA")}: {twoFactorEnabled ? 'Enabled' : 'Disabled'}
                            </span>
                            <span className="magic-pill text-[10px]">{roleName}</span>
                        </div>
                        <h1 className="text-lg font-semibold text-fg tracking-tight mt-1">
                            {activeDev.name || 'Developer Console'}
                        </h1>
                        <p className="text-xs text-fg-muted font-normal">
                            {SITE_NAME} {__t("Developer Workspace")}
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => loadConsole(true)}
                            disabled={refreshing}
                            className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer disabled:opacity-50"
                        >
                            {refreshing ? 'Refreshing...' : 'Refresh'}
                        </button>
                        <Link href="/developer/profile" className="magic-btn-secondary py-1.5 px-3 text-xs">
                            {__t("My Profile")}
                        </Link>
                        <Link href="/developer/settings" className="magic-btn-secondary py-1.5 px-3 text-xs">
                            {__t("Settings")}
                        </Link>
                    </div>
                </div>

                <div className="pt-3 border-t border-border grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                        <div className="text-[10px] uppercase text-fg-subtle font-medium">{__t("Email")}</div>
                        <div className="font-medium text-fg truncate">{activeDev.email || '-'}</div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-fg-subtle font-medium">{__t("Phone")}</div>
                        <div className="font-medium text-fg font-mono tabular-nums">{activeDev.phone || '-'}</div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-fg-subtle font-medium">{__t("Account ID & Joined")}</div>
                        <div className="font-mono text-fg-muted tabular-nums">
                            #{activeDev.id} &bull; {formatDate(activeDev.created_at || activeDev.createdAt)}
                        </div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-fg-subtle font-medium">{__t("Last Login")}</div>
                        <div className="font-normal text-fg-muted tabular-nums">
                            {formatDateTime(activeDev.last_login_at)}
                        </div>
                    </div>
                </div>

                {activeDev.bio && (
                    <div className="pt-2 border-t border-border text-xs text-fg-muted">
                        {activeDev.bio}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="magic-card p-4 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-fg-subtle">{__t("Assigned Tasks")}</div>
                    <div className="text-lg font-semibold text-fg tabular-nums">{openTasksCount} {__t("Open")}</div>
                    <div className="text-[11px] text-fg-muted tabular-nums">{tasks.length} {__t("total records")}</div>
                </div>
                <div className="magic-card p-4 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-fg-subtle">{__t("Internal Pending Chats")}</div>
                    <div className="text-lg font-semibold text-fg tabular-nums">{pendingChats.length} {__t("Threads")}</div>
                    <div className="text-[11px] text-fg-muted tabular-nums">{totalUnreadChats} {__t("unread messages")}</div>
                </div>
                <div className="magic-card p-4 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-fg-subtle">{__t("Active Notices")}</div>
                    <div className="text-lg font-semibold text-fg tabular-nums">{notices.length} {__t("Notices")}</div>
                    <div className="text-[11px] text-fg-muted">{__t("Team announcements")}</div>
                </div>
                <div className="magic-card p-4 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-fg-subtle">{__t("Active Login Sessions")}</div>
                    <div className="text-lg font-semibold text-fg tabular-nums">{sessions.length} {__t("Active")}</div>
                    <div className="text-[11px] text-fg-muted tabular-nums">{loginActivities.length} {__t("recent login events")}</div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="magic-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-fg">{__t("Tasks")}</h2>
                            <p className="text-[11px] text-fg-muted">{__t("Developer assignments & sprint tasks")}</p>
                        </div>
                        <Link href="/developer/tasks" className="text-[11px] font-medium text-primary hover:underline">
                            {__t("Open Tasks")} →
                        </Link>
                    </div>
                    <div className="divide-y divide-border max-h-80 overflow-y-auto">
                        {tasks.length === 0 ? (
                            <div className="p-6 text-center text-fg-muted">{__t("No tasks assigned.")}</div>
                        ) : (
                            tasks.map((task: any) => (
                                <div key={`task-${task.id}`} className="p-3 hover:bg-surface-hover space-y-1.5 transition-colors">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="font-medium text-fg">{task.title}</div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border uppercase ${priorityClass(task.priority)}`}>
                                                {task.priority || 'normal'}
                                            </span>
                                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border uppercase ${statusClass(task.status)}`}>
                                                {String(task.status || 'todo').replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                    </div>
                                    {task.description && (
                                        <p className="text-[11px] text-fg-muted line-clamp-2">{task.description}</p>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-fg-subtle tabular-nums">
                                        <span>{__t("Assignee")}: {task.assignee_name || 'Unassigned'}</span>
                                        <span>{task.due_date ? `Due: ${formatDate(task.due_date)}` : formatDateTime(task.updated_at || task.created_at)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                <section className="magic-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-fg">{__t("Internal Pending Chats")}</h2>
                            <p className="text-[11px] text-fg-muted">{__t("Unread messages & threads awaiting reply")}</p>
                        </div>
                        <Link href="/developer/chats" className="text-[11px] font-medium text-primary hover:underline">
                            {__t("Open Chats")} →
                        </Link>
                    </div>
                    <div className="divide-y divide-border max-h-80 overflow-y-auto">
                        {pendingChats.length === 0 ? (
                            <div className="p-6 text-center text-fg-muted">{__t("No pending internal chats.")}</div>
                        ) : (
                            pendingChats.map((chat: any) => {
                                const others = Array.isArray(chat.participants)
                                    ? chat.participants.filter((p: any) => Number(p.id) !== Number(activeDev.id)).map((p: any) => p.name).filter(Boolean)
                                    : [];
                                const chatTitle = chat.title || others.join(', ') || `Conversation #${chat.id}`;
                                return (
                                    <Link
                                        key={`chat-${chat.id}`}
                                        href={`/developer/chats?chatId=${chat.id}`}
                                        className="block p-3 hover:bg-surface-hover space-y-1 transition-colors"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium text-fg truncate">{chatTitle}</span>
                                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border shrink-0 tabular-nums ${Number(chat.unread_count || 0) > 0
                                                ? 'bg-primary-soft text-primary border-primary-border'
                                                : 'bg-surface-muted text-fg-muted border-border'}`}>
                                                {Number(chat.unread_count || 0) > 0 ? `${chat.unread_count} unread` : 'Awaiting reply'}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-fg-muted line-clamp-1">
                                            <span className="font-medium text-fg">{chat.last_message_sender_name || 'Teammate'}:</span> {chat.last_message}
                                        </p>
                                        <div className="text-[10px] text-fg-subtle font-mono tabular-nums">
                                            {formatDateTime(chat.last_message_at || chat.updated_at)}
                                        </div>
                                    </Link>
                                );
                            })
                        )}
                    </div>
                </section>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="magic-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-fg">{__t("Notices")}</h2>
                            <p className="text-[11px] text-fg-muted">{__t("Company & engineering notice board")}</p>
                        </div>
                        <Link href="/developer/notice-board" className="text-[11px] font-medium text-primary hover:underline">
                            {__t("Noticeboard")} →
                        </Link>
                    </div>
                    <div className="divide-y divide-border max-h-80 overflow-y-auto">
                        {notices.length === 0 ? (
                            <div className="p-6 text-center text-fg-muted">{__t("No active notices posted.")}</div>
                        ) : (
                            notices.map((notice: any) => (
                                <div key={`notice-${notice.id}`} className="p-3 hover:bg-surface-hover space-y-1.5 transition-colors">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="font-medium text-fg">{notice.title}</div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {notice.is_pinned && (
                                                <span className="magic-pill bg-primary text-light border-primary text-[10px]">
                                                    {__t("Pinned")}
                                                </span>
                                            )}
                                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border uppercase ${priorityClass(notice.priority)}`}>
                                                {notice.priority || 'NORMAL'}
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-[11px] text-fg-muted line-clamp-2 whitespace-pre-line">
                                        {notice.content}
                                    </p>
                                    <div className="flex items-center justify-between text-[10px] text-fg-subtle tabular-nums">
                                        <span>{notice.category || 'GENERAL'} &bull; {notice.creator_name || 'System'}</span>
                                        <span>{formatDateTime(notice.created_at)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                <section className="magic-card overflow-hidden">
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-fg">{__t("Activity Log")}</h2>
                            <p className="text-[11px] text-fg-muted">{__t("Recent tasks, notices, and security activity")}</p>
                        </div>
                        <span className="text-[10px] font-mono text-fg-subtle tabular-nums">
                            {activityLogs.length} {__t("events")}
                        </span>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {activityLogs.length === 0 ? (
                            <div className="p-6 text-center text-fg-muted">{__t("No developer activity recorded yet.")}</div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-bg-subtle border-b border-border text-[10px] uppercase font-medium text-fg-muted">
                                    <tr>
                                        <th className="py-2 px-3">{__t("Action")}</th>
                                        <th className="py-2 px-3">{__t("Module")}</th>
                                        <th className="py-2 px-3">{__t("Done By")}</th>
                                        <th className="py-2 px-3 text-right">{__t("Time")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-border">
                                    {activityLogs.map((log: any, idx: number) => (
                                        <tr key={`act-${log.id ?? idx}`} className="hover:bg-surface-hover transition-colors">
                                            <td className="py-2.5 px-3 font-medium text-fg">
                                                {log.action_name || log.action || '-'}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className="magic-pill text-[10px] whitespace-nowrap">
                                                    {log.module_label || log.module || log.entity_type || '-'}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-fg-muted whitespace-nowrap">
                                                {log.done_by || log.actor || 'Developer'}
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-[11px] text-fg-subtle whitespace-nowrap tabular-nums">
                                                {formatDateTime(log.created_at)}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        )}
                    </div>
                </section>
            </div>

            <section className="magic-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-semibold text-fg">{__t("Login Data & Active Sessions")}</h2>
                        <p className="text-[11px] text-fg-muted">{__t("Active authentication tokens and recent sign-in history")}</p>
                    </div>
                    <Link href="/developer/profile" className="text-[11px] font-medium text-primary hover:underline">
                        {__t("Manage Sessions")} →
                    </Link>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-border">
                    <div className="p-4 space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted tabular-nums">
                            Active Sessions ({sessions.length})
                        </div>
                        {sessions.length === 0 ? (
                            <div className="py-4 text-fg-muted">{__t("No active sessions found.")}</div>
                        ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {sessions.map((sess: any) => (
                                    <div key={`sess-${sess.id}`} className="p-2.5 rounded-md border border-border bg-bg-subtle space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono text-[11px] text-fg tabular-nums">
                                                {__t("IP")}: {sess.ip_address || 'Unknown'}
                                            </span>
                                            {sess.is_current && (
                                                <span className="magic-pill magic-pill-secondary text-[10px]">
                                                    {__t("Current Session")}
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-[11px] text-fg-muted truncate">
                                            {sess.user_agent || 'Unknown device'}
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] text-fg-subtle font-mono tabular-nums">
                                            <span>{__t("Active")}: {formatDateTime(sess.last_active_at || sess.created_at)}</span>
                                            <span>{__t("Expires")}: {formatDate(sess.expires_at)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="p-4 space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-fg-muted tabular-nums">
                            Login History ({loginActivities.length})
                        </div>
                        {loginActivities.length === 0 ? (
                            <div className="py-4 text-fg-muted">{__t("No recent login attempts recorded.")}</div>
                        ) : (
                            <div className="overflow-x-auto max-h-64 overflow-y-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-border text-[10px] uppercase font-medium text-fg-muted">
                                            <th className="py-1.5 pr-2">{__t("Status")}</th>
                                            <th className="py-1.5 px-2">{__t("IP Address")}</th>
                                            <th className="py-1.5 px-2">{__t("Reason / Agent")}</th>
                                            <th className="py-1.5 pl-2 text-right">{__t("Time")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-border">
                                        {loginActivities.map((act: any) => (
                                            <tr key={`login-${act.id}`}>
                                                <td className="py-2 pr-2">
                                                    <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full border ${statusClass(act.status)}`}>
                                                        {act.status}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-2 font-mono text-[11px] text-fg tabular-nums">
                                                    {act.ip_address || '-'}
                                                </td>
                                                <td className="py-2 px-2 text-[11px] text-fg-muted max-w-[180px] truncate">
                                                    {act.failure_reason || act.user_agent || '-'}
                                                </td>
                                                <td className="py-2 pl-2 text-right font-mono text-[10px] text-fg-subtle whitespace-nowrap tabular-nums">
                                                    {formatDateTime(act.login_time || act.created_at)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>
                </div>
            </section>
        </div>
    );
}
