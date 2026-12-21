'use client';
import React from 'react';
import PayrollsScaleManager from 'src/component/website/admin/payroll/PayrollsScaleManager';
import useTranslation from 'next-translate/useTranslation';
export default function TeacherPayrollPage() {
  const { t } = useTranslation('common');
    return (<PayrollsScaleManager roleType="teacher" title={t("Teacher Payroll Scales")} subtitle="Standard salary grade scales and allowance configurations for academic admin."/>);
}
