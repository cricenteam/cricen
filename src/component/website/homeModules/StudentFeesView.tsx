'use client';
import React, { useState, useEffect, useContext, useMemo } from 'react';
import { motion } from 'framer-motion';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const PublicMonthlyFeesPage = () => {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [academicConfig, setAcademicConfig] = useState<any>(null);
  const [enabledDimensions, setEnabledDimensions] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedType, setSelectedType] = useState<string>('all');

  useEffect(() => {
    const fetchPublicExpenses = async () => {
      try {
        const res = await fetch(getApiEndpoint('educational-expenses'));
        const data = await res.json();
        if (res.ok && data.success) {
          setExpenses(data.expenses || data.payload?.expenses || []);
          if (data.academicConfig) setAcademicConfig(data.academicConfig);
          if (Array.isArray(data.enabledDimensions)) setEnabledDimensions(data.enabledDimensions);
        }
      } catch (err: any) {
        console.error('Failed to retrieve educational expenses:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchPublicExpenses();
  }, [getApiEndpoint]);

  const dimLabels = {
    department: academicConfig?.labels?.department || 'Department',
    class: academicConfig?.labels?.class || 'Class',
    section: academicConfig?.labels?.section || 'Section',
    session: academicConfig?.labels?.session || 'Academic Year',
    semester: academicConfig?.labels?.semester || 'Semester',
  };

  const expenseTypes = useMemo(() => {
    const set = new Set<string>(['all']);
    expenses.forEach((e: any) => {
      if (e.expense_type) set.add(String(e.expense_type).toLowerCase());
    });
    return Array.from(set);
  }, [expenses]);

  const filteredExpenses = useMemo(() => {
    if (selectedType === 'all') return expenses;
    return expenses.filter((e: any) => String(e.expense_type || '').toLowerCase() === selectedType);
  }, [expenses, selectedType]);

  return (
    <div className="w-full min-h-screen bg-slate-50 dark:bg-slate-950 py-10 sm:py-16 px-4 sm:px-6 lg:px-8 transition-colors overflow-hidden">
      <div className="max-w-7xl mx-auto space-y-10 sm:space-y-12">
        <motion.div
          initial={{ opacity: 0, y: 15 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="flex flex-col items-start gap-2 border-b border-slate-200 dark:border-slate-800 pb-8"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold tracking-widest uppercase bg-primary/10 text-primary border border-primary/20">
            {t('Financial Transparency')}
          </div>
          <h1 className="font-serif font-normal text-3xl sm:text-4xl lg:text-5xl text-slate-900 dark:text-white tracking-tight">
            {t('Educational Expenses & Fee Schedule')}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-400 max-w-2xl font-light">
            {t('Official institutional breakdown of tuition, admission, laboratory, and academic fee structures.')}
          </p>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="bg-white/85 dark:bg-slate-900/85 backdrop-blur-xs border border-slate-200/80 dark:border-slate-800/80 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xs"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
            <h2 className="font-serif text-xl sm:text-2xl font-normal text-slate-900 dark:text-white">
              {t('Published Fee Breakdown')}
            </h2>

            {expenseTypes.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5">
                {expenseTypes.map((typeKey) => (
                  <button
                    key={typeKey}
                    type="button"
                    onClick={() => setSelectedType(typeKey)}
                    className={`px-3 py-1 rounded-full text-xs font-semibold capitalize cursor-pointer transition-colors ${
                      selectedType === typeKey
                        ? 'bg-primary text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                    }`}
                  >
                    {typeKey === 'all' ? t('All') : t(typeKey)}
                  </button>
                ))}
              </div>
            )}
          </div>

          {loading ? (
            <div className="py-16 flex justify-center items-center">
              <div className="loader loader-sm" />
            </div>
          ) : filteredExpenses.length === 0 ? (
            <div className="py-12 text-center text-sm text-slate-400 font-light">
              {t('No public educational expense schedules published currently.')}
            </div>
          ) : (
            <div className="w-full overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/80 dark:bg-slate-800/50 text-slate-500 dark:text-slate-400 text-xs uppercase font-semibold tracking-wider">
                    <th className="px-5 py-3.5">{t('Fee / Expense')}</th>
                    <th className="px-5 py-3.5">{t('Academic Scope')}</th>
                    <th className="px-5 py-3.5">{t('Amount')}</th>
                    <th className="px-5 py-3.5">{t('Cycle')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 font-normal text-slate-700 dark:text-slate-300">
                  {filteredExpenses.map((fee: any) => {
                    const tags = [
                      (enabledDimensions.includes('department') || academicConfig?.use_department) && fee.department_name
                        ? `${dimLabels.department}: ${fee.department_name}`
                        : fee.department_name || null,
                      (enabledDimensions.includes('class') || academicConfig?.use_class !== false) && fee.class_name
                        ? `${dimLabels.class}: ${fee.class_name}`
                        : fee.class_name || null,
                      fee.section_name ? `${dimLabels.section}: ${fee.section_name}` : null,
                      fee.session_name ? `${dimLabels.session}: ${fee.session_name}` : null,
                      fee.semester_name ? `${dimLabels.semester}: ${fee.semester_name}` : null,
                    ].filter(Boolean) as string[];

                    return (
                      <tr key={fee.id} className="hover:bg-slate-50/50 dark:hover:bg-slate-800/40 transition-colors">
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-900 dark:text-white">{fee.title}</span>
                            {fee.is_featured && (
                              <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded-full bg-secondary/10 text-secondary border border-secondary/20">
                                {t('Featured')}
                              </span>
                            )}
                          </div>
                          {fee.description && (
                            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-md">{fee.description}</p>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          {tags.length > 0 ? (
                            <div className="flex flex-wrap gap-1.5">
                              {tags.map((tag, i) => (
                                <span
                                  key={i}
                                  className="px-2.5 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs text-slate-700 dark:text-slate-300"
                                >
                                  {tag}
                                </span>
                              ))}
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">{t('All Programs')}</span>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top font-mono font-semibold text-slate-900 dark:text-white whitespace-nowrap">
                          {Number(fee.amount || 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}{' '}
                          <span className="text-xs text-primary">{fee.currency || 'BDT'}</span>
                        </td>
                        <td className="px-5 py-4 align-top whitespace-nowrap">
                          <span className="inline-flex items-center text-xs font-semibold px-2.5 py-0.5 rounded-full border bg-primary/10 text-primary border-primary/20 capitalize">
                            {t(String(fee.frequency || 'monthly').replace('_', ' '))}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </motion.div>
      </div>
    </div>
  );
};

export default PublicMonthlyFeesPage;
