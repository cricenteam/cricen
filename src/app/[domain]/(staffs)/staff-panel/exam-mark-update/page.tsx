'use client';
import React from 'react';
import StaffExamMarksManager from 'src/component/exams/StaffExamMarksManager';
import useTranslation from 'next-translate/useTranslation';

export default function ExamMarkUpdatePage() {
  const { t } = useTranslation('common');
  return <StaffExamMarksManager title={t("Exam Mark Update")} />;
}
