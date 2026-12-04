'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useSocketRooms } from 'src/lib/realtime/useSocket';

export type DevicePermissionState = 'default' | 'granted' | 'denied' | 'unsupported';

export interface PanelNotificationItem {
  id: number | string;
  module_slug?: string;
  type: string;
  title: string;
  message: string;
  link?: string | null;
  reference_type?: string | null;
  reference_id?: string | null;
  metadata?: Record<string, any>;
  is_read: boolean;
  read_at?: string | null;
  created_at: string;
}

export interface UsePanelNotificationsOptions {
  apiUrl: string | null;
  room: string | null;
  socketEvent: 'developer:notification' | 'creator:notification' | 'staff:notification';
  storageKey: string;
  onNavigate?: (link: string) => void;
}

const sharedShownPopupKeys = new Set<string>();
const sharedSeenIdsByStorage = new Map<string, Set<string>>();

export function getDeviceNotificationPermission(): DevicePermissionState {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
    return 'unsupported';
  }
  return window.Notification.permission as DevicePermissionState;
}

function getSeenSet(storageKey: string): Set<string> {
  let set = sharedSeenIdsByStorage.get(storageKey);
  if (!set) {
    set = new Set<string>();
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem(`seen_notifs_${storageKey}`);
        if (saved) {
          const arr = JSON.parse(saved);
          if (Array.isArray(arr)) {
            for (const item of arr.slice(-200)) {
              set.add(String(item));
            }
          }
        }
      } catch {}
    }
    sharedSeenIdsByStorage.set(storageKey, set);
  }
  return set;
}

function saveSeenSet(storageKey: string, set: Set<string>) {
  if (typeof window === 'undefined') return;
  try {
    const arr = Array.from(set).slice(-200);
    localStorage.setItem(`seen_notifs_${storageKey}`, JSON.stringify(arr));
  } catch {}
}

function showBrowserNotification(
  item: { id: number | string; title: string; message: string; link?: string | null },
  storageKey: string,
  onNavigate?: (link: string) => void
) {
  if (typeof window === 'undefined' || typeof window.Notification === 'undefined') return;
  if (window.Notification.permission !== 'granted') return;
  const dedupeKey = `${storageKey}:${item.id}`;
  if (sharedShownPopupKeys.has(dedupeKey)) return;
  sharedShownPopupKeys.add(dedupeKey);
  try {
    const popup = new window.Notification(item.title, {
      body: item.message,
      icon: '/icon.png',
      tag: dedupeKey,
    });
    popup.onclick = () => {
      try {
        window.focus();
        popup.close();
        if (item.link && typeof onNavigate === 'function') {
          onNavigate(item.link);
        }
      } catch {}
    };
  } catch {}
}

