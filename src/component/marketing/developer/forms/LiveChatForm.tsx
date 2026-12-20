'use client';
import { useState } from 'react';
import { generateToken } from 'src/lib/utils/random';
import useTranslation from 'next-translate/useTranslation';
export default function LiveChatForm({ onSuccess, onCancel, apiEndpoint = '/api/developer/live_chats' }: any) {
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
    return (<div className="magic-card p-5 mb-4">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Initiate Live Chat Session")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">{t("Record a visitor support session or initiate outreach manually.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Cancel")}</button>)}
      </div>

      {error && (<div className="p-3 mb-4 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs font-medium">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Visitor Name")}</label>
            <input type="text" required value={formData.visitor_name} onChange={(e: any) => setFormData({ ...formData, visitor_name: e.target.value })} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Visitor Email")}</label>
            <input type="email" value={formData.visitor_email} onChange={(e: any) => setFormData({ ...formData, visitor_email: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style text-xs">
              <option value="OPEN">Open (Waiting for Agent)</option>
              <option value="ACTIVE">Active (In Conversation)</option>
              <option value="CLOSED">Closed (Archived)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("IP Address")}</label>
            <input type="text" value={formData.ip_address} onChange={(e: any) => setFormData({ ...formData, ip_address: e.target.value })} className="input-style text-xs font-mono"/>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Creating...' : 'Start Chat Session'}
          </button>
        </div>
      </form>
    </div>);
}
