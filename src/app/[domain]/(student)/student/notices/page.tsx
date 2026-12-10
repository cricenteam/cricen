import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';

export default function StudentNoticesPage() {
  return (
    <PortalNoticesView
      endpoint="student/notices"
      title="Student Notices & Circulars"
      subtitle="Official notices, schedules, and circulars for your academic group."
    />
  );
}
