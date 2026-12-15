'use client';

import AudienceEmailManager from 'src/component/marketing/developer/AudienceEmailManager';
import useTranslation from 'next-translate/useTranslation';

export default function EmailDevelopersPage() {
  const { t } = useTranslation('common');
  return (
    <AudienceEmailManager
      audience="developers"
      title={t("Email Developers")}
      subtitle="Broadcast Redis-queued operational notices, sprint alerts, and system advisories to engineering staff."
    />
  );
}