export function usePanelNotifications(options: UsePanelNotificationsOptions) {
  const { apiUrl, room, socketEvent, storageKey, onNavigate } = options;
  const syncEvent = `${socketEvent}_sync`;
  const [notifications, setNotifications] = useState<PanelNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [permissionState, setPermissionState] = useState<DevicePermissionState>('default');
  const initializedRef = useRef<boolean>(false);
  const wasConnectedRef = useRef<boolean>(false);
  const onNavigateRef = useRef(onNavigate);
  onNavigateRef.current = onNavigate;

  const syncPermissionState = useCallback(() => {
    setPermissionState(getDeviceNotificationPermission());
  }, []);

  useEffect(() => {
    syncPermissionState();
    getSeenSet(storageKey);
  }, [storageKey, syncPermissionState]);

  const fetchNotifications = useCallback(
    async (silent = false) => {
      if (!apiUrl) return;
      if (!silent) setLoading(true);
      try {
        const res = await fetch(`${apiUrl}${apiUrl.includes('?') ? '&' : '?'}limit=60`);
        if (!res.ok) return;
        const json = await res.json();
        if (!json?.success) return;
        const list: PanelNotificationItem[] = Array.isArray(json.notifications) ? json.notifications : [];
        const seenSet = getSeenSet(storageKey);
        if (initializedRef.current) {
          for (const item of list) {
            const key = String(item.id);
            if (!item.is_read && !seenSet.has(key)) {
              seenSet.add(key);
              showBrowserNotification(item, storageKey, (link) => onNavigateRef.current?.(link));
            }
          }
        } else {
          for (const item of list) {
            seenSet.add(String(item.id));
          }
          initializedRef.current = true;
        }
        saveSeenSet(storageKey, seenSet);
        setNotifications(list);
        setUnreadCount(Number(json.unreadCount ?? list.filter((n) => !n.is_read).length));
      } catch {
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiUrl, storageKey]
  );

  useEffect(() => {
    fetchNotifications(false);
  }, [fetchNotifications]);

  const { connected: socketConnected } = useSocketRooms([room], {
    [socketEvent]: (payload: any) => {
      const item: PanelNotificationItem | undefined = payload?.notification;
      if (!item || item.id === undefined) return;
      const key = String(item.id);
      const seenSet = getSeenSet(storageKey);
      const popupToastKey = `toast:${storageKey}:${key}`;
      const isFreshToClient = !seenSet.has(key);
      if (isFreshToClient) {
        seenSet.add(key);
        saveSeenSet(storageKey, seenSet);
        showBrowserNotification(item, storageKey, (link) => onNavigateRef.current?.(link));
        if (!sharedShownPopupKeys.has(popupToastKey)) {
          sharedShownPopupKeys.add(popupToastKey);
          toast(item.title);
        }
      }
      setNotifications((prev) => {
        if (prev.some((n) => String(n.id) === key)) return prev;
        if (!item.is_read) {
          setUnreadCount((c) => c + 1);
        }
        return [item, ...prev];
      });
    },
    [syncEvent]: (payload: any) => {
      if (!payload) return;
      if (payload.action === 'mark_all_read') {
        setNotifications((prev) =>
          prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || new Date().toISOString() }))
        );
        setUnreadCount(0);
        return;
      }
      if (payload.action === 'mark_read' && payload.id !== undefined) {
        setNotifications((prev) =>
          prev.map((n) =>
            String(n.id) === String(payload.id) ? { ...n, is_read: true, read_at: n.read_at || new Date().toISOString() } : n
          )
        );
        if (typeof payload.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }
        return;
      }
      if (payload.action === 'delete' && payload.id !== undefined) {
        setNotifications((prev) => prev.filter((n) => String(n.id) !== String(payload.id)));
        if (typeof payload.unreadCount === 'number') {
          setUnreadCount(payload.unreadCount);
        }
        return;
      }
      if (payload.action === 'clear_read') {
        setNotifications((prev) => prev.filter((n) => !n.is_read));
      }
    },
  });

  useEffect(() => {
    if (socketConnected && !wasConnectedRef.current && initializedRef.current) {
      fetchNotifications(true);
    }
    wasConnectedRef.current = socketConnected;
  }, [socketConnected, fetchNotifications]);

  useEffect(() => {
    const onFocus = () => syncPermissionState();
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [syncPermissionState]);

  const requestDevicePermission = useCallback(async () => {
    if (typeof window === 'undefined' || typeof window.Notification === 'undefined') {
      setPermissionState('unsupported');
      toast.error('This browser does not support device notifications.');
      return 'unsupported' as DevicePermissionState;
    }
    try {
      const result = (await window.Notification.requestPermission()) as DevicePermissionState;
      setPermissionState(result);
      if (result === 'granted') {
        toast.success('Device notifications enabled.');
        showBrowserNotification(
          {
            id: `welcome-${Date.now()}`,
            title: 'Device Notifications Enabled',
            message: 'You will now receive live Socket.IO popup alerts on this device.',
          },
          storageKey
        );
      } else if (result === 'denied') {
        toast.error('Notifications blocked in browser settings.');
      }
      return result;
    } catch {
      return permissionState;
    }
  }, [permissionState, storageKey]);

  const markAsRead = useCallback(
    async (id: number | string) => {
      if (!apiUrl) return;
      setNotifications((prev) =>
        prev.map((n) => (String(n.id) === String(id) ? { ...n, is_read: true, read_at: new Date().toISOString() } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      try {
        const res = await fetch(apiUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'mark_read', id }),
        });
        const json = await res.json().catch(() => ({}));
        if (typeof json.unreadCount === 'number') {
          setUnreadCount(json.unreadCount);
        }
      } catch {}
    },
    [apiUrl]
  );

  const markAllRead = useCallback(async () => {
    if (!apiUrl) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true, read_at: n.read_at || new Date().toISOString() })));
    setUnreadCount(0);
    try {
      await fetch(apiUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
    } catch {}
  }, [apiUrl]);

  const deleteNotification = useCallback(
    async (id: number | string) => {
      if (!apiUrl) return;
      setNotifications((prev) => {
        const target = prev.find((n) => String(n.id) === String(id));
        if (target && !target.is_read) {
          setUnreadCount((c) => Math.max(0, c - 1));
        }
        return prev.filter((n) => String(n.id) !== String(id));
      });
      try {
        await fetch(`${apiUrl}${apiUrl.includes('?') ? '&' : '?'}id=${encodeURIComponent(String(id))}`, {
          method: 'DELETE',
        });
      } catch {}
    },
    [apiUrl]
  );

  const clearRead = useCallback(async () => {
    if (!apiUrl) return;
    setNotifications((prev) => prev.filter((n) => !n.is_read));
    try {
      await fetch(`${apiUrl}${apiUrl.includes('?') ? '&' : '?'}clearRead=true`, {
        method: 'DELETE',
      });
    } catch {}
  }, [apiUrl]);

  return {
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
    refetch: () => fetchNotifications(false),
  };
}
