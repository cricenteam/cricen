'use client';
import { useState } from 'react';
import { generateToken } from 'src/lib/utils/random';
import useTranslation from 'next-translate/useTranslation';
import { PAYSTATION_CATALOG_CURRENCIES } from 'src/lib/paystation/currencies';
export default function PaymentForm({ onSuccess, onCancel }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        creator_id: '1',
        package_id: '1',
        billing_cycle: 'monthly',
        amount: '2900',
        currency: 'BDT',
        payment_method: 'manual_cash',
        transaction_id: '',
        manual_payment_notes: '',
        status: 'COMPLETED',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const transaction_id = formData.transaction_id || `MAN-${generateToken(10).toUpperCase()}`;
        try {
            const res = await fetch('/api/developer/payments', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'manual_payment',
                    data: {
                        creator_id: Number(formData.creator_id),
                        package_id: Number(formData.package_id),
                        billing_cycle: formData.billing_cycle,
                        amount: Number(formData.amount),
                        currency: formData.currency,
                        payment_method: formData.payment_method,
                        transaction_id,
                        manual_payment_notes: formData.manual_payment_notes || 'Manual developer billing settlement',
                        status: formData.status,
                        is_manual: true,
                    },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    creator_id: '1',
                    package_id: '1',
                    billing_cycle: 'monthly',
                    amount: '2900',
                    currency: 'BDT',
                    payment_method: 'manual_cash',
                    transaction_id: '',
                    manual_payment_notes: '',
                    status: 'COMPLETED',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to record manual payment');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error recording payment');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="w-full magic-card p-5 space-y-4 mb-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold text-fg tracking-tight">{t("Record Manual Platform Payment")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Collect manual cash, bank transfer, or direct MFS settlement and activate creator subscription.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Close")}</button>)}
      </div>

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-medium text-fg mb-1">{t("Creator Account ID")}</label>
            <input type="number" required value={formData.creator_id} onChange={(e: any) => setFormData({ ...formData, creator_id: e.target.value })} className="input-style font-mono tabular-nums text-xs"/>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">{t("Package Plan ID")}</label>
            <input type="number" required value={formData.package_id} onChange={(e: any) => setFormData({ ...formData, package_id: e.target.value })} className="input-style font-mono tabular-nums text-xs"/>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">{t("Billing Interval")}</label>
            <select value={formData.billing_cycle} onChange={(e: any) => setFormData({ ...formData, billing_cycle: e.target.value })} className="input-style text-xs">
              <option value="monthly">Monthly Plan (30 Days)</option>
              <option value="yearly">Yearly Plan (365 Days)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-medium text-fg mb-1">{t("Amount")}</label>
            <input type="number" step="0.01" required value={formData.amount} onChange={(e: any) => setFormData({ ...formData, amount: e.target.value })} className="input-style font-mono font-semibold tabular-nums text-xs"/>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">{t("Currency")}</label>
            <select value={formData.currency} onChange={(e: any) => setFormData({ ...formData, currency: e.target.value })} className="input-style text-xs">
              {PAYSTATION_CATALOG_CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.code} ({c.symbol} {c.name})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">{t("Manual Method")}</label>
            <select value={formData.payment_method} onChange={(e: any) => setFormData({ ...formData, payment_method: e.target.value })} className="input-style text-xs">
              <option value="manual_cash">{t("Cash Payment")}</option>
              <option value="manual_bank_transfer">{t("Bank Wire / Transfer")}</option>
              <option value="manual_bkash_agent">{t("Direct bKash Agent/Merchant")}</option>
              <option value="manual_nagad_agent">{t("Direct Nagad Agent/Merchant")}</option>
              <option value="manual_cheque">{t("Bank Cheque / Draft")}</option>
            </select>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">{t("Payment Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style font-medium text-xs">
              <option value="COMPLETED">{t("Paid & Activate Subscription")}</option>
              <option value="PENDING">Pending (Awaiting Deposit Verification)</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-medium text-fg mb-1">
              Transaction ID / Cheque Reference (Optional)
            </label>
            <input type="text" value={formData.transaction_id} onChange={(e: any) => setFormData({ ...formData, transaction_id: e.target.value })} className="input-style font-mono text-xs"/>
          </div>

          <div>
            <label className="block font-medium text-fg mb-1">
              {t("Developer Notes & Verification Details")}</label>
            <input type="text" value={formData.manual_payment_notes} onChange={(e: any) => setFormData({ ...formData, manual_payment_notes: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-4 py-2 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-5 py-2 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Recording Payment...' : 'Record Payment & Activate Subscription'}
          </button>
        </div>
      </form>
    </div>);
}
