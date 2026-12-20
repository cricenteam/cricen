'use client';

import { useCreator } from '../layout';
import NotificationsPageView, { NotificationFilterTab } from 'src/component/common/NotificationsPageView';
import useTranslation from 'next-translate/useTranslation';
import { creatorEndpoint } from 'src/app/(creator)/creator/api';

const CREATOR_CATEGORY_TABS: NotificationFilterTab[] = [
  { key: 'all', label: 'All Alerts', match: () => true },
  {
    key: 'updates',
    label: 'Latest Updates',
    match: (n) => n.type === 'product_update' || n.reference_type === 'update',
  },
  {
    key: 'payments',
    label: 'Payments',
    match: (n) =>
      n.type === 'payment_completed' ||
      n.type === 'subscription_invoice' ||
      n.reference_type === 'payment',
  },
  {
    key: 'subscriptions',
    label: 'Subscriptions',
    match: (n) =>
      String(n.type || '').startsWith('subscription_') ||
      n.reference_type === 'subscription',
  },
  {
    key: 'support',
    label: 'Support & Websites',
    match: (n) =>
      n.type === 'support_reply' ||
      n.reference_type === 'support' ||
      n.reference_type === 'website',
  },
];

export default function CreatorNotificationsPage() {
  const { t } = useTranslation('common');
  const { creatorId } = useCreator();

  return (
    <NotificationsPageView
      title={t('Creator Notifications')}
      subtitle="Product release updates, completed payments, subscription activations, renewals, expirations, and support replies."
      apiUrl={creatorId ? creatorEndpoint('notifications') : null}
      room={creatorId ? `creator:${creatorId}` : null}
      socketEvent="creator:notification"
      storageKey={`creator_${creatorId || 'guest'}`}
      categoryTabs={CREATOR_CATEGORY_TABS}
      resolveLink={(raw) =>
        raw && creatorId ? raw.replace(/\{creatorId\}/g, String(creatorId)) : raw || null
      }
    />
  );
}
