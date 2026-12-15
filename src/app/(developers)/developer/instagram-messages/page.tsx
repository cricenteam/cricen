'use client';
import MetaMessenger from 'src/component/marketing/developer/meta/MetaMessenger';
import useTranslation from 'next-translate/useTranslation';
export default function InstagramMessagesPage() {
  const { t } = useTranslation('common');
    return (<MetaMessenger platform="instagram" title={t("Instagram Direct")} subtitle="Manage Instagram Direct messages, stories inquiries, and direct replies via Meta Graph API"/>);
}
