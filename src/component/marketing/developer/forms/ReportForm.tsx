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
            const res = await fetch('/api/marketing/developer/reports', {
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
    return (<div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 mb-4">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-slate-100 dark:border-slate-800">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t("File Moderation Report")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">{t("Record abuse, copyright notice, or terms of service violation.")}</p>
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
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Reporter Name")}</label>
            <input type="text" required value={formData.reporter_name} onChange={(e: any) => setFormData({ ...formData, reporter_name: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Reporter Email")}</label>
            <input type="email" required value={formData.reporter_email} onChange={(e: any) => setFormData({ ...formData, reporter_email: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Report Subject")}</label>
          <input type="text" required value={formData.subject} onChange={(e: any) => setFormData({ ...formData, subject: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800"/>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Category")}</label>
            <select value={formData.category} onChange={(e: any) => setFormData({ ...formData, category: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800">
              <option value="GENERAL">{t("General")}</option>
              <option value="MODERATION">{t("Content Moderation")}</option>
              <option value="SPAM">{t("Spam / Phishing")}</option>
              <option value="COPYRIGHT">{t("Copyright / DMCA")}</option>
              <option value="ABUSE">{t("Harassment / Abuse")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Priority")}</label>
            <select value={formData.priority} onChange={(e: any) => setFormData({ ...formData, priority: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800">
              <option value="LOW">{t("Low")}</option>
              <option value="MEDIUM">{t("Medium")}</option>
              <option value="HIGH">{t("High")}</option>
              <option value="URGENT">{t("Urgent")}</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Status")}</label>
            <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800">
              <option value="OPEN">{t("Open")}</option>
              <option value="IN_PROGRESS">{t("In Progress")}</option>
              <option value="RESOLVED">{t("Resolved")}</option>
              <option value="CLOSED">{t("Closed")}</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">{t("Incident Description")}</label>
          <textarea rows={3} required value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded p-2.5 text-xs text-slate-900 dark:text-slate-100 focus:outline-none focus:border-slate-800 resize-none"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
          {onCancel && (<button type="button" onClick={onCancel} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium disabled:opacity-50 transition-colors cursor-pointer">
            {loading ? 'Filing...' : 'Submit Report'}
          </button>
        </div>
      </form>
    </div>);
}
