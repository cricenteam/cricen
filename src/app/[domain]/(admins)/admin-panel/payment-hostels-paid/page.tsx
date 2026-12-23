'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function PaymentHostelsPaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [searchTerm, setSearchTerm] = useState('');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: 'paid' });
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/fees?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load paid hostel invoices.');
      const p = data.payload || data;
      setPayments(p.payments || []);
      setCurrency(data.currency || p.currency || 'BDT');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, searchTerm]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight">{t('Paid Hostel Fee Invoices')}</h1>
          <p className="text-xs text-fg-muted">{t('Settled hostel admission and recurring seat fee transactions.')}</p>
        </div>
        <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      <div className="magic-card p-3">
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t('Search paid invoice, student...')} className="input-style py-1.5 text-xs max-w-sm" />
      </div>

      {loading ? (
        <div className="py-12 flex justify-center"><TenantLoader /></div>
      ) : (
        <div className="magic-card overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead className="bg-surface-muted border-b border-border text-fg-muted text-[10px] uppercase">
              <tr>
                <th className="py-2.5 px-3">{t('Invoice')}</th>
                <th className="py-2.5 px-3">{t('Student / Hostel')}</th>
                <th className="py-2.5 px-3">{t('Paid Amount')}</th>
                <th className="py-2.5 px-3">{t('Channel')}</th>
                <th className="py-2.5 px-3">{t('Paid Date')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3 font-mono">{p.invoice_no}</td>
                  <td className="py-2.5 px-3">{p.student_name} &bull; <span className="text-fg-muted">{p.hostel_name}</span></td>
                  <td className="py-2.5 px-3 font-mono text-primary font-semibold">{currency} {Number(p.paid_amount || p.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-fg-muted">{p.payment_method || p.collection_channel || 'online'}</td>
                  <td className="py-2.5 px-3 font-mono text-fg-muted">{p.paid_date ? new Date(p.paid_date).toLocaleDateString() : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
