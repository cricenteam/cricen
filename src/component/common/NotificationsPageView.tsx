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
  socketEvent: 'developer:notification' | 'creator:notification' | 'admin:notification';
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
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">{title}</h1>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10px] font-medium ${
                socketConnected
                  ? 'bg-secondary-soft text-secondary-dark border-secondary-border'
                  : 'bg-surface-muted text-fg-subtle border-border'
              }`}
            >
              <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-secondary' : 'bg-fg-subtle'}`} />
              <span>{socketConnected ? 'Socket Live' : 'Connecting...'}</span>
            </span>
            {unreadCount > 0 && (
              <span className="magic-pill-primary text-[10px] tabular-nums">
                {unreadCount} {__t("unread")}</span>
            )}
          </div>
          <p className="text-fg-subtle text-xs mt-0.5">{subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {permissionState === 'granted' ? (
            <span className="magic-pill-secondary text-[11px]">
              <FiBell className="w-3.5 h-3.5" />
              <span>{__t("Device Popups Active")}</span>
            </span>
          ) : permissionState === 'denied' ? (
            <span className="magic-pill-primary text-[11px]">
              <FiBellOff className="w-3.5 h-3.5" />
              <span>{__t("Popups Blocked in Browser")}</span>
            </span>
          ) : permissionState === 'default' ? (
            <button
              type="button"
              onClick={() => requestDevicePermission()}
              className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer"
            >
              <FiBell className="w-3.5 h-3.5" />
              <span>{__t("Allow Device Notifications")}</span>
            </button>
          ) : null}

          <button
            type="button"
            onClick={() => refetch()}
            className="magic-btn-secondary px-2.5 py-1.5 text-xs cursor-pointer"
          >
            <FiRefreshCw className="w-3.5 h-3.5" />
            <span>{__t("Refresh")}</span>
          </button>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllRead()}
              className="magic-btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer"
            >
              <FiCheckCircle className="w-3.5 h-3.5" />
              <span>{__t("Mark All Read")}</span>
            </button>
          )}

          {hasReadItems && (
            <button
              type="button"
              onClick={() => clearRead()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-primary-border text-primary-dark hover:bg-primary-soft cursor-pointer"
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
              className={`px-2.5 py-1 rounded-md border text-xs transition-colors cursor-pointer ${
                activeCategory === tab.key
                  ? 'bg-primary text-light border-primary font-medium'
                  : 'bg-surface border-border text-fg-muted hover:bg-surface-hover'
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
            className={`px-2.5 py-1 rounded-md border text-xs cursor-pointer tabular-nums ${
              readFilter === 'all'
                ? 'bg-primary text-light border-primary'
                : 'bg-surface border-border text-fg-muted hover:bg-surface-hover'
            }`}
          >
            All ({notifications.length})
          </button>
          <button
            type="button"
            onClick={() => setReadFilter('unread')}
            className={`px-2.5 py-1 rounded-md border text-xs cursor-pointer tabular-nums ${
              readFilter === 'unread'
                ? 'bg-primary text-light border-primary'
                : 'bg-surface border-border text-fg-muted hover:bg-surface-hover'
            }`}
          >
            Unread ({unreadCount})
          </button>
        </div>
      </div>

      {loading && notifications.length === 0 ? (
        <div className="p-8 magic-card text-center text-fg-subtle">
          {__t("Loading notifications...")}</div>
      ) : filtered.length === 0 ? (
        <div className="p-8 magic-card text-center text-fg-subtle">
          {__t("No notifications match the selected filter.")}</div>
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => {
            const targetLink = resolveLink ? resolveLink(item.link) : item.link;
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl bg-surface border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                  !item.is_read
                    ? 'border-primary-border'
                    : 'border-border'
                }`}
              >
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.is_read && <span className="w-2 h-2 rounded-full bg-primary shrink-0" />}
                    <span className="font-semibold text-fg">{item.title}</span>
                    {item.module_slug && (
                      <span className="px-1.5 py-0.2 rounded bg-surface-muted border border-border text-[10px] font-mono text-fg-muted">
                        {item.module_slug}
                      </span>
                    )}
                    <span className="px-1.5 py-0.2 rounded bg-bg-subtle border border-border text-[10px] text-fg-subtle">
                      {item.type}
                    </span>
                  </div>
                  <p className="text-fg-muted leading-relaxed">{item.message}</p>
                  <p className="text-[10px] text-fg-subtle font-mono tabular-nums">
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
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] font-medium"
                    >
                      <span>{__t("Open")}</span>
                      <FiExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                  {!item.is_read && (
                    <button
                      type="button"
                      onClick={() => markAsRead(item.id)}
                      className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
                    >
                      <FiCheck className="w-3 h-3" />
                      <span>{__t("Read")}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => deleteNotification(item.id)}
                    className="p-1.5 rounded-md border border-border text-fg-subtle hover:text-primary-dark hover:border-primary-border cursor-pointer"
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
