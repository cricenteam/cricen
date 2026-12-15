'use client';
import MetaMessenger from 'src/component/marketing/developer/meta/MetaMessenger';
import useTranslation from 'next-translate/useTranslation';
export default function WhatsAppMessagesPage() {
  const { t } = useTranslation('common');
    return (<MetaMessenger platform="whatsapp" title={t("WhatsApp Business")} subtitle="Manage WhatsApp Cloud API conversations, customer service inquiries, and live chats"/>);
}
