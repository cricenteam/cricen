'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import {
  FiClock,
  FiSearch,
  FiCreditCard,
  FiRefreshCw,
  FiAlertCircle,
  FiCheckCircle,
  FiX,
  FiChevronLeft,
  FiChevronRight,
} from 'react-icons/fi';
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

export default function PaymentEducationUnpaidPage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [payments, setPayments] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [stats, setStats] = useState<any>({ total_pending: '0.00', unpaid_count: 0 });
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
      const res = await fetch(`/api/${domain}/admin-panel/fees/education/meta`);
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
      console.error(err);
    }
  };

  const loadUnpaidPayments = async (page: number = 1) => {
    setLoading(true);
    try {
      const qParams = new URLSearchParams({
        page: String(page),
        limit: '15',
        status: 'unpaid',
        department_id: selectedDepartment,
        session_id: selectedSession,
        semester_id: selectedSemester,
        class_id: selectedClass,
        fee_type: selectedFeeType,
        search,
      });
      const res = await fetch(`/api/${domain}/admin-panel/fees/education/payments?${qParams.toString()}`);
      if (res.ok) {
        const json = await res.json();
        if (json.success) {
          setPayments(json.data || []);
          setPagination(json.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
          if (json.stats) setStats(json.stats);
        }
      }
    } catch (err) {
      console.error('Error loading unpaid payments:', err);
      showFeedback('error', 'Network error loading unpaid dues.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, [domain]);

  useEffect(() => {
    loadUnpaidPayments(1);
  }, [domain, selectedDepartment, selectedSession, selectedSemester, selectedClass, selectedFeeType]);

  const handleSearch = (e: any) => {
    e.preventDefault();
    loadUnpaidPayments(1);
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
      const res = await fetch(`/api/${domain}/admin-panel/fees/education/payments`, {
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
        loadUnpaidPayments(pagination.page);
      } else {
        showFeedback('error', resJson.error || 'Failed to record payment.');
      }
    } catch {
      showFeedback('error', 'Network error recording payment.');
    } finally {
      setCollecting(false);
    }
  };

  const today = new Date();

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

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-bold text-fg tracking-tight flex items-center gap-2">
            <FiClock className="text-secondary" /> {__t("Unpaid Education Fees & Dues")}</h1>
          <p className="text-xs text-fg-subtle">
            {__t("Pending and overdue student fee bills. Process on-campus counter collections or audit deadlines.")}</p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-secondary/10 border border-secondary/25 flex items-center gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-secondary block">
              {__t("Outstanding Balance")}</span>
            <span className="text-base font-bold text-fg font-mono">
              ৳{parseFloat(stats.total_pending || 0).toLocaleString()}
            </span>
          </div>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-secondary text-light font-mono">
            {stats.unpaid_count} {__t("Pending")}</span>
        </div>
      </div>

      {collectPanelOpen && selectedPayment && (
        <div className="bg-surface border border-primary/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-border">
            <div>
              <h3 className="text-sm font-bold text-fg">{__t("Record Student Payment")}</h3>
              <p className="text-xs text-fg-subtle">
                {__t("Invoice")}{' '}{selectedPayment.invoice_no} {__t("&bull")}{";"}{' '}{selectedPayment.student_name}
              </p>
            </div>
            <button onClick={() => setCollectPanelOpen(false)} className="p-1.5 rounded-lg text-fg-subtle hover:text-fg-muted cursor-pointer">
              <FiX className="text-base" />
            </button>
          </div>
          <form onSubmit={handleCollectSubmit} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-end">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                Collection Amount (৳) <span className="text-secondary">*</span>
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={collectData.paid_amount}
                onChange={(e) => setCollectData({ ...collectData, paid_amount: e.target.value })}
                className="w-full text-xs font-bold px-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
                required
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                {__t("Payment Method")}</label>
              <select
                value={collectData.payment_method}
                onChange={(e) => setCollectData({ ...collectData, payment_method: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"
              >
                <option value="cash">Cash Collection (Office Desk)</option>
                <option value="bank">{__t("Bank Deposit / Cheque")}</option>
                <option value="pos">{__t("POS / Card Terminal")}</option>
                <option value="bkash">bKash Manual / Agent</option>
                <option value="nagad">{__t("Nagad Manual / Agent")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                {__t("Transaction / Money Receipt #")}</label>
              <input
                type="text"
                value={collectData.transaction_id}
                onChange={(e) => setCollectData({ ...collectData, transaction_id: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg font-mono focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-fg-subtle mb-1">
                {__t("Collection Notes")}</label>
              <input
                type="text"
                value={collectData.notes}
                onChange={(e) => setCollectData({ ...collectData, notes: e.target.value })}
                className="w-full text-xs px-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg focus:outline-hidden focus:ring-1 focus:ring-primary"
              />
            </div>
            <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-end gap-2 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setCollectPanelOpen(false)}
                className="px-3.5 py-1.5 rounded-lg border border-border text-xs font-semibold text-fg-muted hover:bg-bg-subtle cursor-pointer"
              >
                {__t("Cancel")}</button>
              <button
                type="submit"
                disabled={collecting}
                className="px-4 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {collecting ? 'Processing...' : 'Confirm Collection'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-surface border border-border rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-border">
          <form onSubmit={handleSearch} className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-subtle text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary"
              placeholder={__t("Search invoice, student, roll...")}
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
            {cfg.use_department && (
              <select
                value={selectedDepartment}
                onChange={(e) => setSelectedDepartment(e.target.value)}
                className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer"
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
                className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer"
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
                className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer"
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
                className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer"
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
              className="text-xs px-2.5 py-1.5 rounded-lg border border-border bg-surface bg-surface-hover text-fg-muted text-fg cursor-pointer"
            >
              <option value="all">{__t("All Fee Types")}</option>
              {(meta.feeTypeRecords || []).map((t: any) => (
                <option key={t.id} value={t.code}>
                  {t.name}
                </option>
              ))}
            </select>

            <button
              onClick={() => loadUnpaidPayments(pagination.page)}
              className="p-1.5 rounded-lg border border-border text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer transition-colors"
            >
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-12 flex justify-center items-center">
            <div className="loader loader-md" />
          </div>
        ) : payments.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-border rounded-xl">
            <FiCheckCircle className="text-2xl text-primary mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-fg-muted">{__t("No unpaid fee dues found!")}</p>
            <p className="text-[11px] text-fg-subtle mt-0.5">{__t("All student fee invoices for this filter have been cleared.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-border rounded-lg">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="border-b border-border bg-bg-subtle bg-surface-hover text-[10px] font-bold text-fg-subtle uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Invoice # & Cycle")}</th>
                  <th className="py-2.5 px-3">{__t("Student & Scope")}</th>
                  <th className="py-2.5 px-3">{__t("Fee Title & Type")}</th>
                  <th className="py-2.5 px-3">{__t("Window / Last Day")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Fee & Fine")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Pending Due")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-xs">
                {payments.map((p: any) => {
                  const totalReq = parseFloat(p.amount) + parseFloat(p.fine_amount || 0);
                  const netDue = Math.max(0, totalReq - parseFloat(p.paid_amount || 0));
                  const effectiveDeadline = p.last_day || p.due_date;
                  const isOverdue = effectiveDeadline && new Date(effectiveDeadline) < today;
                  const scopeLabel = [p.department_name, p.session_name, p.semester_name, p.class_name]
                    .filter(Boolean)
                    .join(' • ');
                  return (
                    <tr key={p.id} className="hover:bg-bg-subtle hover:bg-surface-hover transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-fg">
                        <span className="font-bold block">{p.invoice_no}</span>
                        <span className="text-[10px] text-fg-subtle">{p.month_name}</span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-fg">
                        <span className="font-bold block">{p.student_name}</span>
                        <span className="text-[10px] text-primary">
                          {[scopeLabel, `Roll: ${p.roll_no || '—'}`].filter(Boolean).join(' • ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-fg">
                        <span>{p.title}</span>
                        <span className="text-[10px] text-fg-subtle font-normal block">
                          {p.fee_type_name || p.fee_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-mono">
                        {p.apply_from && (
                          <span className="text-[10px] text-fg-subtle block">
                            {__t("From")}{":"}{' '}{String(p.apply_from).slice(0, 10)}
                          </span>
                        )}
                        <span className={isOverdue ? 'text-secondary font-bold block' : 'text-fg-muted text-fg-subtle'}>
                          {effectiveDeadline ? new Date(effectiveDeadline).toLocaleDateString() : 'N/A'}
                        </span>
                        {isOverdue && (
                          <span className="text-[10px] font-bold text-secondary uppercase tracking-wider block">
                            {__t("Overdue")}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-fg text-right text-xs">
                        ৳{parseFloat(p.amount).toFixed(2)}
                        {parseFloat(p.fine_amount || 0) > 0 && (
                          <span className="text-[10px] text-secondary block font-normal">
                            +৳{parseFloat(p.fine_amount).toFixed(2)} {__t("fine")}</span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-bold text-secondary text-right text-xs">
                        ৳{netDue.toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() => openCollectPanel(p)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-primary hover:bg-primary-dark text-light transition-colors cursor-pointer"
                        >
                          <FiCreditCard className="text-xs" /> {__t("Collect Cash")}</button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination.totalPages > 1 && (
          <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
            <span className="text-fg-subtle font-medium">
              {__t("Page")}{' '}{pagination.page} {__t("of")}{' '}{pagination.totalPages} ({pagination.total} {__t("records")}{")"}</span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => loadUnpaidPayments(pagination.page - 1)}
                className="p-1.5 rounded-lg border border-border text-fg-muted hover:bg-bg-subtle cursor-pointer disabled:opacity-40"
              >
                <FiChevronLeft />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadUnpaidPayments(pagination.page + 1)}
                className="p-1.5 rounded-lg border border-border text-fg-muted hover:bg-bg-subtle cursor-pointer disabled:opacity-40"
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
