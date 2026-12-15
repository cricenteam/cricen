"use client";
import React, { useState, useEffect, useCallback } from "react";
import { useParams } from "next/navigation";
import useTranslation from 'next-translate/useTranslation';

export default function TenantTransactionsAndAccountsPage() {
  const { t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain;

  const [activeTab, setActiveTab] = useState("transactions");
  const [loading, setLoading] = useState(true);
  const [actionBanner, setActionBanner] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [txActionBusy, setTxActionBusy] = useState<number | null>(null);
  const [liveStatusInspect, setLiveStatusInspect] = useState<{ txId: number; payload: any } | null>(null);

  const [data, setData] = useState<any>({
    website: { currency: "BDT" },
    summary: {},
    merchantAccounts: [],
    transactions: [],
    platformFeeDeductions: [],
    merchantLedger: [],
  });

  const [purposeFilter, setPurposeFilter] = useState("all");
  const [gatewayFilter, setGatewayFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const [newAcc, setNewAcc] = useState<any>({
    gatewayCode: "surjopay",
    accountName: "",
    accountNumber: "",
    currency: "BDT",
    routingMode: "single_all",
    selectedPurposes: ["admission_fees", "education_fees"],
    payoutMethod: "bank",
    bankName: "",
    branchName: "",
    routingNumber: "",
    accountHolderName: "",
    paypalEmail: "",
    paddleVendorId: "",
    isDefault: true,
  });

  const fetchTransactionsData = useCallback(async () => {
    if (!domain) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        purpose: purposeFilter,
        gateway: gatewayFilter,
        status: statusFilter,
        search: searchQuery,
      });
      const res = await fetch(`/api/${domain}/staff/panel/transactions?${qs.toString()}`);
      const json = await res.json();
      if (res.ok) setData(json);
    } catch (err) {
      console.error("Failed to load transactions:", err);
    } finally {
      setLoading(false);
    }
  }, [domain, purposeFilter, gatewayFilter, statusFilter, searchQuery]);

  useEffect(() => {
    fetchTransactionsData();
  }, [fetchTransactionsData]);

  const handleCurrencyChange = async (newCurrency: string) => {
    const symbolMap: Record<string, string> = { BDT: "à§³", USD: "$", EUR: "â‚¬", GBP: "Â£", INR: "â‚¹" };
    const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "SET_WEBSITE_CURRENCY",
        currencyCode: newCurrency,
        symbol: symbolMap[newCurrency] || "$",
      }),
    });
    if (res.ok) fetchTransactionsData();
  };

  const handleCheckTransaction = async (txId: number) => {
    setTxActionBusy(txId);
    setActionBanner(null);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "check", txId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionBanner({ type: "error", text: json.error || "Live check failed." });
      } else {
        setLiveStatusInspect({ txId, payload: json.liveCheck || json.transaction });
        setActionBanner({
          type: "success",
          text: `Live gateway check complete for TX #${txId}: ${json.liveCheck?.status || json.transaction?.status}`,
        });
      }
    } catch (err: any) {
      setActionBanner({ type: "error", text: err.message });
    } finally {
      setTxActionBusy(null);
    }
  };

  const handleVerifyTransaction = async (txId: number) => {
    setTxActionBusy(txId);
    setActionBanner(null);
    try {
      const res = await fetch(`/api/${domain}/staff/panel/transactions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", txId }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setActionBanner({ type: "error", text: json.error || "Verification failed." });
      } else {
        setActionBanner({ type: "success", text: `Transaction #${txId} verified and settled.` });
        await fetchTransactionsData();
      }
    } catch (err: any) {
      setActionBanner({ type: "error", text: err.message });
    } finally {
      setTxActionBusy(null);
    }
  };

  const handleAddMerchantAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setActionBanner(null);
    const purposes = newAcc.routingMode === "single_all" ? ["all_fees"] : newAcc.selectedPurposes;
    const payoutDetails =
      newAcc.gatewayCode === "surjopay"
        ? {
            payout_method: newAcc.payoutMethod,
            account_holder_name: newAcc.accountHolderName,
            account_number: newAcc.accountNumber,
            bank_name: newAcc.bankName,
            branch_name: newAcc.branchName,
            routing_number: newAcc.routingNumber,
          }
        : newAcc.gatewayCode === "paypal"
          ? { paypal_email: newAcc.paypalEmail }
          : { paddle_vendor_id: newAcc.paddleVendorId };

    const res = await fetch(`/api/${domain}/staff/panel/configure/payments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "ADD_MERCHANT_ACCOUNT",
        gatewayCode: newAcc.gatewayCode,
        accountName: newAcc.accountName,
        accountNumber:
          newAcc.gatewayCode === "paypal"
            ? newAcc.paypalEmail
            : newAcc.gatewayCode === "paddle"
              ? newAcc.paddleVendorId
              : newAcc.accountNumber,
        currency: newAcc.currency,
        payoutDetails,
        purposes,
        isDefault: newAcc.isDefault,
      }),
    });
    if (res.ok) {
      setActionBanner({ type: "success", text: "Merchant Payout Account & Purpose Routing saved!" });
      fetchTransactionsData();
      setActiveTab("transactions");
    } else {
      const err = await res.json();
      setActionBanner({ type: "error", text: err.error || "Failed to save account" });
    }
  };

  const togglePurposeSelection = (purposeKey: string) => {
    setNewAcc((prev: any) => {
      const exists = prev.selectedPurposes.includes(purposeKey);
      return {
        ...prev,
        selectedPurposes: exists
          ? prev.selectedPurposes.filter((p: string) => p !== purposeKey)
          : [...prev.selectedPurposes, purposeKey],
      };
    });
  };

  const cur = data.website?.currency || "BDT";

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Payment Ledger & Transaction Audit")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t("Audit student & course fee collections, live gateway status checks, verifications, splits, and payout balances.")}</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="text-xs font-semibold text-slate-600 dark:text-slate-400">{t("Currency")}{":"}</label>
          <select
            value={cur}
            onChange={(e) => handleCurrencyChange(e.target.value)}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200"
          >
            <option value="BDT">BDT (à§³)</option>
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (â‚¬)</option>
            <option value="GBP">GBP (Â£)</option>
          </select>
        </div>
      </div>

      {actionBanner && (
        <div
          className={`rounded-lg border px-4 py-2.5 text-xs font-semibold ${
            actionBanner.type === "success"
              ? "border-primary/30 bg-primary/10 text-primary"
              : "border-secondary/30 bg-secondary/10 text-secondary-dark dark:text-secondary-light"
          }`}
        >
          {actionBanner.text}
        </div>
      )}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t("Gross Collected")}</p>
          <p className="mt-1 text-lg font-bold text-slate-900 dark:text-white font-mono">
            {cur} {Number(data.summary?.total_gross_collected || 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-primary">{data.summary?.successful_tx_count || 0} {t("completed")}</p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t("Gateway Fees")}</p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono">
            - {cur} {Number(data.summary?.total_gateway_fees || 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t("Transaction Splits")}</p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono">
            - {cur} {Number(data.summary?.total_tx_commissions || 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-slate-200 dark:border-slate-800">
          <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400">{t("Student Deductions")}</p>
          <p className="mt-1 text-lg font-bold text-secondary font-mono">
            - {cur} {Number(data.summary?.total_student_headcount_deductions || 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-xl bg-white dark:bg-slate-900 p-4 border border-primary/30">
          <p className="text-[11px] font-medium text-primary">{t("Net Credited")}</p>
          <p className="mt-1 text-lg font-bold text-primary font-mono">
            {cur} {Number(data.summary?.total_merchant_net || 0).toLocaleString()}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">{data.merchantAccounts.length} active account(s)</p>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { id: "transactions", label: "Transactions" },
          { id: "deductions", label: "Fee Deductions" },
          { id: "ledger", label: "Merchant Ledger" },
          { id: "accounts", label: "Payout Accounts" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer ${
              activeTab === tab.id
                ? "bg-primary text-white"
                : "bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-800"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === "transactions" && (
        <div className="rounded-xl bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
            <input
              type="text"
              placeholder={t("Search TX ID, ref, payer...")}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            />
            <select
              value={purposeFilter}
              onChange={(e) => setPurposeFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="all">{t("All Fee Purposes")}</option>
              <option value="admission_fees">{t("Admission Fees")}</option>
              <option value="education_fees">{t("Academic / Tuition Fees")}</option>
              <option value="exam_fees">{t("Examination Fees")}</option>
              <option value="residential_fees">{t("Hall / Hostel Fees")}</option>
              <option value="course_fees">{t("Course Enrollment Fees")}</option>
              <option value="other_fees">{t("Other Fees")}</option>
            </select>
            <select
              value={gatewayFilter}
              onChange={(e) => setGatewayFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="all">{t("All Gateways")}</option>
              <option value="paystation">{t("PayStation")}</option>
              <option value="bkash">{t("bKash")}</option>
              <option value="nagad">{t("Nagad")}</option>
              <option value="eps">{t("EPS")}</option>
              <option value="sslcommerz">{t("SSLCommerz")}</option>
              <option value="surjopay">{t("shurjoPay")}</option>
              <option value="sonali_gateway">{t("Sonali Bank")}</option>
              <option value="pubali_bank">{t("Pubali Bank")}</option>
              <option value="stripe">{t("Stripe")}</option>
              <option value="paypal">{t("PayPal")}</option>
              <option value="paddle">{t("Paddle")}</option>
              <option value="cash">{t("Counter Cash")}</option>
            </select>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-slate-100"
            >
              <option value="all">{t("All Statuses")}</option>
              <option value="completed">{t("Completed")}</option>
              <option value="pending">{t("Pending / Initiated")}</option>
              <option value="failed">{t("Failed")}</option>
              <option value="cancelled">{t("Cancelled")}</option>
            </select>
          </div>

          {liveStatusInspect && (
            <div className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-xs space-y-1">
              <div className="flex justify-between items-center font-bold text-primary">
                <span>{t("Live Gateway Check â€” Transaction #")}{liveStatusInspect.txId}</span>
                <button type="button" onClick={() => setLiveStatusInspect(null)} className="underline">
                  {t("Dismiss")}</button>
              </div>
              <pre className="bg-white dark:bg-slate-950 p-2 rounded border border-slate-200 dark:border-slate-800 overflow-x-auto">
                {JSON.stringify(liveStatusInspect.payload, null, 2)}
              </pre>
            </div>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="p-3">{t("Date & TxID")}</th>
                  <th className="p-3">{t("Payer & Invoice")}</th>
                  <th className="p-3">{t("Purpose & Account")}</th>
                  <th className="p-3">{t("Gateway")}</th>
                  <th className="p-3 text-right">{t("Gross")}</th>
                  <th className="p-3 text-right">{t("Net Credited")}</th>
                  <th className="p-3 text-center">{t("Status & Validation")}</th>
                  <th className="p-3 text-right">{t("Verify / Check")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400">
                      {t("Loading transaction records...")}</td>
                  </tr>
                ) : data.transactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="p-6 text-center text-slate-400">
                      {t("No transactions found matching your filters.")}</td>
                  </tr>
                ) : (
                  data.transactions.map((tx: any) => {
                    const isDone = tx.status === "completed" || tx.status === "successful";
                    const busy = txActionBusy === tx.id;
                    return (
                      <tr key={tx.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                        <td className="p-3">
                          <div className="font-mono font-semibold text-slate-800 dark:text-slate-200">{tx.transaction_id || `TX-${tx.id}`}</div>
                          {tx.gateway_reference && (
                            <div className="font-mono text-[10px] text-slate-500">{t("GW Ref")}{":"}{' '}{tx.gateway_reference}</div>
                          )}
                          <div className="text-[11px] text-slate-400">{new Date(tx.created_at).toLocaleString()}</div>
                        </td>
                        <td className="p-3">
                          <div className="font-medium text-slate-800 dark:text-slate-200">{tx.payer_name}</div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400">
                            {t("Ref")}{":"}{' '}{tx.invoice_ref} | {tx.payer_phone || tx.payer_email}
                          </div>
                        </td>
                        <td className="p-3">
                          <span className="inline-block rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                            {tx.purpose}
                          </span>
                          <div className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
                            {tx.collected_by_name
                              ? `Counter: ${tx.collected_by_name} (${tx.collected_by_type || 'staff'})`
                              : tx.merchant_account_name || 'Default Account'}
                          </div>
                        </td>
                        <td className="p-3 uppercase font-bold text-slate-700 dark:text-slate-300">{tx.gateway_code}</td>
                        <td className="p-3 text-right font-semibold font-mono">
                          {tx.currency} {Number(tx.gross_amount || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-right font-bold text-primary font-mono">
                          {tx.currency} {Number(tx.merchant_net_amount || tx.gross_amount || 0).toFixed(2)}
                        </td>
                        <td className="p-3 text-center space-y-1">
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              isDone
                                ? "bg-primary/15 text-primary"
                                : tx.status === "failed" || tx.status === "cancelled"
                                  ? "bg-secondary/15 text-secondary-dark dark:text-secondary-light"
                                  : "bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
                            }`}
                          >
                            {tx.status}
                          </span>
                          {tx.validation_status && (
                            <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400">{tx.validation_status}</div>
                          )}
                        </td>
                        <td className="p-3 text-right space-x-1.5 whitespace-nowrap">
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() => handleCheckTransaction(tx.id)}
                            className="px-2.5 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 disabled:opacity-50"
                          >
                            {t("Check")}</button>
                          {!isDone && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleVerifyTransaction(tx.id)}
                              className="px-2.5 py-1 rounded bg-primary hover:bg-primary-dark text-xs font-semibold text-white disabled:opacity-50"
                            >
                              {t("Verify")}</button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {activeTab === "deductions" && (
        <div className="rounded-xl bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">{t("Platform Fee Deductions Audit Log")}</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="p-3">{t("Date")}</th>
                <th className="p-3">{t("Deduction Type")}</th>
                <th className="p-3">{t("Merchant Account")}</th>
                <th className="p-3">{t("Student Count")}</th>
                <th className="p-3 text-right">{t("Total Deducted")}</th>
                <th className="p-3">{t("Notes")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.platformFeeDeductions.map((d: any) => (
                <tr key={d.id}>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{new Date(d.created_at).toLocaleString()}</td>
                  <td className="p-3 font-semibold text-slate-800 dark:text-slate-200">{d.deduction_type}</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">{d.account_name || "Master Balance"}</td>
                  <td className="p-3 text-slate-600 dark:text-slate-400">
                    {d.active_student_count > 0 ? `${d.active_student_count} Ã— ${d.fee_per_student} ${d.currency}` : "Transaction Split"}
                  </td>
                  <td className="p-3 text-right font-bold text-secondary font-mono">
                    -{d.currency} {Number(d.total_deducted_amount).toFixed(2)}
                  </td>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{d.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "ledger" && (
        <div className="rounded-xl bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 overflow-x-auto">
          <h2 className="mb-3 text-sm font-bold text-slate-900 dark:text-white">{t("Immutable Double-Entry Merchant Ledger")}</h2>
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 text-[11px] uppercase text-slate-500 dark:text-slate-400">
              <tr>
                <th className="p-3">{t("Timestamp")}</th>
                <th className="p-3">{t("Account")}</th>
                <th className="p-3">{t("Entry")}</th>
                <th className="p-3">{t("Category")}</th>
                <th className="p-3 text-right">{t("Amount")}</th>
                <th className="p-3 text-right">{t("Balance After")}</th>
                <th className="p-3">{t("Description")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {data.merchantLedger.map((row: any) => (
                <tr key={row.id}>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{new Date(row.created_at).toLocaleString()}</td>
                  <td className="p-3 font-medium text-slate-800 dark:text-slate-200">{row.account_name}</td>
                  <td className="p-3">
                    <span
                      className={`rounded px-2 py-0.5 text-[10px] font-bold uppercase ${
                        row.entry_type === "credit"
                          ? "bg-primary/15 text-primary"
                          : "bg-secondary/15 text-secondary-dark dark:text-secondary-light"
                      }`}
                    >
                      {row.entry_type}
                    </span>
                  </td>
                  <td className="p-3 font-mono text-slate-600 dark:text-slate-400">{row.category}</td>
                  <td className={`p-3 text-right font-bold font-mono ${row.entry_type === "credit" ? "text-primary" : "text-secondary"}`}>
                    {row.entry_type === "credit" ? "+" : "-"}
                    {row.currency} {Number(row.amount).toFixed(2)}
                  </td>
                  <td className="p-3 text-right font-mono font-bold text-slate-900 dark:text-white">
                    {row.currency} {Number(row.balance_after).toFixed(2)}
                  </td>
                  <td className="p-3 text-slate-500 dark:text-slate-400">{row.description}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === "accounts" && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
          <form onSubmit={handleAddMerchantAccount} className="rounded-xl bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 space-y-4">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Add Merchant / Bank Payout Account")}</h2>
            <div className="grid grid-cols-2 gap-3">
              <select
                value={newAcc.gatewayCode}
                onChange={(e) => setNewAcc({ ...newAcc, gatewayCode: e.target.value })}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-xs"
              >
                <option value="paystation">{t("PayStation")}</option>
                <option value="surjopay">{t("shurjoPay")}</option>
                <option value="paypal">{t("PayPal")}</option>
                <option value="paddle">{t("Paddle")}</option>
                <option value="bkash">{t("bKash")}</option>
                <option value="nagad">{t("Nagad")}</option>
                <option value="eps">{t("EPS")}</option>
                <option value="sonali_gateway">{t("Sonali Bank")}</option>
                <option value="pubali_bank">{t("Pubali Bank")}</option>
                <option value="sslcommerz">{t("SSLCommerz")}</option>
                <option value="stripe">{t("Stripe")}</option>
              </select>
              <select
                value={newAcc.currency}
                onChange={(e) => setNewAcc({ ...newAcc, currency: e.target.value })}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-xs"
              >
                <option value="BDT">BDT (à§³)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (â‚¬)</option>
              </select>
            </div>
            <input
              type="text"
              required
              placeholder={t("Account Label")}
              value={newAcc.accountName}
              onChange={(e) => setNewAcc({ ...newAcc, accountName: e.target.value })}
              className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-2 text-xs"
            />
            <div className="space-y-2">
              <div className="flex gap-4 text-xs">
                <label className="flex items-center gap-2">
                  <input type="radio" checked={newAcc.routingMode === "single_all"} onChange={() => setNewAcc({ ...newAcc, routingMode: "single_all" })} />
                  All Fees (all_fees)
                </label>
                <label className="flex items-center gap-2">
                  <input type="radio" checked={newAcc.routingMode === "separate"} onChange={() => setNewAcc({ ...newAcc, routingMode: "separate" })} />
                  {t("Specific Purposes")}</label>
              </div>
              {newAcc.routingMode === "separate" && (
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { code: "admission_fees", label: "Admission Fees" },
                    { code: "education_fees", label: "Academic / Tuition" },
                    { code: "exam_fees", label: "Exam Fees" },
                    { code: "residential_fees", label: "Hall / Hostel" },
                    { code: "course_fees", label: "Course Fees" },
                    { code: "other_fees", label: "Other Dues" },
                  ].map((p) => (
                    <label key={p.code} className="flex items-center gap-2 rounded border border-slate-200 dark:border-slate-700 p-2 text-xs">
                      <input type="checkbox" checked={newAcc.selectedPurposes.includes(p.code)} onChange={() => togglePurposeSelection(p.code)} />
                      {p.label}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <button type="submit" className="w-full rounded-lg bg-primary hover:bg-primary-dark py-2 text-xs font-semibold text-white cursor-pointer">
              {t("Save Merchant Account & Purpose Route")}</button>
          </form>

          <div className="rounded-xl bg-white dark:bg-slate-900 p-5 border border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Active Institution Payout Accounts")}</h2>
            {data.merchantAccounts.map((acc: any) => (
              <div key={acc.id} className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3.5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-xs text-slate-900 dark:text-white">{acc.account_name}</span>
                    <span className="rounded bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[10px] font-bold uppercase text-slate-700 dark:text-slate-300">{acc.gateway_code}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">
                    {t("Destination")}{":"}{' '}{acc.account_number || "N/A"} ({acc.currency})
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-400">{t("Available Balance")}</p>
                  <p className="text-sm font-bold text-primary font-mono">
                    {acc.currency} {Number(acc.available_balance || 0).toFixed(2)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

