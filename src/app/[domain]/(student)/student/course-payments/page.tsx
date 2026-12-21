'use client';

import React from 'react';
import CoursePaymentsLedgerView from 'src/component/website/courses/CoursePaymentsLedgerView';

export default function StudentCoursePaymentsPage() {
  return <CoursePaymentsLedgerView portalLabel="Student Portal" backHref="/student/courses" apiEndpoint="student/courses" />;
}

