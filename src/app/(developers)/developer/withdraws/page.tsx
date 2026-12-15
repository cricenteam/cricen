'use client';

import { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import {
  BiMoneyWithdraw,
  BiPlus,
  BiRefresh,
  BiCheckCircle,
  BiInfoCircle,
  BiLoaderAlt,
  BiX,
  BiBuildingHouse,
  BiSearch,
} from 'react-icons/bi';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';

export default function DeveloperWithdrawsPage() {
  const { t: __t } = useTranslation('common');
  const [withdraws, setWithdraws] = useState<any[]>([]);
  const [balances, setBalances] = useState<any[]>([]);
  const [shareholders, setShareholders] = useState<any[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [currencyFilter, setCurrencyFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [toastMessage, setToastMessage] = useState<string>('');
  const [errorMessage, setErrorMessage] = useState<string>('');

  const [showRequestPanel, setShowRequestPanel] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [withdrawType, setWithdrawType] = useState<string>('developer');
  const [selectedShareholderId, setSelectedShareholderId] = useState<string>('');
  const [amount, setAmount] = useState<string>('');
  const [currency, setCurrency] = useState<string>('BDT');
  const [method, setMethod] = useState<string>('bank_transfer');
  const [bankName, setBankName] = useState<string>('');
  const [accountNumber, setAccountNumber] = useState<string>('');
  const [accountHolder, setAccountHolder] = useState<string>('');
  const [branch, setBranch] = useState<string>('');
  const [routingNumber, setRoutingNumber] = useState<string>('');
  const [phone, setPhone] = useState<string>('');
  const [notes, setNotes] = useState<string>('');

  const [statusTarget, setStatusTarget] = useState<any>(null);
  const [newStatus, setNewStatus] = useState<string>('processed');
  const [transactionRef, setTransactionRef] = useState<string>('');
  const [statusNotes, setStatusNotes] = useState<string>('');
  const [updatingStatus, setUpdatingStatus] = useState<boolean>(false);

  const fetchWithdraws = async () => {
    try {
      setLoading(true);
      const params = new URLSearchParams();
      if (statusFilter !== 'ALL') params.set('status', statusFilter);
      if (currencyFilter !== 'ALL') params.set('currency', currencyFilter);

      const [resW, resS] = await Promise.all([
        fetch(`/api/marketing/developer/withdraws?${params.toString()}`),
        fetch('/api/marketing/developer/shareholders?currency=BDT'),
      ]);

      const dataW = await resW.json();
      const dataS = await resS.json();

      if (dataW.success) {
        setWithdraws(dataW.records || []);
        setBalances(dataW.balances || []);
      } else {
        setErrorMessage(dataW.error || 'Failed to fetch withdraw records');
      }

      if (dataS.success) {
        setShareholders(dataS.shareholders || []);
      }
    } catch {
      setErrorMessage('Network error loading withdrawals');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchWithdraws();
  }, [statusFilter, currencyFilter]);

  const handleShareholderSelect = (idStr: string) => {
    setSelectedShareholderId(idStr);
    const sh = shareholders.find((s) => String(s.id) === idStr);
    if (sh) {
      setMethod(sh.payout_method || 'bank_transfer');
      const details = typeof sh.account_details === 'string'
        ? (JSON.parse(sh.account_details || '{}') || {})
        : (sh.account_details || {});
      setBankName(details.bank_name || '');
      setAccountNumber(details.account_number || '');
      setAccountHolder(details.account_holder || sh.name || '');
      setBranch(details.branch || '');
      setRoutingNumber(details.routing_number || '');
      setPhone(details.phone || sh.phone || '');
      if (sh.eligible_dividend > 0) {
        setAmount(String(Math.floor(sh.eligible_dividend)));
      }
    }
  };

  const handleCreateWithdraw = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!amount || Number(amount) <= 0) {
      setErrorMessage('Please enter a valid amount.');
      return;
    }

    if (withdrawType === 'dividend' && !selectedShareholderId) {
      setErrorMessage('Please select a shareholder for dividend payout.');
      return;
    }

    setSubmitting(true);
    setErrorMessage('');

    try {
      const payload: any = {
        amount: Number(amount),
        currency,
        method,
        notes,
        withdraw_type: withdrawType,
        account_details: {
          bank_name: bankName,
          account_number: accountNumber,
          account_holder: accountHolder,
          branch,
          routing_number: routingNumber,
          phone,
        },
      };

      if (withdrawType === 'dividend') {
        payload.shareholder_id = Number(selectedShareholderId);
      }

      const res = await fetch('/api/marketing/developer/withdraws', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (data.success) {
        setToastMessage(`Withdrawal request for ${amount} ${currency} submitted successfully.`);
        setShowRequestPanel(false);
        setAmount('');
        setNotes('');
        setAccountNumber('');
        setSelectedShareholderId('');
        fetchWithdraws();
        setTimeout(() => setToastMessage(''), 5000);
      } else {
        setErrorMessage(data.error || 'Failed to submit withdrawal request.');
      }
    } catch {
      setErrorMessage('Network error submitting withdrawal.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdateStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!statusTarget) return;

    setUpdatingStatus(true);
    setErrorMessage('');

    try {
      const res = await fetch('/api/marketing/developer/withdraws', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: statusTarget.id,
          status: newStatus,
          transaction_reference: transactionRef,
          notes: statusNotes,
        }),
      });

      const data = await res.json();
      if (data.success) {
        setToastMessage(`Withdrawal #${statusTarget.id} updated to ${newStatus}.`);
        setStatusTarget(null);
        setTransactionRef('');
        setStatusNotes('');
        fetchWithdraws();
        setTimeout(() => setToastMessage(''), 5000);
      } else {
        setErrorMessage(data.error || 'Failed to update withdrawal status.');
      }
    } catch {
      setErrorMessage('Network error updating withdrawal.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const filteredWithdraws = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return withdraws.filter((w) => {
      if (typeFilter === 'dividend' && w.withdraw_type !== 'dividend') return false;
      if (typeFilter === 'payout' && w.withdraw_type === 'dividend') return false;
      if (!q) return true;

      const details = typeof w.account_details === 'string' ? JSON.parse(w.account_details || '{}') : (w.account_details || {});
      return (
        (w.requester_name || '').toLowerCase().includes(q) ||
        (w.requester_email || '').toLowerCase().includes(q) ||
        (w.shareholder_name || '').toLowerCase().includes(q) ||
        (w.shareholder_email || '').toLowerCase().includes(q) ||
        (details.bank_name || '').toLowerCase().includes(q) ||
        (details.account_number || '').toLowerCase().includes(q) ||
        (details.phone || '').toLowerCase().includes(q) ||
        (w.transaction_reference || '').toLowerCase().includes(q) ||
        String(w.id).includes(q) ||
        (w.notes || '').toLowerCase().includes(q) ||
        (w.method || '').toLowerCase().includes(q)
      );
    });
  }, [withdraws, searchTerm, typeFilter]);

  const bdtBal = balances.find((b) => b.currency === 'BDT');
  const usdBal = balances.find((b) => b.currency === 'USD');

  return (
    <div className="w-full space-y-4 text-xs text-slate-800 dark:text-slate-200">
      {toastMessage && (
        <div className="p-3 rounded bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80 font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BiCheckCircle className="text-sm" />
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage('')} className="hover:underline cursor-pointer">
            {__t("Dismiss")}</button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded bg-secondary/10 dark:bg-secondary/90 border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80 font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BiInfoCircle className="text-sm" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage('')} className="hover:underline cursor-pointer">
            {__t("Dismiss")}</button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-medium text-slate-900 dark:text-white tracking-tight">
            {__t("Withdrawals & Payouts")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-normal">
            {__t("Process platform balance withdrawals, shareholder dividends, bank transfers, and MFS disbursements.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchWithdraws}
            className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal cursor-pointer flex items-center gap-1.5"
          >
            <BiRefresh className="text-sm" />
            <span>{__t("Refresh")}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setStatusTarget(null);
              setWithdrawType('developer');
              setSelectedShareholderId('');
              setShowRequestPanel(!showRequestPanel);
            }}
            className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-medium cursor-pointer flex items-center gap-1.5"
          >
            <BiPlus className="text-sm" />
            <span>{showRequestPanel ? 'Close Form' : 'Request Withdrawal'}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-slate-200 dark:border-slate-800 pb-2 overflow-x-auto text-xs">
        <Link href="/developer/shareholders" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {__t("Shareholders")}</Link>
        <Link href="/developer/investments" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {__t("Investments")}</Link>
        <Link href="/developer/expenses" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {__t("Expenses")}</Link>
        <Link href="/developer/monthly-accounting" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {__t("Accounting")}</Link>
        <Link href="/developer/withdraws" className="px-3 py-1.5 rounded font-medium bg-slate-900 text-white dark:bg-white dark:text-slate-900">
          {__t("Withdrawals")}</Link>
        <Link href="/developer/cashflow" className="px-3 py-1.5 rounded font-normal text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:text-slate-400 dark:hover:text-white dark:hover:bg-slate-800 transition-colors">
          {__t("Cashflow")}</Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs space-y-1">
          <span className="text-slate-500 font-normal text-xs block">{__t("BDT Available for Payout")}</span>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            ৳{Number(bdtBal?.available_balance || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">
            {__t("Disbursed: ৳")}{Number(bdtBal?.total_withdrawn || 0).toLocaleString()}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs space-y-1">
          <span className="text-slate-500 font-normal text-xs block">{__t("USD Available for Payout")}</span>
          <div className="text-lg font-medium text-slate-900 dark:text-white">
            ${Number(usdBal?.available_balance || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">
            {__t("Disbursed: $")}{Number(usdBal?.total_withdrawn || 0).toLocaleString()}
          </span>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs space-y-1">
          <span className="text-slate-500 font-normal text-xs block">{__t("Pending Approvals")}</span>
          <div className="text-lg font-medium text-secondary dark:text-secondary">
            {withdraws.filter((w) => w.status === 'pending').length}
          </div>
          <span className="text-[11px] text-slate-400 font-normal">{__t("Total Requests")}{":"}{' '}{withdraws.length}</span>
        </div>
      </div>

      {showRequestPanel && (
        <form onSubmit={handleCreateWithdraw} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">{__t("Request Payout Withdrawal")}</h2>
            <button type="button" onClick={() => setShowRequestPanel(false)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
              {__t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Withdrawal Category")}</label>
              <select
                value={withdrawType}
                onChange={(e) => {
                  setWithdrawType(e.target.value);
                  setSelectedShareholderId('');
                }}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              >
                <option value="developer">{__t("Developer Payout")}</option>
                <option value="dividend">{__t("Shareholder Dividend")}</option>
              </select>
            </div>

            {withdrawType === 'dividend' && (
              <div className="space-y-1">
                <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Shareholder Beneficiary")}</label>
                <select
                  value={selectedShareholderId}
                  onChange={(e) => handleShareholderSelect(e.target.value)}
                  required
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
                >
                  <option value="">{"-- "}{__t("Choose Shareholder")}{" --"}</option>
                  {shareholders.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.share_percentage}{"% "}{__t("&middot; Eligible: ৳")}{Number(s.eligible_dividend || 0).toLocaleString()})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Amount")}</label>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono outline-hidden focus:border-slate-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Currency")}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              >
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Disbursement Method")}</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              >
                <option value="bank_transfer">{__t("Bank Transfer")}</option>
                <option value="bkash">{__t("bKash")}</option>
                <option value="nagad">{__t("Nagad")}</option>
                <option value="rocket">{__t("Rocket")}</option>
              </select>
            </div>

            {method === 'bank_transfer' ? (
              <>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Bank Name")}</label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Account Number")}</label>
                  <input
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono outline-hidden focus:border-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Account Holder Name")}</label>
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Branch & Routing")}</label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("MFS Phone Number")}</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono outline-hidden focus:border-slate-400"
                />
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Notes")}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowRequestPanel(false)}
              className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal cursor-pointer"
            >
              {__t("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-medium cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      )}

      {statusTarget && (
        <form onSubmit={handleUpdateStatus} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">
              {__t("Update Withdrawal #")}{statusTarget.id}
            </h2>
            <button type="button" onClick={() => setStatusTarget(null)} className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
              {__t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Status")}</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              >
                <option value="approved">{__t("Approved")}</option>
                <option value="processed">Processed (Disburse &amp; Deduct Balance)</option>
                <option value="rejected">{__t("Rejected")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Transaction Reference")}</label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-mono outline-hidden focus:border-slate-400"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-slate-700 dark:text-slate-300">{__t("Approval Notes")}</label>
              <input
                type="text"
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                className="w-full px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-normal outline-hidden focus:border-slate-400"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setStatusTarget(null)}
              className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal cursor-pointer"
            >
              {__t("Cancel")}</button>
            <button
              type="submit"
              disabled={updatingStatus}
              className="px-4 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-white dark:text-slate-900 dark:hover:bg-slate-100 text-xs font-medium cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {updatingStatus && <BiLoaderAlt className="animate-spin text-sm" />}
              <span>{__t("Save Status")}</span>
            </button>
          </div>
        </form>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded shadow-xs overflow-hidden">
        <div className="p-4 border-b border-slate-100 dark:border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="w-full md:w-72">
            <label className="block text-[11px] font-medium text-slate-500 uppercase tracking-wider mb-1">
              {__t("Search Withdrawals")}</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-8 pr-7 py-1.5 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs text-slate-900 dark:text-white font-normal outline-hidden focus:border-slate-400"
              />
              <BiSearch className="absolute left-2.5 top-2 text-sm text-slate-400 pointer-events-none" />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1.5 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <BiX className="text-sm" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-800/50 text-xs">
              {['ALL', 'pending', 'approved', 'processed', 'rejected'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition ${
                    statusFilter === s
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white font-normal'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-800/50 text-xs">
              {['ALL', 'payout', 'dividend'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition ${
                    typeFilter === t
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white font-normal'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded border border-slate-200 dark:border-slate-800 p-0.5 bg-slate-50 dark:bg-slate-800/50 text-xs">
              {['ALL', 'BDT', 'USD'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrencyFilter(c)}
                  className={`px-2.5 py-1 rounded cursor-pointer transition ${
                    currencyFilter === c
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900 font-medium'
                      : 'text-slate-500 hover:text-slate-900 dark:hover:text-white font-normal'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <span className="text-slate-400 font-normal">
              {__t("Showing")}{' '}{filteredWithdraws.length} {__t("records")}</span>
          </div>
        </div>

        {loading ? (
          <LoadingScreen fullScreen={false} label="Loading withdrawal records..." />
        ) : filteredWithdraws.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-slate-400">
            <BiMoneyWithdraw className="text-2xl mx-auto text-slate-400" />
            <p className="font-medium text-slate-600 dark:text-slate-300">{__t("No Withdrawal Records")}</p>
            <p className="text-xs">{__t("Submit a withdrawal request to initiate disbursement from available balance.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 font-normal">
                  <th className="py-2.5 px-3">{__t("ID / Date")}</th>
                  <th className="py-2.5 px-3">{__t("Beneficiary / Type")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                  <th className="py-2.5 px-3">{__t("Method")}</th>
                  <th className="py-2.5 px-3">{__t("Account Information")}</th>
                  <th className="py-2.5 px-3">{__t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal">
                {filteredWithdraws.map((w) => {
                  const sym = w.currency === 'BDT' ? '৳' : '$';
                  const details = typeof w.account_details === 'string' ? JSON.parse(w.account_details || '{}') : (w.account_details || {});
                  const isDividend = w.withdraw_type === 'dividend' || Boolean(w.shareholder_name);

                  return (
                    <tr key={w.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-medium text-slate-900 dark:text-white block">#{w.id}</span>
                        <span className="text-[10px] text-slate-400">{new Date(w.created_at).toLocaleDateString()}</span>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-medium uppercase ${
                            isDividend
                              ? 'bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 border border-secondary/25 dark:border-secondary'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                          }`}>
                            {isDividend ? 'DIVIDEND' : 'PAYOUT'}
                          </span>
                          <span className="font-medium text-slate-900 dark:text-white">
                            {w.shareholder_name || w.requester_name || `Dev #${w.requested_by_id}`}
                          </span>
                        </div>
                        <span className="text-[11px] text-slate-400">{w.shareholder_email || w.requester_email}</span>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        <span className="font-mono font-medium text-slate-900 dark:text-white">
                          {sym}{Number(w.amount).toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-slate-400 uppercase">{w.currency}</span>
                      </td>

                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {w.method?.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-[11px]">
                        {details.bank_name && (
                          <div className="font-medium text-slate-800 dark:text-slate-200 flex items-center gap-1">
                            <BiBuildingHouse className="text-xs text-slate-400" />
                            <span>{details.bank_name}</span>
                          </div>
                        )}
                        {details.account_number && <div className="font-mono text-slate-500">A/C: {details.account_number}</div>}
                        {details.phone && <div className="font-mono text-slate-500">{__t("MFS")}{":"}{' '}{details.phone}</div>}
                        {w.transaction_reference && <div className="font-mono text-[10px] text-slate-400">{__t("Ref")}{":"}{' '}{w.transaction_reference}</div>}
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase ${
                            w.status === 'processed'
                              ? 'bg-primary/10 text-primary dark:bg-primary/90 dark:text-primary'
                              : w.status === 'approved'
                              ? 'bg-primary/10 text-primary dark:bg-primary/90 dark:text-primary'
                              : w.status === 'rejected'
                              ? 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary'
                              : 'bg-secondary/10 text-secondary dark:bg-secondary/90 dark:text-secondary'
                          }`}
                        >
                          {w.status}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        {w.status !== 'processed' && w.status !== 'rejected' && (
                          <button
                            type="button"
                            onClick={() => {
                              setShowRequestPanel(false);
                              setStatusTarget(w);
                              setNewStatus(w.status === 'pending' ? 'approved' : 'processed');
                              if (typeof window !== 'undefined') window.scrollTo({ top: 0, behavior: 'smooth' });
                            }}
                            className="px-2.5 py-1 rounded bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-medium text-[11px] hover:opacity-90 cursor-pointer"
                          >
                            {__t("Update")}</button>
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
    </div>
  );
}
