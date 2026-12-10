import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';

export default function TeacherNoticesPage() {
  return (
    <PortalNoticesView
      endpoint="teacher/notices"
      title="Faculty & Institutional Notices"
      subtitle="Official notices, circulars, and directives for teachers and staff."
    />
  );
}
