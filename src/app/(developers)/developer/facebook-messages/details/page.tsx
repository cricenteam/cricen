'use client';
import MetaMessengerDetails from 'src/component/marketing/developer/meta/MetaMessengerDetails';
import useTranslation from 'next-translate/useTranslation';
export default function FacebookMessagesDetailsPage() {
  const { t } = useTranslation('common');
    return (<MetaMessengerDetails platform="facebook" title={t("Facebook Messenger")} subtitle="Manage Facebook Page customer conversations and direct replies via Meta Graph API"/>);
}
