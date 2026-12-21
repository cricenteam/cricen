import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Campus Facilities & Infrastructure | Admin Panel',
  description: `Manage campus infrastructure, labs, libraries, hostels, and physical amenities at ${SCHOOL_NAME}.`,
};

export default function AdminFacilitiesLayout({ children }: any) {
  return <>{children}</>;
}
