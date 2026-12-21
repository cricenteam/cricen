'use client';

import React, { useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiDollarSign, FiPercent, FiSave, FiTrash2 } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import Loader from 'src/component/common/Loader';

export default function AdminTransactionFeePage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const endpoint = useMemo(() => getApiEndpoint('admin-panel/transaction-fee'), [getApiEndpoint]);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [currency, setCurrency] = useState('BDT');
  const [feeType, setFeeType] = useState<'fixed' | 'percentage'>('fixed');
  const [amount, setAmount] = useState('0');
  const [isActive, setIsActive] = useState(false);
  const [recordId, setRecordId] = useState<number | null>(null);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const loadConfig = useCallback(async () => {
    if (!endpoint) return;
    try {
      setLoading(true);
      const res = await fetch(endpoint);
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to load transaction fee configuration.');
        return;
      }
      setCurrency(String(data.currency || 'BDT'));
      const cfg = data.transaction_fee || {};
      setRecordId(cfg.id ? Number(cfg.id) : null);
      setFeeType(cfg.fee_type === 'percentage' ? 'percentage' : 'fixed');
      setAmount(String(cfg.amount ?? 0));
      setIsActive(Boolean(cfg.is_active));
      setUpdatedAt(cfg.updated_at || null);
    } catch {
      toast.error('Network error loading transaction fee.');
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    loadConfig();
  }, [loadConfig]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const numeric = Number(amount);
    if (!Number.isFinite(numeric) || numeric < 0) {
      toast.error('Amount must be 0 or greater.');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fee_type: feeType,
          amount: numeric,
          is_active: isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to save transaction fee.');
        return;
      }
      toast.success('Transaction fee updated.');
      setConfirmReset(false);
      await loadConfig();
    } catch {
      toast.error('Error saving transaction fee.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemove = async () => {
    setSaving(true);
    try {
      const res = await fetch(endpoint, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || !data?.success) {
        toast.error(data?.error || 'Failed to remove rule.');
        return;
      }
      toast.success('Transaction fee rule removed.');
      setConfirmReset(false);
      await loadConfig();
    } catch {
      toast.error('Error removing transaction fee.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex justify-center">
        <Loader size="sm" />
      </div>
    );
  }

  const sampleBase = 1000;
  const parsedVal = Number(amount) || 0;
  const sampleFee = isActive ? (feeType === 'percentage' ? (sampleBase * parsedVal) / 100 : parsedVal) : 0;

  return (
    <div className="max-w-3xl space-y-4 text-xs text-fg">
      <div className="magic-card p-5 space-y-4">
        <div className="border-b border-border pb-3">
          <h2 className="text-sm font-semibold text-fg">{t('Online Checkout Transaction Fee Rule')}</h2>
          <p className="text-[11px] text-fg-muted mt-0.5">
            {t('When enabled, this fee is applied server-side when initiating online gateway payments for students, applicants, and learners without exposing extra line items on payer portals.')}
          </p>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <div className="flex items-center justify-between p-3 rounded-md border border-border bg-surface-muted/40">
            <div>
              <p className="font-semibold text-fg">{t('Enable Transaction Fee')}</p>
              <p className="text-[11px] text-fg-muted">{t('Applies to gateway checkouts (excluding manual Cash Counter settlements).')}</p>
            </div>
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="h-4 w-4 cursor-pointer"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">{t('Fee Calculation Mode')}</label>
              <select
                value={feeType}
                onChange={(e) => setFeeType(e.target.value === 'percentage' ? 'percentage' : 'fixed')}
                className="w-full px-3 py-2 rounded-md bg-surface border border-border text-fg outline-none focus:border-primary"
              >
                <option value="fixed">{t('Fixed Amount')} ({currency})</option>
                <option value="percentage">{t('Percentage')} (%)</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-fg-muted mb-1">
                {feeType === 'percentage' ? t('Percentage Rate (%)') : `${t('Fixed Fee Amount')} (${currency})`}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none">
                  {feeType === 'percentage' ? <FiPercent className="w-3.5 h-3.5" /> : <FiDollarSign className="w-3.5 h-3.5" />}
                </span>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  max={feeType === 'percentage' ? '100' : undefined}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-md bg-surface border border-border text-fg font-mono outline-none focus:border-primary"
                  required
                />
              </div>
            </div>
          </div>

          <div className="p-3 rounded-md border border-border bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-[11px]">
            <span className="text-fg-muted">
              {t('Server Gateway Charge Preview on')} {currency} {sampleBase.toFixed(2)} {t('invoice')}:
            </span>
            <span className="font-mono font-semibold text-fg">
              {currency} {(sampleBase + sampleFee).toFixed(2)} ({isActive ? `+${currency} ${sampleFee.toFixed(2)}` : t('Disabled')})
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border">
            <div>
              {recordId && (
                confirmReset ? (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleRemove}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-danger text-light font-medium"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" />
                    <span>{t('Confirm Remove Rule')}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border bg-surface hover:bg-surface-hover text-danger"
                  >
                    <FiTrash2 className="w-3.5 h-3.5" />
                    <span>{t('Delete Rule')}</span>
                  </button>
                )
              )}
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-md bg-primary text-light font-medium hover:opacity-90 disabled:opacity-50"
            >
              <FiSave className="w-3.5 h-3.5" />
              <span>{saving ? t('Saving...') : t('Save Transaction Fee')}</span>
            </button>
          </div>
        </form>

        {updatedAt && (
          <p className="text-[10px] text-fg-subtle">
            Last updated: {new Date(updatedAt).toLocaleString()}
          </p>
        )}
      </div>
    </div>
  );
}
