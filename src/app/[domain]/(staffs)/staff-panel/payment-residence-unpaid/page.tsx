'use client';
import ResidenceFeesWorkstation from 'src/component/website/staff/residence/ResidenceFeesWorkstation';

export default function PaymentResidenceUnpaidPage() {
  return (
    <ResidenceFeesWorkstation
      mode="unpaid"
      title="Unpaid Residence Dues & Collections"
      subtitle="Outstanding and partially paid dormitory fee invoices awaiting payment collection."
    />
  );
}
