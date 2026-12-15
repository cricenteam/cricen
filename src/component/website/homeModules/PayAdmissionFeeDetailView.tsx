'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { toast } from 'react-hot-toast';
import useTranslation from 'next-translate/useTranslation';
export default function CandidateAdmissionPaymentPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const router = useRouter();
    const id = params?.id;
    const domain = params?.domain || '';
    const [loading, setLoading] = useState<any>(true);
    const [applicant, setApplicant] = useState<any>(null);
    const [invoice, setInvoice] = useState<any>(null);
    const [availableGateways, setAvailableGateways] = useState<any>([]);
    const [isPaid, setIsPaid] = useState<any>(false);
    const [checkoutOpen, setCheckoutOpen] = useState<any>(false);
    const [selectedGatewayKey, setSelectedGatewayKey] = useState<string>('');
    const [payerName, setPayerName] = useState<string>('');
    const [payerPhone, setPayerPhone] = useState<string>('');
    const [payerEmail, setPayerEmail] = useState<string>('');
    const [paying, setPaying] = useState<boolean>(false);
    const [checkoutError, setCheckoutError] = useState<string>('');
    const fetchCandidateInvoice = async () => {
        if (!id)
            return;
        setLoading(true);
        try {
            const endpoint = domain
                ? `/api/${domain}/pay/admission-fees/${encodeURIComponent(id)}`
                : `/api/pay/admission-fees/${encodeURIComponent(id)}`;
            const res = await fetch(endpoint);
            const data = await res.json();
            if (!res.ok || !data.success || !data.applicant) {
                throw new Error(data.error || 'Applicant record not found for this identifier.');
            }
            setApplicant(data.applicant);
            setAvailableGateways(data.available_gateways || []);
            const admInvoices = data.dues?.admission || [];
            if (admInvoices.length > 0) {
                setInvoice(admInvoices[0]);
                if (admInvoices[0].payment_status === 'paid') {
                    setIsPaid(true);
                }
            }
            else {
                const amt = Number(data.applicant.fee_amount ?? 0);
                if (amt <= 0 || data.applicant.status === 'fee_paid' || data.applicant.status === 'approved' || data.applicant.status === 'submitted') {
                    setIsPaid(true);
                }
                else {
                    setInvoice({
                        id: data.applicant.id,
                        category: 'admission_fees',
                        category_label: 'Admission Application Fee',
                        invoice_no: `INV-ADM-${data.applicant.application_no}`,
                        title: `Admission Application Fee — ${data.applicant.circular_title}`,
                        amount: amt,
                        net_due: amt,
                        currency: data.applicant.fee_currency || 'BDT',
                        payment_status: 'pending'
                    });
                }
            }
        }
        catch (err: any) {
            console.error(err);
            toast.error(err.message || 'Error loading admission invoice.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchCandidateInvoice();
    }, [id, domain]);
    const handlePaymentSuccess = () => {
        setIsPaid(true);
        toast.success('Application fee confirmed! Advancing to photo upload...');
        setTimeout(() => {
            router.push(`/admission/upload/${id}`);
        }, 1500);
    };
    const openCheckoutPanel = () => {
        const firstGw = availableGateways[0];
        setSelectedGatewayKey(firstGw ? `${firstGw.gateway_type || firstGw.code}::${firstGw.id || ''}` : '');
        setPayerName(applicant?.applicant_name || '');
        setPayerPhone(applicant?.phone || '');
        setPayerEmail(applicant?.email || '');
        setCheckoutError('');
        setCheckoutOpen(true);
    };
    const handleInitiatePayment = async (e: any) => {
        e.preventDefault();
        if (!invoice) return;
        if (!availableGateways || availableGateways.length === 0) {
            setCheckoutError('No online payment gateway is configured. Please contact campus authority.');
            return;
        }
        const chosen = availableGateways.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || availableGateways[0];
        setPaying(true);
        setCheckoutError('');
        try {
            const createUrl = domain ? `/api/${domain}/pay/create` : '/api/pay/create';
            const res = await fetch(createUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    purpose: 'admission_fees',
                    invoiceRef: invoice.invoice_no || String(invoice.id),
                    amount: parseFloat(invoice.net_due || invoice.amount || 0),
                    currency: invoice.currency || 'BDT',
                    payerName: payerName.trim() || applicant?.applicant_name || 'Applicant',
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
    if (loading) {
        return (<div className="w-full min-h-[50vh] flex flex-col items-center justify-center p-8 space-y-3 text-slate-500">
        <div className="loader loader-sm"/>
        <div className="text-xs font-mono text-slate-400">{t("Loading admission invoice...")}</div>
      </div>);
    }
    if (!applicant) {
        return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-10 text-center space-y-4 shadow-xs">

          <h3 className="font-serif text-2xl font-normal text-slate-900 dark:text-white">
            {t("Application Record Not Found")}</h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 font-light max-w-md mx-auto">
            {t("The requested application identifier could not be verified in this institution's records.")}</p>
          <div className="pt-2">
            <Link href="/pay/admission-fees" className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-primary/40 font-medium text-xs sm:text-sm transition-all shadow-xs inline-block">
              {"← "}{t("Return to Admission Search")}</Link>
          </div>
        </div>
      </div>);
    }
    if (isPaid) {
        return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors">
        <div className="max-w-3xl mx-auto bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-primary/20 rounded-3xl p-8 sm:p-12 space-y-6 text-center shadow-xs">
          <div>

            <h2 className="font-serif text-2xl sm:text-3xl font-normal text-slate-900 dark:text-white mt-3">
              {t("Application Fee Cleared Successfully")}</h2>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1 max-w-md mx-auto font-light">
              {t("Your application fee has been confirmed. You can now upload your candidate photograph and signature.")}</p>
          </div>

          <div className="max-w-xl mx-auto bg-slate-50/80 dark:bg-slate-800/60 rounded-2xl border border-slate-200/80 dark:border-slate-700 p-5 text-xs sm:text-sm text-left space-y-2.5">
            <div className="flex justify-between items-center">
              <span className="text-slate-400">{t("Applicant")}{":"}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{applicant.applicant_name}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">{t("Application Tracking")}{":"}</span>
              <span className="font-mono font-medium text-primary">{applicant.application_no}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">{t("Circular")}{":"}</span>
              <span className="font-medium text-slate-800 dark:text-slate-200">{applicant.circular_title}</span>
            </div>
            <div className="flex justify-between items-center">
              <span className="text-slate-400">{t("Payment Status")}{":"}</span>
              <span className="font-mono font-semibold text-primary uppercase text-xs">{t("PAID & VERIFIED")}</span>
            </div>
          </div>

          <div className="pt-2">
            <Link href={`/admission/upload/${applicant.id}`} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-sm transition-all shadow-xs hover:shadow-md inline-block cursor-pointer">
              {t("Proceed to Upload Candidate Media")}{" →"}</Link>
          </div>
        </div>
      </div>);
    }
    return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">

        <div className="flex flex-col items-start gap-2 border-b border-slate-200 dark:border-slate-800 pb-8">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Link href="/pay/admission-fees" className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors">
              {"← "}{t("Back to Admission Search")}</Link>

          </div>
          <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-slate-900 dark:text-white tracking-tight">
                {t("Complete Admission Application Fee Payment")}</h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl font-light mt-1">
                {t("Select your preferred digital payment gateway to settle the application fee and advance to document upload.")}</p>
            </div>
            <div className="sm:text-right shrink-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">{t("Total Payable")}</span>
              <div className="font-serif text-2xl sm:text-3xl font-normal text-secondary">
                ৳{invoice ? parseFloat(invoice.net_due || invoice.amount).toFixed(2) : '500.00'} {t("BDT")}</div>
            </div>
          </div>
        </div>

        <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
              {t("Candidate Dossier")}</span>
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
              {t("Fee Assessment Details")}</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs sm:text-sm">
            <div className="p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block">{t("Candidate Name")}</span>
              <div className="font-serif text-base sm:text-lg font-normal text-slate-900 dark:text-white mt-1">{applicant.applicant_name}</div>
            </div>
            <div className="p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block">{t("Application Tracking")}</span>
              <div className="font-mono font-medium text-primary mt-1 text-sm sm:text-base">{applicant.application_no}</div>
            </div>
            <div className="p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block">{t("Admission Circular")}</span>
              <div className="font-medium text-slate-900 dark:text-white mt-1">{applicant.circular_title}</div>
            </div>
            <div className="p-4 sm:p-5 bg-slate-50/60 dark:bg-slate-800/40 rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xs">
              <span className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 block">{t("Contact Phone")}</span>
              <div className="font-mono text-slate-700 dark:text-slate-300 mt-1">{applicant.masked_phone || applicant.phone}</div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-slate-800">
            <div className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-light">
              {t("Invoice Ref")}{":"}{' '}<span className="font-mono font-medium text-slate-700 dark:text-slate-300">#{invoice?.invoice_no || `INV-ADM-${applicant.application_no}`}</span>
            </div>
            <button type="button" onClick={openCheckoutPanel} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-xs sm:text-sm transition-all shadow-xs hover:shadow-md cursor-pointer">
              {t("Choose Gateway & Pay ৳")}{invoice ? parseFloat(invoice.net_due || invoice.amount).toFixed(2) : '500.00'} {t("BDT")}</button>
          </div>
          {checkoutOpen && invoice && (<div className="mt-4 pt-6 border-t border-slate-200 dark:border-slate-800 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">{t("Inline Payment Checkout")}</span>
                  <h3 className="font-serif text-lg sm:text-xl text-slate-900 dark:text-white">{invoice.title} (#{invoice.invoice_no})</h3>
                </div>
                <button type="button" onClick={() => setCheckoutOpen(false)} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer self-start sm:self-auto">
                  {t("Close Checkout")}</button>
              </div>
              {checkoutError && (<div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">{checkoutError}</div>)}
              {availableGateways.length === 0 ? (<div className="p-5 rounded-2xl border border-secondary/30 bg-secondary/5 text-center space-y-1">
                  <div className="text-sm font-semibold text-secondary">{t("No gateway found. Please contact campus authority.")}</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{t("Online payment is not enabled for Admission Fees. Visit the counter or")}{' '}<Link href="/contact" className="underline text-primary font-semibold">{t("contact campus authority")}</Link>.</p>
                </div>) : (<form onSubmit={handleInitiatePayment} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Payer Name")}</label>
                      <input type="text" value={payerName} onChange={(e) => setPayerName(e.target.value)} required className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Phone Number")}</label>
                      <input type="text" value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Email (Optional)</label>
                      <input type="email" value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {availableGateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (<button key={key} type="button" onClick={() => setSelectedGatewayKey(key)} className={`p-3 rounded-xl border text-left transition cursor-pointer ${active ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 dark:border-slate-700 hover:border-primary/40 text-slate-700 dark:text-slate-300'}`}>
                          <div className="text-xs font-bold uppercase">{gw.label || gw.account_name || gw.gateway_type || gw.code}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{gw.environment || 'sandbox'} {t("&bull")}{";"}{' '}{gw.currency || 'BDT'}</div>
                        </button>);
                    })}
                  </div>
                  <div className="flex justify-end">
                    <button type="submit" disabled={paying} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]">
                      {paying ? <div className="loader loader-sm loader-white" /> : `Proceed to Pay ৳${parseFloat(invoice.net_due || invoice.amount || 500).toFixed(2)}`}
                    </button>
                  </div>
                </form>)}
            </div>)}
        </div>

        <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800 pb-2">
            {t("Admission Workflow Steps")}</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs sm:text-sm">
            <div className="p-5 rounded-2xl border border-primary/20 bg-primary/10 text-primary shadow-xs">
              <div className="font-serif text-base font-normal">{t("1. Application Submitted")}</div>
              <p className="text-xs opacity-85 mt-1 font-light">{t("Academic records and profile details registered.")}</p>
            </div>
            <div className="p-5 rounded-2xl border border-secondary/20 bg-secondary/10 text-secondary shadow-xs">
              <div className="font-serif text-base font-normal">2. Fee Clearance (Active)</div>
              <p className="text-xs opacity-85 mt-1 font-light">{t("Settle application fee via bKash, Nagad, or cards.")}</p>
            </div>
            <div className="p-5 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/40 text-slate-600 dark:text-slate-400 shadow-xs">
              <div className="font-serif text-base font-normal text-slate-900 dark:text-white">{t("3. Media Upload")}</div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 font-light">{t("Unlocks immediately upon payment confirmation.")}</p>
            </div>
          </div>
        </div>
      </div>
    </div>);
}
