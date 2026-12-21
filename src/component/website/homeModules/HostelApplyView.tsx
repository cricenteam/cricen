'use client';
import { useEffect } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelApplyRedirectPage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const searchParams = useSearchParams();
  const { tenantUrl } = useTenantWebsite();

  useEffect(() => {
    const hallId = searchParams.get('hostel_id') || searchParams.get('hall_id') || '';
    const target = hallId ? `/student/residence?hall_id=${encodeURIComponent(hallId)}` : '/student/residence';
    router.replace(tenantUrl(target));
  }, [router, searchParams, tenantUrl]);

  return (
    <div className="min-h-[50vh] flex items-center justify-center text-xs text-fg-subtle">
      {t("Redirecting to Student Residence Application Desk...")}</div>
  );
}
