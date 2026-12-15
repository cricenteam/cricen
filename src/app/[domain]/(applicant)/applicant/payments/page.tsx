'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantPaymentsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [appInvoices, setAppInvoices] = useState<any[]>([]);
  const [admFeeInvoices, setAdmFeeInvoices] = useState<any[]>([]);
  const [gateways, setGateways] = useState<{ admission_fees: any[]; education_fees: any[] }>({
    admission_fees: [],
    education_fees: [],
  });
  const [contactCampus, setContactCampus] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [payingKey, setPayingKey] = useState<string>('');
  const [selectedGatewayId, setSelectedGatewayId] = useState<Record<string, string>>({});

  const loadPayments = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('applicant/payments'));
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load payments.');
      setAppInvoices(data.application_fee_invoices || []);
      setAdmFeeInvoices(data.student_admission_fee_invoices || []);
      setGateways(data.gateways || { admission_fees: [], education_fees: [] });
      setContactCampus(data.contact_campus || null);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const handlePayInvoice = async (inv: any, purpose: 'admission_fees' | 'education_fees') => {
    const gwList = purpose === 'admission_fees' ? gateways.admission_fees : gateways.education_fees;
    if (!gwList || gwList.length === 0) {
      toast.error('No online payment gateway configured. Please contact campus authority.');
      return;
    }
    const chosenId = selectedGatewayId[inv.invoice_no] || String(gwList[0].id);
    const chosenGw = gwList.find((g) => String(g.id) === chosenId) || gwList[0];

    setPayingKey(inv.invoice_no);
    try {
      const res = await fetch(getApiEndpoint('pay/create'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose,
          invoiceRef: inv.invoice_no,
          studentId: inv.student_id || undefined,
          currency: inv.currency || 'BDT',
          payerName: inv.applicant_name || inv.student_name || 'Applicant',
          preferredGateway: chosenGw.gateway_code,
          gatewayAccountId: chosenGw.id,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success || !data.checkoutUrl) {
        throw new Error(data.error || 'Online gateway is unavailable. Please contact campus authority.');
      }
      window.location.href = data.checkoutUrl;
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setPayingKey('');
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="loader loader-sm" />
        <p className="text-xs">{t("Loading fee invoices...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Applicant Fee Payments")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t("Application form fees and post-selection student admission fees are maintained in separate ledgers.")}</p>
      </div>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("1. Admission Application Form Fees")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Required per submitted admission circular before admit card generation.")}</p>
        </div>

        {appInvoices.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">{t("No admission application fee invoices found.")}</p>
        ) : (
          <div className="space-y-3">
            {appInvoices.map((inv) => {
              const isPaid = ['paid', 'completed'].includes(String(inv.payment_status || '').toLowerCase());
              return (
                <div key={inv.id} className="p-4 rounded border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary">{inv.invoice_no}</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{inv.circular_title}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {t("Application #")}{inv.application_no} {t("&bull; Amount")}{":"}{' '}
                      <strong className="font-mono text-slate-900 dark:text-white">{inv.currency || 'BDT'} {inv.amount}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isPaid ? (
                      <span className="px-3 py-1 rounded text-xs font-bold uppercase bg-primary/10 text-primary">
                        {t("Paid")}{' '}{inv.paid_date ? `(${new Date(inv.paid_date).toLocaleDateString()})` : ''}
                      </span>
                    ) : gateways.admission_fees.length === 0 ? (
                      <div className="p-2.5 rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs">
                        {t("No online gateway configured. Please")}{' '}
                        <Link href={tenantUrl('/contact')} className="underline font-semibold">
                          {t("contact campus authority")}</Link>
                        {contactCampus?.phone ? ` (${contactCampus.phone})` : ''}.
                      </div>
                    ) : (
                      <>
                        <select
                          value={selectedGatewayId[inv.invoice_no] || String(gateways.admission_fees[0]?.id || '')}
                          onChange={(e) => setSelectedGatewayId({ ...selectedGatewayId, [inv.invoice_no]: e.target.value })}
                          className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          {gateways.admission_fees.map((g) => (
                            <option key={g.id} value={String(g.id)}>
                              {g.account_name || g.gateway_code} ({g.gateway_code})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={payingKey === inv.invoice_no}
                          onClick={() => handlePayInvoice(inv, 'admission_fees')}
                          className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {payingKey === inv.invoice_no ? 'Connecting...' : 'Pay Online'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("2. Post-Selection Student Admission Fees")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Assigned only if appointed by administration after admission confirmation. Paying unlocks Student Portal setup.")}</p>
        </div>

        {admFeeInvoices.length === 0 ? (
          <p className="text-xs text-slate-500 py-4">{t("No post-selection student admission fee is currently appointed.")}</p>
        ) : (
          <div className="space-y-3">
            {admFeeInvoices.map((inv) => {
              const isPaid = ['paid', 'completed'].includes(String(inv.payment_status || '').toLowerCase());
              return (
                <div key={inv.id} className="p-4 rounded border border-slate-200 dark:border-slate-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-secondary">{inv.invoice_no}</span>
                      <span className="text-sm font-semibold text-slate-900 dark:text-white">{inv.title || 'Student Admission Fee'}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {t("Student Reg")}{":"}{' '}<span className="font-mono">{inv.registration_no}</span> {t("&bull; Amount")}{":"}{' '}
                      <strong className="font-mono text-slate-900 dark:text-white">{inv.currency || 'BDT'} {inv.amount}</strong>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {isPaid ? (
                      <Link
                        href={tenantUrl('/auth/student/setup')}
                        className="px-3 py-1.5 rounded bg-primary text-white text-xs font-semibold"
                      >
                        {t("Paid &mdash; Setup Student Account")}{" →"}</Link>
                    ) : gateways.education_fees.length === 0 ? (
                      <div className="p-2.5 rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs">
                        {t("No online gateway configured. Please")}{' '}
                        <Link href={tenantUrl('/contact')} className="underline font-semibold">
                          {t("contact campus authority")}</Link>
                        {contactCampus?.phone ? ` (${contactCampus.phone})` : ''}.
                      </div>
                    ) : (
                      <>
                        <select
                          value={selectedGatewayId[inv.invoice_no] || String(gateways.education_fees[0]?.id || '')}
                          onChange={(e) => setSelectedGatewayId({ ...selectedGatewayId, [inv.invoice_no]: e.target.value })}
                          className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
                        >
                          {gateways.education_fees.map((g) => (
                            <option key={g.id} value={String(g.id)}>
                              {g.account_name || g.gateway_code} ({g.gateway_code})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={payingKey === inv.invoice_no}
                          onClick={() => handlePayInvoice(inv, 'education_fees')}
                          className="px-4 py-1.5 rounded bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                        >
                          {payingKey === inv.invoice_no ? 'Connecting...' : 'Pay Admission Fee'}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
