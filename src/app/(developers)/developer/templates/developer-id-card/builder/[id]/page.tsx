'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function DeveloperIdBuilderPage() {
  const { t } = useTranslation('common');
    return (
        <DeveloperTemplatePuckBuilder
            taskKey="developer_id"
            exitUrl="/developer/templates/developer-id-card"
            title={t("Developer ID Card Studio")}
        />
    );
}
