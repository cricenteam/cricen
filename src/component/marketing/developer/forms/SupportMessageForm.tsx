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
            const res = await fetch('/api/marketing/developer/support', {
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
    return (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 mb-4">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t("Add Message to Ticket")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("Record communication, responses, or client instructions on an open ticket.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="px-2 py-1 text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer">
            {t("Cancel")}</button>)}
      </div>

      {error && (<div className="p-3 mb-3 rounded bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80 text-xs">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Support Ticket ID")}</label>
            <input type="number" required value={formData.support_id} onChange={(e: any) => setFormData({ ...formData, support_id: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Sender Type")}</label>
            <select value={formData.sender_type} onChange={(e: any) => setFormData({ ...formData, sender_type: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800">
              <option value="ADMIN">{t("Staff Administrator")}</option>
              <option value="USER">{t("Customer / Creator")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Sender Name")}</label>
            <input type="text" required value={formData.sender_name} onChange={(e: any) => setFormData({ ...formData, sender_name: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Message Content")}</label>
          <textarea rows={3} required value={formData.message} onChange={(e: any) => setFormData({ ...formData, message: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (<button type="button" onClick={onCancel} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium shadow-xs disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Adding...' : 'Add Message'}
          </button>
        </div>
      </form>
    </div>);
}
