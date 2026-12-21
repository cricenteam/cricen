import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Admin Panel Modules & Features | Admin Panel',
  description: `Configure enabled campus operations modules, service toggles, and admin features at ${SCHOOL_NAME}.`,
};

export default function AdminModulesLayout({ children }: any) {
  return <>{children}</>;
}
