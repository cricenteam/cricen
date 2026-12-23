'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';

export default function PayHostelFeesView() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [studentId, setStudentId] = useState('');
  const [searching, setSearching] = useState(false);
  const [data, setData] = useState<any>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const [activeInvoice, setActiveInvoice] = useState<any>(null);
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [selectedGatewayKey, setSelectedGatewayKey] = useState('');
  const [payerName, setPayerName] = useState('');
  const [payerPhone, setPayerPhone] = useState('');
  const [payerEmail, setPayerEmail] = useState('');
  const [paying, setPaying] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!studentId.trim()) {
      toast.error('Please enter a Student ID, Roll Number, or Registration Number.');
      return;
    }
    setSearching(true);
    setHasSearched(true);
    setData(null);
    setCheckoutOpen(false);
    try {
      const endpoint = domain
        ? `/api/${domain}/home/pay/hostel-fees?identifier=${encodeURIComponent(studentId.trim())}`
        : `/api/home/pay/hostel-fees?identifier=${encodeURIComponent(studentId.trim())}`;
      const res = await fetch(endpoint);
      const resJson = await res.json();
      if (!res.ok || !resJson.success) {
        throw new Error(resJson.error || 'Student hostel fee records not found.');
      }
      setData(resJson);
    } catch (err: any) {
      toast.error(err.message || 'Lookup failed.');
      setData(null);
    } finally {
      setSearching(false);
    }
  };

  const openPay = (inv: any) => {
    const gws = data?.available_gateways || [];
    const firstGw = gws[0];
    setActiveInvoice(inv);
    setSelectedGatewayKey(firstGw ? `${firstGw.gateway_type || firstGw.code}::${firstGw.id || ''}` : '');
    setPayerName(data?.student?.name || '');
    setPayerPhone('');
    setPayerEmail('');
    setCheckoutError('');
    setCheckoutOpen(true);
  };

  const handleInitiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    const gws = data?.available_gateways || [];
    if (gws.length === 0) {
      setCheckoutError('No online payment gateway is configured. Please contact campus authority.');
      return;
    }
    const chosen = gws.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || gws[0];
    setPaying(true);
    setCheckoutError('');
    try {
      const createUrl = domain ? `/api/${domain}/home/pay/create` : '/api/home/pay/create';
      const res = await fetch(createUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: 'hostel_fees',
          invoiceRef: activeInvoice.invoice_no || String(activeInvoice.id),
          studentId: data?.student?.id || activeInvoice.student_id,
          hostelId: activeInvoice.hostel_id || undefined,
          payerName: payerName.trim() || data?.student?.name || 'Student',
          payerEmail: payerEmail.trim() || undefined,
          payerPhone: payerPhone.trim() || undefined,
          preferredGateway: chosen.gateway_type || chosen.code,
          gatewayAccountId: chosen.id || undefined,
        }),
      });
      const resJson = await res.json();
      if (!res.ok || !resJson.success) {
        throw new Error(resJson.error || 'No online payment gateway is configured. Please contact campus authority.');
      }
      if (resJson.checkoutUrl) {
        window.location.href = resJson.checkoutUrl;
        return;
      }
      throw new Error('Checkout URL was not provided by the payment gateway. Please contact campus authority.');
    } catch (err: any) {
      setCheckoutError(err.message || 'Payment initiation failed. Please contact campus authority.');
      toast.error(err.message || 'Payment initiation failed.');
    } finally {
      setPaying(false);
    }
  };

  const duesList: any[] = Array.isArray(data?.dues)
    ? data.dues
    : Array.isArray(data?.dues?.hostels)
      ? data.dues.hostels
      : [];

  return (
    <div className="w-full min-h-screen bg-bg-subtle bg-surface text-fg py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">
        <div className="flex flex-col items-start gap-2 border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Link href="/pay" className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors">
              {'← '}{t('Fee Payment Portal')}
            </Link>
          </div>
          <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-fg tracking-tight">
                {t('Hostel Admission & Seat Fee Clearance')}
              </h1>
              <p className="text-sm sm:text-base text-fg-muted text-fg-subtle max-w-2xl font-light mt-1">
                {t('Settle your hostel seat admission fee to finalize seat allocation, or pay monthly, quarterly, and yearly seat dues.')}
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-fg-subtle block mb-1">
                {t('Ledger Unit')}
              </span>
              <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-mono font-medium bg-surface-muted text-fg-muted border border-border">
                BDT (৳)
              </div>
            </div>
          </div>
        </div>

        <div className="w-full bg-surface border border-border rounded-3xl p-6 sm:p-8 space-y-5">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
              {t('Hostel Allocation')}
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-fg">
              {t('Lookup Student Hostel Records')}
            </h2>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <input
              type="text"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              aria-label={t('Student ID, Roll No, or Registration No')}
              placeholder={t('Enter Student ID, Roll No, or Registration No')}
              className="input-style w-full bg-surface border border-border rounded-xl px-4 py-2.5 text-sm text-fg focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            <button
              type="submit"
              disabled={searching}
              className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-light font-medium text-sm transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              {searching ? t('Querying...') : t('Find Hostel Dues')}
            </button>
          </form>
        </div>

        {hasSearched && (
          <div className="w-full space-y-6">
            {data?.student ? (
              <div className="w-full bg-surface border border-border rounded-3xl p-6 sm:p-8 space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border pb-4">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-primary block mb-1">{t('Hostel Student')}</div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-normal text-fg">{data.student.name}</h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-fg-muted mt-1.5 font-light">
                      <span>{t('ID')}: <strong className="font-mono font-medium text-fg">{data.student.student_unique_id || data.student.registration_no}</strong></span>
                      <span>&bull;</span>
                      <span>{t('Class')}: {data.student.class_name || 'N/A'}</span>
                      <span>&bull;</span>
                      <span>{t('Roll')}: {data.student.roll_no || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="text-[10px] uppercase font-semibold text-fg-subtle">{t('Total Hostel Dues')}</div>
                    <div className="font-serif text-2xl sm:text-3xl font-normal text-secondary mt-0.5">
                      ৳{parseFloat(data.total_due ?? data.summary?.total_due_amount ?? 0).toFixed(2)} {t('BDT')}
                    </div>
                  </div>
                </div>

                {duesList.length === 0 ? (
                  <div className="py-8 text-center text-sm text-fg-subtle space-y-1 font-light">
                    <div className="font-serif text-lg text-fg font-normal">{t('All Hostel Dues Settled')}</div>
                    <p>{t('No pending hostel admission or seat fee invoices found for this student.')}</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-border text-fg-subtle text-[11px] uppercase font-semibold tracking-wider">
                          <th className="pb-3 px-2">{t('Invoice No')}</th>
                          <th className="pb-3 px-2">{t('Category / Description')}</th>
                          <th className="pb-3 px-2">{t('Hostel / Room / Seat')}</th>
                          <th className="pb-3 px-2">{t('Period / Cycle')}</th>
                          <th className="pb-3 px-2">{t('Net Due')}</th>
                          <th className="pb-3 px-2">{t('Status')}</th>
                          <th className="pb-3 px-2 text-right">{t('Action')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-border font-normal text-fg-muted">
                        {duesList.map((inv) => (
                          <tr key={inv.id} className="hover:bg-surface-hover transition-colors">
                            <td className="py-3.5 px-2 font-mono text-fg font-medium">#{inv.invoice_no}</td>
                            <td className="py-3.5 px-2 font-medium text-fg">
                              <div>{inv.title || 'Hostel Seat Fee'}</div>
                              <div className="text-[11px] text-primary">
                                {inv.fee_category === 'admission_fee' ? t('Admission Fee') : inv.billing_cycle || t('Recurring')}
                              </div>
                            </td>
                            <td className="py-3.5 px-2 text-fg-subtle text-xs sm:text-sm">
                              {inv.hostel_name || 'Hostel'} {inv.room_number ? `— Rm ${inv.room_number}` : ''} {inv.seat_number ? `(${inv.seat_number})` : ''}
                            </td>
                            <td className="py-3.5 px-2 text-fg-subtle text-xs">
                              {inv.month_name || inv.billing_cycle || t('Current Term')}
                            </td>
                            <td className="py-3.5 px-2 font-mono font-medium text-fg">
                              ৳{parseFloat(inv.net_due || inv.amount || 0).toFixed(2)} {inv.currency || 'BDT'}
                            </td>
                            <td className="py-3.5 px-2">
                              <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-secondary/10 text-secondary border-secondary/20 uppercase">
                                {inv.payment_status}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-right">
                              <button
                                type="button"
                                onClick={() => openPay(inv)}
                                className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-light font-medium text-xs transition-all cursor-pointer"
                              >
                                {t('Pay Now')}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            ) : !searching ? (
              <div className="w-full bg-surface border border-border rounded-3xl p-10 text-center space-y-2">
                <h3 className="font-serif text-lg text-fg mt-2">
                  {t('No Record Matching')} &ldquo;{studentId}&rdquo;
                </h3>
                <p className="text-xs sm:text-sm text-fg-subtle max-w-md mx-auto font-light">
                  {t('Please verify the Student ID, Roll number, or Registration number and try again.')}
                </p>
              </div>
            ) : null}
          </div>
        )}

        {checkoutOpen && activeInvoice && (
          <div className="w-full bg-surface border border-primary/30 rounded-3xl p-6 sm:p-8 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
                  {t('Inline Payment Checkout')}
                </span>
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-fg">
                  {activeInvoice.title || 'Hostel Seat Fee'} (#{activeInvoice.invoice_no})
                </h3>
                <p className="text-xs text-fg-subtle mt-0.5">
                  {t('Payable Amount')}:{' '}
                  <strong className="font-mono text-secondary">
                    ৳{parseFloat(activeInvoice.net_due || activeInvoice.amount || 0).toFixed(2)} {activeInvoice.currency || 'BDT'}
                  </strong>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckoutOpen(false)}
                className="px-3 py-1.5 rounded-xl border border-border text-xs font-semibold text-fg-muted hover:bg-surface-hover cursor-pointer self-start sm:self-auto"
              >
                {t('Close Checkout')}
              </button>
            </div>
            {checkoutError && (
              <div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">
                {checkoutError}
              </div>
            )}
            {(!data?.available_gateways || data.available_gateways.length === 0) ? (
              <div className="p-5 rounded-2xl border border-secondary/30 bg-secondary/5 text-center space-y-1">
                <div className="text-sm font-semibold text-secondary">{t('No gateway found. Please contact campus authority.')}</div>
                <p className="text-xs text-fg-subtle">
                  {t('Online payment is not enabled for Hostel Fees. Visit the counter or')}{' '}
                  <Link href="/contact" className="underline text-primary font-semibold">
                    {t('contact campus authority')}
                  </Link>.
                </p>
              </div>
            ) : (
              <form onSubmit={handleInitiatePayment} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Payer Name')}</label>
                    <input
                      type="text"
                      value={payerName}
                      onChange={(e) => setPayerName(e.target.value)}
                      required
                      className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs text-fg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">{t('Phone Number')}</label>
                    <input
                      type="text"
                      value={payerPhone}
                      onChange={(e) => setPayerPhone(e.target.value)}
                      className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs text-fg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-fg-muted mb-1">Email (Optional)</label>
                    <input
                      type="email"
                      value={payerEmail}
                      onChange={(e) => setPayerEmail(e.target.value)}
                      className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-xs text-fg"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-fg-muted mb-2">{t('Select Assigned Gateway')}</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {data.available_gateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setSelectedGatewayKey(key)}
                          className={`p-3 rounded-xl border text-left transition cursor-pointer ${
                            active ? 'border-primary bg-primary/10 text-primary' : 'border-border hover:border-primary/40 text-fg-muted'
                          }`}
                        >
                          <div className="text-xs font-bold uppercase">{gw.label || gw.account_name || gw.gateway_type || gw.code}</div>
                          <div className="text-[10px] text-fg-subtle mt-0.5">{gw.environment || 'sandbox'} &bull; {gw.currency || 'BDT'}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={paying}
                    className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-light text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]"
                  >
                    {paying ? <div className="loader loader-sm loader-white" /> : `Proceed to Pay ৳${parseFloat(activeInvoice.net_due || activeInvoice.amount || 0).toFixed(2)}`}
                  </button>
                </div>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
