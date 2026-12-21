'use client';
import React from 'react';
import SalaryAssignmentManager from 'src/component/website/admin/payroll/SalaryAssignmentManager';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryOfficersPage() {
  const { t } = useTranslation('common');
    return (<SalaryAssignmentManager roleType="officer" title={t("Officer Salary Assignments")} subtitle="Map institutional payroll scales and grade structures to administrative officers."/>);
}
