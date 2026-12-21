'use client';
import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherNoticesPage() {
  const { t } = useTranslation('common');
  return (
    <PortalNoticesView
      endpoint="teacher/notices"
      title={t("Faculty & Institutional Notices")}
      subtitle="Official notices, circulars, and directives for teachers and admin."
    />
  );
}
