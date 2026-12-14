import React from 'react';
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
