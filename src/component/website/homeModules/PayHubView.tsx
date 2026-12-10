'use client';
import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useSafeHomeRouteParams as useParams } from 'src/component/themes/TenantRouteParamsContext';
import { motion } from 'framer-motion';
import { toast } from 'react-hot-toast';
export default function PayHomePage() {
    const params: any = useParams();
    const searchParams = useSearchParams();
    const domain = params?.domain || '';
    const statusParam = searchParams.get('status');
    const messageParam = searchParams.get('message');
    const [bannerNotice, setBannerNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

    useEffect(() => {
        if (statusParam === 'success') {
            setBannerNotice({ type: 'success', text: 'Payment verified and settled successfully.' });
        } else if (statusParam === 'cancelled') {
            setBannerNotice({ type: 'error', text: 'Payment checkout was cancelled before completion.' });
        } else if (statusParam === 'failed' || statusParam === 'error') {
            setBannerNotice({ type: 'error', text: messageParam || 'Payment verification failed.' });
        }
    }, [statusParam, messageParam]);
    const [identifier, setIdentifier] = useState<any>('');
    const [selectedCategory, setSelectedCategory] = useState<any>('all');
    const [searching, setSearching] = useState<any>(false);
    const [lookupResult, setLookupResult] = useState<any>(null);
    const [hasSearched, setHasSearched] = useState<any>(false);
    const [activeInvoice, setActiveInvoice] = useState<any>(null);
    const [checkoutOpen, setCheckoutOpen] = useState<any>(false);
    const [availableGateways, setAvailableGateways] = useState<any>([]);
    const [selectedGatewayKey, setSelectedGatewayKey] = useState<string>('');
    const [payerName, setPayerName] = useState<string>('');
    const [payerPhone, setPayerPhone] = useState<string>('');
    const [payerEmail, setPayerEmail] = useState<string>('');
    const [paying, setPaying] = useState<boolean>(false);
    const [simSession, setSimSession] = useState<any>(null);
    const [checkoutError, setCheckoutError] = useState<string>('');
    const categories = [
        {
            title: 'Education & Tuition Fees',
            path: '/pay/education-fees',
            badge: 'Tuition & Semester',
            description: 'Monthly tuition, semester session charges, laboratory dues, and course enrollment fees.'
        },
        {
            title: 'Examination Fees',
            path: '/pay/exam-fees',
            badge: 'Admit Card Clearance',
            description: 'Midterm, semester final, and backlog exam fees. Unlocks printable examination admit cards.'
        },
        {
            title: 'Admission Application Fees',
            path: '/pay/admission-fees',
            badge: 'Applicant Clearance',
            description: 'Lookup application tracking number and settle intake circular fees to proceed to media upload.'
        },
        {
            title: 'Hall & Residential Fees',
            path: '/pay/residential-fees',
            badge: 'Hostel & Dormitory',
            description: 'Monthly seat rent, dormitory utilities, dining charges, and hall development dues.'
        }
    ];
    const handleSearch = async (e?: any) => {
        if (e)
            e.preventDefault();
        if (!identifier.trim()) {
            toast.error('Please enter a Student ID, Roll No, Reg No, or Application Tracking Number.');
            return;
        }
        setSearching(true);
        setHasSearched(true);
        setLookupResult(null);
        try {
            const endpoint = domain
                ? `/api/${domain}/pay?identifier=${encodeURIComponent(identifier.trim())}&type=${selectedCategory}`
                : `/api/pay?identifier=${encodeURIComponent(identifier.trim())}&type=${selectedCategory}`;
            const res = await fetch(endpoint);
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'No matching student or applicant record found.');
            }
            setLookupResult(data);
            if (data.available_gateways) {
                setAvailableGateways(data.available_gateways);
            }
        }
        catch (err: any) {
            toast.error(err.message || 'Lookup failed.');
            setLookupResult(null);
        }
        finally {
            setSearching(false);
        }
    };
    const openPaymentModal = (item: any) => {
        const invGateways = item?.assigned_gateways || lookupResult?.gateways_by_purpose?.[item?.category] || availableGateways || [];
        const firstGw = invGateways[0];
        setActiveInvoice(item);
        setSelectedGatewayKey(firstGw ? `${firstGw.gateway_type || firstGw.code}::${firstGw.id || ''}` : '');
        setPayerName(lookupResult?.student?.name || lookupResult?.applicant?.applicant_name || '');
        setPayerPhone(lookupResult?.student?.phone || lookupResult?.applicant?.phone || '');
        setPayerEmail(lookupResult?.student?.email || lookupResult?.applicant?.email || '');
        setSimSession(null);
        setCheckoutError('');
        setCheckoutOpen(true);
    };
    const handlePaymentSuccess = () => {
        handleSearch();
    };
    const handleInitiatePayment = async (e: any) => {
        e.preventDefault();
        if (!activeInvoice) return;
        const invGateways = activeInvoice?.assigned_gateways || lookupResult?.gateways_by_purpose?.[activeInvoice?.category] || availableGateways || [];
        if (invGateways.length === 0) {
            setCheckoutError('No gateway found. Contact the counter.');
            return;
        }
        const chosen = invGateways.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) || invGateways[0];
        setPaying(true);
        setCheckoutError('');
        try {
            const createUrl = domain ? `/api/${domain}/pay/create` : '/api/pay/create';
            const res = await fetch(createUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    purpose: activeInvoice.category || 'education_fees',
                    invoiceRef: activeInvoice.invoice_no || String(activeInvoice.id),
                    studentId: lookupResult?.student?.id || activeInvoice.student_id,
                    hostelId: activeInvoice.hostel_id || undefined,
                    amount: parseFloat(activeInvoice.net_due || activeInvoice.amount || 0),
                    currency: activeInvoice.currency || 'BDT',
                    payerName: payerName.trim() || lookupResult?.student?.name || lookupResult?.applicant?.applicant_name || 'Student',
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
            toast.success('Sandbox checkout initialized. Confirm below to settle.');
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
            toast.success('Fee payment verified and settled!');
            setCheckoutOpen(false);
            setActiveInvoice(null);
            setSimSession(null);
            handlePaymentSuccess();
        } catch (err: any) {
            setCheckoutError(err.message || 'Verification failed.');
            toast.error(err.message || 'Verification failed.');
        } finally {
            setPaying(false);
        }
    };
    const allDues = lookupResult
        ? [
            ...(lookupResult.dues?.education || []),
            ...(lookupResult.dues?.exam || []),
            ...(lookupResult.dues?.admission || []),
            ...(lookupResult.dues?.residential || [])
        ]
        : [];
    return (<div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-200 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="max-w-7xl mx-auto space-y-8 sm:space-y-10">
        {bannerNotice && (
          <div className={`p-4 rounded-xl border text-xs font-semibold flex items-center justify-between ${
            bannerNotice.type === 'success'
              ? 'bg-primary/10 border-primary/30 text-primary'
              : 'bg-secondary/10 border-secondary/30 text-secondary-dark dark:text-secondary-light'
          }`}>
            <span>{bannerNotice.text}</span>
            <button type="button" onClick={() => setBannerNotice(null)} className="underline ml-3 cursor-pointer">
              Dismiss
            </button>
          </div>
        )}

        <motion.div initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }} className="flex flex-col items-start gap-2 border-b border-slate-200 dark:border-slate-800 pb-8">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-widest uppercase bg-primary/10 text-primary border border-primary/20">
            Institutional Portal &bull; Fee Clearance
          </div>
          <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-slate-900 dark:text-white tracking-tight">
            Student &amp; Applicant Online Payment Portal
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl font-light">
            Check outstanding dues, verify invoices, and clear payments through integrated digital gateways.
          </p>
        </motion.div>

        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45, delay: 0.1 }} className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">
                Direct Inquiries
              </span>
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
                Account &amp; Invoice Lookup
              </h2>
            </div>
            <div className="text-left sm:text-right">
              <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Supported Currencies</div>
              <div className="font-mono text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
                ৳ BDT / $ USD (Isolated)
              </div>
            </div>
          </div>

          <form onSubmit={handleSearch} className="flex flex-col sm:flex-row items-center gap-3">
            <input type="text" value={identifier} onChange={(e: any) => setIdentifier(e.target.value)} aria-label="Student ID, Roll No, Reg No, or Application Tracking Number" className="input-style w-full bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"/>

            <select value={selectedCategory} onChange={(e: any) => setSelectedCategory(e.target.value)} className="input-style w-full sm:w-56 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl px-4 py-2.5 text-sm text-slate-900 dark:text-white focus:outline-hidden focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all cursor-pointer shrink-0">
              <option value="all">All Fee Categories</option>
              <option value="education">Education &amp; Tuition</option>
              <option value="exam">Examination Fees</option>
              <option value="admission">Admission Application</option>
              <option value="residential">Hall &amp; Residential</option>
            </select>

            <motion.button whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} type="submit" disabled={searching} className="w-full sm:w-auto px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-sm transition-all shadow-xs hover:shadow-md cursor-pointer disabled:opacity-50 shrink-0">
              {searching ? 'Searching...' : 'Lookup Dues'}
            </motion.button>
          </form>

          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-slate-400 dark:text-slate-500 font-light">
            <span className="font-semibold uppercase tracking-wider text-[10px] text-slate-600 dark:text-slate-400">Supported Identifiers:</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">Student Roll / Reg</span>
            <span>&bull;</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">Student ID</span>
            <span>&bull;</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">Application Tracking #</span>
            <span>&bull;</span>
            <span className="font-mono text-slate-600 dark:text-slate-300">Registered Phone</span>
          </div>
        </motion.div>

        {hasSearched && (<div className="w-full space-y-6">
            {lookupResult ? (<>
                <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 dark:border-slate-800 pb-4">
                    <div>
                      <div className="text-[10px] uppercase font-semibold text-primary block mb-1">Verified Profile</div>
                      <h2 className="font-serif text-2xl sm:text-3xl font-normal text-slate-900 dark:text-white">
                        {lookupResult.student?.name || lookupResult.applicant?.applicant_name}
                      </h2>
                      <div className="flex flex-wrap items-center gap-3 text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1.5 font-light">
                        {lookupResult.student && (<>
                            <span>ID: <strong className="font-mono font-medium text-slate-900 dark:text-white">{lookupResult.student.student_unique_id}</strong></span>
                            <span>&bull;</span>
                            <span>Class/Dept: {lookupResult.student.class_name}</span>
                            <span>&bull;</span>
                            <span>Roll: {lookupResult.student.roll_no}</span>
                          </>)}
                        {lookupResult.applicant && (<>
                            <span>App Tracking: <strong className="font-mono font-medium text-primary">{lookupResult.applicant.application_no}</strong></span>
                            <span>&bull;</span>
                            <span>Circular: {lookupResult.applicant.circular_title}</span>
                          </>)}
                      </div>
                    </div>

                    <div className="flex items-center gap-5 text-right">
                      <div>
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Pending Invoices</div>
                        <div className="font-mono text-xs sm:text-sm font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                          {lookupResult.summary?.total_unpaid_items || 0} items
                        </div>
                      </div>
                      <div className="border-l border-slate-200 dark:border-slate-700 pl-5">
                        <div className="text-[10px] uppercase font-semibold text-slate-400 dark:text-slate-500">Total Outstanding</div>
                        <div className="font-mono text-base sm:text-lg font-semibold text-secondary mt-0.5">
                          ৳{parseFloat(lookupResult.summary?.total_due_amount || 0).toFixed(2)} BDT
                        </div>
                      </div>
                    </div>
                  </div>

                  {allDues.length === 0 ? (<div className="py-8 text-center text-sm text-slate-500 dark:text-slate-400 space-y-1 font-light">
                      <div className="font-serif text-lg text-slate-900 dark:text-white font-normal">All Dues Cleared</div>
                      <p>No unpaid invoices found for this record. Your account is in good standing.</p>
                    </div>) : (<div className="overflow-x-auto">
                      <table className="w-full text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-[11px] uppercase font-semibold tracking-wider">
                            <th className="pb-3 px-2">Invoice No</th>
                            <th className="pb-3 px-2">Category</th>
                            <th className="pb-3 px-2">Title / Description</th>
                            <th className="pb-3 px-2">Period / Due Date</th>
                            <th className="pb-3 px-2">Payable Amount</th>
                            <th className="pb-3 px-2">Status</th>
                            <th className="pb-3 px-2 text-right">Action</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
                          {allDues.map((inv: any) => (<tr key={inv.invoice_no || inv.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                              <td className="py-3.5 px-2 font-mono text-slate-900 dark:text-white font-medium">
                                #{inv.invoice_no}
                              </td>
                              <td className="py-3.5 px-2">
                                <span className="inline-flex items-center text-[10px] font-semibold px-2 py-0.5 rounded-full border bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400 border-slate-200 dark:border-slate-700">
                                  {inv.category_label || inv.category}
                                </span>
                              </td>
                              <td className="py-3.5 px-2 font-medium text-slate-800 dark:text-slate-200">
                                {inv.title}
                              </td>
                              <td className="py-3.5 px-2 text-slate-500 dark:text-slate-400 text-xs">
                                {inv.month_name || (inv.due_date ? new Date(inv.due_date).toLocaleDateString() : 'Immediate')}
                                {inv.fine_amount > 0 && <span className="text-secondary ml-1 font-medium">(+৳{inv.fine_amount} fine)</span>}
                              </td>
                              <td className="py-3.5 px-2 font-mono font-medium text-slate-900 dark:text-white">
                                ৳{parseFloat(inv.net_due || inv.amount).toFixed(2)} {inv.currency || 'BDT'}
                              </td>
                              <td className="py-3.5 px-2">
                                <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-secondary/10 text-secondary border-secondary/20">
                                  Pending
                                </span>
                              </td>
                              <td className="py-3.5 px-2 text-right">
                                <button type="button" onClick={() => openPaymentModal(inv)} className="px-4 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-medium text-xs transition-all shadow-xs hover:shadow-md cursor-pointer">
                                  Pay Now
                                </button>
                              </td>
                            </tr>))}
                        </tbody>
                      </table>
                    </div>)}
                </div>
              </>) : !searching ? (<div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-10 text-center space-y-2 shadow-xs">

                <h3 className="font-serif text-lg text-slate-900 dark:text-white mt-2">
                  No Record Matching &quot;{identifier}&quot;
                </h3>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto font-light">
                  Please verify your Student ID, Roll Number, or Application Tracking Number and ensure the correct fee category is selected.
                </p>
              </div>) : null}
          </div>)}

        <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-4">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
                Fee Categories &amp; Direct Portals
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-light">
                Access dedicated fee payment portals directly by category.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {categories.map((cat: any) => (<Link key={cat.path} href={cat.path} className="p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-slate-800/80 hover:border-primary/40 bg-slate-50/50 dark:bg-slate-800/40 hover:bg-white dark:hover:bg-slate-800 transition-all hover:-translate-y-0.5 hover:shadow-lg hover:shadow-primary/5 flex flex-col justify-between space-y-4 shadow-xs group">
                <div className="space-y-2">
                  <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/20">
                    {cat.badge}
                  </span>
                  <h3 className="font-serif text-base sm:text-lg font-normal text-slate-900 dark:text-white group-hover:text-primary transition-colors">
                    {cat.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 font-light leading-relaxed">
                    {cat.description}
                  </p>
                </div>

                <div className="text-xs sm:text-sm font-medium text-primary flex items-center justify-between pt-2 border-t border-slate-100 dark:border-slate-800">
                  <span>Access Portal</span>
                  <span className="font-mono transition-transform group-hover:translate-x-1">&rarr;</span>
                </div>
              </Link>))}
          </div>
        </div>

        <div className="w-full bg-white/80 dark:bg-slate-900/80 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-4 shadow-xs">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
                Supported Payment Gateways
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1 font-light">
                Integrated national mobile financial services, banking portals, and international card networks.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            {availableGateways.length > 0 ? (
              availableGateways.map((gw: any, idx: number) => (
                <span key={`${gw.id || gw.code}-${idx}`} className="text-xs font-medium text-slate-700 dark:text-slate-300 px-3.5 py-1.5 rounded-xl border border-slate-200/80 dark:border-slate-800/80 bg-slate-50/80 dark:bg-slate-800/60 shadow-xs">
                  {gw.label || gw.name || gw.account_name || gw.code}
                </span>
              ))
            ) : hasSearched ? (
              <div className="w-full p-3.5 rounded-xl border border-secondary/30 bg-secondary/10 text-secondary-dark dark:text-secondary-light text-xs font-semibold">
                No gateway found. Contact the counter.
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Search for a student or applicant invoice above to view the active gateways assigned by institution staff.
              </p>
            )}
          </div>
        </div>
        {checkoutOpen && activeInvoice && (() => {
          const invGateways = activeInvoice?.assigned_gateways || lookupResult?.gateways_by_purpose?.[activeInvoice?.category] || availableGateways || [];
          return (<div className="w-full bg-white/95 dark:bg-slate-900/95 border border-primary/30 rounded-3xl p-6 sm:p-8 space-y-5 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
                <div>
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block mb-1">Inline Payment Checkout</span>
                  <h3 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
                    {activeInvoice.title} (#{activeInvoice.invoice_no})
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
              {invGateways.length === 0 ? (<div className="p-5 rounded-2xl border border-secondary/30 bg-secondary/5 text-center space-y-1">
                  <div className="text-sm font-semibold text-secondary">No gateway found. Contact the counter.</div>
                  <p className="text-xs text-slate-500 dark:text-slate-400">Online payment is not enabled for this fee category.</p>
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    {invGateways.map((gw: any) => {
                      const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                      const active = selectedGatewayKey === key;
                      return (<button key={key} type="button" onClick={() => setSelectedGatewayKey(key)} className={`p-3 rounded-xl border text-left transition cursor-pointer ${active ? 'border-primary bg-primary/10 text-primary' : 'border-slate-200 dark:border-slate-700 hover:border-primary/40 text-slate-700 dark:text-slate-300'}`}>
                          <div className="text-xs font-bold uppercase">{gw.label || gw.account_name || gw.gateway_type || gw.code}</div>
                          <div className="text-[10px] text-slate-500 mt-0.5">{gw.environment || 'sandbox'} &bull; {gw.currency || 'BDT'}</div>
                        </button>);
                    })}
                  </div>
                  <div className="flex justify-end pt-2">
                    <button type="submit" disabled={paying} className="px-6 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[160px]">
                      {paying ? <div className="loader loader-sm loader-white" /> : `Proceed to Pay ৳${parseFloat(activeInvoice.net_due || activeInvoice.amount || 0).toFixed(2)}`}
                    </button>
                  </div>
                </form>)}
            </div>);
        })()}
      </div>
    </div>);
}
