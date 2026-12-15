'use client';
import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';
import useTranslation from 'next-translate/useTranslation';

export default function StudentNoticesPage() {
  const { t } = useTranslation('common');
  return (
    <PortalNoticesView
      endpoint="student/notices"
      title={t("Student Notices & Circulars")}
      subtitle="Official notices, schedules, and circulars for your academic group."
    />
  );
}
