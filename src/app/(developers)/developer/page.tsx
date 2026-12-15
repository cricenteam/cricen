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
    if (p === 'urgent' || p === 'high') {
        return 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary';
    }
    if (p === 'medium') {
        return 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary';
    }
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
};

const statusClass = (status: any) => {
    const s = String(status || '').toLowerCase();
    if (s === 'completed' || s === 'done' || s === 'success') {
        return 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary';
    }
    if (s === 'in_progress' || s === 'in-progress' || s === 'review') {
        return 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary';
    }
    if (s === 'failed' || s === 'failed_login') {
        return 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary';
    }
    return 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700';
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
            const res = await fetch('/api/marketing/developer/console');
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
            <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-6 text-center space-y-3 text-xs">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Session Unavailable")}</h2>
                <p className="text-slate-500 font-normal">
                    {__t("Unable to locate active developer credentials. Please login to continue.")}</p>
                <div>
                    <Link href="/developer-auth/login" className="inline-block px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs transition-colors">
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
        <div className="w-full space-y-4 text-xs text-slate-800 dark:text-slate-200">
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">

                            <span className={`text-[10px] font-medium px-2 py-0.5 rounded border ${isActive
                                ? 'bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary'
                                : 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'}`}>
                                {isActive ? 'Active' : 'Inactive'}
                            </span>
                            {isVerified && (
                                <span className="text-[10px] font-medium px-2 py-0.5 rounded border bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700">
                                    {__t("Verified")}</span>
                            )}
                            <span className="text-[10px] font-medium px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400">
                                {__t("2FA")}{":"}{' '}{twoFactorEnabled ? 'Enabled' : 'Disabled'}
                            </span>
                        </div>
                        <h1 className="text-base font-semibold text-slate-900 dark:text-white mt-1">
                            {activeDev.name || 'Developer Console'}
                        </h1>
                        <p className="text-xs text-slate-500 font-normal">
                            {SITE_NAME} {__t("Developer Workspace")}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                            type="button"
                            onClick={() => loadConsole(true)}
                            disabled={refreshing}
                            className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                            {refreshing ? 'Refreshing...' : 'Refresh'}
                        </button>
                        <Link href="/developer/profile" className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-xs transition-colors">
                            {__t("My Profile")}</Link>
                        <Link href="/developer/settings" className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium text-xs transition-colors">
                            {__t("Settings")}</Link>
                    </div>
                </div>

                <div className="pt-3 border-t border-slate-100 dark:border-slate-800/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                    <div>
                        <div className="text-[10px] uppercase text-slate-400 dark:text-slate-500 font-medium">{__t("Email")}</div>
                        <div className="font-medium text-slate-800 dark:text-slate-200 truncate">{activeDev.email || '-'}</div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-slate-400 dark:text-slate-500 font-medium">{__t("Phone")}</div>
                        <div className="font-medium text-slate-800 dark:text-slate-200">{activeDev.phone || '-'}</div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-slate-400 dark:text-slate-500 font-medium">{__t("Account ID & Joined")}</div>
                        <div className="font-mono text-slate-700 dark:text-slate-300">
                            #{activeDev.id} {__t("&bull")}{";"}{' '}{formatDate(activeDev.created_at || activeDev.createdAt)}
                        </div>
                    </div>
                    <div>
                        <div className="text-[10px] uppercase text-slate-400 dark:text-slate-500 font-medium">{__t("Last Login")}</div>
                        <div className="font-normal text-slate-700 dark:text-slate-300">
                            {formatDateTime(activeDev.last_login_at)}
                        </div>
                    </div>
                </div>

                {activeDev.bio && (
                    <div className="pt-2 border-t border-slate-100 dark:border-slate-800/80 text-xs text-slate-600 dark:text-slate-400">
                        {activeDev.bio}
                    </div>
                )}
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-slate-400 dark:text-slate-500">{__t("Assigned Tasks")}</div>
                    <div className="text-base font-semibold text-slate-900 dark:text-white">{openTasksCount} {__t("Open")}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{tasks.length} {__t("total records")}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-slate-400 dark:text-slate-500">{__t("Internal Pending Chats")}</div>
                    <div className="text-base font-semibold text-slate-900 dark:text-white">{pendingChats.length} {__t("Threads")}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{totalUnreadChats} {__t("unread messages")}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-slate-400 dark:text-slate-500">{__t("Active Notices")}</div>
                    <div className="text-base font-semibold text-slate-900 dark:text-white">{notices.length} {__t("Notices")}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Team announcements")}</div>
                </div>
                <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 space-y-1">
                    <div className="text-[10px] uppercase font-medium text-slate-400 dark:text-slate-500">{__t("Active Login Sessions")}</div>
                    <div className="text-base font-semibold text-slate-900 dark:text-white">{sessions.length} {__t("Active")}</div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">{loginActivities.length} {__t("recent login events")}</div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Tasks")}</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Developer assignments & sprint tasks")}</p>
                        </div>
                        <Link href="/developer/tasks" className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline">
                            {__t("Open Tasks")}{" →"}</Link>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                        {tasks.length === 0 ? (
                            <div className="p-6 text-center text-slate-500">{__t("No tasks assigned.")}</div>
                        ) : (
                            tasks.map((task: any) => (
                                <div key={`task-${task.id}`} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="font-medium text-slate-900 dark:text-white">{task.title}</div>
                                        <div className="flex items-center gap-1.5 shrink-0">
                                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border uppercase ${priorityClass(task.priority)}`}>
                                                {task.priority || 'normal'}
                                            </span>
                                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border uppercase ${statusClass(task.status)}`}>
                                                {String(task.status || 'todo').replace(/_/g, ' ')}
                                            </span>
                                        </div>
                                    </div>
                                    {task.description && (
                                        <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2">{task.description}</p>
                                    )}
                                    <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 dark:text-slate-500">
                                        <span>{__t("Assignee")}{":"}{' '}{task.assignee_name || 'Unassigned'}</span>
                                        <span>{task.due_date ? `Due: ${formatDate(task.due_date)}` : formatDateTime(task.updated_at || task.created_at)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Internal Pending Chats")}</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Unread messages & threads awaiting reply")}</p>
                        </div>
                        <Link href="/developer/chats" className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline">
                            {__t("Open Chats")}{" →"}</Link>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                        {pendingChats.length === 0 ? (
                            <div className="p-6 text-center text-slate-500">{__t("No pending internal chats.")}</div>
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
                                        className="block p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 space-y-1 transition-colors"
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-medium text-slate-900 dark:text-white truncate">{chatTitle}</span>
                                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border shrink-0 ${Number(chat.unread_count || 0) > 0
                                                ? 'bg-secondary/10 text-secondary border-secondary/25 dark:bg-secondary/90 dark:text-secondary/80 dark:border-secondary'
                                                : 'bg-slate-100 text-slate-600 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700'}`}>
                                                {Number(chat.unread_count || 0) > 0 ? `${chat.unread_count} unread` : 'Awaiting reply'}
                                            </span>
                                        </div>
                                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-1">
                                            <span className="font-medium">{chat.last_message_sender_name || 'Teammate'}:</span> {chat.last_message}
                                        </p>
                                        <div className="text-[10px] text-slate-400 dark:text-slate-500 font-mono">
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
                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Notices")}</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Company & engineering notice board")}</p>
                        </div>
                        <Link href="/developer/notice-board" className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline">
                            {__t("Noticeboard")}{" →"}</Link>
                    </div>
                    <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-80 overflow-y-auto">
                        {notices.length === 0 ? (
                            <div className="p-6 text-center text-slate-500">{__t("No active notices posted.")}</div>
                        ) : (
                            notices.map((notice: any) => (
                                <div key={`notice-${notice.id}`} className="p-3 hover:bg-slate-50/70 dark:hover:bg-slate-800/40 space-y-1.5">
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="font-medium text-slate-900 dark:text-white">{notice.title}</div>
                                        <div className="flex items-center gap-1 shrink-0">
                                            {notice.is_pinned && (
                                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900">
                                                    {__t("Pinned")}</span>
                                            )}
                                            <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border uppercase ${priorityClass(notice.priority)}`}>
                                                {notice.priority || 'NORMAL'}
                                            </span>
                                        </div>
                                    </div>
                                    <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 whitespace-pre-line">
                                        {notice.content}
                                    </p>
                                    <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500">
                                        <span>{notice.category || 'GENERAL'} {__t("&bull; By")}{' '}{notice.creator_name || 'System'}</span>
                                        <span>{formatDateTime(notice.created_at)}</span>
                                    </div>
                                </div>
                            ))
                        )}
                    </div>
                </section>

                <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                    <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                        <div>
                            <h2 className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Activity Log")}</h2>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Recent tasks, notices, and security activity")}</p>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 dark:text-slate-500">
                            {activityLogs.length} {__t("events")}</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto">
                        {activityLogs.length === 0 ? (
                            <div className="p-6 text-center text-slate-500">{__t("No developer activity recorded yet.")}</div>
                        ) : (
                            <table className="w-full text-left border-collapse">
                                <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800/70 border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-medium text-slate-500 dark:text-slate-400">
                                    <tr>
                                        <th className="py-2 px-3">{__t("Action")}</th>
                                        <th className="py-2 px-3">{__t("Module")}</th>
                                        <th className="py-2 px-3">{__t("Done By")}</th>
                                        <th className="py-2 px-3 text-right">{__t("Time")}</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                                    {activityLogs.map((log: any, idx: number) => (
                                        <tr key={`act-${log.id ?? idx}`} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                                            <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                                                {log.action_name || log.action || '-'}
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className="inline-block text-[10px] font-medium px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                    {log.module_label || log.module || log.entity_type || '-'}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300 whitespace-nowrap">
                                                {log.done_by || log.actor || 'Developer'}
                                            </td>
                                            <td className="py-2.5 px-3 text-right text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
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

            <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                    <div>
                        <h2 className="text-xs font-semibold text-slate-900 dark:text-white">{__t("Login Data & Active Sessions")}</h2>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">{__t("Active authentication tokens and recent sign-in history")}</p>
                    </div>
                    <Link href="/developer/profile" className="text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:underline">
                        {__t("Manage Sessions")}{" →"}</Link>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-2 divide-y lg:divide-y-0 lg:divide-x divide-slate-200 dark:divide-slate-800">
                    <div className="p-4 space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Active Sessions ({sessions.length})
                        </div>
                        {sessions.length === 0 ? (
                            <div className="py-4 text-slate-500">{__t("No active sessions found.")}</div>
                        ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                                {sessions.map((sess: any) => (
                                    <div key={`sess-${sess.id}`} className="p-2.5 rounded border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-950/40 space-y-1">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="font-mono text-[11px] text-slate-800 dark:text-slate-200">
                                                {__t("IP")}{":"}{' '}{sess.ip_address || 'Unknown'}
                                            </span>
                                            {sess.is_current && (
                                                <span className="text-[10px] font-medium px-1.5 py-0.5 rounded border bg-primary/10 text-primary border-primary/25 dark:bg-primary/90 dark:text-primary/80 dark:border-primary">
                                                    {__t("Current Session")}</span>
                                            )}
                                        </div>
                                        <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                            {sess.user_agent || 'Unknown device'}
                                        </div>
                                        <div className="flex items-center justify-between text-[10px] text-slate-400 dark:text-slate-500 font-mono">
                                            <span>{__t("Active")}{":"}{' '}{formatDateTime(sess.last_active_at || sess.created_at)}</span>
                                            <span>{__t("Expires")}{":"}{' '}{formatDate(sess.expires_at)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </div>

                    <div className="p-4 space-y-2.5">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                            Login History ({loginActivities.length})
                        </div>
                        {loginActivities.length === 0 ? (
                            <div className="py-4 text-slate-500">{__t("No recent login attempts recorded.")}</div>
                        ) : (
                            <div className="overflow-x-auto max-h-64 overflow-y-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] uppercase font-medium text-slate-500">
                                            <th className="py-1.5 pr-2">{__t("Status")}</th>
                                            <th className="py-1.5 px-2">{__t("IP Address")}</th>
                                            <th className="py-1.5 px-2">{__t("Reason / Agent")}</th>
                                            <th className="py-1.5 pl-2 text-right">{__t("Time")}</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
                                        {loginActivities.map((act: any) => (
                                            <tr key={`login-${act.id}`}>
                                                <td className="py-2 pr-2">
                                                    <span className={`text-[10px] font-medium px-1.5 py-0.5 rounded border ${statusClass(act.status)}`}>
                                                        {act.status}
                                                    </span>
                                                </td>
                                                <td className="py-2 px-2 font-mono text-[11px] text-slate-700 dark:text-slate-300">
                                                    {act.ip_address || '-'}
                                                </td>
                                                <td className="py-2 px-2 text-[11px] text-slate-500 dark:text-slate-400 max-w-[180px] truncate">
                                                    {act.failure_reason || act.user_agent || '-'}
                                                </td>
                                                <td className="py-2 pl-2 text-right font-mono text-[10px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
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
