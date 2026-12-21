'use client';
import React from 'react';
import Link from 'next/link';
import { FiBookOpen, FiArrowLeft } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
export default function TeacherAssignmentsPage() {
  const { t } = useTranslation('common');
    return (<div className="flex flex-col items-center justify-center min-h-[60vh] p-6 text-center space-y-4">
      <div className="p-4 bg-secondary-soft border border-secondary-border rounded-2xl text-secondary">
        <FiBookOpen className="text-3xl"/>
      </div>
      <h1 className="text-xl font-semibold tracking-tight text-fg">{t("Classroom Learning Management")}</h1>
      <p className="text-xs text-fg-muted max-w-md">
        {t("Assignments, Syllabus, Lectures, and Study Notes are managed inside your assigned Classrooms.")}</p>
      <Link href="/teacher/classrooms" className="magic-btn-primary text-xs">
        {t("Go to Classrooms & Learning Hub")}{' '}<FiArrowLeft className="rotate-180"/>
      </Link>
    </div>);
}
