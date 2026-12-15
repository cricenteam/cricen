'use client';
import React from 'react';
import PayrollsScaleManager from 'src/component/website/staff/payroll/PayrollsScaleManager';
import useTranslation from 'next-translate/useTranslation';
export default function ManagementPayrollsPage() {
  const { t } = useTranslation('common');
    return (<PayrollsScaleManager roleType="officer" title={t("Officer Payroll Scales")} subtitle="Standard salary grade scales and allowance configurations for administrative officers."/>);
}
