'use client';
import ResidenceFeesWorkstation from 'src/component/website/staff/residence/ResidenceFeesWorkstation';

export default function FeesResidencePage() {
  return (
    <ResidenceFeesWorkstation
      mode="generate"
      title="Residence Fees & Monthly Billing"
      subtitle="Generate monthly hall seat bills from active allocations, track dues, and record counter payments."
    />
  );
}
