'use client';
import { useState } from 'react';
import { generateToken } from 'src/lib/utils/random';
import useTranslation from 'next-translate/useTranslation';
export default function LiveChatForm({ onSuccess, onCancel, apiEndpoint = '/api/marketing/developer/live_chats' }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        visitor_name: '',
        visitor_email: '',
        session_id: '',
        status: 'OPEN',
        ip_address: '',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const session_id = formData.session_id || generateToken(10);
        try {
            const res = await fetch(apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_record',
                    data: { ...formData, session_id },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    visitor_name: '',
                    visitor_email: '',
                    session_id: '',
                    status: 'OPEN',
                    ip_address: '',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to initiate live chat');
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
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t("Initiate Live Chat Session")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("Record a visitor support session or initiate outreach manually.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="px-2 py-1 text-slate-500 hover:text-slate-700 text-xs font-medium cursor-pointer">
            {t("Cancel")}</button>)}
      </div>

      {error && (<div className="p-3 mb-3 rounded bg-secondary/10 border border-secondary/25 text-secondary dark:bg-secondary/90 dark:border-secondary dark:text-secondary/80 text-xs">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Visitor Name")}</label>
            <input type="text" required value={formData.visitor_name} onChange={(e: any) => setFormData({ ...formData, visitor_name: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Visitor Email")}</label>
            <input type="email" value={formData.visitor_email} onChange={(e: any) => setFormData({ ...formData, visitor_email: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800">
              <option value="OPEN">Open (Waiting for Agent)</option>
              <option value="ACTIVE">Active (In Conversation)</option>
              <option value="CLOSED">Closed (Archived)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("IP Address")}</label>
            <input type="text" value={formData.ip_address} onChange={(e: any) => setFormData({ ...formData, ip_address: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (<button type="button" onClick={onCancel} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Creating...' : 'Start Chat Session'}
          </button>
        </div>
      </form>
    </div>);
}
