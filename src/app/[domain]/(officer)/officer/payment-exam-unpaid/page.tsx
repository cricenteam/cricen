'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import { useParams, usePathname } from 'next/navigation';
import Link from 'next/link';
import { FiSearch, FiCheckCircle, FiClock, FiDollarSign, FiEdit2, FiTrash2, FiAlertCircle, FiX } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
export default function PaymentExamUnpaidPage() {
  const { t } = useTranslation('common');
    const { website } = useContext<any>(TenantWebsiteContext) || {};
    const currencySymbol = website?.currency_symbol || '৳';
    const currencyCode = website?.currency || 'BDT';
    const params: any = useParams();
    const pathname = usePathname();
    const domain = params?.domain || '';
    const basePanel = pathname?.includes('/officer') ? '/officer' : '/staff-panel';
    const [payments, setPayments] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 10, total: 0, totalPages: 1 });
    const [isModalOpen, setIsModalOpen] = useState<any>(false);
    const [editingPayment, setEditingPayment] = useState<any>(null);
    const [confirmDeleteId, setConfirmDeleteId] = useState<any>(null);
    const [submitting, setSubmitting] = useState<any>(false);
    const [feedback, setFeedback] = useState<any>(null);
    const [formData, setFormData] = useState<any>({
        id: '',
        paid_amount: '0.00',
        fine_amount: '0.00',
        payment_status: 'paid',
        payment_method: 'cash',
        transaction_id: '',
        notes: ''
    });
    const fetchPayments = useCallback(async (page: any = 1) => {
        if (!domain) return;
        setLoading(true);
        try {
            const qParams = new URLSearchParams({
                page: page.toString(),
                limit: '10',
                payment_status: 'pending'
            });
            if (searchTerm)
                qParams.append('search', searchTerm as any);
            const res = await fetch(`/api/${domain}/exams/payments?${qParams.toString()}`);
            if (res.ok) {
                const data = await res.json();
                setPayments(data.payments || []);
                if (data.pagination) {
                    setPagination(data.pagination);
                }
            }
        }
        catch (err: any) {
            console.error('Error fetching unpaid records:', err);
        }
        finally {
            setLoading(false);
        }
    }, [domain, searchTerm]);
    useEffect(() => {
        const timer = setTimeout(() => {
            fetchPayments(1);
        }, 250);
        return () => clearTimeout(timer);
    }, [fetchPayments]);
    const handleQuickMarkPaid = async (id: any) => {
        try {
            const res = await fetch(`/api/${domain}/exams/payments`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ id, mark_paid: true })
            });
            const resData = await res.json();
            if (res.ok && resData.success) {
                fetchPayments(pagination.page);
            }
            else {
                console.warn(resData.error || 'Failed to mark payment as paid.');
            }
        }
        catch (err: any) {
            console.warn('Error updating payment.');
        }
    };
    const handleOpenCollect = (pay: any) => {
        setEditingPayment(pay);
        setFormData({
            id: pay.id,
            paid_amount: pay.amount || '0.00',
            fine_amount: pay.fine_amount || '0.00',
            payment_status: 'paid',
            payment_method: 'cash',
            transaction_id: '',
            notes: 'Cleared at cash counter'
        });
        setIsModalOpen(true);
    };
    const handleSaveModal = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        setFeedback(null);
        try {
            const res = await fetch(`/api/${domain}/exams/payments`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
            });
            const resData = await res.json();
            if (!res.ok || !resData.success) {
                setFeedback({ type: 'error', text: resData.error || 'Failed to update payment.' });
            }
            else {
                setFeedback({ type: 'success', text: resData.message || 'Payment cleared successfully.' });
                setTimeout(() => {
                    setIsModalOpen(false);
                    setFeedback(null);
                    fetchPayments(pagination.page);
                }, 700);
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', text: 'Network connection error.' });
        }
        finally {
            setSubmitting(false);
        }
    };
    const handleDelete = async (id: any) => {
        try {
            const res = await fetch(`/api/${domain}/exams/payments?id=${id}`, { method: 'DELETE' });
            const resData = await res.json();
            if (res.ok && resData.success) {
                setConfirmDeleteId(null);
                fetchPayments(pagination.page);
            }
            else {
                setFeedback({ type: 'error', text: resData.error || 'Failed to delete payment.' });
            }
        }
        catch (err: any) {
            setFeedback({ type: 'error', text: 'Error deleting payment.' });
        }
    };
    const totalOutstanding = payments.reduce((sum: any, p: any) => sum + (parseFloat(p.amount) - parseFloat(p.paid_amount || 0)), 0);
    return (<div className="w-full space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">{t("Pending Invoices")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary dark:text-primary-light font-mono">{pagination.total}</span>
            <span className="text-[11px] font-semibold text-primary dark:text-primary-light">{t("Action Needed")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">{t("Total Outstanding Dues")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">{currencySymbol}{totalOutstanding.toFixed(2)}</span>
            <span className="text-[11px] font-medium text-slate-500">{t("Uncollected")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] uppercase font-bold text-slate-400 dark:text-slate-500 tracking-wider">{t("Ledger Navigation")}</p>
          <div className="flex items-center gap-2 mt-1">
            <Link href={`/${domain}${basePanel}/payment-exam-list`} className="text-xs font-semibold text-primary dark:text-primary-light hover:underline">
              {t("All Invoices")}{" →"}</Link>
            <span className="text-slate-300">|</span>
            <Link href={`/${domain}${basePanel}/payment-exam-paid`} className="text-xs font-semibold text-secondary-dark dark:text-secondary-light hover:underline">
              {t("Cleared Dues")}{" →"}</Link>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
          <div className="relative min-w-[240px] max-w-sm">
            <FiSearch className="absolute left-3 top-2.5 text-slate-400 text-xs"/>
            <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-slate-900 dark:focus:ring-slate-400 transition"/>
          </div>
          <span className="text-xs font-semibold text-primary-dark dark:text-primary-light bg-primary/10 px-2.5 py-1 rounded-lg border border-primary/25">
            {t("Showing Unpaid & Pending Dues")}</span>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300 divide-y divide-slate-200 dark:divide-slate-800">
            <thead className="bg-slate-50 dark:bg-slate-800/60 text-[10px] uppercase font-bold text-slate-500 dark:text-slate-400">
              <tr>
                <th className="px-3 py-2.5">{t("Invoice / Date")}</th>
                <th className="px-3 py-2.5">{t("Student & Class")}</th>
                <th className="px-3 py-2.5">{t("Examination & Fee Title")}</th>
                <th className="px-3 py-2.5 font-mono text-right">{t("Fee Due")}</th>
                <th className="px-3 py-2.5 font-mono text-right">{t("Already Paid")}</th>
                <th className="px-3 py-2.5">{t("Status")}</th>
                <th className="px-3 py-2.5 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (<tr>
                  <td colSpan={7} className="px-3 py-10 text-center">
                    <div className="flex items-center justify-center">
                      <div className="loader loader-sm"/>
                    </div>
                  </td>
                </tr>) : payments.length === 0 ? (<tr>
                  <td colSpan={7} className="px-3 py-8 text-center text-slate-400">
                    {t("No pending dues found! All registered candidates have cleared their payments.")}</td>
                </tr>) : (payments.map((row: any) => (<tr key={row.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-3 py-2.5 font-mono font-bold text-slate-900 dark:text-white">
                      {row.invoice_no || `INV-${row.id}`}
                      <div className="text-[10px] font-normal text-slate-400">
                        {row.created_at ? new Date(row.created_at).toLocaleDateString() : 'N/A'}
                      </div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-semibold text-slate-900 dark:text-white">{row.student_name}</div>
                      <div className="text-[10px] text-slate-400 font-mono">{t("Roll")}{":"}{' '}{row.roll_no} | {row.class_name}</div>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-medium text-slate-800 dark:text-slate-200">{row.exam_name}</div>
                      <div className="text-[10px] text-slate-500">{row.fee_title}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono font-bold text-secondary dark:text-secondary-light">
                      {currencySymbol}{parseFloat(row.amount).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-slate-500 dark:text-slate-400">
                      {currencySymbol}{parseFloat(row.paid_amount || 0).toFixed(2)}
                    </td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold uppercase tracking-wider bg-secondary/10 text-secondary border border-secondary/30 dark:text-secondary-light">
                        <FiClock className="text-[9px]"/> {t("Pending")}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      <button onClick={() => handleQuickMarkPaid(row.id)} className="px-2.5 py-1 rounded text-[10px] font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer">
                        {t("Mark Paid")}</button>
                      <button onClick={() => handleOpenCollect(row)} title={t("Collect / Edit")} className="p-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-primary transition cursor-pointer">
                        <FiEdit2 className="text-xs"/>
                      </button>
                      {confirmDeleteId === row.id ? (
                        <span className="inline-flex items-center gap-1">
                          <button onClick={() => handleDelete(row.id)} className="px-1.5 py-0.5 rounded bg-secondary text-white text-[10px] font-semibold cursor-pointer">
                            {t("Confirm")}
                          </button>
                          <button onClick={() => setConfirmDeleteId(null)} className="px-1.5 py-0.5 rounded border border-slate-300 dark:border-slate-700 text-[10px] cursor-pointer">
                            {t("No")}
                          </button>
                        </span>
                      ) : (
                        <button onClick={() => setConfirmDeleteId(row.id)} title={t("Delete Record")} className="p-1 rounded text-secondary hover:bg-secondary/10 transition cursor-pointer">
                          <FiTrash2 className="text-xs"/>
                        </button>
                      )}
                    </td>
                  </tr>)))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span>
            {t("Showing")}{' '}{payments.length > 0 ? (pagination.page - 1) * pagination.limit + 1 : 0} {t("to")}{' '}
            {Math.min(pagination.page * pagination.limit, pagination.total)} {t("of")}{' '}{pagination.total} {t("entries")}</span>
          <div className="flex items-center gap-1 font-mono">
            <button onClick={() => fetchPayments(pagination.page - 1)} disabled={pagination.page <= 1} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer">
              {t("Previous")}</button>
            <span className="px-2 py-1 bg-slate-100 dark:bg-slate-800 rounded font-bold text-slate-900 dark:text-white">
              {pagination.page} / {pagination.totalPages || 1}
            </span>
            <button onClick={() => fetchPayments(pagination.page + 1)} disabled={pagination.page >= pagination.totalPages} className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-40 cursor-pointer">
              {t("Next")}</button>
          </div>
        </div>
      </div>

      {isModalOpen && (<div className="bg-white dark:bg-slate-900 rounded-xl border border-primary/30 p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="font-bold text-slate-900 dark:text-white text-base">
                {t("Collect Dues for")}{' '}{editingPayment?.invoice_no}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg cursor-pointer">
                <FiX className="text-lg"/>
              </button>
            </div>

            <form onSubmit={handleSaveModal} className="space-y-4">
              {feedback && (<div className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${feedback.type === 'error'
                    ? 'bg-secondary/10 text-secondary border border-secondary/30'
                    : 'bg-primary/10 text-primary border border-primary/30'}`}>
                  {feedback.type === 'error' ? <FiAlertCircle /> : <FiCheckCircle />}
                  <span>{feedback.text}</span>
                </div>)}

              <div className="p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-slate-900 dark:text-white">{editingPayment?.student_name}</span>
                <span className="text-slate-500 dark:text-slate-400">{t("Total Fee Payable")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{currencySymbol}{parseFloat(editingPayment?.amount || 0).toFixed(2)}</strong></span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Amount Received")} ({currencyCode}) *
                  </label>
                  <input type="number" step="0.01" required value={formData.paid_amount} onChange={(e: any) => setFormData({ ...formData, paid_amount: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Payment Method")}</label>
                  <select value={formData.payment_method} onChange={(e: any) => setFormData({ ...formData, payment_method: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white">
                    <option value="cash">{t("Cash Counter")}</option>
                    <option value="bkash">{t("bKash")}</option>
                    <option value="nagad">{t("Nagad")}</option>
                    <option value="bank">{t("Bank Deposit")}</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Transaction ID / Notes")}</label>
                  <input type="text" value={formData.transaction_id} onChange={(e: any) => setFormData({ ...formData, transaction_id: e.target.value })} className="w-full text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"/>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setIsModalOpen(false)} className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={submitting} className="px-4 py-2 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-dark text-white transition cursor-pointer disabled:opacity-50">
                  {submitting ? 'Saving...' : 'Record Payment Cleared'}
                </button>
              </div>
            </form>
        </div>)}
    </div>);
}

