import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getLearnerSession } from 'src/lib/middleware/learners';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import LearnerShell from 'src/component/website/bars/learner/LearnerShell';

export const metadata: any = {
  title: 'Course Learner Portal',
  description: 'Access your enrolled courses, watch video lessons, download study files, and join course discussions.',
};

export const dynamic = 'force-dynamic';

export default async function LearnerLayout({ children, params }: { children: React.ReactNode; params?: any }) {
  const resolvedParams = params ? await params : null;
  const domain = resolvedParams?.domain;
  const [website, session] = await Promise.all([
    resolveWebsiteFromRequest(null, { params }),
    getLearnerSession(),
  ]);
  if (website && website.is_available_learner_panel === false) {
    return (
      <div className="min-h-screen bg-bg-subtle magic-grid-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full magic-card p-8 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-secondary-soft border border-secondary-border flex items-center justify-center text-secondary">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v.01M12 9v4m-7 8h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold tracking-tight text-fg">
            Learner Portal Not Available
          </h2>
          <p className="text-sm text-fg-muted leading-relaxed">
            Access to the online Course Learner Portal is not included in this institution&apos;s current subscription package ({website?.package?.name || 'Current Plan'}).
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
  const isAuthorized = Boolean(
    session &&
      session.id &&
      (!website || !session.website_id || String(session.website_id) === String(website.id))
  );
  if (!isAuthorized) {
    redirect(domain ? `/${domain}/auth/learner/login` : '/auth/learner/login');
  }

  return <LearnerShell>{children}</LearnerShell>;
}
