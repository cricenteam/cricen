'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';

export default function PaymentReceiptBuilderPage() {
    return <DeveloperTemplatePuckBuilder taskKey="payment_receipt" exitUrl="/developer/templates/payment-receipt" title="Payment Receipt Studio" />;
}
