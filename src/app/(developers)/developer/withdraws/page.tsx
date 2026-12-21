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
        fetch(`/api/developer/withdraws?${params.toString()}`),
        fetch('/api/developer/shareholders?currency=BDT'),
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

      const res = await fetch('/api/developer/withdraws', {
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
      const res = await fetch('/api/developer/withdraws', {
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
    <div className="w-full space-y-4 text-xs text-fg">
      {toastMessage && (
        <div className="p-3 rounded-lg bg-secondary-soft border border-secondary-border text-secondary font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BiCheckCircle className="text-sm" />
            <span>{toastMessage}</span>
          </div>
          <button type="button" onClick={() => setToastMessage('')} className="hover:underline cursor-pointer">
            {__t("Dismiss")}</button>
        </div>
      )}

      {errorMessage && (
        <div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary font-medium flex items-center justify-between">
          <div className="flex items-center gap-2">
            <BiInfoCircle className="text-sm" />
            <span>{errorMessage}</span>
          </div>
          <button type="button" onClick={() => setErrorMessage('')} className="hover:underline cursor-pointer">
            {__t("Dismiss")}</button>
        </div>
      )}

      <div className="magic-card flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-medium text-fg tracking-tight">
            {__t("Withdrawals & Payouts")}</h1>
          <p className="text-xs text-fg-muted mt-0.5 font-normal">
            {__t("Process platform balance withdrawals, shareholder dividends, bank transfers, and MFS disbursements.")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={fetchWithdraws}
            className="magic-btn-secondary px-3 py-1.5 text-xs font-normal cursor-pointer flex items-center gap-1.5"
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
            className="magic-btn-primary px-3.5 py-1.5 text-xs cursor-pointer flex items-center gap-1.5"
          >
            <BiPlus className="text-sm" />
            <span>{showRequestPanel ? 'Close Form' : 'Request Withdrawal'}</span>
          </button>
        </div>
      </div>

      <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto text-xs">
        <Link href="/developer/shareholders" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {__t("Shareholders")}</Link>
        <Link href="/developer/investments" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {__t("Investments")}</Link>
        <Link href="/developer/expenses" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {__t("Expenses")}</Link>
        <Link href="/developer/monthly-accounting" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {__t("Accounting")}</Link>
        <Link href="/developer/withdraws" className="px-3 py-1.5 rounded-md font-medium bg-primary text-light">
          {__t("Withdrawals")}</Link>
        <Link href="/developer/cashflow" className="px-3 py-1.5 rounded-md font-normal text-fg-muted hover:text-fg hover:bg-surface-hover transition-colors">
          {__t("Cashflow")}</Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="magic-card p-4 space-y-1">
          <span className="text-fg-muted font-normal text-xs block">{__t("BDT Available for Payout")}</span>
          <div className="text-lg font-medium text-fg tabular-nums">
            ৳{Number(bdtBal?.available_balance || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal tabular-nums">
            {__t("Disbursed: ৳")}{Number(bdtBal?.total_withdrawn || 0).toLocaleString()}
          </span>
        </div>

        <div className="magic-card p-4 space-y-1">
          <span className="text-fg-muted font-normal text-xs block">{__t("USD Available for Payout")}</span>
          <div className="text-lg font-medium text-fg tabular-nums">
            ${Number(usdBal?.available_balance || 0).toLocaleString()}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal tabular-nums">
            {__t("Disbursed: $")}{Number(usdBal?.total_withdrawn || 0).toLocaleString()}
          </span>
        </div>

        <div className="magic-card p-4 space-y-1">
          <span className="text-fg-muted font-normal text-xs block">{__t("Pending Approvals")}</span>
          <div className="text-lg font-medium text-primary tabular-nums">
            {withdraws.filter((w) => w.status === 'pending').length}
          </div>
          <span className="text-[11px] text-fg-subtle font-normal tabular-nums">{__t("Total Requests")}{":"}{' '}{withdraws.length}</span>
        </div>
      </div>

      {showRequestPanel && (
        <form onSubmit={handleCreateWithdraw} className="magic-card p-5 space-y-4">
          <div className="border-b border-border pb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-fg">{__t("Request Payout Withdrawal")}</h2>
            <button type="button" onClick={() => setShowRequestPanel(false)} className="text-xs text-fg-muted hover:text-fg cursor-pointer">
              {__t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Withdrawal Category")}</label>
              <select
                value={withdrawType}
                onChange={(e) => {
                  setWithdrawType(e.target.value);
                  setSelectedShareholderId('');
                }}
                className="input-style px-3 py-1.5 text-xs font-normal"
              >
                <option value="developer">{__t("Developer Payout")}</option>
                <option value="dividend">{__t("Shareholder Dividend")}</option>
              </select>
            </div>

            {withdrawType === 'dividend' && (
              <div className="space-y-1">
                <label className="text-xs font-normal text-fg-muted">{__t("Shareholder Beneficiary")}</label>
                <select
                  value={selectedShareholderId}
                  onChange={(e) => handleShareholderSelect(e.target.value)}
                  required
                  className="input-style px-3 py-1.5 text-xs font-normal"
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
              <label className="text-xs font-normal text-fg-muted">{__t("Amount")}</label>
              <input
                type="number"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Currency")}</label>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-normal"
              >
                <option value="BDT">BDT (৳)</option>
                <option value="USD">USD ($)</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Disbursement Method")}</label>
              <select
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-normal"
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
                  <label className="text-xs font-normal text-fg-muted">{__t("Bank Name")}</label>
                  <input
                    type="text"
                    required
                    value={bankName}
                    onChange={(e) => setBankName(e.target.value)}
                    className="input-style px-3 py-1.5 text-xs font-normal"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-fg-muted">{__t("Account Number")}</label>
                  <input
                    type="text"
                    required
                    value={accountNumber}
                    onChange={(e) => setAccountNumber(e.target.value)}
                    className="input-style px-3 py-1.5 text-xs font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-fg-muted">{__t("Account Holder Name")}</label>
                  <input
                    type="text"
                    value={accountHolder}
                    onChange={(e) => setAccountHolder(e.target.value)}
                    className="input-style px-3 py-1.5 text-xs font-normal"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-normal text-fg-muted">{__t("Branch & Routing")}</label>
                  <input
                    type="text"
                    value={branch}
                    onChange={(e) => setBranch(e.target.value)}
                    className="input-style px-3 py-1.5 text-xs font-normal"
                  />
                </div>
              </>
            ) : (
              <div className="space-y-1">
                <label className="text-xs font-normal text-fg-muted">{__t("MFS Phone Number")}</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="input-style px-3 py-1.5 text-xs font-mono"
                />
              </div>
            )}

            <div className="space-y-1 sm:col-span-2">
              <label className="text-xs font-normal text-fg-muted">{__t("Notes")}</label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-normal"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setShowRequestPanel(false)}
              className="magic-btn-secondary px-3 py-1.5 text-xs font-normal cursor-pointer"
            >
              {__t("Cancel")}</button>
            <button
              type="submit"
              disabled={submitting}
              className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Request'}
            </button>
          </div>
        </form>
      )}

      {statusTarget && (
        <form onSubmit={handleUpdateStatus} className="magic-card p-5 space-y-4">
          <div className="border-b border-border pb-3 flex items-center justify-between">
            <h2 className="text-sm font-medium text-fg tabular-nums">
              {__t("Update Withdrawal #")}{statusTarget.id}
            </h2>
            <button type="button" onClick={() => setStatusTarget(null)} className="text-xs text-fg-muted hover:text-fg cursor-pointer">
              {__t("Cancel")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Status")}</label>
              <select
                value={newStatus}
                onChange={(e) => setNewStatus(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-normal"
              >
                <option value="approved">{__t("Approved")}</option>
                <option value="processed">Processed (Disburse &amp; Deduct Balance)</option>
                <option value="rejected">{__t("Rejected")}</option>
              </select>
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Transaction Reference")}</label>
              <input
                type="text"
                value={transactionRef}
                onChange={(e) => setTransactionRef(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-mono"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-normal text-fg-muted">{__t("Approval Notes")}</label>
              <input
                type="text"
                value={statusNotes}
                onChange={(e) => setStatusNotes(e.target.value)}
                className="input-style px-3 py-1.5 text-xs font-normal"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-border">
            <button
              type="button"
              onClick={() => setStatusTarget(null)}
              className="magic-btn-secondary px-3 py-1.5 text-xs font-normal cursor-pointer"
            >
              {__t("Cancel")}</button>
            <button
              type="submit"
              disabled={updatingStatus}
              className="magic-btn-primary px-4 py-1.5 text-xs cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
            >
              {updatingStatus && <BiLoaderAlt className="animate-spin text-sm" />}
              <span>{__t("Save Status")}</span>
            </button>
          </div>
        </form>
      )}

      <div className="magic-card overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="w-full md:w-72">
            <label className="block text-[11px] font-medium text-fg-subtle uppercase tracking-wider mb-1">
              {__t("Search Withdrawals")}</label>
            <div className="relative">
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input-style pl-8 pr-7 py-1.5 text-xs font-normal"
              />
              <BiSearch className="absolute left-2.5 top-2 text-sm text-fg-subtle pointer-events-none" />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm('')}
                  className="absolute right-2 top-1.5 text-fg-subtle hover:text-fg cursor-pointer"
                >
                  <BiX className="text-sm" />
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-md border border-border p-0.5 bg-bg-subtle text-xs">
              {['ALL', 'pending', 'approved', 'processed', 'rejected'].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setStatusFilter(s)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition ${
                    statusFilter === s
                      ? 'bg-primary text-light font-medium'
                      : 'text-fg-muted hover:text-fg font-normal'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-border p-0.5 bg-bg-subtle text-xs">
              {['ALL', 'payout', 'dividend'].map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`px-2.5 py-1 rounded capitalize cursor-pointer transition ${
                    typeFilter === t
                      ? 'bg-primary text-light font-medium'
                      : 'text-fg-muted hover:text-fg font-normal'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <div className="inline-flex rounded-md border border-border p-0.5 bg-bg-subtle text-xs">
              {['ALL', 'BDT', 'USD'].map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrencyFilter(c)}
                  className={`px-2.5 py-1 rounded cursor-pointer transition ${
                    currencyFilter === c
                      ? 'bg-primary text-light font-medium'
                      : 'text-fg-muted hover:text-fg font-normal'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>

            <span className="text-fg-subtle font-normal tabular-nums">
              {__t("Showing")}{' '}{filteredWithdraws.length} {__t("records")}</span>
          </div>
        </div>

        {loading ? (
          <LoadingScreen fullScreen={false} label="Loading withdrawal records..." />
        ) : filteredWithdraws.length === 0 ? (
          <div className="py-10 text-center space-y-2 text-fg-subtle">
            <BiMoneyWithdraw className="text-2xl mx-auto text-fg-subtle" />
            <p className="font-medium text-fg">{__t("No Withdrawal Records")}</p>
            <p className="text-xs">{__t("Submit a withdrawal request to initiate disbursement from available balance.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-border bg-bg-subtle text-fg-subtle font-normal">
                  <th className="py-2.5 px-3">{__t("ID / Date")}</th>
                  <th className="py-2.5 px-3">{__t("Beneficiary / Type")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Amount")}</th>
                  <th className="py-2.5 px-3">{__t("Method")}</th>
                  <th className="py-2.5 px-3">{__t("Account Information")}</th>
                  <th className="py-2.5 px-3">{__t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border font-normal">
                {filteredWithdraws.map((w) => {
                  const sym = w.currency === 'BDT' ? '৳' : '$';
                  const details = typeof w.account_details === 'string' ? JSON.parse(w.account_details || '{}') : (w.account_details || {});
                  const isDividend = w.withdraw_type === 'dividend' || Boolean(w.shareholder_name);

                  return (
                    <tr key={w.id} className="hover:bg-surface-hover">
                      <td className="py-2.5 px-3">
                        <span className="font-mono font-medium text-fg block tabular-nums">#{w.id}</span>
                        <span className="text-[10px] text-fg-subtle tabular-nums">{new Date(w.created_at).toLocaleDateString()}</span>
                      </td>

                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 mb-0.5">
                          <span className={`magic-pill text-[9px] font-medium uppercase ${
                            isDividend
                              ? 'magic-pill-primary'
                              : ''
                          }`}>
                            {isDividend ? 'DIVIDEND' : 'PAYOUT'}
                          </span>
                          <span className="font-medium text-fg">
                            {w.shareholder_name || w.requester_name || `Dev #${w.requested_by_id}`}
                          </span>
                        </div>
                        <span className="text-[11px] text-fg-subtle">{w.shareholder_email || w.requester_email}</span>
                      </td>

                      <td className="py-2.5 px-3 text-right">
                        <span className="font-mono font-medium text-fg tabular-nums">
                          {sym}{Number(w.amount).toLocaleString()}
                        </span>
                        <span className="block text-[10px] text-fg-subtle uppercase">{w.currency}</span>
                      </td>

                      <td className="py-2.5 px-3">
                        <span className="magic-pill text-[10px] font-medium uppercase">
                          {w.method?.replace('_', ' ')}
                        </span>
                      </td>

                      <td className="py-2.5 px-3 text-[11px]">
                        {details.bank_name && (
                          <div className="font-medium text-fg flex items-center gap-1">
                            <BiBuildingHouse className="text-xs text-fg-subtle" />
                            <span>{details.bank_name}</span>
                          </div>
                        )}
                        {details.account_number && <div className="font-mono text-fg-muted">A/C: {details.account_number}</div>}
                        {details.phone && <div className="font-mono text-fg-muted">{__t("MFS")}{":"}{' '}{details.phone}</div>}
                        {w.transaction_reference && <div className="font-mono text-[10px] text-fg-subtle">{__t("Ref")}{":"}{' '}{w.transaction_reference}</div>}
                      </td>

                      <td className="py-2.5 px-3">
                        <span
                          className={`magic-pill text-[10px] font-medium uppercase ${
                            w.status === 'processed' || w.status === 'approved'
                              ? 'magic-pill-secondary'
                              : w.status === 'rejected'
                              ? 'magic-pill-primary'
                              : ''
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
                            className="magic-btn-primary px-2.5 py-1 text-[11px] cursor-pointer"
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
