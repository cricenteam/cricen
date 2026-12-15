'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import {
  FiDollarSign,
  FiSearch,
  FiClock,
  FiPrinter,
  FiCreditCard,
  FiAlertCircle,
  FiCheckCircle,
  FiRefreshCw,
  FiX,
  FiChevronLeft,
  FiChevronRight,
  FiCheck,
} from 'react-icons/fi';
import { printStudentFeeReceipt } from 'src/lib/receipts/student_fee';
import useTranslation from 'next-translate/useTranslation';

const DEFAULT_CFG = {
  use_department: false,
  use_session: true,
  use_semester: false,
  use_class: true,
  use_section: true,
  labels: {
    department: 'Department',
    session: 'Session',
    semester: 'Semester',
    class: 'Class',
    section: 'Section',
  },
};

export default function OfficerPaymentEducationListPage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [payments, setPayments] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [stats, setStats] = useState<any>({
    total_records: 0,
    total_billed: '0.00',
    total_collected: '0.00',
    total_pending: '0.00',
    paid_count: 0,
    unpaid_count: 0,
  });
  const [meta, setMeta] = useState<any>({
    academicConfig: DEFAULT_CFG,
    departments: [],
    classes: [],
    sessions: [],
    semesters: [],
    feeTypeRecords: [],
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [feedback, setFeedback] = useState<any>(null);
  const [search, setSearch] = useState<string>('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedSession, setSelectedSession] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedFeeType, setSelectedFeeType] = useState<string>('all');

  const [collectPanelOpen, setCollectPanelOpen] = useState<boolean>(false);
  const [selectedPayment, setSelectedPayment] = useState<any>(null);
  const [collectData, setCollectData] = useState<any>({
    paid_amount: '',
    payment_method: 'cash',
    transaction_id: '',
    notes: '',
  });
  const [collecting, setCollecting] = useState<boolean>(false);

  const cfg = meta.academicConfig || DEFAULT_CFG;
  const labels = cfg.labels || DEFAULT_CFG.labels;

  const showFeedback = (type: string, message: string) => {
    setFeedback({ type, message });
    setTimeout(() => setFeedback(null), 4000);
  };

  const loadMeta = async () => {
    try {
      const res = await fetch(`/api/${domain}/fees/education/meta`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setMeta({
            academicConfig: json.academicConfig || DEFAULT_CFG,
            departments: json.departments || [],
            classes: json.classes || [],
            sessions: json.sessions || [],
            semesters: json.semesters || [],
            feeTypeRecords: json.feeTypeRecords || [],
          });
        }
      }
    } catch (err) {
      console.error('Error loading meta:', err);
    }
  };

  const loadPayments = async (page: number = 1) => {
    setLoading(true);
    try {
      const qParams = new URLSearchParams({
        page: String(page),
        limit: '15',
        status: selectedStatus,
        department_id: selectedDepartment,
        session_id: selectedSession,
        semester_id: selectedSemester,
        class_id: selectedClass,
        fee_type: selectedFeeType,
        search,
      });
      const res = await fetch(`/api/${domain}/fees/education/payments?${qParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setPayments(json.data || []);
          setPagination(json.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
          if (json.stats) setStats(json.stats);
        }
      }
    } catch (err) {
      console.error('Error loading payments:', err);
      showFeedback('error', 'Network error loading payment records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, [domain]);

  useEffect(() => {
    loadPayments(1);
  }, [domain, selectedStatus, selectedDepartment, selectedSession, selectedSemester, selectedClass, selectedFeeType]);

  const handleSearchSubmit = (e: any) => {
    e.preventDefault();
    loadPayments(1);
  };

  const openCollectPanel = (payment: any) => {
    setSelectedPayment(payment);
    const netDue = parseFloat(payment.amount) + parseFloat(payment.fine_amount || 0) - parseFloat(payment.paid_amount || 0);
    setCollectData({
      paid_amount: netDue > 0 ? netDue.toFixed(2) : '0.00',
      payment_method: 'cash',
      transaction_id: `CASH-${Date.now().toString().slice(-6)}`,
      notes: '',
    });
    setCollectPanelOpen(true);
  };

  const handleCollectSubmit = async (e: any) => {
    e.preventDefault();
    if (!selectedPayment) return;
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
        showFeedback('success', resJson.message || 'Payment recorded successfully.');
        setCollectPanelOpen(false);
        loadPayments(pagination.page);
      } else {
        showFeedback('error', resJson.error || 'Failed to record payment.');
      }
    } catch {
      showFeedback('error', 'Network error recording payment.');
    } finally {
      setCollecting(false);
    }
  };

  const handleWaiveFee = async (payment: any) => {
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
      } else {
        showFeedback('error', resJson.error || 'Failed to waive fee.');
      }
    } catch {
      showFeedback('error', 'Network error waiving fee.');
    }
  };

  const getStatusBadge = (status: string) => {
    switch ((status || '').toLowerCase()) {
      case 'paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/25">
            <FiCheck className="text-xs" /> {__t("Paid")}</span>
        );
      case 'partially_paid':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary/15 text-secondary border border-secondary/30">
            {__t("Partial")}</span>
        );
      case 'waived':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
            {__t("Waived")}</span>
        );
      case 'unpaid':
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-secondary/10 text-secondary border border-secondary/25">
            <FiClock className="text-xs" /> {__t("Due")}</span>
        );
    }
  };

  return (
    <div className="w-full space-y-4">
      {feedback && (
        <div
          className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between text-xs font-semibold ${
            feedback.type === 'success'
              ? 'bg-primary/10 text-primary border-primary/30'
              : 'bg-secondary/10 text-secondary border-secondary/30'
          }`}
        >
          <div className="flex items-center gap-2">
            {feedback.type === 'success' ? <FiCheckCircle className="text-sm" /> : <FiAlertCircle className="text-sm" />}
            <span>{feedback.message}</span>
          </div>
          <button onClick={() => setFeedback(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            <FiX />
          </button>
        </div>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary" /> {__t("Education Fees & Dues Ledger")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Unified billing directory of student fee dues, counter collections, and payment vouchers.")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Total Invoiced")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-slate-900 dark:text-white font-mono">
              ৳{parseFloat(stats.total_billed || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-slate-500 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-full">
              {stats.total_records} {__t("Invoices")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Total Collected")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">
              ৳{parseFloat(stats.total_collected || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {stats.paid_count} {__t("Cleared")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Pending Dues")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-secondary font-mono">
              ৳{parseFloat(stats.total_pending || 0).toLocaleString()}
            </span>
            <span className="text-[11px] font-medium text-secondary bg-secondary/10 px-2 py-0.5 rounded-full">
              {stats.unpaid_count} {__t("Unpaid")}</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3.5 shadow-2xs">
          <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500">{__t("Collection Rate")}</p>
          <div className="flex items-baseline justify-between mt-1">
            <span className="text-xl font-bold text-primary font-mono">
              {parseFloat(stats.total_billed || 0) > 0
                ? `${((parseFloat(stats.total_collected || 0) / parseFloat(stats.total_billed || 1)) * 100).toFixed(1)}%`
                : '0.0%'}
            </span>
            <span className="text-[11px] font-medium text-primary bg-primary/10 px-2 py-0.5 rounded-full">
              {__t("Settled")}</span>
          </div>
        </div>
      </div>

      {collectPanelOpen && selectedPayment && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 shadow-2xs space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-100 dark:border-slate-800">
            <div>
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">{__t("Record Student Payment")}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {__t("Invoice")}{' '}{selectedPayment.invoice_no} {__t("&bull")}{";"}{' '}{selectedPayment.student_name}
              </p>
            </div>
            <button onClick={() => setCollectPanelOpen(false)} className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 cursor-pointer">
              <FiX className="text-base" />
            </button>
          </div>
          <form onSubmit={handleCollectSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                Collection Amount (৳) <span className="text-secondary">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={collectData.paid_amount}
                onChange={(e) => setCollectData({ ...collectData, paid_amount: e.target.value })}
                className="w-full text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                {__t("Payment Method")}</label>
              <select
                value={collectData.payment_method}
                onChange={(e) => setCollectData({ ...collectData, payment_method: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
              >
                <option value="cash">Cash Collection (Office Desk)</option>
                <option value="bank">{__t("Bank Deposit / Cheque")}</option>
                <option value="pos">{__t("POS / Card Terminal")}</option>
                <option value="bkash">bKash Manual / Agent</option>
                <option value="nagad">{__t("Nagad Manual / Agent")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                {__t("Transaction / Money Receipt #")}</label>
              <input
                type="text"
                value={collectData.transaction_id}
                onChange={(e) => setCollectData({ ...collectData, transaction_id: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500 mb-1">
                {__t("Collection Notes")}</label>
              <input
                type="text"
                value={collectData.notes}
                onChange={(e) => setCollectData({ ...collectData, notes: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setCollectPanelOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {__t("Cancel")}</button>
              <button
                type="submit"
                disabled={collecting}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold shadow-xs cursor-pointer disabled:opacity-50"
              >
                {collecting ? 'Processing...' : 'Confirm Collection'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
              placeholder={__t("Search invoice, student, roll...")}
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{__t("All Statuses")}</option>
              <option value="unpaid">{__t("Unpaid / Due")}</option>
              <option value="paid">{__t("Paid")}</option>
              <option value="waived">{__t("Waived")}</option>
            </select>

            {cfg.use_department && (
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.department || 'Dept'}s</option>
                {meta.departments.map((d: any) => (
                  <option key={d.id} value={d.id}>
                    {d.department_name || d.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_session && (
              <select
                value={selectedSession}
                onChange={(e) => setSelectedSession(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.session || 'Session'}s</option>
                {meta.sessions.map((s: any) => (
                  <option key={s.id} value={s.id}>
                    {s.session_name || s.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_semester && (
              <select
                value={selectedSemester}
                onChange={(e) => setSelectedSemester(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.semester || 'Semester'}s</option>
                {meta.semesters.map((sem: any) => (
                  <option key={sem.id} value={sem.id}>
                    {sem.semester_name || sem.name}
                  </option>
                ))}
              </select>
            )}

            {cfg.use_class && (
              <select
                value={selectedClass}
                onChange={(e) => setSelectedClass(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">{__t("All")}{' '}{labels.class || 'Class'}{__t("es")}</option>
                {meta.classes.map((cls: any) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.class_name || cls.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={selectedFeeType}
              onChange={(e) => setSelectedFeeType(e.target.value)}
              className="text-xs px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{__t("All Fee Types")}</option>
              {(meta.feeTypeRecords || []).map((t: any) => (
                <option key={t.id} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => loadPayments(pagination.page)}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
              title={__t("Refresh")}
            >
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} />
        ) : payments.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <FiDollarSign className="text-2xl text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{__t("No student fee entries found")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {__t("Use \"Apply / Dispatch Fees\" or automatic rules to generate billing invoices.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse min-w-[920px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Invoice # & Cycle")}</th>
                  <th className="py-2.5 px-3">{__t("Student Info")}</th>
                  <th className="py-2.5 px-3">{__t("Scope & Fee Title")}</th>
                  <th className="py-2.5 px-3">{__t("Window / Deadline")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Fee Amount")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Paid")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Net Due")}</th>
                  <th className="py-2.5 px-3 text-center">{__t("Status")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Actions")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {payments.map((p: any) => {
                  const totalReq = parseFloat(p.amount) + parseFloat(p.fine_amount || 0);
                  const netDue = Math.max(0, totalReq - parseFloat(p.paid_amount || 0));
                  const isPaid = p.payment_status === 'paid';
                  const scopeLabel = [
                    p.department_name,
                    p.session_name,
                    p.semester_name,
                    p.class_name,
                    p.section_name && `Sec: ${p.section_name}`,
                  ]
                    .filter(Boolean)
                    .join(' • ');
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.invoice_no}</span>
                        <span className="text-[10px] text-slate-400">{p.month_name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.student_name || 'Enrolled Student'}</span>
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 font-mono mt-0.5">
                          <span>{__t("Roll")}{":"}{' '}{p.roll_no || '—'}</span>
                          <span>•</span>
                          <span>{__t("Reg")}{":"}{' '}{p.registration_no || '—'}</span>
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="font-semibold text-slate-800 dark:text-slate-200 text-xs">{p.title}</span>
                          <span className="text-[10px] uppercase font-bold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                            {p.fee_type_name || p.fee_type}
                          </span>
                        </div>
                        <span className="text-[10px] text-primary font-medium block mt-0.5">{scopeLabel || 'General'}</span>
                      </td>
                      <td className="py-2.5 px-3 text-[10px] font-mono text-slate-500">
                        {p.apply_from && <div>{__t("From")}{":"}{' '}{String(p.apply_from).slice(0, 10)}</div>}
                        <div>
                          {__t("Last")}{":"}{' '}{p.last_day ? String(p.last_day).slice(0, 10) : p.due_date ? String(p.due_date).slice(0, 10) : '—'}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-800 dark:text-slate-200 text-right text-xs">
                        ৳{parseFloat(p.amount).toFixed(2)}
                        {parseFloat(p.fine_amount || 0) > 0 && (
                          <span className="text-[10px] text-secondary block font-normal">
                            +৳{parseFloat(p.fine_amount).toFixed(2)} {__t("fine")}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-primary font-semibold text-right text-xs">
                        ৳{parseFloat(p.paid_amount || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-right text-xs">
                        {netDue > 0 ? <span className="text-secondary">৳{netDue.toFixed(2)}</span> : <span className="text-slate-400">৳0.00</span>}
                      </td>
                      <td className="py-2.5 px-3 text-center">{getStatusBadge(p.payment_status)}</td>
                      <td className="py-2.5 px-3 text-right">
                        <div className="flex items-center justify-end gap-1">
                          {!isPaid && p.payment_status !== 'waived' && (
                            <button
                              onClick={() => openCollectPanel(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-primary hover:bg-primary-dark text-white transition-colors cursor-pointer"
                              title={__t("Collect Payment")}
                            >
                              <FiCreditCard className="text-xs" /> {__t("Collect")}</button>
                          )}
                          <button
                            onClick={() =>
                              printStudentFeeReceipt(
                                { ...p, type: 'Education Fee' },
                                { name: p.student_name, roll_no: p.roll_no, registration_no: p.registration_no }
                              )
                            }
                            className="p-1.5 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                            title={__t("Print Voucher Receipt")}
                          >
                            <FiPrinter className="text-xs" />
                          </button>
                          {!isPaid && p.payment_status !== 'waived' && (
                            <button
                              onClick={() => handleWaiveFee(p)}
                              className="p-1.5 rounded-lg text-slate-400 hover:text-secondary hover:bg-secondary/10 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                              title={__t("Waive Fee Invoice")}
                            >
                              <FiAlertCircle className="text-xs" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800 text-xs">
            <span className="text-slate-400 font-medium">
              {__t("Showing page")}{' '}{pagination.page} {__t("of")}{' '}{pagination.totalPages} ({pagination.total} {__t("records")}{")"}</span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => loadPayments(pagination.page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <FiChevronLeft />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadPayments(pagination.page + 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <FiChevronRight />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
