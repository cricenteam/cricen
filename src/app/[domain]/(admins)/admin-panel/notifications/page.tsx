'use client';

import { useContext, useEffect, useState } from 'react';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import NotificationsPageView, { NotificationFilterTab } from 'src/component/common/NotificationsPageView';
import useTranslation from 'next-translate/useTranslation';

const ADMIN_CATEGORY_TABS: NotificationFilterTab[] = [
  { key: 'all', label: 'All Allowed Alerts', match: () => true },
  {
    key: 'admissions',
    label: 'Admissions',
    match: (n) => n.type === 'admission_application' || String(n.module_slug || '').includes('admission'),
  },
  {
    key: 'payments',
    label: 'Payments',
    match: (n) => String(n.type || '').includes('payment') || ['transactions', 'fees'].some((k) => String(n.module_slug || '').includes(k)),
  },
  {
    key: 'messages',
    label: 'Support & Meta',
    match: (n) => ['support_message', 'meta_message'].includes(n.type) || ['contacts', 'message-'].some((k) => String(n.module_slug || '').includes(k)),
  },
  {
    key: 'applications',
    label: 'Applications',
    match: (n) => ['residence_application', 'club_application', 'exam_application'].includes(n.type),
  },
  {
    key: 'events',
    label: 'Events',
    match: (n) => n.type === 'event_participation' || String(n.module_slug || '').includes('event'),
  },
];

export default function AdminNotificationsPage() {
  const { t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext) || {};
  const [adminId, setAdminId] = useState<number | string | null>(null);
  const [isCreatorAdmin, setIsCreatorAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const loadMe = async () => {
      try {
        if (typeof getApiEndpoint !== 'function') return;
        const res = await fetch(getApiEndpoint('admin-panel/me'));
        if (!res.ok) {
          if (active) setIsCreatorAdmin(true);
          return;
        }
        const json = await res.json();
        const admin = json?.payload?.admin || json?.admin;
        if (active && admin?.id) {
          setAdminId(admin.id);
        } else if (active) {
          setIsCreatorAdmin(true);
        }
      } catch {
        if (active) setIsCreatorAdmin(true);
      }
    };
    loadMe();
    return () => {
      active = false;
    };
  }, [getApiEndpoint]);

  const websiteId = website?.id;
  const room = websiteId
    ? isCreatorAdmin
      ? `admin:${websiteId}:admin`
      : adminId
      ? `admin:${websiteId}:${adminId}`
      : null
    : null;
  const apiUrl = typeof getApiEndpoint === 'function' ? getApiEndpoint('admin-panel/notifications') : null;

  return (
    <NotificationsPageView
      title={t("Admin Module Notifications")}
      subtitle="Notifications scoped strictly to your permitted admin modules: admission applications, payments, support contacts, Meta messages, student applications, and event participation."
      apiUrl={apiUrl}
      room={room}
      socketEvent="admin:notification"
      storageKey={`admin_${websiteId || 'web'}_${isCreatorAdmin ? 'admin' : adminId || 'admin'}`}
      categoryTabs={ADMIN_CATEGORY_TABS}
      resolveLink={(raw) => (raw && typeof tenantUrl === 'function' ? tenantUrl(raw) : raw || null)}
    />
  );
}
