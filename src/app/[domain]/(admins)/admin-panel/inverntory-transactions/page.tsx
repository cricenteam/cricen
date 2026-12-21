'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';

export default function InverntoryTransactionsRedirectPage() {
  const router = useRouter();
  const { tenantUrl } = useTenantWebsite();

  useEffect(() => {
    router.replace(tenantUrl('/admin-panel/inventory-transactions'));
  }, [router, tenantUrl]);

  return null;
}
