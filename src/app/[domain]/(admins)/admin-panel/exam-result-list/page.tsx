'use client';
import React from 'react';
import AdminExamResultsManager from 'src/component/exams/AdminExamResultsManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamResultListPage() {
  const { t } = useTranslation('common');
  return <AdminExamResultsManager title={t("Examination Result List")} />;
}
