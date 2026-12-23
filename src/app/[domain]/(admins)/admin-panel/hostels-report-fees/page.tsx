'use client';

import React, { useState, useEffect, useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiDollarSign } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function HostelsReportFeesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [metrics, setMetrics] = useState<any>({});
  const [payments, setPayments] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load fee report.');
      const p = data.payload || data;
      setMetrics(p.metrics || {});
      setPayments(p.payments || []);
      setCurrency(data.currency || p.currency || 'BDT');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary" /> {t('Hostel Fees Financial Summary')}
          </h1>
          <p className="text-xs text-fg-muted">{t('Total billed, collected, and outstanding admission and recurring hostel fees.')}</p>
        </div>
        <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {[
              { label: t('Total Invoices'), value: metrics.total_invoices ?? payments.length },
              { label: t('Total Billed'), value: `${currency} ${Number(metrics.total_billed || 0).toFixed(2)}` },
              { label: t('Total Collected'), value: `${currency} ${Number(metrics.total_collected || 0).toFixed(2)}`, tone: 'primary' },
              { label: t('Outstanding Due'), value: `${currency} ${Number(metrics.total_due || 0).toFixed(2)}`, tone: 'secondary' },
            ].map((k, i) => (
              <div key={i} className="magic-card p-3 space-y-1">
                <div className="text-[11px] text-fg-muted">{k.label}</div>
                <div className={`text-lg font-semibold font-mono ${k.tone === 'primary' ? 'text-primary' : k.tone === 'secondary' ? 'text-secondary' : 'text-fg'}`}>
                  {k.value}
                </div>
              </div>
            ))}
          </div>

          <div className="magic-card overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
                <tr>
                  <th className="py-2.5 px-3">{t('Invoice')}</th>
                  <th className="py-2.5 px-3">{t('Student / Hostel')}</th>
                  <th className="py-2.5 px-3">{t('Category')}</th>
                  <th className="py-2.5 px-3">{t('Billed / Paid')}</th>
                  <th className="py-2.5 px-3">{t('Status')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-surface-hover">
                    <td className="py-2.5 px-3 font-mono">{p.invoice_no}</td>
                    <td className="py-2.5 px-3">{p.student_name} &bull; <span className="text-fg-muted">{p.hostel_name}</span></td>
                    <td className="py-2.5 px-3 text-fg-muted">{p.fee_category === 'admission_fee' ? t('Admission Fee') : p.billing_cycle || t('Recurring')}</td>
                    <td className="py-2.5 px-3 font-mono">{currency} {Number(p.amount || 0).toFixed(2)} / {Number(p.paid_amount || 0).toFixed(2)}</td>
                    <td className="py-2.5 px-3"><span className="magic-pill text-[10px] uppercase">{p.payment_status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
