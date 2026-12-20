'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function SupportMessageForm({ tickets = [], onSuccess, onCancel }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        support_id: tickets[0]?.id || 1,
        sender_type: 'ADMIN',
        sender_id: 1,
        sender_name: 'Lead Staff Agent',
        message: '',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/developer/support', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_record',
                    table: 'support_messages',
                    data: {
                        ...formData,
                        support_id: Number(formData.support_id),
                        sender_id: Number(formData.sender_id),
                    },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    support_id: tickets[0]?.id || 1,
                    sender_type: 'ADMIN',
                    sender_id: 1,
                    sender_name: 'Lead Staff Agent',
                    message: '',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to dispatch ticket message');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="magic-card p-5 mb-4">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Add Message to Ticket")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">{t("Record communication, responses, or client instructions on an open ticket.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Cancel")}</button>)}
      </div>

      {error && (<div className="p-3 mb-4 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs font-medium">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Support Ticket ID")}</label>
            <input type="number" required value={formData.support_id} onChange={(e: any) => setFormData({ ...formData, support_id: e.target.value })} className="input-style text-xs tabular-nums"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Sender Type")}</label>
            <select value={formData.sender_type} onChange={(e: any) => setFormData({ ...formData, sender_type: e.target.value })} className="input-style text-xs">
              <option value="ADMIN">{t("Staff Administrator")}</option>
              <option value="USER">{t("Customer / Creator")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Sender Name")}</label>
            <input type="text" required value={formData.sender_name} onChange={(e: any) => setFormData({ ...formData, sender_name: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1.5">{t("Message Content")}</label>
          <textarea rows={3} required value={formData.message} onChange={(e: any) => setFormData({ ...formData, message: e.target.value })} className="input-style text-xs"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Adding...' : 'Add Message'}
          </button>
        </div>
      </form>
    </div>);
}
