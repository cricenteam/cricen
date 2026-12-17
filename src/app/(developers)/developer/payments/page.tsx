'use client';
import Link from 'next/link';
import { useState, useEffect } from 'react';
import PaymentForm from 'src/component/marketing/developer/forms/PaymentForm';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
import { getCurrencySymbol } from 'src/lib/paystation/currencies';
export default function AdminPaymentsPage() {
  const { t } = useTranslation('common');
    const [payments, setPayments] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [showForm, setShowForm] = useState<any>(false);
    const [searchTerm, setSearchTerm] = useState<any>('');
    const [statusFilter, setStatusFilter] = useState<any>('ALL');
    const [deletingId, setDeletingId] = useState<any>(null);
    const [updatingId, setUpdatingId] = useState<any>(null);
    const [editingPayment, setEditingPayment] = useState<any>(null);
    const [editStatus, setEditStatus] = useState<any>('');
    const [editNotes, setEditNotes] = useState<any>('');
    const [toastMessage, setToastMessage] = useState<any>('');
    const [errorMessage, setErrorMessage] = useState<any>('');
    const [confirmPaidTarget, setConfirmPaidTarget] = useState<any>(null);
    const [confirmPaidMethod, setConfirmPaidMethod] = useState<string>('manual_payment');
    const [confirmPaidNotes, setConfirmPaidNotes] = useState<any>('');
    const [confirmDeleteTarget, setConfirmDeleteTarget] = useState<any>(null);
    const fetchPayments = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/payments');
            const data = await res.json();
            if (data.success) {
                setPayments(data.records || []);
            }
        }
        catch {
            setErrorMessage('Failed to load payment transactions');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        fetch('/api/marketing/developer/payments')
            .then((res: any) => res.json())
            .then((data: any) => {
            if (!ignore && data.success) {
                setPayments(data.records || []);
            }
        })
            .catch(() => {
            if (!ignore)
                setErrorMessage('Failed to load payment transactions');
        })
            .finally(() => {
            if (!ignore)
                setLoading(false);
        });
        return () => {
            ignore = true;
        };
    }, []);
    const handleExecuteMarkAsPaid = async (e: any) => {
        if (e)
            e.preventDefault();
        if (!confirmPaidTarget)
            return;
        setUpdatingId(confirmPaidTarget.id);
        setErrorMessage('');
        try {
            const res = await fetch('/api/marketing/developer/payments/manual-approve', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    paymentId: confirmPaidTarget.id,
                    payment_method: confirmPaidMethod || 'manual_payment',
                    manual_payment_notes: confirmPaidNotes || 'Manual payment collected and verified by developer',
                }),
            });
            const data = await res.json();
            if (data.success) {
                setToastMessage(`Payment #${confirmPaidTarget.id} marked paid (manual payment) & subscription updated for Creator #${confirmPaidTarget.creator_id}.`);
                setConfirmPaidTarget(null);
                setConfirmPaidNotes('');
                setConfirmPaidMethod('manual_payment');
                fetchPayments();
                setTimeout(() => setToastMessage(''), 5000);
            }
            else {
                setErrorMessage(data.error || 'Failed to settle manual payment.');
            }
        }
        catch {
            setErrorMessage('Error processing manual payment settlement.');
        }
        finally {
            setUpdatingId(null);
        }
    };
    const handleSaveModalStatus = async (e: any) => {
        e.preventDefault();
        if (!editingPayment || !editStatus)
            return;
        setUpdatingId(editingPayment.id);
        setErrorMessage('');
        try {
            const res = await fetch('/api/marketing/developer/payments', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    id: editingPayment.id,
                    status: editStatus,
                    manual_payment_notes: editNotes,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setToastMessage(`Payment #${editingPayment.id} status updated to ${editStatus}.`);
                setEditingPayment(null);
                fetchPayments();
                setTimeout(() => setToastMessage(''), 5000);
            }
            else {
                setErrorMessage(data.error || 'Failed to update payment status.');
            }
        }
        catch {
            setErrorMessage('Error updating payment status.');
        }
        finally {
            setUpdatingId(null);
        }
    };
    const handleExecuteDelete = async () => {
        if (!confirmDeleteTarget)
            return;
        const id = confirmDeleteTarget.id;
        setDeletingId(id);
        setErrorMessage('');
        try {
            const res = await fetch(`/api/marketing/developer/payments?id=${id}`, {
                method: 'DELETE',
            });
            const data = await res.json();
            if (data.success) {
                setToastMessage(`Payment #${id} deleted.`);
                setConfirmDeleteTarget(null);
                fetchPayments();
                setTimeout(() => setToastMessage(''), 4000);
            }
            else if (data.error) {
                setErrorMessage(data.error);
            }
        }
        catch {
            setErrorMessage('Error deleting payment transaction.');
        }
        finally {
            setDeletingId(null);
        }
    };
    const filtered = payments.filter((p: any) => {
        const q = searchTerm.toLowerCase().trim();
        const matchesSearch = !q ||
            String(p.id).includes(q) ||
            p.transaction_id?.toLowerCase().includes(q) ||
            String(p.creator_id).includes(q) ||
            p.creator_name?.toLowerCase().includes(q) ||
            p.creator_email?.toLowerCase().includes(q) ||
            p.package_name?.toLowerCase().includes(q) ||
            p.payment_method?.toLowerCase().includes(q) ||
            p.status?.toLowerCase().includes(q) ||
            p.developer_name?.toLowerCase().includes(q);
        const matchesStatus = statusFilter === 'ALL' ||
            p.status?.toUpperCase() === statusFilter.toUpperCase() ||
            (statusFilter.toUpperCase() === 'COMPLETED' && (p.status?.toLowerCase() === 'successful' || p.status?.toLowerCase() === 'completed')) ||
            (statusFilter.toUpperCase() === 'PENDING' && (p.status?.toLowerCase() === 'pending' || p.status?.toLowerCase() === 'unpaid'));
        return matchesSearch && matchesStatus;
    });
    const unpaidCount = payments.filter((p: any) => ['unpaid', 'pending', 'due'].includes(String(p.status || '').toLowerCase())).length;
    return (<div className="w-full space-y-4 text-xs">
      {toastMessage && (<div className="p-3.5 rounded-xl bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80 flex items-center justify-between">
          <span className="font-medium">{toastMessage}</span>
          <button type="button" onClick={() => setToastMessage('')} className="text-primary hover:underline font-bold cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      {errorMessage && (<div className="p-3.5 rounded-xl bg-secondary/10 dark:bg-secondary/90 border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80 flex items-center justify-between">
          <span className="font-medium">{errorMessage}</span>
          <button type="button" onClick={() => setErrorMessage('')} className="text-secondary hover:underline font-bold cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-sm">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-base font-bold text-slate-900 dark:text-white">{t("Platform Payment Management")}</h1>

            {unpaidCount > 0 && (<span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-secondary/10 text-secondary border border-secondary/25 dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80">
                {unpaidCount} {t("Awaiting Settlement")}</span>)}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Monitor PayStation transactions, collect developer manual payments, and manage instant subscription provisioning.")}</p>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={fetchPayments} className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer">
            {t("Refresh")}</button>
          <Link href="/developer/purchases" className="px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
            {t("View Purchases")}</Link>
          <button type="button" onClick={() => setShowForm(!showForm)} className={`px-4 py-2 rounded-xl font-bold transition-colors cursor-pointer ${showForm
            ? 'border border-slate-300 text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300'
            : 'bg-primary hover:bg-primary text-white shadow-sm'}`}>
            {showForm ? 'Hide Form' : 'Take Manual Payment'}
          </button>
        </div>
      </div>

      {showForm && (<PaymentForm apiEndpoint="/api/marketing/developer/payments" onSuccess={() => {
                setShowForm(false);
                fetchPayments();
            }} onCancel={() => setShowForm(false)}/>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto">
            <div className="w-full sm:w-80">
              <label className="block text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
                {t("Search Payments")}</label>
              <input type="text" value={searchTerm} onChange={(e: any) => setSearchTerm(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3.5 py-2 text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 p-1 text-xs">
              {['ALL', 'UNPAID', 'PENDING', 'COMPLETED', 'FAILED'].map((st: any) => (<button key={st} type="button" onClick={() => setStatusFilter(st)} className={`px-3 py-1 rounded-lg text-xs transition cursor-pointer ${statusFilter === st
                ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-bold'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white font-normal'}`}>
                  {st}
                </button>))}
            </div>
          </div>

          <div className="text-xs text-slate-500 font-medium">
            {t("Showing")}{' '}{filtered.length} {t("of")}{' '}{payments.length} {t("records")}</div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 text-[10px] uppercase font-bold tracking-wider">
                <th className="pb-3 whitespace-nowrap">{t("ID")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Transaction ID")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Creator")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Package Plan")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Amount")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Gateway / Method")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Status")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Processed By")}</th>
                <th className="pb-3 whitespace-nowrap">{t("Date")}</th>
                <th className="pb-3 text-right whitespace-nowrap">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300">
              {loading ? (<tr>
                  <td colSpan={10} className="py-12 text-center">
                    <LoadingScreen fullScreen={false} size="sm" label="Loading payments..."/>
                  </td>
                </tr>) : filtered.length === 0 ? (<tr>
                  <td colSpan={10} className="py-12 text-center text-slate-400 text-xs font-normal">
                    {t("No payment transactions found.")}</td>
                </tr>) : (filtered.map((p: any) => {
            const st = String(p.status || '').toLowerCase();
            const isUnpaid = ['unpaid', 'pending', 'due'].includes(st);
            const isCompleted = ['successful', 'completed', 'paid'].includes(st);
            const gatewayDisplay = String(p.payment_gateway || '').toLowerCase() === 'manual_payment'
                ? 'Manual Payment'
                : (p.payment_gateway || p.payment_method || '—');
            const numAmount = Number(p.amount !== undefined ? p.amount : (Number(p.amount_in_cents || 0) / 100));
            const curr = String(p.currency || 'BDT').toUpperCase();
            const sym = getCurrencySymbol(curr);
            const formattedAmount = `${sym}${numAmount.toFixed(2)} ${curr}`;
            return (<tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-3 font-mono font-bold text-slate-400">#{p.id}</td>

                      <td className="py-3 font-mono font-medium text-slate-800 dark:text-slate-200">
                        {p.transaction_id || p.id}
                      </td>

                      <td className="py-3">
                        <div className="font-semibold text-slate-800 dark:text-slate-200">{p.creator_name || `Creator #${p.creator_id}`}</div>
                        <div className="text-[11px] text-slate-400 font-mono">{p.creator_email || `ID: ${p.creator_id}`}</div>
                      </td>

                      <td className="py-3">
                        <div className="font-medium text-slate-800 dark:text-slate-200">
                          {p.package_name || (p.package_id ? `Package #${p.package_id}` : 'General Payment')}
                        </div>
                        {p.billing_interval && (<span className="text-[10px] text-slate-400 uppercase font-semibold">{p.billing_interval}</span>)}
                      </td>

                      <td className="py-3 font-mono font-bold text-slate-900 dark:text-white">
                        {formattedAmount}
                      </td>

                      <td className="py-3">
                        <span className="font-mono text-xs">{gatewayDisplay}</span>
                        {p.payment_method && p.payment_method !== p.payment_gateway && (
                          <span className="block text-[10px] text-slate-400 font-mono">{p.payment_method}</span>
                        )}
                      </td>

                      <td className="py-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${isCompleted
                    ? 'bg-primary/10 text-primary border border-primary/25 dark:bg-primary/90 dark:border-primary dark:text-primary'
                    : isUnpaid
                        ? 'bg-secondary/10 text-secondary border border-secondary/25 dark:bg-secondary/90 dark:border-secondary dark:text-secondary'
                        : 'bg-secondary/10 text-secondary border border-secondary/25 dark:bg-secondary/90 dark:border-secondary dark:text-secondary'}`}>
                          {p.status}
                        </span>
                      </td>

                      <td className="py-3">
                        {p.developer_name || p.processed_by_developer_id ? (<div>
                            <span className="font-medium text-primary dark:text-primary">
                              {p.developer_name || `Developer #${p.processed_by_developer_id}`}
                            </span>
                            <span className="block text-[10px] text-slate-400 font-mono">
                              {t("Dev ID #")}{p.processed_by_developer_id}
                            </span>
                          </div>) : (<span className="text-slate-400 text-[11px]">{t("System Online")}</span>)}
                      </td>

                      <td className="py-3 text-slate-500 text-[11px] font-mono whitespace-nowrap">
                        {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                      </td>

                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {isUnpaid && (<button type="button" onClick={() => {
                        setConfirmPaidTarget(p);
                        setConfirmPaidMethod('manual_payment');
                        setConfirmPaidNotes(`Manual payment collected and verified by developer`);
                    }} className="px-2.5 py-1 rounded-lg bg-primary hover:bg-primary text-white text-xs font-bold transition cursor-pointer shadow-xs">
                              {t("Take Manual Pay")}</button>)}

                          <button type="button" onClick={() => {
                    setEditingPayment(p);
                    setEditStatus(p.status || 'UNPAID');
                    setEditNotes(p.manual_payment_notes || '');
                }} className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium transition cursor-pointer">
                            {t("Status")}</button>

                          <button type="button" onClick={() => setConfirmDeleteTarget(p)} className="px-2 py-1 rounded-lg border border-secondary/25 text-secondary hover:bg-secondary/10 dark:border-secondary dark:hover:bg-secondary/90 text-xs font-medium transition cursor-pointer">
                            {t("Delete")}</button>
                        </div>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>
      </div>

      {confirmPaidTarget && (<div className="bg-white dark:bg-slate-900 rounded border border-primary/30 p-5 w-full shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t("Confirm Manual Payment Settlement")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t("Taking manual payment for Payment #")}{confirmPaidTarget.id} {"("}{t("Creator #")}{confirmPaidTarget.creator_id}) will record your developer ID, set the gateway to <span className="font-mono font-semibold">{t("manual_payment")}</span>, and start or update their subscription.
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Manual Payment Method")}</label>
              <select value={confirmPaidMethod} onChange={(e: any) => setConfirmPaidMethod(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-primary">
                <option value="manual_payment">Manual Payment (General)</option>
                <option value="manual_cash">{t("Cash Payment")}</option>
                <option value="manual_bank_transfer">{t("Bank Wire / Transfer")}</option>
                <option value="manual_bkash_agent">{t("Direct bKash Agent / Merchant")}</option>
                <option value="manual_nagad_agent">{t("Direct Nagad Agent / Merchant")}</option>
                <option value="manual_cheque">{t("Bank Cheque / Draft")}</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Manual Payment Notes / Settlement Reference")}</label>
              <textarea rows={3} value={confirmPaidNotes} onChange={(e: any) => setConfirmPaidNotes(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl p-3 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setConfirmPaidTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 transition cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={updatingId === confirmPaidTarget.id} onClick={handleExecuteMarkAsPaid} className="px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white transition disabled:opacity-50 cursor-pointer shadow-md">
                {updatingId === confirmPaidTarget.id ? 'Activating...' : 'Confirm Paid & Activate'}
              </button>
            </div>
        </div>)}

      {confirmDeleteTarget && (<div className="bg-white dark:bg-slate-900 rounded border border-secondary/30 p-5 w-full shadow-xs space-y-4">
            <div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{t("Delete Payment Record")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {t("Are you sure you want to permanently delete Payment #")}{confirmDeleteTarget.id}{t("? This action cannot be undone.")}</p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setConfirmDeleteTarget(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 transition cursor-pointer">
                {t("Cancel")}</button>
              <button type="button" disabled={deletingId === confirmDeleteTarget.id} onClick={handleExecuteDelete} className="px-4 py-2 rounded-xl text-xs font-bold bg-secondary hover:bg-secondary/90 text-white transition disabled:opacity-50 cursor-pointer shadow-md">
                {deletingId === confirmDeleteTarget.id ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
        </div>)}

      {editingPayment && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-5 w-full shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t("Update Payment Status")}</h3>
                <p className="text-xs text-slate-500">{t("Invoice #")}{editingPayment.id} {"• "}{t("Creator #")}{editingPayment.creator_id}</p>
              </div>
              <button type="button" onClick={() => setEditingPayment(null)} className="px-2.5 py-1 text-xs text-slate-400 hover:text-slate-600 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer">
                {t("Close")}</button>
            </div>

            <form onSubmit={handleSaveModalStatus} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">{t("Status")}</label>
                <select value={editStatus} onChange={(e: any) => setEditStatus(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-primary">
                  <option value="UNPAID">UNPAID (Pending Customer Payment)</option>
                  <option value="PENDING">PENDING (Processing)</option>
                  <option value="COMPLETED">COMPLETED (Paid &amp; Activate Subscription)</option>
                  <option value="FAILED">{t("FAILED")}</option>
                  <option value="REFUNDED">{t("REFUNDED")}</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Manual Payment Notes")}</label>
                <input type="text" value={editNotes} onChange={(e: any) => setEditNotes(e.target.value)} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl px-3 py-2 text-xs text-slate-900 dark:text-white focus:outline-hidden focus:border-primary"/>
              </div>

              {editStatus === 'COMPLETED' && !editingPayment.subscription_id && (<div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-primary text-xs leading-relaxed">
                  {t("Notice: Setting status to COMPLETED will automatically generate and activate the creator's subscription.")}</div>)}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={() => setEditingPayment(null)} className="px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 transition cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={updatingId === editingPayment.id} className="px-4 py-2 rounded-xl text-xs font-bold bg-primary hover:bg-primary/90 text-white transition disabled:opacity-50 cursor-pointer shadow-md">
                  {updatingId === editingPayment.id ? 'Saving...' : 'Update Status'}
                </button>
              </div>
            </form>
        </div>)}
    </div>);
}
