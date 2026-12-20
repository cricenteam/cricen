'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function SupportTicketForm({ onSuccess, onCancel }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        ticket_number: '',
        requester_name: '',
        requester_email: '',
        subject: '',
        category: 'TECHNICAL',
        priority: 'MEDIUM',
        status: 'OPEN',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const ticket_number = formData.ticket_number || 'TCK-' + Date.now().toString().slice(-6);
        try {
            const res = await fetch('/api/developer/support', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_record',
                    data: { ...formData, ticket_number },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    ticket_number: '',
                    requester_name: '',
                    requester_email: '',
                    subject: '',
                    category: 'TECHNICAL',
                    priority: 'MEDIUM',
                    status: 'OPEN',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to open support ticket');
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
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Create Support Ticket")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">{t("Log customer issues, DNS routing questions, or billing trouble tickets.")}</p>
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
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Requester Name")}</label>
            <input type="text" required value={formData.requester_name} onChange={(e: any) => setFormData({ ...formData, requester_name: e.target.value })} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Requester Email")}</label>
            <input type="email" required value={formData.requester_email} onChange={(e: any) => setFormData({ ...formData, requester_email: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1.5">{t("Issue Subject")}</label>
          <input type="text" required value={formData.subject} onChange={(e: any) => setFormData({ ...formData, subject: e.target.value })} className="input-style text-xs"/>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Category")}</label>
            <select value={formData.category} onChange={(e: any) => setFormData({ ...formData, category: e.target.value })} className="input-style text-xs">
              <option value="TECHNICAL">Technical (Bug/DNS)</option>
              <option value="BILLING">{t("Billing & Subscription")}</option>
              <option value="PORTFOLIO">{t("Portfolio Builder")}</option>
              <option value="ACCOUNT">{t("Account Access")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Priority")}</label>
            <select value={formData.priority} onChange={(e: any) => setFormData({ ...formData, priority: e.target.value })} className="input-style text-xs">
              <option value="LOW">{t("Low")}</option>
              <option value="MEDIUM">{t("Medium")}</option>
              <option value="HIGH">{t("High")}</option>
              <option value="URGENT">{t("Urgent")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">{t("Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style text-xs">
              <option value="OPEN">{t("Open")}</option>
              <option value="PENDING">{t("Pending Staff")}</option>
              <option value="RESOLVED">{t("Resolved")}</option>
              <option value="CLOSED">{t("Closed")}</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Creating...' : 'Open Ticket'}
          </button>
        </div>
      </form>
    </div>);
}
