'use client';
import React, { useEffect, useState } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import TenantGatewayModal from 'src/component/payment/TenantGatewayModal';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import { printStudentFeeReceipt } from 'src/lib/receipts/student_fee';

const FeesPage = () => {
  const { getApiEndpoint, domain } = useTenantWebsite();
  const [data, setData] = useState<any>({ fees: [], fines: [], student: {} });
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<{ type: string; message: string } | null>(null);
  const [assignedGateways, setAssignedGateways] = useState<any[]>([]);
  const [gatewaysByPurpose, setGatewaysByPurpose] = useState<Record<string, any[]>>({});
  const [institutionCurrency, setInstitutionCurrency] = useState('BDT');
  const [checkoutOpen, setCheckoutOpen] = useState(false);
  const [activeInvoice, setActiveInvoice] = useState<any>(null);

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
  }, [getApiEndpoint]);

  const openGatewayCheckout = (fee: any, purpose: string) => {
    const netDue = Math.max(
      0,
      parseFloat(fee.amount || 0) + parseFloat(fee.fine_amount || 0) - parseFloat(fee.paid_amount || 0)
    );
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
    setCheckoutOpen(true);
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
                        <span className="block text-[10px] text-rose-600 font-normal">
                          +{currencySymbol}
                          {parseFloat(fee.fine_amount).toFixed(2)} Fine
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      {isPaid ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-400 dark:border-emerald-800">
                          Paid
                        </span>
                      ) : isOverdue ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-rose-50 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:text-rose-400 dark:border-rose-800">
                          Overdue
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:border-amber-800">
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
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800'
              : 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800'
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
                  ? 'text-rose-600 dark:text-rose-400'
                  : s.isSuccess
                    ? 'text-emerald-600 dark:text-emerald-400'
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

      <TenantGatewayModal
        isOpen={checkoutOpen}
        onClose={() => setCheckoutOpen(false)}
        invoice={activeInvoice}
        availableGateways={modalGateways}
        domain={domain}
        purpose={activeInvoice?.purpose || 'education_fees'}
        onPaymentSuccess={() => {
          showFeedback('success', 'Payment verified and settled!');
          fetchFees();
        }}
      />
    </div>
  );
};

export default FeesPage;
