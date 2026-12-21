'use client';
import React from 'react';
import AdminExamResultsManager from 'src/component/exams/AdminExamResultsManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamResultProcessPage() {
  const { t } = useTranslation('common');
  return <AdminExamResultsManager title={t("Compile & Process Exam Results")} />;
}
