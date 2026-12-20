'use client';

import React from 'react';
import CourseChatWorkstation from 'src/component/website/courses/CourseChatWorkstation';

export default function LearnerCourseChatPage() {
  return <CourseChatWorkstation portalLabel="Course Learner Portal" apiEndpoint="learner/courses/chat" />;
}

