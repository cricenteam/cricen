'use client';

import AudienceEmailManager from 'src/component/marketing/developer/AudienceEmailManager';
import useTranslation from 'next-translate/useTranslation';

export default function EmailLeadsPage() {
  const { t } = useTranslation('common');
  return (
    <AudienceEmailManager
      audience="leads"
      title={t("Email Leads")}
      subtitle="Send Redis-queued follow-ups, demos, and onboarding offers to sales leads and prospects."
    />
  );
}
