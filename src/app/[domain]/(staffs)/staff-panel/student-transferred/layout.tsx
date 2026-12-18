import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Transferred Students | Staff Panel',
  description: `Record student transfers, manage portal login allowance duration, and verify TC eligibility at ${SCHOOL_NAME}.`,
};

export default function StaffStudentTransferredLayout({ children }: any) {
  return <>{children}</>;
}
