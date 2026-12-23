'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiDollarSign, FiZap, FiPlus, FiTrash2, FiRefreshCw, FiX } from 'react-icons/fi';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function FeesHostelsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [currency, setCurrency] = useState('BDT');
  const [hostels, setHostels] = useState<any[]>([]);
  const [admissionFees, setAdmissionFees] = useState<any[]>([]);
  const [recurringFees, setRecurringFees] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [metrics, setMetrics] = useState<any>({});
  const [triggerConfig, setTriggerConfig] = useState<any>({
    trigger_mode: 'manual',
    auto_notify_email: true,
    auto_notify_sms: true,
    default_due_day: 10,
  });

  const [hostelFilter, setHostelFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  const [admFormOpen, setAdmFormOpen] = useState(false);
  const [admForm, setAdmForm] = useState({
    hostel_id: '',
    room_type: 'all',
    title: 'Hostel Seat Admission Fee',
    amount: '0',
    description: '',
    is_active: true,
  });

  const [ruleFormOpen, setRuleFormOpen] = useState(false);
  const [editingRuleId, setEditingRuleId] = useState<number | null>(null);
  const [ruleForm, setRuleForm] = useState({
    hostel_id: '',
    room_type: 'all',
    title: 'Monthly Hostel Seat Fee',
    billing_cycle: 'monthly',
    amount: '0',
    due_day: 10,
    apply_mode: 'manual',
    apply_from: '',
    last_day: '',
    description: '',
    is_active: true,
  });

  const [collectTarget, setCollectTarget] = useState<any>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectMethod, setCollectMethod] = useState('cash');

  const loadData = useCallback(async (syncAuto = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (hostelFilter) qs.set('hostel_id', hostelFilter);
      if (statusFilter !== 'all') qs.set('status', statusFilter);
      if (syncAuto) qs.set('sync_auto', '1');
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/fees?${qs.toString()}`), { credentials: 'include' });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to load hostel fees.');
      const p = data.payload || data;
      setCurrency(data.currency || p.currency || 'BDT');
      setHostels(p.hostels || []);
      setAdmissionFees(p.admissionFees || []);
      setRecurringFees(p.recurringFees || []);
      setPayments(p.payments || []);
      setMetrics(p.metrics || {});
      if (p.triggerConfig) setTriggerConfig(p.triggerConfig);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, hostelFilter, statusFilter]);

  useEffect(() => {
    loadData(false);
  }, [loadData]);

  const handleToggleTriggerMode = async () => {
    const nextMode = triggerConfig.trigger_mode === 'auto' ? 'manual' : 'auto';
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'toggle_trigger_mode',
          trigger_mode: nextMode,
          auto_notify_email: triggerConfig.auto_notify_email !== false,
          auto_notify_sms: triggerConfig.auto_notify_sms !== false,
          default_due_day: triggerConfig.default_due_day || 10,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Toggle failed.');
      setTriggerConfig(json.triggerConfig);
      toast.success(json.message);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveAdmissionFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'save_admission_fee', ...admForm }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Save failed.');
      toast.success(json.message || 'Admission fee saved.');
      setAdmFormOpen(false);
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleSaveFeeRule = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ action: 'save_fee_rule', id: editingRuleId || undefined, ...ruleForm }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Save rule failed.');
      toast.success(json.message || 'Recurring fee saved.');
      setRuleFormOpen(false);
      setEditingRuleId(null);
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleRunBilling = async (hostelFeeId?: number) => {
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'trigger_generate',
          hostel_id: hostelFilter || undefined,
          hostel_fee_id: hostelFeeId || undefined,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Failed to generate hostel bills.');
      toast.success(json.message || 'Hostel bills generated.');
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleDeleteRule = async (kind: 'admission_fee' | 'fee_rule', id: number) => {
    if (!confirm('Delete this fee rule?')) return;
    try {
      const res = await fetch(getApiEndpoint(`admin-panel/hostels/fees?kind=${kind}&id=${id}`), {
        method: 'DELETE',
        credentials: 'include',
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Delete failed.');
      toast.success('Fee rule deleted.');
      await loadData(false);
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('admin-panel/hostels/fees'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          action: 'collect',
          invoice_id: collectTarget.id,
          paid_amount: collectAmount,
          payment_method: collectMethod,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) throw new Error(json.error || 'Collection failed.');
      toast.success(json.message || 'Collected.');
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h1 className="text-lg font-semibold text-fg tracking-tight flex items-center gap-2">
            <FiDollarSign className="text-primary" /> {t('Hostel Admission & Recurring Fees')}
          </h1>
          <p className="text-xs text-fg-muted">
            {t('Configure one-time hostel admission fees, monthly/quarterly/yearly seat fees, and auto/manual invoice triggers.')}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" disabled={submitting} onClick={handleToggleTriggerMode} className="magic-btn-secondary text-xs py-1.5 px-3 inline-flex items-center gap-1.5 cursor-pointer">
            <FiZap className="w-3.5 h-3.5 text-primary" /> {t('Trigger')}: {String(triggerConfig.trigger_mode || 'manual').toUpperCase()}
          </button>
          <button type="button" disabled={submitting} onClick={() => handleRunBilling()} className="magic-btn-primary text-xs py-1.5 px-3 cursor-pointer">
            {t('Generate Recurring Bills')}
          </button>
          <button type="button" onClick={() => loadData(true)} className="magic-btn-secondary text-xs py-1.5 px-2.5 cursor-pointer">
            <FiRefreshCw className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="magic-card p-3">
          <div className="text-[11px] text-fg-muted">{t('Total Invoices')}</div>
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
        <div className="magic-card p-3">
          <div className="text-[11px] text-fg-muted">{t('Active Rules')}</div>
          <div className="text-lg font-semibold font-mono">{admissionFees.length + recurringFees.length}</div>
        </div>
      </div>

      {/* Admission & Recurring Fee Rules */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="magic-card p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">{t('One-Time Admission Fees')}</h2>
            <button
              type="button"
              onClick={() => {
                setAdmForm({
                  hostel_id: hostels[0] ? String(hostels[0].id) : '',
                  room_type: 'all',
                  title: 'Hostel Seat Admission Fee',
                  amount: '0',
                  description: '',
                  is_active: true,
                });
                setAdmFormOpen((p) => !p);
              }}
              className="magic-btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1 cursor-pointer"
            >
              <FiPlus className="w-3 h-3" /> {t('Set Admission Fee')}
            </button>
          </div>
          {admFormOpen && (
            <form onSubmit={handleSaveAdmissionFee} className="bg-surface-muted border border-border rounded-md p-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <select required value={admForm.hostel_id} onChange={(e) => setAdmForm((p) => ({ ...p, hostel_id: e.target.value }))} className="input-style py-1.5 text-xs">
                  <option value="">{t('Hostel')}</option>
                  {hostels.map((h) => (<option key={h.id} value={h.id}>{h.name}</option>))}
                </select>
                <select value={admForm.room_type} onChange={(e) => setAdmForm((p) => ({ ...p, room_type: e.target.value }))} className="input-style py-1.5 text-xs">
                  {['all', 'standard', 'single', 'double', 'triple', 'quad', 'dormitory'].map((rt) => (<option key={rt} value={rt}>{rt}</option>))}
                </select>
                <input required value={admForm.title} onChange={(e) => setAdmForm((p) => ({ ...p, title: e.target.value }))} placeholder={t('Title')} className="input-style py-1.5 text-xs" />
                <input required type="number" min={0} step="0.01" value={admForm.amount} onChange={(e) => setAdmForm((p) => ({ ...p, amount: e.target.value }))} placeholder={t('Amount')} className="input-style py-1.5 text-xs" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setAdmFormOpen(false)} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">{t('Cancel')}</button>
                <button type="submit" disabled={submitting} className="magic-btn-primary py-1 px-3 text-xs cursor-pointer">{t('Save')}</button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {admissionFees.map((af) => (
              <div key={af.id} className="border border-border rounded p-2.5 flex items-center justify-between text-xs">
                <div>
                  <div className="font-semibold text-fg">{af.hostel_name} ({af.room_type})</div>
                  <div className="text-[11px] text-fg-muted">{af.title}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-primary">{currency} {Number(af.amount || 0).toFixed(2)}</span>
                  <button type="button" onClick={() => handleDeleteRule('admission_fee', af.id)} className="text-secondary cursor-pointer"><FiTrash2 /></button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="magic-card p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-fg">{t('Recurring Seat Fees')}</h2>
            <button
              type="button"
              onClick={() => {
                setEditingRuleId(null);
                setRuleForm({
                  hostel_id: hostels[0] ? String(hostels[0].id) : '',
                  room_type: 'all',
                  title: 'Monthly Hostel Seat Fee',
                  billing_cycle: 'monthly',
                  amount: '0',
                  due_day: 10,
                  apply_mode: 'manual',
                  apply_from: '',
                  last_day: '',
                  description: '',
                  is_active: true,
                });
                setRuleFormOpen((p) => !p);
              }}
              className="magic-btn-secondary text-xs py-1 px-2.5 inline-flex items-center gap-1 cursor-pointer"
            >
              <FiPlus className="w-3 h-3" /> {t('Add Recurring Rule')}
            </button>
          </div>
          {ruleFormOpen && (
            <form onSubmit={handleSaveFeeRule} className="bg-surface-muted border border-border rounded-md p-3 space-y-2.5 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <select required value={ruleForm.hostel_id} onChange={(e) => setRuleForm((p) => ({ ...p, hostel_id: e.target.value }))} className="input-style py-1.5 text-xs">
                  <option value="">{t('Hostel')}</option>
                  {hostels.map((h) => (<option key={h.id} value={h.id}>{h.name}</option>))}
                </select>
                <select value={ruleForm.billing_cycle} onChange={(e) => setRuleForm((p) => ({ ...p, billing_cycle: e.target.value }))} className="input-style py-1.5 text-xs">
                  <option value="monthly">{t('Monthly')}</option>
                  <option value="quarterly">{t('Quarterly')}</option>
                  <option value="yearly">{t('Yearly')}</option>
                </select>
                <select value={ruleForm.apply_mode} onChange={(e) => setRuleForm((p) => ({ ...p, apply_mode: e.target.value }))} className="input-style py-1.5 text-xs">
                  <option value="manual">{t('Manual')}</option>
                  <option value="auto">{t('Auto')}</option>
                </select>
                <input required value={ruleForm.title} onChange={(e) => setRuleForm((p) => ({ ...p, title: e.target.value }))} placeholder={t('Title')} className="input-style py-1.5 text-xs" />
                <input required type="number" min={0} step="0.01" value={ruleForm.amount} onChange={(e) => setRuleForm((p) => ({ ...p, amount: e.target.value }))} placeholder={t('Amount')} className="input-style py-1.5 text-xs" />
                <input type="number" min={1} max={31} value={ruleForm.due_day} onChange={(e) => setRuleForm((p) => ({ ...p, due_day: Number(e.target.value) }))} placeholder={t('Due Day')} className="input-style py-1.5 text-xs" />
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setRuleFormOpen(false)} className="magic-btn-secondary py-1 px-2.5 text-xs cursor-pointer">{t('Cancel')}</button>
                <button type="submit" disabled={submitting} className="magic-btn-primary py-1 px-3 text-xs cursor-pointer">{t('Save Rule')}</button>
              </div>
            </form>
          )}
          <div className="space-y-2">
            {recurringFees.map((rf) => (
              <div key={rf.id} className="border border-border rounded p-2.5 flex items-center justify-between text-xs gap-2">
                <div>
                  <div className="font-semibold text-fg">{rf.title}</div>
                  <div className="text-[11px] text-fg-muted">{rf.hostel_name} &bull; {rf.billing_cycle} &bull; {rf.apply_mode}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-semibold text-primary">{currency} {Number(rf.amount || 0).toFixed(2)}</span>
                  <button type="button" onClick={() => handleRunBilling(rf.id)} className="magic-btn-secondary py-0.5 px-2 text-[10px] cursor-pointer">{t('Bill')}</button>
                  <button type="button" onClick={() => handleDeleteRule('fee_rule', rf.id)} className="text-secondary cursor-pointer"><FiTrash2 /></button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Inline Counter Collection */}
      {collectTarget && (
        <form onSubmit={handleCollect} className="magic-card border-primary-border p-4 space-y-3">
          <div className="flex items-center justify-between border-b border-border pb-2">
            <h2 className="text-xs font-semibold text-fg">
              {t('Collect Counter Payment')}: {collectTarget.invoice_no} ({collectTarget.student_name})
            </h2>
            <button type="button" onClick={() => setCollectTarget(null)} className="text-fg-muted cursor-pointer"><FiX /></button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input type="number" step="0.01" min={0} required value={collectAmount} onChange={(e) => setCollectAmount(e.target.value)} className="input-style py-1.5 text-xs" />
            <select value={collectMethod} onChange={(e) => setCollectMethod(e.target.value)} className="input-style py-1.5 text-xs">
              <option value="cash">{t('Cash Counter')}</option>
              <option value="bank">{t('Bank Transfer')}</option>
              <option value="mfs">{t('Mobile Banking Counter')}</option>
            </select>
            <button type="submit" disabled={submitting} className="magic-btn-primary py-1.5 px-4 text-xs cursor-pointer">
              {submitting ? t('Recording...') : t('Confirm Payment')}
            </button>
          </div>
        </form>
      )}

      {/* Invoices Table */}
      <div className="magic-card p-3 flex flex-wrap gap-2.5">
        <select value={hostelFilter} onChange={(e) => setHostelFilter(e.target.value)} className="input-style py-1.5 text-xs w-auto">
          <option value="">{t('All Hostels')}</option>
          {hostels.map((h) => (<option key={h.id} value={h.id}>{h.name}</option>))}
        </select>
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
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-fg">{p.student_name}</div>
                    <div className="text-[11px] text-fg-muted">{p.hostel_name}</div>
                  </td>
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
