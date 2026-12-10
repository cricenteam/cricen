'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { FiDollarSign, FiSearch, FiFilter, FiCheckCircle, FiClock, FiPrinter, FiCreditCard, FiAlertCircle, FiRefreshCw, FiX, FiChevronLeft, FiChevronRight, FiCheck, } from 'react-icons/fi';
import { printStudentFeeReceipt } from 'src/lib/receipts/student_fee';
export default function PaymentEducationListPage() {
    const params: any = useParams();
    const domain = params?.domain || '';
    const [payments, setPayments] = useState<any>([]);
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 15, total: 0, totalPages: 1 });
    const [stats, setStats] = useState<any>({
        total_records: 0,
        total_billed: '0.00',
        total_collected: '0.00',
        total_pending: '0.00',
        paid_count: 0,
        unpaid_count: 0,
    });
    const [meta, setMeta] = useState<any>({ classes: [], sessions: [] });
    const [loading, setLoading] = useState<any>(true);
    const [feedback, setFeedback] = useState<any>(null);
    const [search, setSearch] = useState<any>('');
    const [selectedStatus, setSelectedStatus] = useState<any>('all');
    const [selectedClass, setSelectedClass] = useState<any>('all');
    const [selectedMonth, setSelectedMonth] = useState<any>('all');
    const [collectModalOpen, setCollectModalOpen] = useState<any>(false);
    const [selectedPayment, setSelectedPayment] = useState<any>(null);
    const [collectData, setCollectData] = useState<any>({
        paid_amount: '',
        payment_method: 'cash',
        transaction_id: '',
        notes: '',
    });
    const [collecting, setCollecting] = useState<any>(false);
    const loadMeta = async () => {
        try {
            const res = await fetch(`/api/${domain}/fees/education/meta`);
            if (res.ok) {
                const json = await res.json();
                if (json.success) {
                    setMeta({
                        classes: json.classes || [],
                        sessions: json.sessions || [],
                    });
                }
            }
        }
        catch (err: any) {
            console.error('Error loading meta:', err);
        }
    };
    const loadPayments = async (page: any = 1) => {
        setLoading(true);
        try {
            const qParams = new URLSearchParams({
                page: String(page),
                limit: '15',
                status: selectedStatus,
                class_id: selectedClass,
                month_name: selectedMonth,
                search,
            });
            const res = await fetch(`/api/${domain}/fees/education/payments?${qParams.toString()}`);
            if (res.ok) {
                const json = await res.json();
                if (json.success) {
                    setPayments(json.data || []);
                    setPagination(json.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
                    if (json.stats)
                        setStats(json.stats);
                }
            }
        }
        catch (err: any) {
            console.error('Error loading payments:', err);
            showFeedback('error', 'Network error loading payment records.');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        loadMeta();
    }, []);
    useEffect(() => {
        loadPayments(1);
    }, [selectedStatus, selectedClass, selectedMonth]);
    const handleSearchSubmit = (e: any) => {
        e.preventDefault();
        loadPayments(1);
    };
    const showFeedback = (type: any, message: any) => {
        setFeedback({ type, message });
        setTimeout(() => setFeedback(null), 4000);
    };
    const openCollectModal = (payment: any) => {
        setSelectedPayment(payment);
        const netDue = parseFloat(payment.amount) + parseFloat(payment.fine_amount || 0) - parseFloat(payment.paid_amount || 0);
        setCollectData({
            paid_amount: netDue > 0 ? netDue.toFixed(2) : '0.00',
            payment_method: 'cash',
            transaction_id: `CASH-${Date.now().toString().slice(-6)}`,
            notes: '',
        });
        setCollectModalOpen(true);
    };
    const handleCollectSubmit = async (e: any) => {
        e.preventDefault();
        if (!selectedPayment)
            return;
        setCollecting(true);
        try {
            const res = await fetch(`/api/${domain}/fees/education/payments`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    payment_id: selectedPayment.id,
                    paid_amount: collectData.paid_amount,
                    payment_method: collectData.payment_method,
                    transaction_id: collectData.transaction_id,
                    notes: collectData.notes,
                }),
            });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', resJson.message || 'Payment recorded successfully!');
                setCollectModalOpen(false);
                loadPayments(pagination.page);
            }
            else {
                showFeedback('error', resJson.error || 'Failed to record payment.');
            }
        }
        catch (err: any) {
            console.error('Error submitting collection:', err);
            showFeedback('error', 'Network error recording payment.');
        }
        finally {
            setCollecting(false);
        }
    };
    const handleWaiveFee = async (payment: any) => {
        if (!true)
            return;
        try {
            const res = await fetch(`/api/${domain}/fees/education/payments`, {
                method: 'PATCH',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ payment_id: payment.id, action: 'waive' }),
            });
            const resJson = await res.json();
            if (res.ok && resJson.success) {
                showFeedback('success', resJson.message || 'Fee invoice waived.');
                loadPayments(pagination.page);
            }
            else {
                showFeedback('error', resJson.error || 'Failed to waive fee.');
            }
        }
        catch (err: any) {
            showFeedback('error', 'Network error waiving fee.');
        }
    };
    const getStatusBadge = (status: any) => {
        switch ((status || '').toLowerCase()) {
            case 'paid':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
            <FiCheck className="text-xs"/> Paid
          </span>);
            case 'partially_paid':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary/15 text-secondary border border-secondary/30">
            Partial
          </span>);
            case 'waived':
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200">
            Waived
          </span>);
            case 'unpaid':
            default:
                return (<span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary/10 text-secondary border border-secondary/25">
            <FiClock className="text-xs"/> Due
          </span>);
        }
    };
    return (<div className="w-full space-y-4">
      {feedback && (<div className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${feedback.type === 'success'
                ? 'bg-primary/10 text-primary border-primary/30'
                : 'bg-secondary/10 text-secondary border-secondary/30'}`}>
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? (<FiCheckCircle className="text-sm"/>) : (<FiAlertCircle className="text-sm"/>)}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary"/> Education Fees &amp; Dues Ledger
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Unified billing directory of student tuition dues, payments, on-campus collections, and print vouchers.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Invoiced</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              ৳{parseFloat(stats.total_billed || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
              {stats.total_records} Invoices
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Total Collected</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">
              ৳{parseFloat(stats.total_collected || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {stats.paid_count} Cleared
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Pending Dues</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary font-mono">
              ৳{parseFloat(stats.total_pending || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              {stats.unpaid_count} Unpaid
            </span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">Collection Rate</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">
              {parseFloat(stats.total_billed || 0) > 0
            ? `${((parseFloat(stats.total_collected || 0) / parseFloat(stats.total_billed || 1)) * 100).toFixed(1)}%`
            : '0.0%'}
            </span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              Settled
            </span>
          </div>
        </div>
      </div>

      {collectModalOpen && selectedPayment && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 shadow-2xs space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Record Student Payment</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">Invoice {selectedPayment.invoice_no} &bull; {selectedPayment.student_name}</p>
              </div>
              <button onClick={() => setCollectModalOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer"><FiX className="text-base"/></button>
            </div>
            <form onSubmit={handleCollectSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Collection Amount (৳) <span className="text-secondary">*</span></label>
                <input type="number" step="0.01" min="0.01" value={collectData.paid_amount} onChange={(e: any) => setCollectData({ ...collectData, paid_amount: e.target.value })} className="w-full text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary" required/>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Payment Method</label>
                <select value={collectData.payment_method} onChange={(e: any) => setCollectData({ ...collectData, payment_method: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary">
                  <option value="cash">Cash Collection (Office Desk)</option>
                  <option value="bank">Bank Deposit / Cheque</option>
                  <option value="pos">POS / Card Terminal</option>
                  <option value="bkash">bKash Manual / Agent</option>
                  <option value="nagad">Nagad Manual / Agent</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Transaction / Money Receipt #</label>
                <input type="text" value={collectData.transaction_id} onChange={(e: any) => setCollectData({ ...collectData, transaction_id: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>
              <div>
                <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">Collection Notes</label>
                <input type="text" value={collectData.notes} onChange={(e: any) => setCollectData({ ...collectData, notes: e.target.value })} className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"/>
              </div>
              <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setCollectModalOpen(false)} className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer">Cancel</button>
                <button type="submit" disabled={collecting} className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50">{collecting ? 'Processing...' : 'Confirm Collection'}</button>
              </div>
            </form>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"/>
            <input type="text" value={search} onChange={(e: any) => setSearch(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary" placeholder="Search invoice, student, roll..."/>
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select value={selectedStatus} onChange={(e: any) => setSelectedStatus(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              <option value="all">All Statuses</option>
              <option value="unpaid">Unpaid / Due</option>
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
            </select>

            <select value={selectedClass} onChange={(e: any) => setSelectedClass(e.target.value)} className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer">
              <option value="all">All Classes</option>
              {meta.classes.map((cls: any) => (<option key={cls.id} value={cls.id}>
                  {cls.class_name}
                </option>))}
            </select>

            <button onClick={() => loadPayments(pagination.page)} className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors" title="Refresh">
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`}/>
            </button>
          </div>
        </div>

        {loading ? (<TenantLoader fullScreen={false}/>) : payments.length === 0 ? (<div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <FiDollarSign className="text-2xl text-slate-300 mx-auto mb-1.5"/>
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">No student fee entries found</p>
            <p className="text-[11px] text-slate-400 mt-0.5">Use "Make Due Fees" to generate monthly billing invoices for your classes.</p>
          </div>) : (<div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">Invoice # & Month</th>
                  <th className="py-2.5 px-3">Student Info</th>
                  <th className="py-2.5 px-3">Class & Fee Title</th>
                  <th className="py-2.5 px-3 text-right">Fee Amount</th>
                  <th className="py-2.5 px-3 text-right">Paid</th>
                  <th className="py-2.5 px-3 text-right">Net Due</th>
                  <th className="py-2.5 px-3 text-center">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {payments.map((p: any) => {
                const totalReq = parseFloat(p.amount) + parseFloat(p.fine_amount || 0);
                const netDue = Math.max(0, totalReq - parseFloat(p.paid_amount || 0));
                const isPaid = p.payment_status === 'paid';
                return (<tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.invoice_no}</span>
                        <span className="text-[10px] text-slate-400">{p.month_name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.student_name || 'Enrolled Student'}</span>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-0.5">
                          <span>Roll: {p.roll_no || '—'}</span>
                          <span>•</span>
                          <span>Reg: {p.registration_no || '—'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-slate-800 dark:text-slate-200 block text-xs">
                          {p.title}
                        </span>
                        <span className="text-[10px] text-primary font-medium">
                          {p.class_name} {p.section_name ? `(${p.section_name})` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800 dark:text-slate-200 text-right text-xs">
                        ৳{parseFloat(p.amount).toFixed(2)}
                        {parseFloat(p.fine_amount || 0) > 0 && (<span className="text-[10px] text-secondary block font-normal">
                            +৳{parseFloat(p.fine_amount).toFixed(2)} fine
                          </span>)}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-primary font-semibold text-right text-xs">
                        ৳{parseFloat(p.paid_amount || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-right text-xs">
                        {netDue > 0 ? (<span className="text-secondary">৳{netDue.toFixed(2)}</span>) : (<span className="text-slate-400">৳0.00</span>)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {getStatusBadge(p.payment_status)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!isPaid && p.payment_status !== 'waived' && (<button onClick={() => openCollectModal(p)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-primary hover:bg-primary-dark text-white transition-colors cursor-pointer" title="Collect Payment">
                              <FiCreditCard className="text-xs"/> Collect
                            </button>)}
                          <button onClick={() => printStudentFeeReceipt({
                        ...p,
                        type: 'Education Fee',
                    }, {
                        name: p.student_name,
                        roll_no: p.roll_no,
                        registration_no: p.registration_no,
                    })} className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Print Voucher Receipt">
                            <FiPrinter className="text-xs"/>
                          </button>
                          {!isPaid && p.payment_status !== 'waived' && (<button onClick={() => handleWaiveFee(p)} className="p-1.5 rounded-lg text-slate-400 hover:text-secondary hover:bg-secondary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer" title="Waive Fee Invoice">
                              <FiAlertCircle className="text-xs"/>
                            </button>)}
                        </div>
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}

        {pagination.totalPages > 1 && (<div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-400 font-medium">
              Showing page {pagination.page} of {pagination.totalPages} ({pagination.total} records)
            </span>
            <div className="flex items-center gap-1.5">
              <button disabled={pagination.page <= 1} onClick={() => loadPayments(pagination.page - 1)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40">
                <FiChevronLeft />
              </button>
              <button disabled={pagination.page >= pagination.totalPages} onClick={() => loadPayments(pagination.page + 1)} className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40">
                <FiChevronRight />
              </button>
            </div>
          </div>)}
      </div>
    </div>);
}
