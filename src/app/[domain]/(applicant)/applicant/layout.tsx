import React from 'react';
import { redirect } from 'next/navigation';
import { authenticateApplicant } from 'src/lib/middleware/applicant';
import ApplicantShell from './ApplicantShell';

export const metadata: any = {
  title: 'Applicant Portal',
  description: 'Manage admission applications, application fees, admit cards, and admission results.',
};

export const dynamic = 'force-dynamic';

export default async function ApplicantLayout({ children, params }: { children: React.ReactNode; params?: any }) {
  const resolvedParams = params ? await params : null;
  const domain = resolvedParams?.domain || null;
  const applicant = await authenticateApplicant(undefined, undefined, domain);
  if (!applicant) {
    redirect(domain ? `/${domain}/auth/applicant/login` : '/auth/applicant/login');
  }

  return <ApplicantShell>{children}</ApplicantShell>;
}
