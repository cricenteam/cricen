'use client';
import { useState, useEffect } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function FeatureForm({ initialData = null, onSuccess, onCancel, apiEndpoint = '/api/developer/features', }: any) {
  const { t } = useTranslation('common');
    const isEditing = Boolean(initialData?.id);
    const [formData, setFormData] = useState<any>({
        name: initialData?.name || '',
        key: initialData?.key || '',
        description: initialData?.description || '',
    });
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [isCustomKey, setIsCustomKey] = useState<any>(Boolean(initialData?.key));
    useEffect(() => {
        if (initialData) {
            setFormData({
                name: initialData.name || '',
                key: initialData.key || '',
                description: initialData.description || '',
            });
            setIsCustomKey(true);
        }
    }, [initialData]);
    const handleNameChange = (val: any) => {
        setFormData((prev: any) => {
            const next = { ...prev, name: val };
            if (!isCustomKey && !isEditing) {
                next.key = val
                    .toLowerCase()
                    .replace(/[^a-z0-9]+/g, '_')
                    .replace(/(^_|_$)/g, '');
            }
            return next;
        });
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        const key = (formData.key ||
            formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/(^_|_$)/g, ''));
        const payloadData = {
            name: formData.name.trim(),
            key: key.trim(),
            description: formData.description.trim(),
        };
        try {
            const payload = isEditing ? { id: initialData.id, ...payloadData } : payloadData;
            const res = await fetch(apiEndpoint, {
                method: isEditing ? 'PUT' : 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.success) {
                if (!isEditing) {
                    setFormData({ name: '', key: '', description: '' });
                    setIsCustomKey(false);
                }
                if (onSuccess)
                    onSuccess(data.record || data.feature);
            }
            else {
                setError(data.error || 'Failed to save feature');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error occurred while saving feature.');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="w-full magic-card p-5 space-y-4 mb-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">
            {isEditing ? `Edit Feature: ${initialData.name}` : 'Add Platform Feature'}
          </h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {isEditing
            ? `Updating feature #${initialData.id}. Only Admins and Managers have permission.`
            : 'Define builder capabilities that can be bundled into packages or subscription tiers.'}
          </p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-2.5 py-1 text-xs cursor-pointer">
            {t("Close")}</button>)}
      </div>

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-medium">
          {error}
        </div>)}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">
              {t("Feature Name")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="text" required value={formData.name} onChange={(e: any) => handleNameChange(e.target.value)} className="input-style text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1.5">
              {t("Key Identifier")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="text" required value={formData.key} onChange={(e: any) => {
            setIsCustomKey(true);
            setFormData({ ...formData, key: e.target.value });
        }} className="input-style text-xs font-mono"/>
            <p className="text-[10px] text-fg-subtle mt-1 font-normal">{t("Unique programmatic key used for feature flag verification.")}</p>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-fg mb-1.5">
            {t("Description & Purpose")}</label>
          <textarea rows={3} value={formData.description} onChange={(e: any) => setFormData({ ...formData, description: e.target.value })} className="input-style text-xs"/>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary px-3.5 py-1.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? (isEditing ? 'Updating...' : 'Creating...') : isEditing ? 'Update Feature' : 'Create Feature'}
          </button>
        </div>
      </form>
    </div>);
}
