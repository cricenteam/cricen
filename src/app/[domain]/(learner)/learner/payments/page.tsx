'use client';

import React from 'react';
import CoursePaymentsLedgerView from 'src/component/website/courses/CoursePaymentsLedgerView';

export default function LearnerPaymentsPage() {
  return (
    <CoursePaymentsLedgerView
      portalLabel="Course Learner Portal"
      backHref="/learner"
      apiEndpoint="learner/courses"
    />
  );
}
