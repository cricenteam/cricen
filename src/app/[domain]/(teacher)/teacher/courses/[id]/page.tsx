'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import CourseContentStudio from 'src/component/website/courses/CourseContentStudio';

export default function TeacherCourseStudioPage() {
  const params = useParams();
  const courseId = String(params?.id || '');

  return (
    <CourseContentStudio
      apiBasePath="teacher/courses"
      portalLabel="Teacher Faculty Portal"
      fixedCourseId={courseId}
      backHref="/teacher/courses"
      chatHref="/teacher/course-chat"
    />
  );
}
