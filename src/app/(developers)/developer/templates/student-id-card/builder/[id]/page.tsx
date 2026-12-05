'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';

export default function StudentIdBuilderPage() {
    return <DeveloperTemplatePuckBuilder taskKey="student_id" exitUrl="/developer/templates/student-id-card" title="Student ID Card Studio" />;
}
