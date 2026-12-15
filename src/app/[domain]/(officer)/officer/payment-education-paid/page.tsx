'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import TenantLoader from 'src/component/tenant/TenantLoader';
import {
  FiCheckCircle,
  FiSearch,
  FiPrinter,
  FiRefreshCw,
  FiCreditCard,
  FiChevronLeft,
  FiChevronRight,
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

export default function OfficerPaymentEducationPaidPage() {
  const { t: __t } = useTranslation('common');
  const params: any = useParams();
  const domain = params?.domain || '';

  const [payments, setPayments] = useState<any[]>([]);
  const [pagination, setPagination] = useState<any>({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [stats, setStats] = useState<any>({ total_collected: '0.00', paid_count: 0 });
  const [meta, setMeta] = useState<any>({
    academicConfig: DEFAULT_CFG,
    departments: [],
    classes: [],
    sessions: [],
    semesters: [],
    feeTypeRecords: [],
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [search, setSearch] = useState<string>('');
  const [selectedDepartment, setSelectedDepartment] = useState<string>('all');
  const [selectedSession, setSelectedSession] = useState<string>('all');
  const [selectedSemester, setSelectedSemester] = useState<string>('all');
  const [selectedClass, setSelectedClass] = useState<string>('all');
  const [selectedFeeType, setSelectedFeeType] = useState<string>('all');

  const cfg = meta.academicConfig || DEFAULT_CFG;
  const labels = cfg.labels || DEFAULT_CFG.labels;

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
      console.error(err);
    }
  };

  const loadPaidPayments = async (page: number = 1) => {
    setLoading(true);
    try {
      const qParams = new URLSearchParams({
        page: String(page),
        limit: '15',
        status: 'paid',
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
      console.error('Error loading paid payments:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMeta();
  }, [domain]);

  useEffect(() => {
    loadPaidPayments(1);
  }, [domain, selectedDepartment, selectedSession, selectedSemester, selectedClass, selectedFeeType]);

  const handleSearch = (e: any) => {
    e.preventDefault();
    loadPaidPayments(1);
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-2">
            <FiCheckCircle className="text-primary" /> {__t("Paid Education Fees")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {__t("Verified fee transactions settled through online gateways or office cash desks.")}</p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-primary/10 border border-primary/25 flex items-center gap-3">
          <div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary block">
              {__t("Realized Collections")}</span>
            <span className="text-base font-bold text-slate-900 dark:text-white font-mono">
              ৳{parseFloat(stats.total_collected || 0).toLocaleString()}
            </span>
          </div>
          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-lg bg-primary text-white font-mono">
            {stats.paid_count} {__t("Cleared")}</span>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 shadow-2xs space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 pb-3 border-b border-slate-100 dark:border-slate-800">
          <form onSubmit={handleSearch} className="relative flex-1 max-w-xs">
            <FiSearch className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white placeholder-slate-400 focus:outline-hidden focus:ring-1 focus:ring-primary"
              placeholder={__t("Search invoice, student, txn...")}
            />
          </form>

          <div className="flex flex-wrap items-center gap-2">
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
              onClick={() => loadPaidPayments(pagination.page)}
              className="p-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-600 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer transition-colors"
            >
              <FiRefreshCw className={`text-xs ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {loading ? (
          <TenantLoader fullScreen={false} />
        ) : payments.length === 0 ? (
          <div className="py-12 text-center border border-dashed border-slate-200 dark:border-slate-800 rounded-xl">
            <FiCheckCircle className="text-2xl text-slate-300 mx-auto mb-1.5" />
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">{__t("No settled fee payments found")}</p>
            <p className="text-[11px] text-slate-400 mt-0.5">
              {__t("Cleared payments and student portal online settlements will be logged here.")}</p>
          </div>
        ) : (
          <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-lg">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/60 text-[10px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                  <th className="py-2.5 px-3">{__t("Invoice # & Paid Date")}</th>
                  <th className="py-2.5 px-3">{__t("Student & Scope")}</th>
                  <th className="py-2.5 px-3">{__t("Fee Title & Cycle")}</th>
                  <th className="py-2.5 px-3">{__t("Payment Method")}</th>
                  <th className="py-2.5 px-3 font-mono">{__t("Transaction ID")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Settled Amount")}</th>
                  <th className="py-2.5 px-3 text-right">{__t("Receipt")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-xs">
                {payments.map((p: any) => {
                  const scopeLabel = [p.department_name, p.session_name, p.semester_name, p.class_name]
                    .filter(Boolean)
                    .join(' • ');
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.invoice_no}</span>
                        <span className="text-[10px] text-slate-400">
                          {p.paid_date ? new Date(p.paid_date).toLocaleDateString() : '—'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-white">
                        <span className="font-bold block">{p.student_name}</span>
                        <span className="text-[10px] text-primary">
                          {[scopeLabel, `Roll: ${p.roll_no || '—'}`].filter(Boolean).join(' • ')}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-xs font-semibold text-slate-800 dark:text-slate-200">
                        <span>{p.title}</span>
                        <span className="text-[10px] text-slate-400 font-normal block">
                          {p.month_name} {p.fee_type_name ? `• ${p.fee_type_name}` : ''}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold uppercase bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          <FiCreditCard className="text-xs" /> {p.payment_method || 'Online'}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-mono text-xs text-slate-600 dark:text-slate-400">
                        {p.transaction_id || '—'}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-primary font-bold text-right text-xs">
                        ৳{parseFloat(p.paid_amount || 0).toFixed(2)}
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button
                          onClick={() =>
                            printStudentFeeReceipt(
                              { ...p, type: 'Education Fee' },
                              { name: p.student_name, roll_no: p.roll_no, registration_no: p.registration_no }
                            )
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[11px] font-medium transition-colors cursor-pointer"
                        >
                          <FiPrinter className="text-xs" /> {__t("Voucher")}</button>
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
              {__t("Page")}{' '}{pagination.page} {__t("of")}{' '}{pagination.totalPages} ({pagination.total} {__t("records")}{")"}</span>
            <div className="flex items-center gap-1.5">
              <button
                disabled={pagination.page <= 1}
                onClick={() => loadPaidPayments(pagination.page - 1)}
                className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <FiChevronLeft />
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => loadPaidPayments(pagination.page + 1)}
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
