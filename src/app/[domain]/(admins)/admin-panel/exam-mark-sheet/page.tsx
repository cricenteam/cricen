'use client';
import React from 'react';
import AdminExamResultsManager from 'src/component/exams/AdminExamResultsManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamMarkSheetPage() {
  const { t } = useTranslation('common');
  return <AdminExamResultsManager title={t("Student Mark Sheets")} />;
}
