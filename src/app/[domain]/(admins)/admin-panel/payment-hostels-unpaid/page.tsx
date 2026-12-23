'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiRefreshCw, FiX } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function PaymentHostelsUnpaidPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [payments, setPayments] = useState<any[]>([]);
  const [currency, setCurrency] = useState('BDT');
  const [searchTerm, setSearchTerm] = useState('');
  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collecting, setCollecting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ status: 'unpaid' });
      if (searchTerm.trim()) qs.set('search', searchTerm.trim());
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/fees?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load unpaid hostel invoices.');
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

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setCollecting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'collect',
          invoice_id: collectTarget.id,
          paid_amount: collectAmount,
          payment_method: 'cash',
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Collection failed.');
      toast.success(json.message);
      setCollectTarget(null);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setCollecting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight">{t('Unpaid Hostel Fee Invoices')}</h1>
          <p className="text-xs text-fg-muted">{t('Pending admission fee invoices and unpaid monthly, quarterly, or yearly seat dues.')}</p>
        </div>
        <button type="button" onClick={loadData} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
          <FiRefreshCw className="w-3.5 h-3.5" /> {t('Refresh')}
        </button>
      </div>

      {collectTarget && (
        <form onSubmit={handleCollect} className="magic-card border-primary-border p-4 flex flex-col sm:flex-row items-center gap-3">
          <span className="text-xs font-semibold text-fg">{collectTarget.invoice_no} ({collectTarget.student_name})</span>
          <input type="number" step="0.01" required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="input-style py-1.5 text-xs w-40" />
          <button type="submit" disabled={collecting} className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer">{t('Confirm Paid')}</button>
          <button type="button" onClick={() => setCollectTarget(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
        </form>
      )}

      <div className="magic-card p-3">
        <input value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} placeholder={t('Search unpaid invoice, student...')} className="input-style py-1.5 text-xs max-w-sm" />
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
                <th className="py-2.5 px-3">{t('Category')}</th>
                <th className="py-2.5 px-3">{t('Net Due')}</th>
                <th className="py-2.5 px-3 text-right">{t('Collect')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3 font-mono">{p.invoice_no}</td>
                  <td className="py-2.5 px-3">{p.student_name} &bull; <span className="text-fg-muted">{p.hostel_name}</span></td>
                  <td className="py-2.5 px-3 text-fg-muted">{p.fee_category === 'admission_fee' ? t('Admission Fee') : p.billing_cycle || t('Recurring')}</td>
                  <td className="py-2.5 px-3 font-mono text-secondary font-semibold">{currency} {Number(p.net_due ?? p.amount ?? 0).toFixed(2)}</td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setCollectTarget(p);
                        setCollectAmount(String(Number(p.net_due ?? p.amount ?? 0).toFixed(2)));
                      }}
                      className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer"
                    >
                      {t('Collect Counter')}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
