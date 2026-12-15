'use client';
import MetaMessenger from 'src/component/marketing/developer/meta/MetaMessenger';
import useTranslation from 'next-translate/useTranslation';
export default function FacebookMessagesPage() {
  const { t } = useTranslation('common');
    return (<MetaMessenger platform="facebook" title={t("Facebook Messenger")} subtitle="Manage Facebook Page customer messages and direct responses via Meta Graph API"/>);
}
