'use client';
import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { toast } from 'react-hot-toast';
export default function AdmissionFeesSearchPage() {
    const router = useRouter();
    const params: any = useParams();
    const domain = params?.domain || '';
    const [trackingNo, setTrackingNo] = useState<any>('');
    const [searching, setSearching] = useState<any>(false);
    const [data, setData] = useState<any>(null);
    const [hasSearched, setHasSearched] = useState<any>(false);
    const [activeInvoice, setActiveInvoice] = useState<any>(null);
    const [checkoutOpen, setCheckoutOpen] = useState<any>(false);
    const [selectedGatewayKey, setSelectedGatewayKey] = useState<string>('');
    const [payerName, setPayerName] = useState<string>('');
    const [payerPhone, setPayerPhone] = useState<string>('');
    const [payerEmail, setPayerEmail] = useState<string>('');
    const [paying, setPaying] = useState<boolean>(false);
    const [simSession, setSimSession] = useState<any>(null);
    const [checkoutError, setCheckoutError] = useState<string>('');
    const handleSearch = async (e: any) => {
        if (e)
            e.preventDefault();
        if (!trackingNo.trim()) {
            toast.error('Please enter your Application Tracking Number or Phone.');
            return;
        }
        setSearching(true);
        setHasSearched(true);
        setData(null);
        try {
            const endpoint = domain
                ? `/api/${domain}/pay/admission-fees?identifier=${encodeURIComponent(trackingNo.trim())}`
                : `/api/pay/admission-fees?identifier=${encodeURIComponent(trackingNo.trim())}`;
            const res = await fetch(endpoint);
            const resJson = await res.json();
            if (!res.ok || !resJson.success) {
                throw new Error(resJson.error || 'Admission applicant invoice not found.');
            }
            setData(resJson);
        }
        catch (err: any) {
            toast.error(err.message || 'Lookup failed.');
            setData(null);
        }
        finally {
            setSearching(false);
        }
    };
    const openPay = (inv: any) => {
        const gws = data?.available_gateways || [];
        const firstGw = gws[0];
        setActiveInvoice(inv);
        setSelectedGatewayKey(firstGw ? `${firstGw.gateway_type || firstGw.code}::${firstGw.id || ''}` : '');
        setPayerName(data?.applicant?.applicant_name || '');
        setPayerPhone(data?.applicant?.phone || '');
        setPayerEmail(data?.applicant?.email || '');
        setSimSession(null);
        setCheckoutError('');
        setCheckoutOpen(true);
    };
    const handleInitiatePayment = async (e: any) => {
        e.preventDefault();
        if (!activeInvoice) return;
        const gws = data?.available_gateways || [];
        if (gws.length === 0) {
            setCheckoutError('No gateway found. Contact the counter.');
            return;
        }
        const chosen = gws.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || gws[0];
        setPaying(true);
        setCheckoutError('');
        try {
            const createUrl = domain ? `/api/${domain}/pay/create` : '/api/pay/create';
            const res = await fetch(createUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    purpose: 'admission_fees',
                    invoiceRef: activeInvoice.invoice_no || String(activeInvoice.id),
                    amount: parseFloat(activeInvoice.net_due || activeInvoice.amount || 0),
                    currency: activeInvoice.currency || 'BDT',
                    payerName: payerName.trim() || data?.applicant?.applicant_name || 'Applicant',
                    payerEmail: payerEmail.trim() || undefined,
                    payerPhone: payerPhone.trim() || undefined,
                    preferredGateway: chosen.gateway_type || chosen.code,
                    gatewayAccountId: chosen.id || undefined,
                }),
            });
            const resJson = await res.json();
            if (!res.ok || !resJson.success) {
                throw new Error(resJson.error || 'No gateway found. Contact the counter.');
            }
            if (resJson.checkoutUrl && !resJson.isSimulated) {
                window.location.href = resJson.checkoutUrl;
                return;
            }
            setSimSession(resJson);
            toast.success('Sandbox checkout initialized. Confirm below to complete.');
        } catch (err: any) {
            setCheckoutError(err.message || 'Payment initiation failed.');
            toast.error(err.message || 'Payment initiation failed.');
        } finally {
            setPaying(false);
        }
    };
    const handleConfirmSandbox = async () => {
        if (!simSession?.transactionRecordId) return;
        setPaying(true);
        setCheckoutError('');
        try {
            const verifyUrl = domain ? `/api/${domain}/pay/verify` : '/api/pay/verify';
            const res = await fetch(verifyUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    txId: simSession.transactionRecordId,
                    gatewayQuery: { status: 'simulated', tran_id: simSession.invoiceRef },
                }),
            });
            const resJson = await res.json();
            if (!res.ok || !resJson.success) {
                throw new Error(resJson.error || 'Verification failed.');
            }
            toast.success('Admission fee settled!');
            setCheckoutOpen(false);
            setActiveInvoice(null);
            setSimSession(null);
            handleSearch(null);
        } catch (err: any) {
            setCheckoutError(err.message || 'Verification failed.');
            toast.error(err.message || 'Verification failed.');
        } finally {
            setPaying(false);
        }
    };
    return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors">
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">

        <div className="flex flex-col items-start gap-2 border-b border-slate-200 dark:border-slate-800 pb-8">
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <Link href="/pay" className="text-xs font-semibold text-primary hover:text-primary-dark transition-colors">
              &larr; Fee Payment Portal
            </Link>

          </div>
          <div className="w-full flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-slate-900 dark:text-white tracking-tight">
                Admission Application Fees Clearance
              </h1>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl font-light mt-1">
                Enter your Application Tracking Number (e.g. ADM-2026-XXXX) or registered phone to settle fees and advance to candidate photo upload.
              </p>
            </div>
            <div className="sm:text-right shrink-0">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500 block mb-1">Step Progression</span>
              <div className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
                Fee Settlement &rarr; Media Upload
              </div>
            </div>
          </div>
        </div>

        <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xs">
          <div>
            <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
              Applicant Tracking
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
              Lookup Circular Application
            </h2>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <input type="text" value={trackingNo} onChange={(e: any) => setTrackingNo(e.target.value)} aria-label="Application Tracking Number or Phone Number" className="input-style w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"/>
            <button type="submit" disabled={searching} className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-sm transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 shrink-0">
              {searching ? 'Finding...' : 'Track Application'}
            </button>
          </form>
        </div>

        {hasSearched && (<div className="w-full space-y-6">
            {data?.applicant ? (<div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                  <div>
                    <div className="text-[10px] uppercase font-semibold text-primary block mb-1">Candidate Profile</div>
                    <h2 className="font-serif text-2xl sm:text-3xl font-normal text-slate-900 dark:text-white">
                      {data.applicant.applicant_name}
                    </h2>
                    <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 font-light">
                      <span>Tracking: <strong className="font-mono font-medium text-slate-900 dark:text-white">{data.applicant.application_no}</strong></span>
                      <span>&bull;</span>
                      <span>Circular: {data.applicant.circular_title}</span>
                      <span>&bull;</span>
                      <span>Phone: {data.applicant.masked_phone || data.applicant.phone}</span>
                      <span>&bull;</span>
                      <span className="capitalize">Status: {data.applicant.status}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 text-right">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Application Fee</div>
                      <div className="font-mono text-base sm:text-lg font-semibold text-secondary mt-0.5">
                        ৳{parseFloat(data.summary?.total_due_amount || 0).toFixed(2)} BDT
                      </div>
                    </div>
                    <Link href={`/pay/admission-fees/${data.applicant.id}`} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 hover:border-primary/40 font-medium text-xs sm:text-sm transition-all shadow-xs">
                      Direct Checkout &rarr;
                    </Link>
                  </div>
                </div>

                {(!data.dues?.admission || data.dues.admission.length === 0) ? (<div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-3 font-light">
                    <div className="font-serif text-lg text-slate-900 dark:text-white font-normal">Application Fee Confirmed</div>
                    <p>Your application fee has already been verified. Proceed to candidate media upload.</p>
                    <Link href={`/admission/upload/${data.applicant.id}`} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-xs sm:text-sm transition-all shadow-xs hover:shadow-md cursor-pointer">
                      Upload Photo &amp; Signature &rarr;
                    </Link>
                  </div>) : (<div className="overflow-x-auto">
                    <table className="w-full text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-semibold tracking-wider">
                          <th className="pb-3 px-2">Invoice No</th>
                          <th className="pb-3 px-2">Circular Description</th>
                          <th className="pb-3 px-2">Application Tracking</th>
                          <th className="pb-3 px-2">Payable Amount</th>
                          <th className="pb-3 px-2">Status</th>
                          <th className="pb-3 px-2 text-right">Action</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
                        {data.dues.admission.map((inv: any) => (<tr key={inv.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                            <td className="py-3.5 px-2 font-mono text-slate-900 dark:text-white font-medium">
                              #{inv.invoice_no}
                            </td>
                            <td className="py-3.5 px-2 font-medium text-slate-800 dark:text-slate-200">
                              {inv.title}
                            </td>
                            <td className="py-3.5 px-2 font-mono text-slate-600 dark:text-slate-400">
                              {data.applicant.application_no}
                            </td>
                            <td className="py-3.5 px-2 font-mono font-medium text-slate-900 dark:text-white">
                              ৳{parseFloat(inv.net_due || inv.amount).toFixed(2)} BDT
                            </td>
                            <td className="py-3.5 px-2">
                              <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-secondary/10 text-secondary border-secondary/20 uppercase">
                                {inv.payment_status}
                              </span>
                            </td>
                            <td className="py-3.5 px-2 text-right">
                              <button type="button" onClick={() => openPay(inv)} className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-all shadow-xs hover:shadow-md cursor-pointer">
                                Pay Fee
                              </button>
                            </td>
                          </tr>))}
                      </tbody>
                    </table>
                  </div>)}
              </div>) : !searching ? (<div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-10 text-center space-y-2 shadow-xs">

                <h3 className="font-serif text-lg text-slate-900 dark:text-white mt-2">
                  No Application Matching &quot;{trackingNo}&quot;
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto font-light">
                  Please verify your Application Tracking Number or Phone and try again.
                </p>
              </div>) : null}
          </div>)}
        {checkoutOpen && activeInvoice && (<div className="w-full bg-white/95 dark:bg-slate-900/95 border border-primary/30 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">Inline Payment Checkout</span>
                <h3 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
                  {activeInvoice.title || 'Admission Fee'} (#{activeInvoice.invoice_no})
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Payable Amount: <strong className="font-mono text-secondary">৳{parseFloat(activeInvoice.net_due || activeInvoice.amount || 0).toFixed(2)} {activeInvoice.currency || 'BDT'}</strong>
                </p>
              </div>
              <button type="button" onClick={() => { setCheckoutOpen(false); setSimSession(null); }} className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer self-start sm:self-auto">
                Close Checkout
              </button>
            </div>
            {checkoutError && (<div className="p-3 rounded-xl bg-secondary/10 border border-secondary/30 text-secondary text-xs font-medium">{checkoutError}</div>)}
            {(!data?.available_gateways || data.available_gateways.length === 0) ? (<div className="p-5 rounded-2xl border border-secondary/30 bg-secondary/5 text-center space-y-1">
                <div className="text-sm font-semibold text-secondary">No gateway found. Contact the counter.</div>
                <p className="text-xs text-slate-500 dark:text-slate-400">Online payment is not enabled for Admission Fees on this site.</p>
              </div>) : simSession ? (<div className="p-5 rounded-2xl border border-primary/25 bg-primary/5 space-y-4">
                <div className="text-sm font-semibold text-slate-900 dark:text-white">Sandbox Checkout Ready ({simSession.accountName || simSession.gateway})</div>
                <div className="text-xs text-slate-600 dark:text-slate-300 font-mono">Reference: {simSession.gatewayReference || simSession.invoiceRef} &bull; Amount: {simSession.amount} {simSession.currency}</div>
                <div className="flex flex-wrap gap-3">
                  <button type="button" disabled={paying} onClick={handleConfirmSandbox} className="px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]">
                    {paying ? <div className="loader loader-sm loader-white" /> : 'Confirm & Settle Fee'}
                  </button>
                  <button type="button" onClick={() => setSimSession(null)} className="px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer">Change Gateway</button>
                </div>
              </div>) : (<form onSubmit={handleInitiatePayment} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Payer Name</label>
                    <input type="text" value={payerName} onChange={(e) => setPayerName(e.target.value)} required className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Phone Number</label>
                    <input type="text" value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Email (Optional)</label>
                    <input type="email" value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white" />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-2">Select Assigned Gateway</label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {data.available_gateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (<button key={key} type="button" onClick={() => setSelectedGatewayKey(key)} className={`p-3 rounded-xl border text-left transition cursor-pointer ${active ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 dark:border-slate-700 hover:border-primary/40 text-slate-700 dark:text-slate-300'}`}>
                          <div className="text-xs font-bold uppercase">{gw.label || gw.account_name || gw.gateway_type || gw.code}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{gw.environment || 'sandbox'} &bull; {gw.currency || 'BDT'}</div>
                        </button>);
                    })}
                  </div>
                </div>
                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={paying} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]">
                    {paying ? <div className="loader loader-sm loader-white" /> : `Proceed to Pay ৳${parseFloat(activeInvoice.net_due || activeInvoice.amount || 0).toFixed(2)}`}
                  </button>
                </div>
              </form>)}
          </div>)}
      </div>
    </div>);
}
