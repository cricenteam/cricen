'use client';
import React from 'react';
import OfficersManagementWorkstation from 'src/component/website/staff/OfficersManagementWorkstation';
import useTranslation from 'next-translate/useTranslation';
export default function ManagementOthersPage() {
  const { t } = useTranslation('common');
    return (<OfficersManagementWorkstation title={t("Campus Officers Administration")} subtitle="Supervise campus officers, manage role permissions mapped from package modules, and dispatch email invitations."/>);
}
