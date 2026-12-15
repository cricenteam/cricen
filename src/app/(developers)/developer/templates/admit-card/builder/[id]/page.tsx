'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function AdmitCardBuilderPage() {
  const { t } = useTranslation('common');
    return <DeveloperTemplatePuckBuilder taskKey="admit_card" exitUrl="/developer/templates/admit-card" title={t("Admit Card Studio")} />;
}
