'use client';
import { useState } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function WebsiteForm({ onSuccess, onCancel }: any) {
  const { t } = useTranslation('common');
    const [formData, setFormData] = useState<any>({
        creator_id: 1,
        name: '',
        subdomain: '',
        custom_domain: '',
        status: 'ACTIVE',
        storage_used_mb: 0,
        primary_color: '#1e40af',
        secondary_color: '#0ea5e9',
        is_published: true,
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const subdomain = formData.subdomain || formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
        try {
            const res = await fetch('/api/developer/websites', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_record',
                    data: {
                        ...formData,
                        creator_id: Number(formData.creator_id),
                        storage_used_mb: Number(formData.storage_used_mb),
                        subdomain,
                    },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setFormData({
                    creator_id: 1,
                    name: '',
                    subdomain: '',
                    custom_domain: '',
                    status: 'ACTIVE',
                    storage_used_mb: 0,
                    primary_color: '#1e40af',
                    secondary_color: '#0ea5e9',
                    is_published: true,
                });
                if (onSuccess)
                    onSuccess(data.record);
            }
            else {
                setError(data.error || 'Failed to create website');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="magic-card p-5 mb-6">
      <div className="flex items-center justify-between pb-3 mb-4 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold text-fg tracking-tight">{t("Provision Website Container")}</h3>
          <p className="text-xs font-normal text-fg-muted">{t("Create a website instance and assign domain settings.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="text-xs font-medium text-fg-muted hover:text-fg cursor-pointer">
            {t("Close")}</button>)}
      </div>

      {error && (<div className="p-3 mb-4 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-normal">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Creator ID")}</label>
            <input type="number" required aria-label={t("Creator ID")} value={formData.creator_id} onChange={(e: any) => setFormData({ ...formData, creator_id: e.target.value })} className="input-style text-xs font-mono tabular-nums"/>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Website Name")}</label>
            <input type="text" required aria-label={t("Website Name")} value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="input-style text-xs"/>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Subdomain")}</label>
            <input type="text" aria-label={t("Subdomain")} value={formData.subdomain} onChange={(e: any) => setFormData({ ...formData, subdomain: e.target.value })} className="input-style text-xs"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Custom Domain")}</label>
            <input type="text" aria-label={t("Custom Domain")} value={formData.custom_domain} onChange={(e: any) => setFormData({ ...formData, custom_domain: e.target.value })} className="input-style text-xs"/>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Status")}</label>
            <select aria-label={t("Status")} value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style text-xs">
              <option value="ACTIVE">{t("Active")}</option>
              <option value="SUSPENDED">{t("Suspended")}</option>
              <option value="PENDING">{t("Pending")}</option>
            </select>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">Storage Quota (MB)</label>
            <input type="number" min={0} aria-label={t("Storage Quota in Megabytes")} value={formData.storage_used_mb} onChange={(e: any) => setFormData({ ...formData, storage_used_mb: e.target.value })} className="input-style text-xs font-mono tabular-nums"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Primary Color")}</label>
            <div className="flex items-center gap-2">
              <input type="color" aria-label={t("Primary Color Picker")} value={formData.primary_color || '#1e40af'} onChange={(e: any) => setFormData({ ...formData, primary_color: e.target.value })} className="w-8 h-8 rounded border border-border bg-surface cursor-pointer p-0.5"/>
              <input type="text" aria-label={t("Primary Color Hex Code")} value={formData.primary_color} onChange={(e: any) => setFormData({ ...formData, primary_color: e.target.value })} className="input-style text-xs font-mono"/>
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-fg">{t("Secondary Color")}</label>
            <div className="flex items-center gap-2">
              <input type="color" aria-label={t("Secondary Color Picker")} value={formData.secondary_color || '#0ea5e9'} onChange={(e: any) => setFormData({ ...formData, secondary_color: e.target.value })} className="w-8 h-8 rounded border border-border bg-surface cursor-pointer p-0.5"/>
              <input type="text" aria-label={t("Secondary Color Hex Code")} value={formData.secondary_color} onChange={(e: any) => setFormData({ ...formData, secondary_color: e.target.value })} className="input-style text-xs font-mono"/>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <input type="checkbox" id="website_published" checked={formData.is_published} onChange={(e: any) => setFormData({ ...formData, is_published: e.target.checked })} className="rounded accent-primary"/>
          <label htmlFor="website_published" className="text-xs font-normal text-fg cursor-pointer">
            Publish portfolio immediately (online)
          </label>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Provisioning...' : 'Provision Website'}
          </button>
        </div>
      </form>
    </div>);
}
