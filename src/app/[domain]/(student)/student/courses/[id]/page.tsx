'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import CoursePlayerView from 'src/component/website/courses/CoursePlayerView';

export default function StudentCourseDetailPage() {
  const params = useParams();
  const courseId = String(params?.id || '');

  return (
    <CoursePlayerView
      courseId={courseId}
      backHref="/student/courses"
      chatHref="/student/course-chat"
      apiEndpoint="student/courses"
    />
  );
}
