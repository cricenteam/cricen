'use client';
import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function AuthPortalSelectionPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { website, tenantUrl } = useTenantWebsite();
    const [selectedRole, setSelectedRole] = useState<any>('');
    const handleNext = () => {
        if (selectedRole === 'student') {
            router.push(tenantUrl('/auth/student/login'));
        }
        else if (selectedRole === 'learner') {
            router.push(tenantUrl('/auth/learner/login'));
        }
        else if (selectedRole === 'administration') {
            router.push(tenantUrl('/auth/access'));
        }
    };
    const showStudent = website?.is_available_student_panel !== false;
    const showLearner = website?.is_available_learner_panel !== false && website?.is_course_allowed !== false;
    const showAdmin =
        website?.is_available_teacher_panel !== false ||
        website?.is_available_admin_panel !== false ||
        website?.is_available_officer_panel !== false;
    return (<div className="w-full min-h-screen flex flex-col items-center justify-center py-12 px-4 sm:px-6 lg:px-8 animate-fade-in">
      <div className="w-full max-w-md magic-card p-6 sm:p-8 shadow-xs space-y-6 animate-fade-up">
        
        <div className="text-center space-y-2 border-b border-border pb-5">
          {website?.logo && (
            <img
              src={website.logo}
              alt={website.name || 'Campus Logo'}
              className="h-10 w-auto mx-auto object-contain mb-2"
            />
          )}
          <span className="magic-pill magic-pill-primary">
            {website?.name || t("Campus Access")}
          </span>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight pt-1">
            {t("Select Portal Access")}</h1>
          <p className="text-xs text-fg-muted">
            {t("Choose your designated academic or administrative access desk.")}</p>
        </div>

        <div className="space-y-2.5">
          {showStudent && (<label className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${selectedRole === 'student'
            ? 'border-primary bg-primary-soft text-fg'
            : 'border-border hover:border-border-hover bg-bg-subtle hover:bg-surface-hover text-fg'}`}>
            <input type="radio" name="portalRole" value="student" checked={selectedRole === 'student'} onChange={() => setSelectedRole('student')} className="accent-primary"/>
            <div className="flex-1">
              <span className="text-sm font-semibold text-fg block">
                {t("Student")}</span>
            </div>
          </label>)}

          {showLearner && (<label className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${selectedRole === 'learner'
            ? 'border-primary bg-primary-soft text-fg'
            : 'border-border hover:border-border-hover bg-bg-subtle hover:bg-surface-hover text-fg'}`}>
            <input type="radio" name="portalRole" value="learner" checked={selectedRole === 'learner'} onChange={() => setSelectedRole('learner')} className="accent-primary"/>
            <div className="flex-1">
              <span className="text-sm font-semibold text-fg block">
                {t("Learner")}</span>
            </div>
          </label>)}

          {showAdmin && (<label className={`flex items-center gap-3 p-4 rounded-xl border transition-all cursor-pointer ${selectedRole === 'administration'
            ? 'border-primary bg-primary-soft text-fg'
            : 'border-border hover:border-border-hover bg-bg-subtle hover:bg-surface-hover text-fg'}`}>
            <input type="radio" name="portalRole" value="administration" checked={selectedRole === 'administration'} onChange={() => setSelectedRole('administration')} className="accent-primary"/>
            <div className="flex-1">
              <span className="text-sm font-semibold text-fg block">
                {t("Administration")}</span>
            </div>
          </label>)}

          {!showStudent && !showLearner && !showAdmin && (
            <p className="text-center text-xs text-fg-muted py-4">
              {t("No authentication portals are enabled on the current subscription plan.")}
            </p>
          )}
        </div>

        {selectedRole && (<button onClick={handleNext} className="w-full magic-btn-primary py-2.5 text-xs font-semibold cursor-pointer">
            {t("Continue to")}{' '}{selectedRole === 'student' ? 'Student' : selectedRole === 'learner' ? 'Learner' : 'Administration'} →
          </button>)}

        <div className="pt-3 border-t border-border text-center">
          <Link href={tenantUrl('/')} className="text-xs font-medium text-fg-muted hover:text-fg transition-colors">
            {"← "}{t("Return to Homepage")}</Link>
        </div>

      </div>
    </div>);
}
