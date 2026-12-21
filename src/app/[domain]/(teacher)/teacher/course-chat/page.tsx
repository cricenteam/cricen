'use client';

import React from 'react';
import CourseChatWorkstation from 'src/component/website/courses/CourseChatWorkstation';

export default function TeacherCourseChatPage() {
  return <CourseChatWorkstation portalLabel="Teacher Faculty Portal" apiEndpoint="teacher/courses/chat" />;
}

