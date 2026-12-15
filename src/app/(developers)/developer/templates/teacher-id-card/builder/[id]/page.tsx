'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function TeacherIdBuilderPage() {
  const { t } = useTranslation('common');
    return <DeveloperTemplatePuckBuilder taskKey="teacher_id" exitUrl="/developer/templates/teacher-id-card" title={t("Teacher ID Card Studio")} />;
}
