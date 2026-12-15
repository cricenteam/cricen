'use client';
import React from 'react';
import StaffExamResultsManager from 'src/component/exams/StaffExamResultsManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamResultListPage() {
  const { t } = useTranslation('common');
  return <StaffExamResultsManager title={t("Examination Result List")} />;
}
