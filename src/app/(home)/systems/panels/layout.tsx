import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Role Portals & Panels',
  description:
    'Explore dedicated Admin, Teacher, Officer, Student, Learner, and Institutional Creator portals built into every workspace.',
};

export default function SystemsPanelsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
