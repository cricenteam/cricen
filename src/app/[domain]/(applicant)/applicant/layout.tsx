import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { authenticateApplicant } from 'src/lib/middleware/applicant';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import ApplicantShell from './ApplicantShell';

export const metadata: any = {
  title: 'Applicant Portal',
  description: 'Manage admission applications, application fees, admit cards, and admission results.',
};

export const dynamic = 'force-dynamic';

export default async function ApplicantLayout({ children, params }: { children: React.ReactNode; params?: any }) {
  const resolvedParams = params ? await params : null;
  const domain = resolvedParams?.domain || null;
  const [website, applicant] = await Promise.all([
    resolveWebsiteFromRequest(null, { params: resolvedParams }),
    authenticateApplicant(undefined, undefined, domain),
  ]);

  if (website && website.is_available_applicant_panel === false) {
    return (
      <div className="min-h-screen bg-bg-subtle magic-grid-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full magic-card p-8 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-secondary-soft border border-secondary-border flex items-center justify-center text-secondary">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v.01M12 9v4m-7 8h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-fg">
            Applicant Portal Not Available
          </h2>
          <p className="text-sm text-fg-muted leading-relaxed">
            Access to the online Admission Applicant Portal is not included in this institution&apos;s current subscription package ({website?.package?.name || 'Current Plan'}).
          </p>
          <div className="pt-2">
            <Link href={domain ? `/${domain}` : '/'} className="magic-btn-primary text-xs">
              Return to Campus Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (!applicant) {
    redirect(domain ? `/${domain}/auth/applicant/login` : '/auth/applicant/login');
  }

  return <ApplicantShell>{children}</ApplicantShell>;
}
