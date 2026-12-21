'use client';
import React from 'react';
import Link from 'next/link';
import { FiBookOpen, FiArrowLeft } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function TeacherAssignmentGradingDisabledPage() {
  const { t } = useTranslation('common');
    return (<div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-4">
      <div className="p-4 bg-surface-muted border border-border rounded-2xl text-fg-subtle">
        <FiBookOpen className="text-3xl"/>
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-fg">{t("Assignments Module Removed")}</h1>
      <p className="text-xs text-fg-muted max-w-sm">
        {t("Assignment submissions have been deactivated.")}</p>
      <Link href="/teacher/subjects" className="magic-btn-primary text-xs">
        <FiArrowLeft /> {t("Back to My Subjects")}</Link>
    </div>);
}
