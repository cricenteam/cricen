'use client';
import { use, useState, useEffect } from 'react';
import Link from 'next/link';
import { printSubscriptionReceipt, generateSubscriptionReceiptHTML, numberToWords, PLATFORM_INFO, } from 'src/lib/receipts/subscription_receipt';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function CreatorPaymentInvoicePage({ params }: any) {
  const { t } = useTranslation('common');
    const resolvedParams = params && typeof params.then === 'function' ? use(params) : params;
    const creatorId = resolvedParams?.id;
    const paymentId = resolvedParams?.paymentId;
    const [payment, setPayment] = useState<any>(null);
    const [merchantConfigured, setMerchantConfigured] = useState<boolean>(true);
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>('');
    const [gatewayReturnStatus, setGatewayReturnStatus] = useState<string>('');
    useEffect(() => {
        if (typeof window !== 'undefined') {
            const sp = new URLSearchParams(window.location.search);
            const st = sp.get('payment') || sp.get('status') || '';
            if (st)
                setGatewayReturnStatus(st);
        }
    }, []);
    useEffect(() => {
        let isMounted = true;
        if (creatorId && paymentId) {
            fetch(`/api/marketing/creator/payments?id=${paymentId}&creatorId=${creatorId}`)
                .then((res: any) => res.json())
                .then((data: any) => {
                if (!isMounted)
                    return;
                if (typeof data.merchantConfigured === 'boolean') {
                    setMerchantConfigured(data.merchantConfigured);
                }
                if (data.success && data.payment) {
                    setPayment(data.payment);
                }
                else {
                    setError(data.error || 'Invoice not found.');
                }
            })
                .catch((err: any) => {
                if (!isMounted)
                    return;
                console.error(err);
                setError('Failed to load invoice details.');
            })
                .finally(() => {
                if (isMounted)
                    setLoading(false);
            });
        }
        else {
            setTimeout(() => setLoading(false), 0);
        }
        return () => {
            isMounted = false;
        };
    }, [creatorId, paymentId]);
    if (loading) {
        return (<LoadingScreen fullScreen={false} label="Loading official subscription receipt..."/>);
    }
    if (error || !payment) {
        return (<div className="w-full py-12 text-center space-y-4 text-xs">
        <div className="p-4 rounded-xl bg-secondary/10 border border-secondary/25 text-secondary font-medium">
          {error || 'Subscription payment record not found.'}
        </div>
        <Link href={`/creator/${creatorId}/payments`} className="inline-flex items-center gap-1.5 text-slate-800 font-semibold underline hover:text-primary">
          {"← "}{t("Back to Billing & Invoices")}</Link>
      </div>);
    }
    const isCompleted = ['successful', 'completed', 'paid'].includes(payment.status?.toLowerCase());
    const isPending = ['pending', 'unpaid'].includes(payment.status?.toLowerCase());
    const creator = payment.creator || {
        name: payment.creator_name,
        email: payment.creator_email,
        phone: payment.creator_phone,
        institution: payment.creator_institution,
        address: payment.creator_address,
    };
    const packageInfo = payment.package || {
        name: payment.package_name || 'Standard Subscription Plan',
        max_websites: payment.max_websites || 1,
        max_teachers: payment.max_teachers || 'Unlimited',
        max_students: payment.max_students || 'Unlimited',
        max_storage_mb: payment.max_storage_mb,
        billing_interval: payment.billing_interval || 'monthly',
    };
    const purchase = payment.purchase || {
        id: payment.purchase_id,
        purchase_code: payment.purchase_code || 'N/A',
        period_start: payment.period_start,
        period_end: payment.period_end,
    };
    const currency = (payment.currency || 'BDT').toUpperCase();
    const currencySymbols: Record<string, string> = {
      BDT: '৳',
      USD: '$',
      EUR: '€',
      GBP: '£',
      AUD: 'A$',
      CAD: 'C$',
    };
    const symbol = currencySymbols[currency] || '$';
    const amountFormatted = `${symbol}${Number(payment.amount || 0).toLocaleString()} ${currency}`;
    const baseFormatted = `${symbol}${Number(purchase.base_amount || payment.base_amount || payment.amount || 0).toLocaleString()} ${currency}`;
    const discountFormatted = `${symbol}${Number(purchase.discount_amount || payment.discount_amount || 0).toLocaleString()} ${currency}`;
    const amountInWords = numberToWords(payment.amount, currency);
    const paymentDate = payment.payment_date || payment.created_at
        ? new Date(payment.payment_date || payment.created_at).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'short',
            day: 'numeric',
        })
        : '—';
    const periodStart = purchase.period_start
        ? new Date(purchase.period_start).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
        : paymentDate;
    const periodEnd = purchase.period_end
        ? new Date(purchase.period_end).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })
        : 'Auto-Renew';
    const handlePrint = () => {
        printSubscriptionReceipt(payment, creator, packageInfo, purchase);
    };
    return (<div className="w-full space-y-4 text-slate-800 text-xs pb-16">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200/80 shadow-sm">
        <Link href={`/creator/${creatorId}/payments`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900 transition-colors">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 19l-7-7m0 0l7-7m-7 7h18"/>
          </svg>
          {t("Back to Invoices")}</Link>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handlePrint} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-primary text-white font-semibold shadow-sm transition-all cursor-pointer">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/>
            </svg>
            <span>{t("Print Official Receipt")}</span>
          </button>

          {isPending && (<Link href={`/creator/${creatorId}/payments/${paymentId}/pay`} className="px-5 py-2 rounded-lg bg-secondary hover:bg-secondary-dark text-white font-bold transition-all shadow-md shadow-secondary/20 flex items-center gap-1.5">
              <span>{t("Pay Online Now")}{" →"}</span>
            </Link>)}
        </div>
      </div>

      {gatewayReturnStatus === 'success' && isCompleted && (<div className="p-4 rounded-2xl bg-primary/10 border border-primary/25 text-primary flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <p className="font-bold text-sm">{t("Payment Verified & Completed")}</p>
            <p className="text-xs text-primary">{t("Your transaction is confirmed and your subscription is now active.")}</p>
          </div>
          <Link href={`/creator/${creatorId}/subscription`} className="px-4 py-2 rounded-lg bg-primary hover:bg-primary/90 text-white font-semibold text-xs shrink-0">
            {t("View Subscription")}{" →"}</Link>
        </div>)}

      {isPending && (<div className="p-5 rounded-2xl bg-secondary/10 border border-secondary/25 text-secondary flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-bold text-sm text-secondary">
              <span className="w-2.5 h-2.5 rounded-full bg-secondary animate-pulse" />
              <span>{t("Unpaid Invoice Awaiting Settlement")}</span>
            </div>
            <p className="text-xs text-secondary leading-relaxed">
              {merchantConfigured
                ? `This subscription invoice is pending. Settle online now or provide Payment ID #${paymentId} to platform support.`
                : `Online payment merchant gateway is not set up yet. Contact the Support Panel with Payment ID #${paymentId} to settle this invoice.`}
            </p>
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <div className="font-mono text-base font-black text-secondary">
              {amountFormatted}
            </div>
            {merchantConfigured ? (
              <Link href={`/creator/${creatorId}/payments/${paymentId}/pay`} className="px-5 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs uppercase tracking-wide transition shadow-lg shadow-secondary/25">
                {t("Pay Invoice Now")}{" →"}</Link>
            ) : (
              <Link href={`/creator/${creatorId}/tickets?subject=${encodeURIComponent(`Payment Settlement Request - Invoice #${payment.invoice_no || payment.id}`)}`} className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs uppercase tracking-wide transition shadow-lg">
                {t("Contact Support Panel")}{" →"}</Link>
            )}
          </div>
        </div>)}

      <div className="bg-white border border-slate-200/90 rounded-2xl shadow-sm overflow-hidden p-6 sm:p-10 space-y-8">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <div className="flex items-center gap-2 mb-1.5">
              <span className="w-3 h-3 rounded-full bg-primary inline-block"/>
              <span className="text-xl font-bold tracking-tight text-slate-900">{PLATFORM_INFO.SITE_NAME}</span>
            </div>
            <p className="text-[11px] text-slate-500 mt-1 max-w-sm">{PLATFORM_INFO.SITE_ADDRESS}</p>
            <div className="mt-2 text-[11px] text-slate-500 space-y-0.5">
              <div>{t("Phone")}{":"}{' '}<span className="text-slate-700 font-mono">{PLATFORM_INFO.SITE_CONTACT}</span></div>
              <div>{t("Email")}{":"}{' '}<span className="text-slate-700">{PLATFORM_INFO.SITE_MAIL}</span></div>
            </div>
          </div>

          <div className="sm:text-right space-y-2">
            <span className={`inline-block text-[11px] font-bold uppercase tracking-wider px-3 py-1 rounded-full border ${isCompleted
            ? 'bg-primary/10 text-primary border-primary/40'
            : isPending
                ? 'bg-secondary/10 text-secondary border-secondary/40'
                : 'bg-secondary/10 text-secondary border-secondary/40'}`}>
              {isCompleted ? '✓ PAID & VERIFIED' : payment.status?.toUpperCase() || 'UNPAID'}
            </span>
            <h1 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              {t("Official Subscription Receipt")}</h1>
            <div className="text-[11px] text-slate-500 font-mono space-y-1">
              <div>{t("Receipt No")}{":"}{' '}<strong className="text-slate-800">{payment.transaction_id || `PAY-${payment.id}`}</strong></div>
              <div>{t("Order Ref")}{":"}{' '}<span className="text-slate-800">{purchase.purchase_code || payment.purchase_code || 'N/A'}</span></div>
              <div>{t("Date Issued")}{":"}{' '}<span className="text-slate-800">{paymentDate}</span></div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 bg-slate-50/70 p-5 rounded-xl border border-slate-200/70">
          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
              Billed To (Subscriber)
            </span>
            <div className="space-y-1 text-xs">
              <h3 className="font-bold text-slate-900 text-sm">{creator.name || 'Account Holder'}</h3>
              {creator.institution && (<p className="text-slate-600 font-medium">{creator.institution}</p>)}
              <p className="text-slate-500">{creator.email || '—'}</p>
              <p className="text-slate-500 font-mono">{creator.phone || '—'}</p>
              {creator.address && (<p className="text-slate-500 text-[11px] pt-1">{creator.address}</p>)}
            </div>
          </div>

          <div>
            <span className="text-[10px] uppercase font-bold text-slate-400 tracking-wider block mb-2">
              {t("Subscription Term & Gateway")}</span>
            <div className="space-y-1.5 text-xs text-slate-600">
              <div className="flex justify-between">
                <span>{t("Billing Interval")}{":"}</span>
                <strong className="text-slate-800 capitalize font-medium">{packageInfo.billing_interval || 'Monthly'}</strong>
              </div>
              <div className="flex justify-between">
                <span>{t("Coverage Period")}{":"}</span>
                <span className="text-slate-800 font-mono text-[11px]">{periodStart} – {periodEnd}</span>
              </div>
              <div className="flex justify-between">
                <span>{t("Payment Gateway")}{":"}</span>
                <strong className="text-slate-800 font-mono uppercase">
                  {String(payment.payment_method || '').toLowerCase() === 'paystation' ? 'PayStation Online' : (payment.payment_method || 'PayStation Online')}
                </strong>
              </div>
              <div className="flex justify-between">
                <span>{t("Transaction Ref")}{":"}</span>
                <span className="text-slate-800 font-mono text-[11px]">{payment.transaction_id || 'N/A'}</span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
              {t("Subscription Package Breakdown")}</h2>
            <span className="text-[11px] text-slate-500">
              {t("Package")}{":"}{' '}<strong className="text-slate-800">{packageInfo.name || payment.package_name}</strong>
            </span>
          </div>

          <div className="border border-slate-200 rounded-xl overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 border-b border-slate-200 text-slate-600 text-[10px] uppercase font-semibold">
                <tr>
                  <th className="py-3 px-4">{t("Plan Item & Quota Entitlements")}</th>
                  <th className="py-3 px-4">{t("Billing Cycle")}</th>
                  <th className="py-3 px-4 text-right">{t("Total Amount")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                <tr>
                  <td className="py-4 px-4 space-y-2">
                    <div>
                      <span className="font-bold text-slate-900 text-sm block">
                        {packageInfo.name || payment.package_name || 'Standard Plan'}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        {t("Full educational platform tier with high-availability infrastructure")}</span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                      <div className="p-2 rounded bg-slate-50 border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 uppercase block font-semibold">{t("Websites Allowed")}</span>
                        <strong className="text-xs text-slate-900 font-mono">{packageInfo.max_websites || 1} Site(s)</strong>
                      </div>
                      <div className="p-2 rounded bg-slate-50 border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 uppercase block font-semibold">{t("Teacher Limit")}</span>
                        <strong className="text-xs text-slate-900">{packageInfo.max_teachers ?? 'Unlimited'}</strong>
                      </div>
                      <div className="p-2 rounded bg-slate-50 border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 uppercase block font-semibold">{t("Student Limit")}</span>
                        <strong className="text-xs text-slate-900">{packageInfo.max_students ?? 'Unlimited'}</strong>
                      </div>
                      <div className="p-2 rounded bg-slate-50 border border-slate-200/80">
                        <span className="text-[10px] text-slate-400 uppercase block font-semibold">{t("Cloud Storage")}</span>
                        <strong className="text-xs text-slate-900">
                          {packageInfo.max_storage_mb ? `${Math.round(packageInfo.max_storage_mb / 1024)} GB` : 'Standard'}
                        </strong>
                      </div>
                    </div>
                  </td>
                  <td className="py-4 px-4 align-top">
                    <span className="font-semibold text-slate-900 uppercase text-xs block">
                      {packageInfo.billing_interval || 'Monthly'}
                    </span>
                    <span className="text-[11px] text-slate-500 font-mono block mt-1">
                      {periodStart} – {periodEnd}
                    </span>
                  </td>
                  <td className="py-4 px-4 align-top text-right font-mono font-bold text-slate-900 text-sm">
                    {amountFormatted}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
          <div className="w-full sm:w-7/12 space-y-4">
            <div className="p-4 rounded-xl bg-primary/10 border border-primary/25">
              <span className="text-[10px] uppercase font-bold text-primary tracking-wider block mb-1">
                {t("Amount In Words")}{":"}</span>
              <p className="text-xs font-semibold text-primary font-serif italic">
                {t("&ldquo")}{";"}{amountInWords}{t("&rdquo")}{";"}</p>
            </div>

            <div className="text-[11px] text-slate-500 space-y-1">
              <p className="font-medium text-slate-700">{t("Digital Receipt Notice")}{":"}</p>
              <p>{t("This is a certified electronic receipt issued by")}{' '}{PLATFORM_INFO.SITE_NAME}{". "}{t("All websites created under this subscription inherit the provisioned package capabilities")}{"."}</p>
              <p className="font-mono text-[10px] text-slate-400">{t("Checksum / Token")}{":"}{' '}{payment.transaction_id || payment.id}</p>
            </div>
          </div>

          <div className="w-full sm:w-5/12 bg-slate-50/70 p-5 rounded-xl border border-slate-200/80 space-y-2.5">
            <div className="flex justify-between text-slate-600">
              <span>{t("Subscription Subtotal")}{":"}</span>
              <span className="font-mono text-slate-900">{baseFormatted}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t("Applied Discounts")}{":"}</span>
              <span className="font-mono text-slate-900">{discountFormatted}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>{t("Processing / Tax")}{":"}</span>
              <span className="font-mono text-slate-900">{symbol}0.00</span>
            </div>
            <div className="border-t border-slate-200 pt-3 flex justify-between items-baseline font-bold text-slate-900">
              <span className="text-sm">{t("Total")}{' '}{isPending ? 'Payable' : 'Paid'}:</span>
              <span className="text-base font-mono text-primary">{amountFormatted}</span>
            </div>
          </div>
        </div>

        <div className="pt-6 border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-[11px] text-slate-400 text-center sm:text-left">
            <div>{t("Support inquiries")}{":"}{' '}{PLATFORM_INFO.SITE_MAIL} {"| "}{t("Helpline")}{":"}{' '}{PLATFORM_INFO.SITE_CONTACT}</div>
            <div className="font-mono text-[10px] mt-0.5">{t("&copy")}{";"}{' '}{new Date().getFullYear()} {PLATFORM_INFO.SITE_NAME}{". "}{t("All rights reserved")}{"."}</div>
          </div>

          <div className="p-3 rounded-lg border border-slate-200 bg-white text-center shadow-xs">
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
              {t("Authorized Digital Seal")}</span>
            <span className="text-xs font-bold text-slate-800 block">
              {PLATFORM_INFO.SITE_NAME} {t("Billing")}</span>
            <span className="text-[9px] font-mono text-primary font-semibold block mt-0.5">
              {t("SECURE ELECTRONIC RECORD")}</span>
          </div>
        </div>
      </div>
    </div>);
}
