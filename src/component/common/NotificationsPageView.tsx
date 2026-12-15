'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FiBell,
  FiBellOff,
  FiCheck,
  FiCheckCircle,
  FiExternalLink,
  FiRefreshCw,
  FiTrash2,
} from 'react-icons/fi';
import { PanelNotificationItem, usePanelNotifications } from 'src/lib/notifications/usePanelNotifications';
import useTranslation from 'next-translate/useTranslation';

export interface NotificationFilterTab {
  key: string;
  label: string;
  match: (item: PanelNotificationItem) => boolean;
}

interface NotificationsPageViewProps {
  title: string;
  subtitle: string;
  apiUrl: string | null;
  room: string | null;
  socketEvent: 'developer:notification' | 'creator:notification' | 'staff:notification';
  storageKey: string;
  categoryTabs: NotificationFilterTab[];
  resolveLink?: (rawLink?: string | null) => string | null;
}

export default function NotificationsPageView({
  title,
  subtitle,
  apiUrl,
  room,
  socketEvent,
  storageKey,
  categoryTabs,
  resolveLink,
}: NotificationsPageViewProps) {
  const { t: __t } = useTranslation('common');
  const router = useRouter();
  const [readFilter, setReadFilter] = useState<'all' | 'unread'>('all');
  const [activeCategory, setActiveCategory] = useState<string>('all');

  const handleNavigate = (link: string) => {
    const target = resolveLink ? resolveLink(link) : link;
    if (target) {
      router.push(target);
    }
  };

  const {
    notifications,
    unreadCount,
    loading,
    socketConnected,
    permissionState,
    requestDevicePermission,
    markAsRead,
    markAllRead,
    deleteNotification,
    clearRead,
    refetch,
  } = usePanelNotifications({
    apiUrl,
    room,
    socketEvent,
    storageKey,
    onNavigate: handleNavigate,
  });

  const filtered = useMemo(() => {
    const selectedTab = categoryTabs.find((t) => t.key === activeCategory);
    return notifications.filter((item) => {
      if (readFilter === 'unread' && item.is_read) return false;
      if (selectedTab && selectedTab.key !== 'all' && !selectedTab.match(item)) return false;
      return true;
    });
  }, [notifications, readFilter, activeCategory, categoryTabs]);

  const hasReadItems = notifications.some((n) => n.is_read);

  return (
    <div className="w-full space-y-4 text-xs text-slate-800 dark:text-slate-100">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-medium text-slate-900 dark:text-white">{title}</h1>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded border text-[10px] font-medium ${
                socketConnected
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border-slate-200 dark:border-slate-700'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              <span>{socketConnected ? 'Socket Live' : 'Connecting...'}</span>
            </span>
            {unreadCount > 0 && (
              <span className="px-2 py-0.5 rounded border bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-900 text-[10px] font-medium">
                {unreadCount} {__t("unread")}</span>
            )}
          </div>
          <p className="text-slate-500 dark:text-slate-400 text-xs mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissionState === 'granted' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-emerald-200 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 text-[11px] font-medium">
              <FiBell className="w-3.5 h-3.5" />
              <span>{__t("Device Popups Active")}</span>
            </span>
          ) : permissionState === 'denied' ? (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-amber-200 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 text-[11px] font-medium">
              <FiBellOff className="w-3.5 h-3.5" />
              <span>{__t("Popups Blocked in Browser")}</span>
            </span>
          ) : permissionState === 'default' ? (
            <button
              type="button"
              onClick={() => requestDevicePermission()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 text-xs font-medium cursor-pointer"
            >
              <FiBell className="w-3.5 h-3.5" />
              <span>{__t("Allow Device Notifications")}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{__t("Refresh")}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead()}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer"
            >
              <FiCheckCircle className="w-3.5 h-3.5" />
              <span>{__t("Mark All Read")}</span>
            </button>
          )}

          {hasReadItems && (
            <button
              type="button"
              onClick={() => clearRead()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-rose-200 dark:border-rose-900 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
            >
              <FiTrash2 className="w-3.5 h-3.5" />
              <span>{__t("Clear Read")}</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {categoryTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveCategory(tab.key)}
              className={`px-2.5 py-1 rounded border text-xs transition-colors cursor-pointer ${
                activeCategory === tab.key
                  ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900 dark:border-slate-100 font-medium'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setReadFilter('all')}
            className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
              readFilter === 'all'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setReadFilter('unread')}
            className={`px-2.5 py-1 rounded border text-xs cursor-pointer ${
              readFilter === 'unread'
                ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {loading && notifications.length === 0 ? (
        <div className="p-8 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400">
          {__t("Loading notifications...")}</div>
      ) : filtered.length === 0 ? (
        <div className="p-8 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center text-slate-400">
          {__t("No notifications match the selected filter.")}</div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const targetLink = resolveLink ? resolveLink(item.link) : item.link;
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded bg-white dark:bg-slate-900 border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !item.is_read
                    ? 'border-slate-400 dark:border-slate-600'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.is_read && <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />}
                    <span className="font-semibold text-slate-900 dark:text-white">{item.title}</span>
                    {item.module_slug && (
                      <span className="px-1.5 py-0.2 rounded bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-[10px] font-mono text-slate-600 dark:text-slate-300">
                        {item.module_slug}
                      </span>
                    )}
                    <span className="px-1.5 py-0.2 rounded bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 text-[10px] text-slate-500 dark:text-slate-400">
                      {item.type}
                    </span>
                  </div>
                  <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{item.message}</p>
                  <p className="text-[10px] text-slate-400 font-mono">
                    {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  {targetLink && (
                    <Link
                      href={targetLink}
                      onClick={() => {
                        if (!item.is_read) markAsRead(item.id);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] font-medium"
                    >
                      <span>{__t("Open")}</span>
                      <FiExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] cursor-pointer"
                    >
                      <FiCheck className="w-3 h-3" />
                      <span>{__t("Read")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNotification(item.id)}
                    className="p-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-400 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-900 cursor-pointer"
                    title={__t("Delete notification")}
                  >
                    <FiTrash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
