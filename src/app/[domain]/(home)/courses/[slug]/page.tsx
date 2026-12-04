import React, { Suspense } from 'react';
import CourseDetailCheckoutClient from 'src/component/website/courses/CourseDetailCheckoutClient';

export default async function PublicCourseDetailPage({ params }: any) {
  const { slug } = await params;
  return (
    <Suspense fallback={<div className="p-8 text-center text-xs text-slate-500">Loading course...</div>}>
      <CourseDetailCheckoutClient slug={slug} />
    </Suspense>
  );
}
