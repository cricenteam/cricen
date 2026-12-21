'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FiBell, FiBellOff, FiCheck, FiCheckCircle, FiExternalLink } from 'react-icons/fi';
import { usePanelNotifications } from 'src/lib/notifications/usePanelNotifications';
import useTranslation from 'next-translate/useTranslation';

interface NotificationBellControlProps {
  apiUrl: string | null;
  room: string | null;
  socketEvent: 'developer:notification' | 'creator:notification' | 'admin:notification';
  storageKey: string;
  pageHref: string;
  resolveLink?: (rawLink?: string | null) => string | null;
  buttonClassName?: string;
}

export default function NotificationBellControl({
  apiUrl,
  room,
  socketEvent,
  storageKey,
  pageHref,
  resolveLink,
  buttonClassName,
}: NotificationBellControlProps) {
  const { t } = useTranslation('common');
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleNavigate = (link: string) => {
    const target = resolveLink ? resolveLink(link) : link;
    if (target) {
      router.push(target);
    }
  };

  const {
    notifications,
    unreadCount,
    socketConnected,
    permissionState,
    requestDevicePermission,
    markAsRead,
    markAllRead,
  } = usePanelNotifications({
    apiUrl,
    room,
    socketEvent,
    storageKey,
    onNavigate: handleNavigate,
  });

  useEffect(() => {
    try {
      const dismissed = localStorage.getItem(`notif_prompt_dismissed_${storageKey}`);
      setBannerDismissed(dismissed === 'true');
    } catch {
      setBannerDismissed(false);
    }
  }, [storageKey]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

  const dismissPrompt = () => {
    setBannerDismissed(true);
    try {
      localStorage.setItem(`notif_prompt_dismissed_${storageKey}`, 'true');
    } catch {}
  };

  const recentItems = notifications.slice(0, 6);

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((p) => !p)}
          className={
            buttonClassName ||
            'relative inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded-md border border-border text-fg-muted hover:bg-surface-hover text-xs font-normal cursor-pointer'
          }
          title={t("Notifications")}
          aria-label={t("Notifications")}
        >
          <FiBell className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t("Alerts")}</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-primary text-light text-[10px] font-semibold leading-tight tabular-nums">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-xl border border-border bg-surface z-50 overflow-hidden text-xs">
            <div className="px-3 py-2 border-b border-border flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-semibold tracking-tight text-fg">{t("Notifications")}</span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded-full text-[10px] font-medium border ${
                    socketConnected
                      ? 'bg-secondary-soft text-secondary-dark border-secondary-border'
                      : 'bg-surface-muted text-fg-subtle border-border'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-secondary' : 'bg-fg-subtle'}`} />
                  <span>{socketConnected ? 'Live' : 'Sync'}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-primary-soft text-primary-dark border border-primary-border text-[10px] font-medium tabular-nums">
                    {unreadCount} {t("unread")}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] text-fg-muted hover:text-fg cursor-pointer"
                  >
                    <FiCheckCircle className="w-3 h-3" />
                    <span>{t("Mark all")}</span>
                  </button>
                )}
              </div>
            </div>

            {permissionState === 'default' && (
              <div className="px-3 py-2 bg-secondary-soft border-b border-secondary-border flex items-center justify-between gap-2">
                <span className="text-[11px] text-secondary-dark">
                  {t("Allow device popup notifications?")}</span>
                <button
                  type="button"
                  onClick={() => requestDevicePermission()}
                  className="magic-btn-primary px-2 py-0.5 text-[10px] font-medium cursor-pointer shrink-0"
                >
                  {t("Allow")}</button>
              </div>
            )}

            <div className="max-h-80 overflow-y-auto divide-y divide-border">
              {recentItems.length === 0 ? (
                <div className="px-4 py-6 text-center text-fg-subtle">{t("No notifications yet.")}</div>
              ) : (
                recentItems.map((item) => {
                  const resolved = resolveLink ? resolveLink(item.link) : item.link;
                  return (
                    <div
                      key={item.id}
                      className={`px-3 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                        !item.is_read ? 'bg-bg-subtle' : ''
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          if (!item.is_read) markAsRead(item.id);
                          setOpen(false);
                          if (resolved) router.push(resolved);
                        }}
                        className="flex-1 text-left min-w-0 cursor-pointer"
                      >
                        <div className="flex items-center gap-1.5">
                          {!item.is_read && <span className="w-1.5 h-1.5 rounded-full bg-primary shrink-0" />}
                          <p className="font-medium text-fg truncate">{item.title}</p>
                        </div>
                        <p className="text-[11px] text-fg-muted line-clamp-2 mt-0.5">
                          {item.message}
                        </p>
                        <p className="text-[10px] text-fg-subtle mt-1 font-mono tabular-nums">
                          {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                        </p>
                      </button>
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item.id)}
                          title={t("Mark read")}
                          className="p-1 rounded-md border border-border text-fg-subtle hover:text-fg cursor-pointer shrink-0"
                        >
                          <FiCheck className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-3 py-2 border-t border-border bg-bg-subtle">
              <Link
                href={pageHref}
                onClick={() => setOpen(false)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1 rounded-md text-xs font-medium text-fg-muted hover:text-fg"
              >
                <span>{t("Open All Notifications")}</span>
                <FiExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {!bannerDismissed && permissionState === 'default' && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-surface border border-border rounded-xl p-3 text-xs space-y-2">
          <div className="flex items-start gap-2.5">
            <span className="p-1.5 rounded-md bg-surface-muted text-fg shrink-0">
              <FiBell className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-fg">{t("Enable Device Notifications")}</p>
              <p className="text-[11px] text-fg-muted mt-0.5">
                {t("Allow popup alerts on this device to receive real-time notifications as events happen.")}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissPrompt}
              className="magic-btn-secondary px-2.5 py-1 text-[11px] cursor-pointer"
            >
              <FiBellOff className="w-3 h-3" />
              <span>{t("Later")}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await requestDevicePermission();
                dismissPrompt();
              }}
              className="magic-btn-primary px-3 py-1 text-[11px] font-medium cursor-pointer"
            >
              <FiBell className="w-3 h-3" />
              <span>{t("Allow Popups")}</span>
            </button>
          </div>
        </div>
      )}
    </>
  );
}
