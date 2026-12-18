'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFeesAdmissionsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [circulars, setCirculars] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({
    admission_id: '',
    fee_title: 'Application Form Fee',
    amount: '500',
    late_fee: '0',
    currency: 'BDT',
    status: 'active',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('admissions/fees'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load admission fees');
      setCirculars(data.circulars || []);
      setFees(data.fees || []);
      if (data.websiteCurrency) {
        setForm((prev) => ({ ...prev, currency: data.websiteCurrency }));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingId && !form.admission_id) {
      toast.error('Please select an admission circular.');
      return;
    }
    setSaving(true);
    try {
      const method = editingId ? 'PUT' : 'POST';
      const payload = editingId ? { id: editingId, ...form } : { action: 'create_fee', ...form };
      const res = await fetch(getApiEndpoint('admissions/fees'), {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Save failed');
      toast.success(data.message || 'Admission fee saved.');
      setEditingId(null);
      setForm((prev) => ({ ...prev, admission_id: '', fee_title: 'Application Form Fee', amount: '500', late_fee: '0', status: 'active' }));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      const res = await fetch(getApiEndpoint(`admissions/fees?id=${id}`), { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success('Admission fee rule deleted.');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("Fee Adjustments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Admission Fee Configuration")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Set admission application form fees, late charges, and status per admission circular.")}</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{editingId ? 'Edit Admission Fee Rule' : 'Add Admission Fee Rule'}</h2>
          {editingId && (
            <button type="button" onClick={() => setEditingId(null)} className="text-xs font-semibold text-secondary hover:underline cursor-pointer">
              {t("Cancel Edit")}</button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {!editingId && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Admission Circular")}{" *"}</label>
              <select value={form.admission_id} onChange={(e) => setForm({ ...form, admission_id: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required>
                <option value="">{t("Select Circular")}</option>
                {circulars.map((c) => (<option key={c.id} value={c.id}>{c.title}</option>))}
              </select>
            </div>
          )}
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Fee Title")}{" *"}</label>
            <input type="text" value={form.fee_title} onChange={(e) => setForm({ ...form, fee_title: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Amount")}{" *"}</label>
            <input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Late Fee")}</label>
            <input type="number" min="0" step="0.01" value={form.late_fee} onChange={(e) => setForm({ ...form, late_fee: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Currency")}</label>
            <input type="text" value={form.currency} onChange={(e) => setForm({ ...form, currency: e.target.value.toUpperCase() })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">{t("Status")}</label>
            <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="active">{t("Active")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
          </div>
        </div>

        <button type="submit" disabled={saving} className="px-4 py-2 min-w-[130px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
          {saving ? <div className="loader loader-sm loader-white" /> : editingId ? 'Update Fee' : 'Save Admission Fee'}
        </button>
      </form>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : fees.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t("No admission fee rules configured yet.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Circular")}</th>
                <th className="py-2 pr-3">{t("Fee Title")}</th>
                <th className="py-2 pr-3">{t("Amount")}</th>
                <th className="py-2 pr-3">{t("Late Fee")}</th>
                <th className="py-2 pr-3">{t("Collected")}</th>
                <th className="py-2 pr-3">{t("Status")}</th>
                <th className="py-2">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {fees.map((f) => (
                <tr key={f.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{f.circular_title}</td>
                  <td className="py-2.5 pr-3">{f.fee_title}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{f.currency} {Number(f.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3 font-mono">{f.currency} {Number(f.late_fee || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3">{f.paid_count || 0} paid ({f.currency} {Number(f.collected_amount || 0).toFixed(2)})</td>
                  <td className="py-2.5 pr-3">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${f.status === 'active' ? 'bg-primary/15 text-primary' : 'bg-slate-200 dark:bg-slate-800 text-slate-600 dark:text-slate-400'}`}>
                      {f.status}
                    </span>
                  </td>
                  <td className="py-2.5 flex gap-2">
                    <button type="button" onClick={() => { setEditingId(f.id); setForm({ admission_id: String(f.admission_id), fee_title: f.fee_title || 'Application Form Fee', amount: String(f.amount || 0), late_fee: String(f.late_fee || 0), currency: f.currency || 'BDT', status: f.status || 'active' }); }} className="text-primary font-semibold hover:underline cursor-pointer">
                      {t("Edit")}</button>
                    <button type="button" onClick={() => handleDelete(f.id)} className="text-secondary font-semibold hover:underline cursor-pointer">
                      {t("Delete")}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

