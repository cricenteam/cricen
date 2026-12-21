import { SCHOOL_NAME } from 'src/lib/database/secret';

export const metadata: any = {
  title: 'Campus Financial Transactions | Admin Panel',
  description: `Ledger of all payment transactions, gateway settlements, and revenue streams at ${SCHOOL_NAME}.`,
};

export default function AdminTransactionsLayout({ children }: any) {
  return <>{children}</>;
}
