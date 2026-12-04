'use client';

import React from 'react';
import CourseContentStudio from 'src/component/website/courses/CourseContentStudio';

export default function StaffCourseContentsPage() {
  return (
    <CourseContentStudio
      apiBasePath="staff/panel/courses"
      portalLabel="Staff Administration"
      backHref="/staff-panel/courses"
      chatHref="/staff-panel/course-chat"
    />
  );
}

