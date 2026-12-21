'use client';
import React from 'react';
import PayrollsScaleManager from 'src/component/website/admin/payroll/PayrollsScaleManager';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerPayrollPage() {
  const { t } = useTranslation('common');
    return (<PayrollsScaleManager roleType="officer" title={t("Officer Payroll Scales")} subtitle="Standard salary grade scales, allowance structures, and deductions for administrative officers."/>);
}
