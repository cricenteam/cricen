'use client';
import React from 'react';
import SalaryAssignmentManager from 'src/component/website/staff/payroll/SalaryAssignmentManager';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryTeacherPage() {
  const { t } = useTranslation('common');
    return (<SalaryAssignmentManager roleType="teacher" title={t("Teacher Salary Assignments")} subtitle="Map institutional payroll scales and grade structures to academic teaching staff."/>);
}
