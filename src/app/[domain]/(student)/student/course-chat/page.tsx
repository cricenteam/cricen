'use client';

import React from 'react';
import CourseChatWorkstation from 'src/component/website/courses/CourseChatWorkstation';

export default function StudentCourseChatPage() {
  return <CourseChatWorkstation portalLabel="Student Portal" apiEndpoint="student/courses/chat" />;
}

