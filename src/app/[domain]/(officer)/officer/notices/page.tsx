import PortalNoticesView from 'src/component/website/portal/PortalNoticesView';

export default function OfficerNoticesPage() {
  return (
    <PortalNoticesView
      endpoint="officer/notices"
      title="Officer Notices & Directives"
      subtitle="Official notices, circulars, and administrative briefings."
    />
  );
}
