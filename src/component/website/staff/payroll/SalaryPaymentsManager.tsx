'use client';
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function SalaryPaymentsManager({ roleType = 'teacher', title, subtitle }: any) {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const isTeacher = roleType === 'teacher';
    const paymentsApi = getApiEndpoint(isTeacher
        ? 'staff/panel/teacher-salary-payments'
        : 'staff/panel/officer-salary-payments');
    const currency = website?.currency_symbol || (website?.currency ? `${website.currency} ` : 'BDT ');
    const defaultTitle = isTeacher ? 'Teacher Salary Payments' : 'Officer Salary Payments';
    const defaultSubtitle = isTeacher
        ? 'Monthly salary disbursement ledger, payslips generation, and transaction payment tracking for teachers.'
        : 'Monthly salary disbursement ledger, payslips generation, and transaction payment tracking for officers.';
    const currentMonthStr = useMemo(() => new Date().toISOString().slice(0, 7), []);
    const [month, setMonth] = useState<any>(currentMonthStr);
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [payments, setPayments] = useState<any>([]);
    const [summary, setSummary] = useState<any>({});
    const [loading, setLoading] = useState<any>(true);
    const [feedback, setFeedback] = useState<any>(null);
    const [generating, setGenerating] = useState<any>(false);
    const [paymentModalOpen, setPaymentModalOpen] = useState<any>(false);
    const [editingPayment, setEditingPayment] = useState<any>(null);
    const [paymentFormData, setPaymentFormData] = useState<any>({
        amount_paid: '',
        payment_status: 'Paid',
        payment_method: 'Bank Transfer',
        payment_date: new Date().toISOString().split('T')[0],
        transaction_id: '',
        remarks: '',
    });
    const [savingPayment, setSavingPayment] = useState<any>(false);
    const [payslipModalOpen, setPayslipModalOpen] = useState<any>(false);
    const [viewingSlip, setViewingSlip] = useState<any>(null);
    const [confirmModal, setConfirmModal] = useState<{ type: 'generate' | 'delete'; id?: any; name?: string } | null>(null);
    const [confirmProcessing, setConfirmProcessing] = useState<boolean>(false);
    const fetchPayments = useCallback(async () => {
        try {
            setLoading(true);
            const params = new URLSearchParams();
            if (month)
                params.append('month', month);
            if (statusFilter !== 'all')
                params.append('status', statusFilter);
            if (searchTerm)
                params.append('search', searchTerm);
            const res = await fetch(`${paymentsApi}?${params.toString()}`);
            const data = await res.json();
            if (data.success) {
                setPayments(data.payments || []);
                setSummary(data.summary || {});
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to fetch payments.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error fetching salary payments.' });
        }
        finally {
            setLoading(false);
        }
    }, [paymentsApi, month, statusFilter, searchTerm]);
    useEffect(() => {
        fetchPayments();
    }, [fetchPayments]);
    const handleGenerateSlips = () => {
        setConfirmModal({ type: 'generate' });
    };
    const executeGenerateSlips = async () => {
        setGenerating(true);
        setConfirmProcessing(true);
        setFeedback(null);
        try {
            const res = await fetch(paymentsApi, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ action: 'generate_month', month }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setConfirmModal(null);
                fetchPayments();
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to generate slips.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error generating slips.' });
        }
        finally {
            setGenerating(false);
            setConfirmProcessing(false);
        }
    };
    const openRecordModal = (payment: any) => {
        setEditingPayment(payment);
        const nextStatus = payment.payment_status === 'Pending' ? 'Paid' : payment.payment_status;
        setPaymentFormData({
            amount_paid: parseFloat(payment.amount_paid) > 0 ? String(payment.amount_paid) : (payment.net_salary ? String(payment.net_salary) : '0'),
            payment_status: nextStatus === 'Partially Paid' ? 'Partial' : nextStatus,
            payment_method: payment.payment_method || 'Bank Transfer',
            payment_date: payment.payment_date ? String(payment.payment_date).slice(0, 10) : (nextStatus === 'Paid' ? new Date().toISOString().split('T')[0] : ''),
            transaction_id: payment.transaction_id || '',
            remarks: payment.remarks || '',
        });
        setPaymentModalOpen(true);
    };
    const handleSavePayment = async (e: any) => {
        e.preventDefault();
        if (!editingPayment)
            return;
        setSavingPayment(true);
        setFeedback(null);
        try {
            const res = await fetch(paymentsApi, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingPayment.payment_id,
                    ...paymentFormData,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setPaymentModalOpen(false);
                fetchPayments();
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to update payment.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error updating payment.' });
        }
        finally {
            setSavingPayment(false);
        }
    };
    const handleDeletePayment = (id: any, personName: any) => {
        setConfirmModal({ type: 'delete', id, name: personName });
    };
    const executeDeletePayment = async (id: any) => {
        setConfirmProcessing(true);
        try {
            const res = await fetch(`${paymentsApi}?id=${id}`, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                setFeedback({ type: 'success', message: data.message });
                setConfirmModal(null);
                fetchPayments();
            }
            else {
                setFeedback({ type: 'error', message: data.message || 'Failed to delete payment slip.' });
            }
        }
        catch (err: any) {
            console.error(err);
            setFeedback({ type: 'error', message: 'Network error deleting payment slip.' });
        }
        finally {
            setConfirmProcessing(false);
        }
    };
    const openPayslip = (payment: any) => {
        setViewingSlip(payment);
        setPayslipModalOpen(true);
    };
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-base font-semibold text-slate-900 dark:text-white">
            {title || defaultTitle}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {subtitle || defaultSubtitle}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input type="month" value={month} onChange={(e: any) => setMonth(e.target.value)} className="text-xs font-mono bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-900 dark:text-white"/>
          <button onClick={handleGenerateSlips} disabled={generating} className="inline-flex items-center justify-center px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded transition-colors shadow-2xs disabled:opacity-50 min-w-[140px]">
            {generating ? (<div className="loader loader-sm loader-white"/>) : (`Generate ${month} Slips`)}
          </button>
        </div>
      </div>

      {feedback && (<div className={`p-3 text-xs rounded border ${feedback.type === 'success'
                ? 'bg-primary/10 border-primary/20 text-primary'
                : 'bg-secondary/10 border-secondary/20 text-secondary-dark dark:text-secondary-light'}`}>
          <div className="flex justify-between items-center">
            <span>{feedback.message}</span>
            <button onClick={() => setFeedback(null)} className="font-semibold text-slate-500 hover:text-slate-700 ml-2">
              ×
            </button>
          </div>
        </div>)}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Total Slips")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold font-mono text-slate-900 dark:text-white">
              {summary.total_slips || 0}
            </span>
            <span className="text-[10px] font-mono text-slate-500">
              {currency}{Number(summary.total_amount || 0).toLocaleString()}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Paid Slips")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold font-mono text-primary">
              {summary.paid_count || 0}
            </span>
            <span className="text-[10px] font-mono text-primary">
              {currency}{Number(summary.paid_amount || 0).toLocaleString()}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Pending Payout")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold font-mono text-secondary">
              {summary.pending_count || 0}
            </span>
            <span className="text-[10px] font-mono text-secondary">
              {currency}{Number(summary.pending_amount || 0).toLocaleString()}
            </span>
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-3 shadow-2xs">
          <p className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Disbursement Rate")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-lg font-semibold font-mono text-primary-dark dark:text-primary-light">
              {summary.total_slips > 0 ? `${Math.round(((summary.paid_count || 0) / summary.total_slips) * 100)}%` : '0%'}
            </span>
            <span className="text-[10px] text-slate-400 font-mono">{month}</span>
          </div>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-2.5">
        <div className="flex flex-1 items-center gap-2">
          <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} placeholder={t("Search personnel, scale, or reference...")} className="w-full max-w-sm text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 focus:outline-none focus:border-primary text-slate-900 dark:text-white"/>
          <select value={statusFilter} onChange={(e: any) => setStatusFilter(e.target.value)} className="text-xs bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded px-2.5 py-1.5 text-slate-700 dark:text-slate-200">
            <option value="all">{t("All Statuses")}</option>
            <option value="Paid">{t("Paid")}</option>
            <option value="Pending">{t("Pending")}</option>
            <option value="Partial">{t("Partially Paid")}</option>
            <option value="Cancelled">{t("Cancelled")}</option>
          </select>
        </div>
        <span className="text-[11px] text-slate-500 font-mono whitespace-nowrap">
          {payments.length} {t("slip")}{payments.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded overflow-x-auto shadow-2xs">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-semibold text-[11px]">
              <th className="py-2.5 px-3">{t("Personnel")}</th>
              <th className="py-2.5 px-3">{t("Month")}</th>
              <th className="py-2.5 px-3">{t("Payroll Scale")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Net Payable")}</th>
              <th className="py-2.5 px-3 font-mono text-right">{t("Amount Paid")}</th>
              <th className="py-2.5 px-3 text-center">{t("Status")}</th>
              <th className="py-2.5 px-3">{t("Payment Info")}</th>
              <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
            {loading ? (<tr>
                <td colSpan={8} className="py-12 text-center">
                  <div className="flex justify-center items-center py-2">
                    <div className="loader loader-sm"/>
                  </div>
                </td>
              </tr>) : payments.length === 0 ? (<tr>
                <td colSpan={8} className="py-8 text-center text-slate-400">
                  {t("No payment slips found for")}{' '}{month}. Click &quot;Generate {month} Slips&quot; above to create records.
                </td>
              </tr>) : (payments.map((p: any) => {
            const name = isTeacher ? p.teacher_name : p.officer_name;
            const email = isTeacher ? p.teacher_email : p.officer_email;
            const roleDesc = isTeacher ? (p.designation_name || 'Teacher') : (`${p.department || 'General'} • ${p.designation || 'Officer'}`);
            const isPaid = p.payment_status === 'Paid';
            return (<tr key={p.payment_id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="py-2.5 px-3">
                      <div className="font-semibold text-slate-900 dark:text-white">{name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{roleDesc} • {email}</div>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">
                      {p.month}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-300">
                      {p.payroll_title || '—'}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right font-medium text-slate-900 dark:text-white">
                      {currency}{Number(p.net_salary || p.amount_paid).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-right font-semibold text-primary">
                      {currency}{Number(p.amount_paid).toLocaleString()}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-medium ${isPaid
                    ? 'bg-primary/10 text-primary border border-primary/20'
                    : p.payment_status === 'Pending' || p.payment_status === 'Partial'
                        ? 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20'
                        : 'bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-400'}`}>
                        {p.payment_status}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[11px] text-slate-500 font-mono">
                      {isPaid ? (<div>
                          <span>{p.payment_method}</span>
                          {p.transaction_id && <span className="block text-[10px] text-slate-400">{t("Tx")}{":"}{' '}{p.transaction_id}</span>}
                        </div>) : (<span className="text-slate-400 italic">{t("Unprocessed")}</span>)}
                    </td>
                    <td className="py-2.5 px-3 text-right space-x-1.5 whitespace-nowrap">
                      <button onClick={() => openRecordModal(p)} className={`px-2 py-1 text-[11px] font-medium rounded transition-colors ${isPaid
                    ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-200 hover:bg-slate-200'
                    : 'bg-primary text-white hover:bg-primary-dark'}`}>
                        {isPaid ? 'Edit Payment' : 'Mark Paid'}
                      </button>
                      <button onClick={() => openPayslip(p)} className="px-2 py-1 text-[11px] font-medium text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded transition-colors">
                        {t("Slip")}</button>
                      <button onClick={() => handleDeletePayment(p.payment_id, name)} className="px-2 py-1 text-[11px] font-medium text-secondary hover:text-secondary-dark dark:hover:text-secondary-light hover:bg-secondary/10 rounded transition-colors">
                        {t("Delete")}</button>
                    </td>
                  </tr>);
        }))}
          </tbody>
        </table>
      </div>

      {paymentModalOpen && editingPayment && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl shadow-2xs p-4 space-y-3">
            <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
              <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                {t("Record Payment")}{":"}{' '}{isTeacher ? editingPayment.teacher_name : editingPayment.officer_name}
              </h3>
              <button onClick={() => setPaymentModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-lg leading-none cursor-pointer">
                ×
              </button>
            </div>

            <form onSubmit={handleSavePayment} className="space-y-3 text-xs">
              <div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 flex justify-between items-center">
                <div>
                  <span className="block font-semibold text-slate-900 dark:text-white">
                    {isTeacher ? editingPayment.teacher_name : editingPayment.officer_name}
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">{t("Period")}{":"}{' '}{editingPayment.month}</span>
                </div>
                <div className="text-right font-mono">
                  <span className="text-[10px] text-slate-400 uppercase block">{t("Net Salary")}</span>
                  <span className="font-semibold text-primary">
                    {currency}{Number(editingPayment.net_salary || editingPayment.amount_paid).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Amount Paid ({currency.trim()}) *
                  </label>
                  <input type="number" step="0.01" required value={paymentFormData.amount_paid} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, amount_paid: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-mono text-slate-900 dark:text-white font-semibold"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Payment Status")}</label>
                  <select value={paymentFormData.payment_status} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, payment_status: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                    <option value="Paid">{t("Paid")}</option>
                    <option value="Pending">{t("Pending")}</option>
                    <option value="Partial">{t("Partially Paid")}</option>
                    <option value="Cancelled">{t("Cancelled")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Payment Method")}</label>
                  <select value={paymentFormData.payment_method} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, payment_method: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5">
                    <option value="Bank Transfer">{t("Bank Transfer")}</option>
                    <option value="Cash">{t("Cash")}</option>
                    <option value="Cheque">{t("Cheque")}</option>
                    <option value="bKash">{t("bKash")}</option>
                    <option value="Nagad">{t("Nagad")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Payment Date")}</label>
                  <input type="date" value={paymentFormData.payment_date} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, payment_date: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Transaction / Reference ID")}</label>
                  <input type="text" value={paymentFormData.transaction_id} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, transaction_id: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5 font-mono"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                    {t("Remarks / Note")}</label>
                  <input type="text" value={paymentFormData.remarks} onChange={(e: any) => setPaymentFormData({ ...paymentFormData, remarks: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg px-2.5 py-1.5"/>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                <button type="button" onClick={() => setPaymentModalOpen(false)} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={savingPayment} className="px-3.5 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg transition-colors disabled:opacity-50 min-w-[130px] flex items-center justify-center cursor-pointer">
                  {savingPayment ? (<div className="loader loader-sm loader-white"/>) : ('Save Payment Record')}
                </button>
              </div>
            </form>
        </div>)}

      {payslipModalOpen && viewingSlip && (<div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl shadow-2xs p-4 space-y-3 text-xs font-sans">
            <div className="flex justify-between items-start border-b border-slate-200 dark:border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">{t("Salary Payslip")}</span>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                  {isTeacher ? viewingSlip.teacher_name : viewingSlip.officer_name}
                </h3>
                <p className="text-[11px] text-slate-500 font-mono">{t("Month")}{":"}{' '}{viewingSlip.month}</p>
              </div>
              <span className={`px-2 py-0.5 rounded text-[10px] font-semibold ${viewingSlip.payment_status === 'Paid'
                ? 'bg-primary/10 text-primary border border-primary/20'
                : 'bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/20'}`}>
                {viewingSlip.payment_status}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 font-mono">
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{t("Payroll Scale")}</span>
                <span className="font-semibold text-slate-900 dark:text-white">{viewingSlip.payroll_title || 'Standard'}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{t("Basic Salary")}</span>
                <span>{currency}{Number(viewingSlip.basic_salary || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{t("House Rent")}</span>
                <span>{currency}{Number(viewingSlip.house_rent || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{t("Medical Allowance")}</span>
                <span>{currency}{Number(viewingSlip.medical_allowance || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500">{t("Transport & Other")}</span>
                <span>{currency}{(Number(viewingSlip.transport_allowance || 0) + Number(viewingSlip.other_allowance || 0)).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 font-semibold text-slate-900 dark:text-white border-b border-slate-200 dark:border-slate-700">
                <span>{t("Gross Total")}</span>
                <span>{currency}{Number(viewingSlip.gross_salary || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1 text-secondary border-b border-slate-100 dark:border-slate-800">
                <span>Total Deductions (PF, Tax)</span>
                <span>-{currency}{Number(viewingSlip.total_deductions || 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between py-1.5 text-xs font-semibold text-primary bg-primary/10 px-2 rounded">
                <span>{t("Net Salary Payable")}</span>
                <span>{currency}{Number(viewingSlip.amount_paid).toLocaleString()}</span>
              </div>
            </div>

            {viewingSlip.payment_status === 'Paid' && (<div className="p-2.5 bg-slate-50 dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] text-slate-600 dark:text-slate-300 flex flex-wrap gap-4">
                <div>{t("Method")}{":"}{' '}<span className="font-semibold">{viewingSlip.payment_method || 'Bank Transfer'}</span></div>
                {viewingSlip.transaction_id && <div>{t("Reference / Tx")}{":"}{' '}<span className="font-mono">{viewingSlip.transaction_id}</span></div>}
                {viewingSlip.payment_date && <div>{t("Disbursed On")}{":"}{' '}<span className="font-mono">{String(viewingSlip.payment_date).slice(0, 10)}</span></div>}
              </div>)}

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button onClick={() => window.print()} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 rounded-lg cursor-pointer">
                {t("Print Slip")}</button>
              <button onClick={() => setPayslipModalOpen(false)} className="px-3 py-1.5 text-xs font-semibold text-white bg-primary hover:bg-primary-dark rounded-lg cursor-pointer">
                {t("Close")}</button>
            </div>
        </div>)}

      {confirmModal && (<div className="bg-white dark:bg-slate-900 border border-secondary/30 rounded-xl shadow-2xs p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
              {confirmModal.type === 'generate' ? `Generate ${month} Salary Slips` : 'Delete Payment Slip'}
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-300">
              {confirmModal.type === 'generate'
                ? `Generate monthly salary slips for all active staff in ${month}? Existing slips for this month will remain untouched.`
                : (<>Remove salary payment slip for <strong>{confirmModal.name}</strong>? This action cannot be undone.</>)}
            </p>
            <div className="flex justify-end gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <button type="button" onClick={() => setConfirmModal(null)} disabled={confirmProcessing} className="px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" onClick={() => confirmModal.type === 'generate' ? executeGenerateSlips() : executeDeletePayment(confirmModal.id)} disabled={confirmProcessing} className={`px-3.5 py-1.5 text-xs font-semibold text-white rounded-lg min-w-[100px] flex items-center justify-center disabled:opacity-50 cursor-pointer ${confirmModal.type === 'generate' ? 'bg-primary hover:bg-primary-dark' : 'bg-secondary hover:bg-secondary-dark'}`}>
                {confirmProcessing ? (<div className="loader loader-sm loader-white"/>) : (confirmModal.type === 'generate' ? 'Generate' : 'Delete')}
              </button>
            </div>
        </div>)}
    </div>);
}
