import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Campus Officers Directory | Admin Panel',
  description: `Browse and manage administrative officers, designation ranks, and departmental postings at ${SCHOOL_NAME}.`,
};

export default function AdminOfficerListLayout({ children }: any) {
  return <>{children}</>;
}
