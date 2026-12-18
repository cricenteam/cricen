import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Rusticated Students | Staff Panel',
  description: `Record disciplinary rustications, clearance status, and login allowance duration at ${SCHOOL_NAME}.`,
};

export default function StaffStudentRusticatedLayout({ children }: any) {
  return <>{children}</>;
}
