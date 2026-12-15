'use client';

import { useContext } from 'react';
import { Context } from 'src/component/helper/Context';
import NotificationsPageView, { NotificationFilterTab } from 'src/component/common/NotificationsPageView';
import useTranslation from 'next-translate/useTranslation';

const DEV_CATEGORY_TABS: NotificationFilterTab[] = [
  { key: 'all', label: 'All Alerts', match: () => true },
  {
    key: 'support',
    label: 'Support & Chats',
    match: (n) => ['support', 'live-chats', 'contacts', 'facebook-messages', 'instagram-messages', 'whatsapp-messages'].includes(String(n.module_slug || '')),
  },
  {
    key: 'tasks',
    label: 'Tasks',
    match: (n) => String(n.module_slug || '') === 'tasks',
  },
  {
    key: 'payments',
    label: 'Payments',
    match: (n) => String(n.module_slug || '') === 'payments',
  },
  {
    key: 'subscriptions',
    label: 'Subscriptions',
    match: (n) => String(n.module_slug || '') === 'subscriptions',
  },
  {
    key: 'chats',
    label: 'Team Chats',
    match: (n) => String(n.module_slug || '') === 'chats',
  },
];

export default function DeveloperNotificationsPage() {
  const { t } = useTranslation('common');
  const { user } = useContext<any>(Context) || {};
  const devId = user?.id;

  return (
    <NotificationsPageView
      title={t("Developer Notifications")}
      subtitle="Real-time alerts for allowed modules: support messages, live chats, sprint tasks, payments, subscriptions, and internal team chats."
      apiUrl={devId ? '/api/marketing/developer/notifications' : null}
      room={devId ? `developer:${devId}` : null}
      socketEvent="developer:notification"
      storageKey={`dev_${devId || 'guest'}`}
      categoryTabs={DEV_CATEGORY_TABS}
    />
  );
}
