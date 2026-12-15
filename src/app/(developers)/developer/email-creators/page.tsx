'use client';

import AudienceEmailManager from 'src/component/marketing/developer/AudienceEmailManager';
import useTranslation from 'next-translate/useTranslation';

export default function EmailCreatorsPage() {
  const { t } = useTranslation('common');
  return (
    <AudienceEmailManager
      audience="creators"
      title={t("Email Creators")}
      subtitle="Dispatch Redis-queued announcements, onboarding notices, and platform updates to creator accounts."
    />
  );
}
