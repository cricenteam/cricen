'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function ReportForm({ onSuccess, onCancel }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        reporter_name: '',
        reporter_email: '',
        subject: '',
        description: '',
        category: 'GENERAL',
        status: 'OPEN',
        priority: 'MEDIUM',
        admin_response: '',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        try {
            const res = await fetch('/api/developer/reports', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_record',
                    data: formData,
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    reporter_name: '',
                    reporter_email: '',
                    subject: '',
                    description: '',
                    category: 'GENERAL',
                    status: 'OPEN',
                    priority: 'MEDIUM',
                    admin_response: '',
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to file report');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="magic-card p-5 mb-4 space-y-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("File Moderation Report")}</h3>
          <p className="text-xs text-fg-muted">{t("Record abuse, copyright notice, or terms of service violation.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="px-2 py-1 text-fg-muted hover:text-fg text-xs font-medium cursor-pointer transition-colors">
            {t("Cancel")}</button>)}
      </div>

      {error && (<div className="p-3 rounded-lg bg-primary-soft border border-primary-border text-primary text-xs">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Reporter Name")}</label>
            <input type="text" required value={formData.reporter_name} onChange={(e: any) => setFormData({ ...formData, reporter_name: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Reporter Email")}</label>
            <input type="email" required value={formData.reporter_email} onChange={(e: any) => setFormData({ ...formData, reporter_email: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1">{t("Report Subject")}</label>
          <input type="text" required value={formData.subject} onChange={(e: any) => setFormData({ ...formData, subject: e.target.value })} className="input-style py-1.5 text-xs"/>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Category")}</label>
            <select value={formData.category} onChange={(e: any) => setFormData({ ...formData, category: e.target.value })} className="input-style py-1.5 text-xs">
              <option value="GENERAL">{t("General")}</option>
              <option value="MODERATION">{t("Content Moderation")}</option>
              <option value="SPAM">{t("Spam / Phishing")}</option>
              <option value="COPYRIGHT">{t("Copyright / DMCA")}</option>
              <option value="ABUSE">{t("Harassment / Abuse")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Priority")}</label>
            <select value={formData.priority} onChange={(e: any) => setFormData({ ...formData, priority: e.target.value })} className="input-style py-1.5 text-xs">
              <option value="LOW">{t("Low")}</option>
              <option value="MEDIUM">{t("Medium")}</option>
              <option value="HIGH">{t("High")}</option>
              <option value="URGENT">{t("Urgent")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">{t("Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style py-1.5 text-xs">
              <option value="OPEN">{t("Open")}</option>
              <option value="IN_PROGRESS">{t("In Progress")}</option>
              <option value="RESOLVED">{t("Resolved")}</option>
              <option value="CLOSED">{t("Closed")}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1">{t("Incident Description")}</label>
          <textarea rows={3} required value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="input-style p-2.5 text-xs resize-none"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary py-1.5 px-3.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Filing...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>);
}
