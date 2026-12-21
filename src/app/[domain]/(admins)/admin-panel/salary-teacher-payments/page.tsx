'use client';
import React from 'react';
import SalaryPaymentsManager from 'src/component/website/admin/payroll/SalaryPaymentsManager';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryTeacherPaymentsPage() {
  const { t } = useTranslation('common');
    return (<SalaryPaymentsManager roleType="teacher" title={t("Teacher Salary Payments")} subtitle="Monthly salary disbursement ledger, payslips generation, and transaction payment tracking for teachers."/>);
}
