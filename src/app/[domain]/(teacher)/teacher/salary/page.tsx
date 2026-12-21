'use client';
import React, { useEffect, useState } from 'react';
import { FiDollarSign, FiCheck, FiClock } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const SalaryHistoryPage = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const [salaries, setSalaries] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchSalary = async () => {
            try {
                const res = await fetch(getApiEndpoint('teacher/salary'));
                if (res.ok) {
                    const data = await res.json();
                    setSalaries(data.paylod.salaries || []);
                }
            }
            catch (err: any) {
                console.error('Failed to load salary ledger:', err);
            }
            finally {
                setLoading(false);
            }
        };
        fetchSalary();
    }, [getApiEndpoint]);
    const paidSalaries = salaries.filter((s: any) => s.status === 'Paid');
    const totalEarned = paidSalaries.reduce((sum: any, s: any) => sum + parseFloat(s.basic) + parseFloat(s.allowance) - parseFloat(s.deductions), 0);
    const totalPending = salaries.filter((s: any) => s.status !== 'Paid').length;
    return (<div className="w-full space-y-5">
      <div className="pb-3 border-b border-border">
        <h1 className="text-lg font-semibold tracking-tight text-fg flex items-center gap-2">
          <FiDollarSign className="text-primary"/> {t("Salary Ledger")}</h1>
        <p className="text-xs text-fg-muted mt-0.5">{t("Monthly basic pay, allowances, deductions, and payment status.")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="magic-card p-4">
          <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block mb-1">{t("Total Earned")}</span>
          <span className="text-xl font-semibold text-secondary tabular-nums">৳{totalEarned.toFixed(2)}</span>
        </div>
        <div className="magic-card p-4">
          <span className="text-[10px] font-semibold text-fg-subtle uppercase tracking-wider block mb-1">{t("Pending Credits")}</span>
          <span className={`text-xl font-semibold tabular-nums ${totalPending > 0 ? 'text-primary' : 'text-fg-subtle'}`}>{totalPending}</span>
        </div>
      </div>

      <div className="magic-card overflow-hidden">
        {loading ? (<div className="py-16 flex justify-center items-center">
            <div className="loader loader-md"/>
          </div>) : salaries.length === 0 ? (<div className="py-10 text-center text-xs text-fg-muted">{t("No salary entries registered yet.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-surface-muted border-b border-border text-[10px] font-semibold text-fg-subtle uppercase tracking-wider">
                  <th className="px-4 py-2.5">{t("Billing Month")}</th>
                  <th className="px-4 py-2.5">{t("Status")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Basic Pay")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Allowances")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Deductions")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Net Credited")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {salaries.map((salary: any) => {
                const net = parseFloat(salary.basic) + parseFloat(salary.allowance) - parseFloat(salary.deductions);
                return (<tr key={salary.id} className="hover:bg-surface-hover transition-colors">
                      <td className="px-4 py-2.5 font-semibold text-fg">{salary.month}</td>
                      <td className="px-4 py-2.5">
                        {salary.status === 'Paid' ? (<span className="magic-pill-secondary text-[10px]"><FiCheck className="text-[9px]"/> {t("Paid")}</span>) : (<span className="magic-pill-primary text-[10px]"><FiClock className="text-[9px]"/> {t("Pending")}</span>)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-fg-muted font-mono text-[11px] tabular-nums">৳{parseFloat(salary.basic).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-secondary font-mono text-[11px] tabular-nums">+৳{parseFloat(salary.allowance).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-primary font-mono text-[11px] tabular-nums">-৳{parseFloat(salary.deductions).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right font-semibold text-fg font-mono text-[11px] tabular-nums">৳{net.toFixed(2)}</td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
};
export default SalaryHistoryPage;
