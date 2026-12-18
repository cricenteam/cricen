'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerFeesOthersPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [classes, setClasses] = useState<any[]>([]);
  const [sessions, setSessions] = useState<any[]>([]);
  const [fees, setFees] = useState<any[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [feeForm, setFeeForm] = useState({
    title: '',
    fee_category: 'general',
    class_id: '',
    session_id: '',
    amount: '0',
    late_fee: '0',
    currency: 'BDT',
    due_date: '',
    description: '',
  });
  const [invoiceForm, setInvoiceForm] = useState({
    other_fee_id: '',
    student_identifier: '',
    class_id: '',
    payer_name: '',
    payer_email: '',
    payer_phone: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('fees/others'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load other fees');
      setClasses(data.classes || []);
      setSessions(data.sessions || []);
      setFees(data.fees || []);
      if (data.websiteCurrency) {
        setFeeForm((prev) => ({ ...prev, currency: data.websiteCurrency }));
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

  const handleSaveFee = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('fees/others'), {
        method: editingId ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editingId ? { id: editingId, ...feeForm } : { action: 'create_fee', ...feeForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save fee');
      toast.success(data.message || 'Saved.');
      setEditingId(null);
      setFeeForm((prev) => ({ ...prev, title: '', amount: '0', late_fee: '0', description: '', due_date: '' }));
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleGenerateInvoices = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceForm.other_fee_id) {
      toast.error('Select a fee rule first.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('fees/others'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'generate_invoices', ...invoiceForm }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to generate invoices');
      toast.success(data.message || 'Invoices created.');
      setInvoiceForm({ other_fee_id: '', student_identifier: '', class_id: '', payer_name: '', payer_email: '', payer_phone: '' });
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteFee = async (id: number) => {
    try {
      const res = await fetch(getApiEndpoint(`fees/others?id=${id}&type=fee`), { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success('Other fee rule deleted.');
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{t("Finance")} {'•'} {t("Fee Adjustments")}</span>
        <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-0.5">{t("Other & Miscellaneous Fees")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Configure library fines, ID card reprints, certificates, events, and miscellaneous fees, then assign dues to classes or individuals.")}</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <form onSubmit={handleSaveFee} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{editingId ? 'Edit Other Fee' : 'Create Other Fee Rule'}</h2>
            {editingId && (
              <button type="button" onClick={() => setEditingId(null)} className="text-xs text-secondary font-semibold cursor-pointer">
                {t("Cancel")}</button>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" placeholder={t("Fee Title (e.g. Library Late Fine)")} value={feeForm.title} onChange={(e) => setFeeForm({ ...feeForm, title: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
            <select value={feeForm.fee_category} onChange={(e) => setFeeForm({ ...feeForm, fee_category: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="general">{t("General")}</option>
              <option value="library">{t("Library Fine")}</option>
              <option value="documents">{t("Document / Certificate / ID Card")}</option>
              <option value="transport">{t("Transport")}</option>
              <option value="events">{t("Events / Activities")}</option>
            </select>
            <input type="number" min="0" step="0.01" placeholder={t("Amount")} value={feeForm.amount} onChange={(e) => setFeeForm({ ...feeForm, amount: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required />
            <input type="number" min="0" step="0.01" placeholder={t("Late Fee")} value={feeForm.late_fee} onChange={(e) => setFeeForm({ ...feeForm, late_fee: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
            <select value={feeForm.class_id} onChange={(e) => setFeeForm({ ...feeForm, class_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="">{t("Any Class")}</option>
              {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
            <select value={feeForm.session_id} onChange={(e) => setFeeForm({ ...feeForm, session_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="">{t("Any Session")}</option>
              {sessions.map((s) => (<option key={s.id} value={s.id}>{s.name}</option>))}
            </select>
          </div>
          <button type="submit" disabled={saving} className="px-4 py-2 min-w-[130px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            {saving ? <div className="loader loader-sm loader-white" /> : editingId ? 'Update Rule' : 'Create Other Fee'}
          </button>
        </form>

        <form onSubmit={handleGenerateInvoices} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Assign / Issue Dues Invoices")}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <select value={invoiceForm.other_fee_id} onChange={(e) => setInvoiceForm({ ...invoiceForm, other_fee_id: e.target.value })} className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" required>
              <option value="">{t("Select Fee Rule")}</option>
              {fees.map((f) => (<option key={f.id} value={f.id}>{f.title} ({f.currency} {Number(f.amount || 0).toFixed(2)})</option>))}
            </select>
            <input type="text" placeholder={t("Student Reg / Roll / ID (optional)")} value={invoiceForm.student_identifier} onChange={(e) => setInvoiceForm({ ...invoiceForm, student_identifier: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
            <select value={invoiceForm.class_id} onChange={(e) => setInvoiceForm({ ...invoiceForm, class_id: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white">
              <option value="">{t("Or Batch Issue by Class")}</option>
              {classes.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
            </select>
            <input type="text" placeholder={t("External Payer Name (if not student)")} value={invoiceForm.payer_name} onChange={(e) => setInvoiceForm({ ...invoiceForm, payer_name: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
            <input type="text" placeholder={t("External Payer Phone")} value={invoiceForm.payer_phone} onChange={(e) => setInvoiceForm({ ...invoiceForm, payer_phone: e.target.value })} className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs text-slate-900 dark:text-white" />
          </div>
          <button type="submit" disabled={saving} className="px-4 py-2 min-w-[140px] flex items-center justify-center rounded-lg bg-secondary hover:bg-secondary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer">
            {saving ? <div className="loader loader-sm loader-white" /> : 'Issue Fee Invoice(s)'}
          </button>
        </form>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
        {loading ? (
          <div className="py-10 flex justify-center"><div className="loader loader-md" /></div>
        ) : fees.length === 0 ? (
          <p className="py-8 text-center text-xs text-slate-500">{t("No miscellaneous fee structures created yet.")}</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">{t("Title")}</th>
                <th className="py-2 pr-3">{t("Category")}</th>
                <th className="py-2 pr-3">{t("Amount")}</th>
                <th className="py-2 pr-3">{t("Invoices")}</th>
                <th className="py-2 pr-3">{t("Collected")}</th>
                <th className="py-2">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {fees.map((f) => (
                <tr key={f.id}>
                  <td className="py-2.5 pr-3 font-semibold text-slate-900 dark:text-white">{f.title}</td>
                  <td className="py-2.5 pr-3 capitalize">{f.fee_category}</td>
                  <td className="py-2.5 pr-3 font-mono font-semibold">{f.currency} {Number(f.amount || 0).toFixed(2)}</td>
                  <td className="py-2.5 pr-3">{f.invoice_count || 0}</td>
                  <td className="py-2.5 pr-3 font-mono">{f.currency} {Number(f.total_collected || 0).toFixed(2)}</td>
                  <td className="py-2.5 flex gap-2">
                    <button type="button" onClick={() => { setEditingId(f.id); setFeeForm({ title: f.title || '', fee_category: f.fee_category || 'general', class_id: f.class_id ? String(f.class_id) : '', session_id: f.session_id ? String(f.session_id) : '', amount: String(f.amount || 0), late_fee: String(f.late_fee || 0), currency: f.currency || 'BDT', due_date: f.due_date ? String(f.due_date).slice(0, 10) : '', description: f.description || '' }); }} className="text-primary font-semibold hover:underline cursor-pointer">
                      {t("Edit")}</button>
                    <button type="button" onClick={() => handleDeleteFee(f.id)} className="text-secondary font-semibold hover:underline cursor-pointer">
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

