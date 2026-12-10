'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';

export default function ClubMemberCardBuilderPage() {
    return (
        <DeveloperTemplatePuckBuilder
            taskKey="club_member_card"
            exitUrl="/developer/templates/club-member-card"
            title="Club Member Card Studio"
        />
    );
}
