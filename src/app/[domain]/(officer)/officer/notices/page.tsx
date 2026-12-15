'use client';
import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerNoticesPage() {
  const { t } = useTranslation('common');
  return (
    <PortalNoticesView
      endpoint="officer/notices"
      title={t("Officer Notices & Directives")}
      subtitle="Official notices, circulars, and administrative briefings."
    />
  );
}
