'use client';
import React from 'react';
import DeveloperTemplatePuckBuilder from 'src/component/developer/templates/DeveloperTemplatePuckBuilder';
import useTranslation from 'next-translate/useTranslation';

export default function PaymentReceiptBuilderPage() {
  const { t } = useTranslation('common');
    return <DeveloperTemplatePuckBuilder taskKey="payment_receipt" exitUrl="/developer/templates/payment-receipt" title={t("Payment Receipt Studio")} />;
}
