'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function ClubMemberCardBuilderPage() {
  const { t } = useTranslation('common');
    return (
        <DeveloperTemplatePuckBuilder
            taskKey="club_member_card"
            exitUrl="/developer/templates/club-member-card"
            title={t("Club Member Card Studio")}
        />
    );
}
