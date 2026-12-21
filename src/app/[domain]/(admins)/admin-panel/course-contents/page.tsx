'use client';

import React from 'react';
import CourseContentStudio from 'src/component/website/courses/CourseContentStudio';

export default function AdminCourseContentsPage() {
  return (
    <CourseContentStudio
      apiBasePath="admin-panel/courses"
      portalLabel="Admin Administration"
      backHref="/admin-panel/courses"
      chatHref="/admin-panel/course-chat"
    />
  );
}

