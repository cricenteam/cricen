import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Campus Milestones & History | Admin Panel',
  description: `Record historical achievements, legacy timelines, and institutional milestones for ${SCHOOL_NAME}.`,
};

export default function AdminHistoriesLayout({ children }: any) {
  return <>{children}</>;
}
