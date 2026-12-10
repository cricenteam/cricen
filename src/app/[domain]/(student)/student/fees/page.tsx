'use client';
import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { printStudentFeeReceipt } from 'src/lib/receipts/student_fee';

const FeesPage = () => {
  const { getApiEndpoint, domain } = useTenantWebsite();
  const searchParams = useSearchParams();
  const [data, setData] = useState<any>({ fees: [], fines: [], student: {} });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: string; message: string } | null>(null);
  const [assignedGateways, setAssignedGateways] = useState<any[]>([]);
  const [gatewaysByPurpose, setGatewaysByPurpose] = useState<Record<string, any[]>>({});
  const [institutionCurrency, setInstitutionCurrency] = useState('BDT');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<any>(null);
  const [selectedGatewayKey, setSelectedGatewayKey] = useState<string>('');
  const [payerName, setPayerName] = useState<string>('');
  const [payerPhone, setPayerPhone] = useState<string>('');
  const [payerEmail, setPayerEmail] = useState<string>('');
  const [paying, setPaying] = useState(false);
  const [simSession, setSimSession] = useState<any>(null);
  const [checkoutError, setCheckoutError] = useState<string>('');

  const showFeedback = (type: string, message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 5000);
  };

  const fetchFees = async () => {
    try {
      const res = await fetch(getApiEndpoint('student/fees'));
      if (res.ok) {
        const resData = await res.json();
        const payload = resData.payload || resData.paylod || resData;
        setData(payload || { fees: [], fines: [], student: {} });
        setAssignedGateways(resData.assigned_gateways || payload.assigned_gateways || []);
        setGatewaysByPurpose(resData.gateways_by_purpose || payload.gateways_by_purpose || {});
        if (resData.currency || payload.currency) {
          setInstitutionCurrency(resData.currency || payload.currency || 'BDT');
        }
      }
    } catch (error) {
      console.error('Error fetching fees:', error);
      showFeedback('error', 'Network error fetching fees.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFees();
    const payStatus = searchParams.get('payment') || searchParams.get('status');
    if (payStatus === 'cancelled') {
      showFeedback('error', 'Online payment was cancelled. Your dues remain unchanged.');
    } else if (payStatus === 'success') {
      showFeedback('success', 'Payment settled successfully.');
    }
  }, [getApiEndpoint, searchParams]);

  const openGatewayCheckout = (fee: any, purpose: string) => {
    const netDue = Math.max(
      0,
      parseFloat(fee.amount || 0) + parseFloat(fee.fine_amount || 0) - parseFloat(fee.paid_amount || 0)
    );
    const list = (gatewaysByPurpose?.[purpose]?.length > 0 ? gatewaysByPurpose[purpose] : assignedGateways) || [];
    const firstGw = list[0];
    setActiveInvoice({
      ...fee,
      purpose,
      category: purpose,
      invoice_no: fee.invoice_no || String(fee.payment_id || fee.id),
      net_due: netDue,
      currency: fee.currency || institutionCurrency || 'BDT',
      student_id: data.student?.id,
      student_name: data.student?.name,
      email: data.student?.email,
      phone: data.student?.phone || data.student?.number,
    });
    setSelectedGatewayKey(firstGw ? `${firstGw.gateway_type || firstGw.code}::${firstGw.id || ''}` : '');
    setPayerName(data.student?.name || '');
    setPayerPhone(data.student?.phone || data.student?.number || '');
    setPayerEmail(data.student?.email || '');
    setSimSession(null);
    setCheckoutError('');
    setCheckoutOpen(true);
  };

  const handleInitiatePayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeInvoice) return;
    if (!modalGateways || modalGateways.length === 0) {
      setCheckoutError('No gateway found. Contact the counter.');
      return;
    }
    const chosen =
      modalGateways.find((g: any) => `${g.gateway_type || g.code}::${g.id || ''}` === selectedGatewayKey) ||
      modalGateways[0];
    setPaying(true);
    setCheckoutError('');
    try {
      const createUrl = domain ? `/api/${domain}/pay/create` : '/api/pay/create';
      const res = await fetch(createUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          purpose: activeInvoice.purpose || 'education_fees',
          invoiceRef: activeInvoice.invoice_no || String(activeInvoice.payment_id || activeInvoice.id),
          studentId: data.student?.id || activeInvoice.student_id,
          hostelId: activeInvoice.hostel_id || undefined,
          amount: parseFloat(activeInvoice.net_due || activeInvoice.amount || 0),
          currency: activeInvoice.currency || institutionCurrency || 'BDT',
          payerName: payerName.trim() || data.student?.name || 'Student',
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
    } catch (err: any) {
      setCheckoutError(err.message || 'Payment initiation failed.');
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
      setCheckoutOpen(false);
      setActiveInvoice(null);
      setSimSession(null);
      showFeedback('success', 'Payment verified and settled!');
      fetchFees();
    } catch (err: any) {
      setCheckoutError(err.message || 'Verification failed.');
    } finally {
      setPaying(false);
    }
  };

  if (loading) {
    return <TenantLoader fullScreen={false} />;
  }

  const { fees = [], student = {} } = data;
  const currencySymbol = institutionCurrency === 'USD' ? '$' : institutionCurrency === 'BDT' ? '৳' : `${institutionCurrency} `;

  const educationFees = fees.filter((f: any) => f.type === 'Education Fee');
  const examFees = fees.filter((f: any) => f.type === 'Exam Fee');
  const residentialFees = fees.filter((f: any) => f.type === 'Residential Fee');

  const totalUnpaid = fees
    .filter((f: any) => !['paid', 'waived'].includes((f.status || '').toLowerCase()))
    .reduce(
      (sum: number, f: any) =>
        sum + Math.max(0, parseFloat(f.amount || 0) + parseFloat(f.fine_amount || 0) - parseFloat(f.paid_amount || 0)),
      0
    );
  const totalPaid = fees.reduce((sum: number, f: any) => sum + parseFloat(f.paid_amount || 0), 0);

  const stats = [
    {
      label: 'Outstanding Dues',
      value: `${currencySymbol}${totalUnpaid.toFixed(2)}`,
      sub: totalUnpaid > 0 ? 'Pending payment balance' : 'No outstanding dues',
      isWarning: totalUnpaid > 0,
    },
    {
      label: 'Total Paid Fees',
      value: `${currencySymbol}${totalPaid.toFixed(2)}`,
      sub: 'Verified institutional receipts',
      isSuccess: true,
    },
    {
      label: 'Pending Invoices',
      value: fees.filter((f: any) => !['paid', 'waived'].includes((f.status || '').toLowerCase())).length,
      sub: 'Action required',
    },
  ];

  const renderSection = (title: string, desc: string, list: any[], purposeKey: string) => (
    <div className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 sm:p-5 space-y-3">
      <div className="pb-1 border-b border-slate-100 dark:border-slate-800">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{desc}</p>
      </div>
      {list.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-400 border border-dashed border-slate-200 dark:border-slate-800 rounded">
          No invoices recorded for this fee category.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-800/50">
                <th className="py-2.5 px-3 font-medium">Invoice No</th>
                <th className="py-2.5 px-3 font-medium">Title</th>
                <th className="py-2.5 px-3 font-medium">Term / Month</th>
                <th className="py-2.5 px-3 font-medium">Due Date</th>
                <th className="py-2.5 px-3 font-medium">Amount</th>
                <th className="py-2.5 px-3 font-medium text-center">Status</th>
                <th className="py-2.5 px-3 text-right font-medium">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {list.map((fee: any) => {
                const isPaid = (fee.status || '').toLowerCase() === 'paid';
                const isOverdue = !isPaid && fee.due_date && new Date(fee.due_date) < new Date();
                const netDue = Math.max(
                  0,
                  parseFloat(fee.amount || 0) + parseFloat(fee.fine_amount || 0) - parseFloat(fee.paid_amount || 0)
                );
                return (
                  <tr key={`${purposeKey}-${fee.id}`} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono text-slate-700 dark:text-slate-300">
                      {fee.invoice_no || `INV-${fee.payment_id || fee.id}`}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                      {fee.title || fee.exam_name || title}
                      {fee.hall_name && <span className="block text-[10px] text-slate-500">{fee.hall_name}</span>}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400">
                      {fee.month_name || fee.exam_term || '—'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono">
                      {fee.due_date ? new Date(fee.due_date).toLocaleDateString('en-GB') : '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-900 dark:text-white">
                      {currencySymbol}
                      {parseFloat(fee.amount || 0).toFixed(2)}
                      {fee.fine_amount > 0 && (
                        <span className="block text-[10px] text-secondary font-normal">
                          +{currencySymbol}
                          {parseFloat(fee.fine_amount).toFixed(2)} Fine
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {isPaid ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
                          Paid
                        </span>
                      ) : isOverdue ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-secondary/15 text-secondary-dark border border-secondary/30 dark:text-secondary">
                          Overdue
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-secondary/10 text-secondary border border-secondary/20">
                          Unpaid
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      {isPaid ? (
                        <button
                          type="button"
                          onClick={() => printStudentFeeReceipt(fee, student, institutionCurrency)}
                          className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 text-xs font-medium transition cursor-pointer"
                        >
                          Print Receipt
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openGatewayCheckout(fee, purposeKey)}
                          className="px-3 py-1 rounded-md bg-secondary hover:bg-secondary-dark text-white text-xs font-medium cursor-pointer shadow-xs transition"
                        >
                          Pay {currencySymbol}
                          {netDue.toFixed(2)}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );

  const modalGateways =
    (activeInvoice?.purpose && gatewaysByPurpose?.[activeInvoice.purpose]?.length > 0
      ? gatewaysByPurpose[activeInvoice.purpose]
      : assignedGateways) || [];

  return (
    <div className="w-full space-y-4 pb-8">
      <div className="w-full flex flex-col sm:flex-row sm:items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800 gap-2">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">Fees, Dues &amp; Online Payments</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Pay tuition, examination, and residential hall fees securely through institution-assigned payment gateways.
          </p>
        </div>
        <span className="px-2.5 py-1 text-xs font-mono rounded bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
          Reg: {student.registration_no || student.registration_number || 'N/A'}
        </span>
      </div>

      {feedback && (
        <div
          className={`w-full px-3 py-2 rounded-md text-xs font-medium border ${
            feedback.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-secondary/10 text-secondary border-secondary/30'
          }`}
        >
          {feedback.message}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        {stats.map((s, idx) => (
          <div key={idx} className="w-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-4 space-y-1">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">{s.label}</span>
            <div
              className={`text-lg font-semibold font-mono ${
                s.isWarning
                  ? 'text-secondary'
                  : s.isSuccess
                    ? 'text-primary'
                    : 'text-slate-900 dark:text-white'
              }`}
            >
              {s.value}
            </div>
            <p className="text-[11px] text-slate-400 dark:text-slate-500">{s.sub}</p>
          </div>
        ))}
      </div>

      {renderSection('Class Tuition & Monthly Fees', 'Regular academic session tuition installments.', educationFees, 'education_fees')}
      {renderSection('Examination Registration Fees', 'Required registration fees for published examination permits.', examFees, 'exam_fees')}
      {renderSection('Residential Hall & Hostel Dues', 'Monthly dormitory seat rent and utility charges.', residentialFees, 'residential_fees')}

      {checkoutOpen && activeInvoice && (
        <div className="w-full bg-white dark:bg-slate-900 border border-primary/40 rounded-md p-4 sm:p-5 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2 border-b border-slate-100 dark:border-slate-800">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-primary block">Inline Gateway Checkout</span>
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {activeInvoice.title || activeInvoice.exam_name || 'Student Fee'} (#{activeInvoice.invoice_no}) &bull; {currencySymbol}{parseFloat(activeInvoice.net_due || 0).toFixed(2)}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => { setCheckoutOpen(false); setSimSession(null); }}
              className="px-3 py-1 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer self-start sm:self-auto"
            >
              Close Checkout
            </button>
          </div>
          {checkoutError && (
            <div className="p-2.5 rounded border border-secondary/30 bg-secondary/10 text-secondary text-xs font-medium">
              {checkoutError}
            </div>
          )}
          {modalGateways.length === 0 ? (
            <div className="p-4 rounded border border-secondary/30 bg-secondary/5 text-center space-y-1">
              <div className="text-xs font-semibold text-secondary">No gateway found. Contact the counter.</div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">Online payment is not enabled for this fee category.</p>
            </div>
          ) : simSession ? (
            <div className="p-4 rounded border border-primary/30 bg-primary/5 space-y-3">
              <div className="text-xs font-semibold text-slate-900 dark:text-white">
                Sandbox Checkout Ready ({simSession.accountName || simSession.gateway})
              </div>
              <div className="text-[11px] text-slate-600 dark:text-slate-300 font-mono">
                Ref: {simSession.gatewayReference || simSession.invoiceRef} &bull; Amount: {simSession.amount} {simSession.currency}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={paying}
                  onClick={handleConfirmSandbox}
                  className="px-4 py-1.5 rounded bg-primary hover:bg-primary-dark text-white text-xs font-medium cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[130px]"
                >
                  {paying ? <div className="loader loader-sm loader-white" /> : 'Confirm & Settle'}
                </button>
                <button
                  type="button"
                  onClick={() => setSimSession(null)}
                  className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 cursor-pointer"
                >
                  Back
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleInitiatePayment} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Payer Name</label>
                  <input type="text" value={payerName} onChange={(e) => setPayerName(e.target.value)} required className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Phone</label>
                  <input type="text" value={payerPhone} onChange={(e) => setPayerPhone(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-400 mb-1">Email</label>
                  <input type="email" value={payerEmail} onChange={(e) => setPayerEmail(e.target.value)} className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                {modalGateways.map((gw: any) => {
                  const key = `${gw.gateway_type || gw.code}::${gw.id || ''}`;
                  const active = selectedGatewayKey === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedGatewayKey(key)}
                      className={`p-2.5 rounded border text-left transition cursor-pointer ${
                        active
                          ? 'border-primary bg-primary/10 text-primary'
                          : 'border-slate-200 dark:border-slate-700 hover:border-primary/40 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="text-xs font-semibold uppercase">{gw.label || gw.account_name || gw.gateway_type || gw.code}</div>
                      <div className="text-[10px] text-slate-500">{gw.environment || 'sandbox'} &bull; {gw.currency || 'BDT'}</div>
                    </button>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={paying}
                  className="px-4 py-2 rounded bg-secondary hover:bg-secondary-dark text-white text-xs font-medium cursor-pointer disabled:opacity-50 inline-flex items-center justify-center min-w-[140px]"
                >
                  {paying ? <div className="loader loader-sm loader-white" /> : `Pay ${currencySymbol}${parseFloat(activeInvoice.net_due || 0).toFixed(2)} Now`}
                </button>
              </div>
            </form>
          )}
        </div>
      )}
    </div>
  );
};

export default FeesPage;
