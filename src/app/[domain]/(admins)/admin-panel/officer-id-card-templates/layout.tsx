import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Officer ID Card Templates | Admin Panel',
  description: `Configure identity card print designs for campus administration officers at ${SCHOOL_NAME}.`,
};

export default function AdminOfficerIdCardTemplatesLayout({ children }: any) {
  return <>{children}</>;
}
