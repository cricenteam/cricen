'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';

export default function StudentCertificateBuilderPage() {
    return <DeveloperTemplatePuckBuilder taskKey="student_certificate" exitUrl="/developer/templates/certificate" title="Certificate Studio" />;
}
