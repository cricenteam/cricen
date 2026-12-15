'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function StudentTestimonialBuilderPage() {
  const { t } = useTranslation('common');
    return <DeveloperTemplatePuckBuilder taskKey="student_testimonial" exitUrl="/developer/templates/testimonial" title={t("Testimonial Studio")} />;
}
