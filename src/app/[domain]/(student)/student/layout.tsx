import Navbar from 'src/component/website/bars/student/Navbar';
import Sidebar from 'src/component/website/bars/student/Sidebar';
import React from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { isStudent } from 'src/lib/middleware/students';
import { resolveWebsiteFromRequest } from 'src/lib/middleware/websiteResolver';
import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Student Academic Portal',
  description: `View academic results, attendance logs, class routines, fee invoices, and exam notices at ${SCHOOL_NAME}.`,
};

export const dynamic = 'force-dynamic';

const StudentLayout = async ({ children, params }: any) => {
  const resolvedParams = params ? await params : null;
  const website = await resolveWebsiteFromRequest(null, { params: resolvedParams });

  if (website && website.is_available_student_panel === false) {
    return (
      <div className="min-h-screen bg-bg magic-grid-bg flex flex-col items-center justify-center p-6 text-center">
        <div className="max-w-md w-full magic-card p-8 space-y-4">
          <div className="w-16 h-16 mx-auto rounded-full bg-secondary-soft border border-secondary-border flex items-center justify-center text-secondary">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15v2m0 0v.01M12 9v4m-7 8h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-fg tracking-tight">
            Student Portal Not Available
          </h2>
          <p className="text-sm text-fg-muted leading-relaxed">
            Access to the online student portal is not included in this institution&apos;s current subscription package ({website?.package?.name || 'Current Plan'}). Please contact campus administration to upgrade.
          </p>
          <div className="pt-2">
            <Link href="/" className="magic-btn-primary text-xs">
              Return to Campus Homepage
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const authenticated = await isStudent();
  if (!authenticated) {
    const domain = resolvedParams?.domain;
    redirect(domain ? `/${domain}/auth/student/login` : '/auth/student/login');
  }

  return (
    <div className="min-h-screen bg-bg text-fg flex flex-col transition-colors">
      <Navbar />
      <div className="flex flex-1 pt-14 min-h-[calc(100vh-3.5rem)]">
        <Sidebar />
        <main className="flex-1 w-full min-w-0 p-4 sm:p-6 lg:p-8 transition-all duration-200">
          {children}
        </main>
      </div>
    </div>
  );
};

export default StudentLayout;
