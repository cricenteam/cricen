'use client';
import MetaMessengerDetails from 'src/component/marketing/developer/meta/MetaMessengerDetails';
import useTranslation from 'next-translate/useTranslation';
export default function WhatsAppMessagesDetailsPage() {
  const { t } = useTranslation('common');
    return (<MetaMessengerDetails platform="whatsapp" title={t("WhatsApp Business")} subtitle="Manage WhatsApp Cloud API customer inquiries, leads, and customer service chats"/>);
}
