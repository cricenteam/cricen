import type { Metadata } from 'next';
import { SITE_NAME } from 'src/lib/database/secret';

export const metadata: Metadata = {
  title: `Role Portals & Panels | ${SITE_NAME}`,
  description:
    'Explore dedicated Staff, Teacher, Officer, Student, Learner, and Institutional Creator portals built into every workspace.',
};

export default function SystemsPanelsLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
