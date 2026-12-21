'use client';

import { useContext, useEffect, useState } from 'react';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import NotificationsPageView, { NotificationFilterTab } from 'src/component/common/NotificationsPageView';
import useTranslation from 'next-translate/useTranslation';

const STAFF_CATEGORY_TABS: NotificationFilterTab[] = [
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

export default function StaffNotificationsPage() {
  const { t } = useTranslation('common');
  const { website, getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext) || {};
  const [staffId, setStaffId] = useState<number | string | null>(null);
  const [isCreatorAdmin, setIsCreatorAdmin] = useState(false);

  useEffect(() => {
    let active = true;
    const loadMe = async () => {
      try {
        if (typeof getApiEndpoint !== 'function') return;
        const res = await fetch(getApiEndpoint('staff-panel/me'));
        if (!res.ok) {
          if (active) setIsCreatorAdmin(true);
          return;
        }
        const json = await res.json();
        const staff = json?.payload?.staff || json?.staff;
        if (active && staff?.id) {
          setStaffId(staff.id);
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
      ? `staff:${websiteId}:admin`
      : staffId
      ? `staff:${websiteId}:${staffId}`
      : null
    : null;
  const apiUrl = typeof getApiEndpoint === 'function' ? getApiEndpoint('staff-panel/notifications') : null;

  return (
    <NotificationsPageView
      title={t("Staff Module Notifications")}
      subtitle="Notifications scoped strictly to your permitted staff modules: admission applications, payments, support contacts, Meta messages, student applications, and event participation."
      apiUrl={apiUrl}
      room={room}
      socketEvent="staff:notification"
      storageKey={`staff_${websiteId || 'web'}_${isCreatorAdmin ? 'admin' : staffId || 'staff'}`}
      categoryTabs={STAFF_CATEGORY_TABS}
      resolveLink={(raw) => (raw && typeof tenantUrl === 'function' ? tenantUrl(raw) : raw || null)}
    />
  );
}
