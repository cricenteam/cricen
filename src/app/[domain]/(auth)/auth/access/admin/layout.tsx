import React from 'react';
import { redirect } from 'next/navigation';
import { isAdmin } from 'src/lib/middleware/admin';
import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Admin Access Portal',
  description: `Administrative and faculty member authentication sign-in portal for ${SCHOOL_NAME}.`,
};

export const dynamic = 'force-dynamic';

const AdminAuthLayout = async ({ children }: any) => {
  const authenticated = await isAdmin();
  if (authenticated) {
    redirect('/admin-panel');
  }
  return <>{children}</>;
};

export default AdminAuthLayout;
