'use client';
import MetaMessengerDetails from 'src/component/marketing/developer/meta/MetaMessengerDetails';
import useTranslation from 'next-translate/useTranslation';
export default function InstagramMessagesDetailsPage() {
  const { t } = useTranslation('common');
    return (<MetaMessengerDetails platform="instagram" title={t("Instagram Direct")} subtitle="Manage Instagram business direct messages and story customer inquiries"/>);
}
