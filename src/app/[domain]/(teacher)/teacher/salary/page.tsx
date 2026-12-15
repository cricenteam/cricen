'use client';
import React, { useEffect, useState } from 'react';
import { FiDollarSign, FiCheck, FiClock } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const SalaryHistoryPage = () => {
  const { t } = useTranslation('common');
    const [salaries, setSalaries] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    useEffect(() => {
        const fetchSalary = async () => {
            try {
                const res = await fetch('/api/teacher/salary');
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
    }, []);
    const paidSalaries = salaries.filter((s: any) => s.status === 'Paid');
    const totalEarned = paidSalaries.reduce((sum: any, s: any) => sum + parseFloat(s.basic) + parseFloat(s.allowance) - parseFloat(s.deductions), 0);
    const totalPending = salaries.filter((s: any) => s.status !== 'Paid').length;
    return (<div className="w-full space-y-5">
      <div className="pb-3 border-b border-slate-200">
        <h1 className="text-lg font-bold text-slate-800 flex items-center gap-2">
          <FiDollarSign className="text-primary"/> {t("Salary Ledger")}</h1>
        <p className="text-xs text-slate-500 mt-0.5">{t("Monthly basic pay, allowances, deductions, and payment status.")}</p>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-1">{t("Total Earned")}</span>
          <span className="text-xl font-bold text-emerald-600">৳{totalEarned.toFixed(2)}</span>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <span className="text-[10px] font-semibold text-slate-500 uppercase block mb-1">{t("Pending Credits")}</span>
          <span className={`text-xl font-bold ${totalPending > 0 ? 'text-amber-600' : 'text-slate-400'}`}>{totalPending}</span>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {loading ? (<div className="py-16 flex justify-center items-center">
            <div className="loader loader-md"/>
          </div>) : salaries.length === 0 ? (<div className="py-10 text-center text-xs text-slate-400">{t("No salary entries registered yet.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-semibold text-slate-500 uppercase">
                  <th className="px-4 py-2.5">{t("Billing Month")}</th>
                  <th className="px-4 py-2.5">{t("Status")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Basic Pay")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Allowances")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Deductions")}</th>
                  <th className="px-4 py-2.5 text-right">{t("Net Credited")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {salaries.map((salary: any) => {
                const net = parseFloat(salary.basic) + parseFloat(salary.allowance) - parseFloat(salary.deductions);
                return (<tr key={salary.id} className="hover:bg-slate-50/50">
                      <td className="px-4 py-2.5 font-semibold text-slate-800">{salary.month}</td>
                      <td className="px-4 py-2.5">
                        {salary.status === 'Paid' ? (<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-100"><FiCheck className="text-[9px]"/> {t("Paid")}</span>) : (<span className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-semibold bg-amber-50 text-amber-700 border border-amber-100"><FiClock className="text-[9px]"/> {t("Pending")}</span>)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-600 font-mono text-[11px]">৳{parseFloat(salary.basic).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-emerald-600 font-mono text-[11px]">+৳{parseFloat(salary.allowance).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right text-rose-600 font-mono text-[11px]">-৳{parseFloat(salary.deductions).toFixed(2)}</td>
                      <td className="px-4 py-2.5 text-right font-bold text-slate-800 font-mono text-[11px]">৳{net.toFixed(2)}</td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>
    </div>);
};
export default SalaryHistoryPage;
