'use client';

import AudienceEmailManager from 'src/component/marketing/developer/AudienceEmailManager';
import useTranslation from 'next-translate/useTranslation';

export default function EmailSubscribersPage() {
  const { t } = useTranslation('common');
  return (
    <AudienceEmailManager
      audience="subscribers"
      title={t("Email Subscribers")}
      subtitle="Send Redis-queued newsletters, release digests, and product news to website subscribers."
    />
  );
}
