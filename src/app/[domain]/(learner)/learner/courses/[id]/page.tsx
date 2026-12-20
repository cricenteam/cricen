'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import CoursePlayerView from 'src/component/website/courses/CoursePlayerView';

export default function LearnerCourseRoomPage() {
  const params = useParams();
  const courseId = String(params?.id || '');

  return (
    <CoursePlayerView
      courseId={courseId}
      backHref="/learner"
      chatHref="/learner/course-chat"
      apiEndpoint="learner/courses"
    />
  );
}
