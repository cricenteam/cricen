'use client';
import React from 'react';
import SalaryPaymentsManager from 'src/component/website/admin/payroll/SalaryPaymentsManager';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryOfficerPaymentsPage() {
  const { t } = useTranslation('common');
    return (<SalaryPaymentsManager roleType="officer" title={t("Officer Salary Payments")} subtitle="Monthly salary disbursement ledger, payslips generation, and transaction payment tracking for officers."/>);
}
