import React from 'react';
import CourseCatalogClient from 'src/component/website/courses/CourseCatalogClient';

export const metadata: any = {
  title: 'Courses & Programs',
  description: 'Explore and enroll in courses offered by our institution.',
};

export default function PublicCoursesPage() {
  return <CourseCatalogClient scope="public" />;
}
