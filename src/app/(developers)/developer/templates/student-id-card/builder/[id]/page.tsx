'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function StudentIdBuilderPage() {
  const { t } = useTranslation('common');
    return <DeveloperTemplatePuckBuilder taskKey="student_id" exitUrl="/developer/templates/student-id-card" title={t("Student ID Card Studio")} />;
}
