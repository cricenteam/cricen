'use client';
import ResidenceFeesWorkstation from 'src/component/website/staff/residence/ResidenceFeesWorkstation';

export default function PaymentResidenceListPage() {
  return (
    <ResidenceFeesWorkstation
      mode="all"
      title="Residence Fee Payments Ledger"
      subtitle="Complete history of residential hall fee invoices, online gateway settlements, and counter receipts."
    />
  );
}
