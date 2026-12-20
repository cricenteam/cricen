'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function LeadForm({ onSuccess, onCancel, apiEndpoint = '/api/developer/leads' }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        name: '',
        email: '',
        phone: '',
        company: '',
        source: 'WEBSITE',
        status: 'NEW',
        notes: '',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch(apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    company: '',
                    source: 'WEBSITE',
                    status: 'NEW',
                    notes: '',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to capture lead');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="w-full magic-card p-5 space-y-4 mb-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Capture Sales Lead")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Record an inbound business prospect, enterprise evaluation, or agency outreach.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Close")}</button>)}
      </div>

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Prospect Name")}</label>
            <input type="text" required aria-label={t("Prospect Name")} value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Email Address")}</label>
            <input type="email" required aria-label={t("Email Address")} value={formData.email} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Phone Number")}</label>
            <input type="text" aria-label={t("Phone Number")} value={formData.phone} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Company / Organization")}</label>
            <input type="text" aria-label={t("Company or Organization")} value={formData.company} onChange={(e: any) => setFormData({ ...formData, company: e.target.value })} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Inbound Channel / Source")}</label>
            <select aria-label={t("Inbound Channel or Source")} value={formData.source} onChange={(e: any) => setFormData({ ...formData, source: e.target.value })} className="input-style text-xs">
              <option value="WEBSITE">{t("Website Form")}</option>
              <option value="LINKEDIN">{t("LinkedIn")}</option>
              <option value="DIRECT_REFERRAL">{t("Direct Referral")}</option>
              <option value="PHONE">{t("Phone Call")}</option>
              <option value="EMAIL">{t("Inbound Email")}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1.5">{t("Lead Notes & Project Requirements")}</label>
          <textarea rows={3} aria-label={t("Lead Notes and Requirements")} value={formData.notes} onChange={(e: any) => setFormData({ ...formData, notes: e.target.value })} className="input-style text-xs"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Saving...' : 'Save Lead'}
          </button>
        </div>
      </form>
    </div>);
}
