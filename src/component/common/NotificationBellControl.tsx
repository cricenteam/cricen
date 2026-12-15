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
  socketEvent: 'developer:notification' | 'creator:notification' | 'staff:notification';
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
            'relative inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-normal cursor-pointer'
          }
          title={t("Notifications")}
          aria-label={t("Notifications")}
        >
          <FiBell className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">{t("Alerts")}</span>
          {unreadCount > 0 && (
            <span className="px-1.5 py-0.2 rounded-full bg-rose-600 text-white text-[10px] font-semibold leading-tight">
              {unreadCount > 99 ? '99+' : unreadCount}
            </span>
          )}
        </button>

        {open && (
          <div className="absolute right-0 mt-1.5 w-80 sm:w-96 rounded-md border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 shadow-lg z-50 overflow-hidden text-xs">
            <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-slate-900 dark:text-white">{t("Notifications")}</span>
                <span
                  className={`inline-flex items-center gap-1 px-1.5 py-0.2 rounded text-[10px] font-medium ${
                    socketConnected
                      ? 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-900'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${socketConnected ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                  <span>{socketConnected ? 'Live' : 'Sync'}</span>
                </span>
                {unreadCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900 text-[10px] font-medium">
                    {unreadCount} {t("unread")}</span>
                )}
              </div>
              <div className="flex items-center gap-2">
                {unreadCount > 0 && (
                  <button
                    type="button"
                    onClick={() => markAllRead()}
                    className="inline-flex items-center gap-1 text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                  >
                    <FiCheckCircle className="w-3 h-3" />
                    <span>{t("Mark all")}</span>
                  </button>
                )}
              </div>
            </div>

            {permissionState === 'default' && (
              <div className="px-3 py-2 bg-amber-50 dark:bg-amber-950/30 border-b border-amber-100 dark:border-amber-900/60 flex items-center justify-between gap-2">
                <span className="text-[11px] text-amber-800 dark:text-amber-200">
                  {t("Allow device popup notifications?")}</span>
                <button
                  type="button"
                  onClick={() => requestDevicePermission()}
                  className="px-2 py-0.5 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 text-[10px] font-medium cursor-pointer shrink-0"
                >
                  {t("Allow")}</button>
              </div>
            )}

            <div className="max-h-80 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
              {recentItems.length === 0 ? (
                <div className="px-4 py-6 text-center text-slate-400">{t("No notifications yet.")}</div>
              ) : (
                recentItems.map((item) => {
                  const resolved = resolveLink ? resolveLink(item.link) : item.link;
                  return (
                    <div
                      key={item.id}
                      className={`px-3 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                        !item.is_read ? 'bg-slate-50/80 dark:bg-slate-800/40' : ''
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
                          {!item.is_read && <span className="w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0" />}
                          <p className="font-medium text-slate-900 dark:text-white truncate">{item.title}</p>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-400 line-clamp-2 mt-0.5">
                          {item.message}
                        </p>
                        <p className="text-[10px] text-slate-400 mt-1 font-mono">
                          {item.created_at ? new Date(item.created_at).toLocaleString() : ''}
                        </p>
                      </button>
                      {!item.is_read && (
                        <button
                          type="button"
                          onClick={() => markAsRead(item.id)}
                          title={t("Mark read")}
                          className="p-1 rounded border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-800 dark:hover:text-white cursor-pointer shrink-0"
                        >
                          <FiCheck className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/80">
              <Link
                href={pageHref}
                onClick={() => setOpen(false)}
                className="w-full inline-flex items-center justify-center gap-1.5 py-1 rounded text-xs font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white"
              >
                <span>{t("Open All Notifications")}</span>
                <FiExternalLink className="w-3 h-3" />
              </Link>
            </div>
          </div>
        )}
      </div>

      {!bannerDismissed && permissionState === 'default' && (
        <div className="fixed bottom-4 right-4 z-50 max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg p-3 text-xs space-y-2">
          <div className="flex items-start gap-2.5">
            <span className="p-1.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 shrink-0">
              <FiBell className="w-4 h-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-slate-900 dark:text-white">{t("Enable Device Notifications")}</p>
              <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-0.5">
                {t("Allow popup alerts on this device to receive real-time notifications as events happen.")}</p>
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={dismissPrompt}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-[11px] cursor-pointer"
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
              className="inline-flex items-center gap-1 px-3 py-1 rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900 hover:opacity-90 text-[11px] font-medium cursor-pointer"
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
