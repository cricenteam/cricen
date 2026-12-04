'use client';
import ResidenceFeesWorkstation from 'src/component/website/staff/residence/ResidenceFeesWorkstation';

export default function PaymentResidencePaidPage() {
  return (
    <ResidenceFeesWorkstation
      mode="paid"
      title="Settled Residence Fee Payments"
      subtitle="Verified paid residential hall invoices and transaction receipts."
    />
  );
}
