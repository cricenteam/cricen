'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiDollarSign, FiZap, FiRefreshCw, FiX } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFeesHostelsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currency, setCurrency] = useState('BDT');
  const [payments, setPayments] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [admissionFees, setAdmissionFees] = useState<any[]>([]);
  const [recurringFees, setRecurringFees] = useState<any[]>([]);
  const [triggerConfig, setTriggerConfig] = useState<any>({ trigger_mode: 'manual' });
  const [statusFilter, setStatusFilter] = useState('all');

  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');

  const loadData = useCallback(async (syncAuto = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (syncAuto) qs.set('sync_auto', '1');
      const res = await fetch(getApiEndpoint(`officer/hostels/fees?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load officer hostel fees.');
      const p = data.payload || data;
      setCurrency(data.currency || p.currency || 'BDT');
      setPayments(p.payments || []);
      setMetrics(p.metrics || {});
      setAdmissionFees(p.admissionFees || []);
      setRecurringFees(p.recurringFees || []);
      if (p.triggerConfig) setTriggerConfig(p.triggerConfig);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, statusFilter]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleGenerate = async (hostelFeeId?: number) => {
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'trigger_generate', hostel_fee_id: hostelFeeId || undefined }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Generation failed.');
      toast.success(json.message || 'Invoices generated.');
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('officer/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'collect', invoice_id: collectTarget.id, paid_amount: collectAmount, payment_method: 'cash' }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Collection failed.');
      toast.success(json.message);
      setCollectTarget(null);
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary" /> {t('Officer Hostel Fees & Billing')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Active Trigger Mode')}: <strong className="uppercase text-primary">{triggerConfig.trigger_mode || 'manual'}</strong> &bull;{' '}
            {t('Admission Rules')}: {admissionFees.length} &bull; {t('Recurring Rules')}: {recurringFees.length}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" disabled={submitting} onClick={() => handleGenerate()} className="magic-btn-primary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiZap className="w-3.5 h-3.5" /> {t('Generate Recurring Bills')}
          </button>
          <button type="button" onClick={() => loadData(true)} className="magic-btn-secondary text-xs py-1.5 px-2.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
        <div className="magic-card p-3">
          <div className="text-[11px] text-fg-muted">{t('Invoices')}</div>
          <div className="text-lg font-semibold font-mono">{metrics.total_invoices ?? payments.length}</div>
        </div>
        <div className="magic-card p-3">
          <div className="text-[11px] text-fg-muted">{t('Collected')}</div>
          <div className="text-lg font-semibold font-mono text-primary">{currency} {Number(metrics.total_collected || 0).toFixed(2)}</div>
        </div>
        <div className="magic-card p-3">
          <div className="text-[11px] text-fg-muted">{t('Outstanding Due')}</div>
          <div className="text-lg font-semibold font-mono text-secondary">{currency} {Number(metrics.total_due || 0).toFixed(2)}</div>
        </div>
      </div>

      {collectTarget && (
        <form onSubmit={handleCollect} className="magic-card border-primary-border p-4 flex flex-col sm:flex-row items-center gap-3">
          <span className="text-xs font-semibold">{collectTarget.invoice_no} ({collectTarget.student_name})</span>
          <input type="number" step="0.01" required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="input-style py-1.5 text-xs w-40" />
          <button type="submit" disabled={submitting} className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer">{t('Confirm Paid')}</button>
          <button type="button" onClick={() => setCollectTarget(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
        </form>
      )}

      <div className="magic-card p-3">
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="all">{t('All Statuses')}</option>
          <option value="unpaid">{t('Unpaid')}</option>
          <option value="paid">{t('Paid')}</option>
        </select>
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
                <th className="py-2.5 px-3">{t('Due')}</th>
                <th className="py-2.5 px-3">{t('Status')}</th>
                <th className="py-2.5 px-3 text-right">{t('Action')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {payments.map((p) => (
                <tr key={p.id} className="hover:bg-surface-hover">
                  <td className="py-2.5 px-3 font-mono">{p.invoice_no}</td>
                  <td className="py-2.5 px-3">{p.student_name} &bull; <span className="text-fg-muted">{p.hostel_name}</span></td>
                  <td className="py-2.5 px-3 text-fg-muted">{p.fee_category === 'admission_fee' ? t('Admission Fee') : p.billing_cycle || t('Recurring')}</td>
                  <td className="py-2.5 px-3 font-mono">{currency} {Number(p.net_due ?? p.amount ?? 0).toFixed(2)}</td>
                  <td className="py-2.5 px-3"><span className={`text-[10px] uppercase ${p.payment_status === 'paid' ? 'magic-pill-primary' : 'magic-pill-secondary'}`}>{p.payment_status}</span></td>
                  <td className="py-2.5 px-3 text-right">
                    {p.payment_status !== 'paid' && (
                      <button
                        type="button"
                        onClick={() => {
                          setCollectTarget(p);
                          setCollectAmount(String(Number(p.net_due ?? p.amount ?? 0).toFixed(2)));
                        }}
                        className="magic-btn-primary py-1 px-2.5 text-[11px] cursor-pointer"
                      >
                        {t('Collect')}
                      </button>
                    )}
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
