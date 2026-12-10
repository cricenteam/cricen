import React from 'react';
import { redirect } from 'next/navigation';
import { isLearner } from 'src/lib/middleware/learners';
import LearnerShell from 'src/component/website/bars/learner/LearnerShell';

export const metadata: any = {
  title: 'Course Learner Portal',
  description: 'Access your enrolled courses, watch video lessons, download study files, and join course discussions.',
};

export const dynamic = 'force-dynamic';

export default async function LearnerLayout({ children, params }: { children: React.ReactNode; params?: any }) {
  const resolvedParams = params ? await params : null;
  const domain = resolvedParams?.domain;
  const authenticated = await isLearner();
  if (!authenticated) {
    redirect(domain ? `/${domain}/auth/learner/login` : '/auth/learner/login');
  }

  return <LearnerShell>{children}</LearnerShell>;
}
