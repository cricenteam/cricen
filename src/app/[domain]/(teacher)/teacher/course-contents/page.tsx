'use client';

import React from 'react';
import CourseContentStudio from 'src/component/website/courses/CourseContentStudio';

export default function TeacherCourseContentsPage() {
  return (
    <CourseContentStudio
      apiBasePath="teacher/courses"
      portalLabel="Teacher Faculty Portal"
      backHref="/teacher/courses"
      chatHref="/teacher/course-chat"
    />
  );
}

