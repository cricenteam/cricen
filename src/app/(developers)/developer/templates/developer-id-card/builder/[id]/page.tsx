'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';

export default function DeveloperIdBuilderPage() {
    return (
        <DeveloperTemplatePuckBuilder
            taskKey="developer_id"
            exitUrl="/developer/templates/developer-id-card"
            title="Developer ID Card Studio"
        />
    );
}
