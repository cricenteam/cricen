import React from 'react';

export const metadata: any = {
  title: 'Academic Head Announcements | Teacher Panel',
  description: 'Publish and style scoped campus announcements for your academic jurisdiction.',
};

export default function Layout({ children }: any) {
  return <div className="w-full">{children}</div>;
}
