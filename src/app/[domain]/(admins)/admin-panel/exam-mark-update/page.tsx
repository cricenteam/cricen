'use client';
import React from 'react';
import AdminExamMarksManager from 'src/component/exams/AdminExamMarksManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamMarkUpdatePage() {
  const { t } = useTranslation('common');
  return <AdminExamMarksManager title={t("Exam Mark Update")} />;
}
