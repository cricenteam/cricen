'use client';
import { useState, useEffect } from 'react';
import useTranslation from 'next-translate/useTranslation';
export default function AdminForm({ onSuccess, onCancel, apiEndpoint = '/api/developer/devs', roles = [] }: any) {
  const { t } = useTranslation('common');
    const [availableRoles, setAvailableRoles] = useState<any>(roles);
    const [formData, setFormData] = useState<any>({
        name: '',
        email: '',
        phone: '',
        role_id: roles[0]?.id || '',
        password: '',
        isActive: true,
    });
    const [readOnly, setReadOnly] = useState<any>(true);
    const [loading, setLoading] = useState<any>(false);
    const [error, setError] = useState<any>('');
    const [successMsg, setSuccessMsg] = useState<any>('');
    useEffect(() => {
        if (Array.isArray(roles) && roles.length > 0) {
            setAvailableRoles(roles);
            setFormData((prev: any) => ({ ...prev, role_id: prev.role_id || roles[0]?.id || '' }));
        }
        else {
            fetch('/api/developer/roles')
                .then((r: any) => r.json())
                .then((d: any) => {
                if (d.success && Array.isArray(d.roles)) {
                    setAvailableRoles(d.roles);
                    setFormData((prev: any) => ({ ...prev, role_id: prev.role_id || d.roles[0]?.id || '' }));
                }
            })
                .catch(() => { });
        }
    }, [roles]);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setLoading(true);
        setError('');
        setSuccessMsg('');
        if (!formData.name.trim() || !formData.email.trim() || !formData.phone.trim() || !formData.password.trim()) {
            setError('Full Name, Email Address, Phone Number, and Password are required.');
            setLoading(false);
            return;
        }
        try {
            const res = await fetch(apiEndpoint, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'create_admin',
                    data: {
                        name: formData.name.trim(),
                        email: formData.email.trim(),
                        phone: formData.phone.trim(),
                        role_id: formData.role_id || null,
                        password: formData.password.trim(),
                        isActive: Boolean(formData.isActive),
                    },
                }),
            });
            const data = await res.json();
            if (data.success) {
                setSuccessMsg(`Developer account created for ${formData.email}. An activation link has been sent to their email.`);
                const createdRecord = data.admin || data.record;
                setFormData({
                    name: '',
                    email: '',
                    phone: '',
                    role_id: availableRoles[0]?.id || '',
                    password: '',
                    isActive: true,
                });
                if (onSuccess) {
                    setTimeout(() => {
                        onSuccess(createdRecord);
                    }, 1500);
                }
            }
            else {
                setError(data.error || 'Failed to create developer');
            }
        }
        catch (err: any) {
            setError(err.message || 'Network error');
        }
        finally {
            setLoading(false);
        }
    };
    return (<div className="magic-card p-5 space-y-4 mb-4">
      <div className="flex items-center justify-between pb-3 border-b border-border">
        <div>
          <h3 className="text-sm font-semibold tracking-tight text-fg">{t("Add Developer Account")}</h3>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Create a developer account with required unique phone number, assigned role, and credentials.")}</p>
        </div>
        {onCancel && (<button type="button" onClick={onCancel} className="text-xs text-fg-muted hover:text-fg cursor-pointer transition-colors">
            {t("✕ Close")}</button>)}
      </div>

      {error && (<div className="p-3 rounded-lg border border-primary-border bg-primary-soft text-primary text-xs font-normal">
          {error}
        </div>)}

      {successMsg && (<div className="p-3 rounded-lg border border-secondary-border bg-secondary-soft text-secondary text-xs font-normal">
          {successMsg}
        </div>)}

      <form onSubmit={handleSubmit} autoComplete="off" className="space-y-3">
        <input type="text" name="decoy_username_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="username" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>
        <input type="password" name="decoy_password_prevent_autofill" tabIndex={-1} aria-hidden="true" autoComplete="new-password" className="sr-only opacity-0 absolute -z-50 pointer-events-none h-0 w-0"/>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Full Name")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="text" name="developer_name" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={formData.name} onChange={(e: any) => setFormData({ ...formData, name: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Email Address")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="email" name="developer_email" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={formData.email} onChange={(e: any) => setFormData({ ...formData, email: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Phone Number")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="tel" name="developer_phone" autoComplete="off" required readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={formData.phone} onChange={(e: any) => setFormData({ ...formData, phone: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Developer Role")}{' '}<span className="text-primary">*</span>
            </label>
            <select name="developer_role_id" value={formData.role_id} onChange={(e: any) => setFormData({ ...formData, role_id: e.target.value })} className="input-style py-1.5 text-xs">
              {availableRoles.map((r: any) => (<option key={r.id} value={r.id}>
                  {r.name} {r.is_system ? '(System)' : '(Custom)'}
                </option>))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Password")}{' '}<span className="text-primary">*</span>
            </label>
            <input type="password" name="developer_password" autoComplete="new-password" required minLength={6} readOnly={readOnly} onFocus={() => setReadOnly(false)} onPointerDown={() => setReadOnly(false)} value={formData.password} onChange={(e: any) => setFormData({ ...formData, password: e.target.value })} className="input-style py-1.5 text-xs"/>
          </div>

          <div>
            <label className="block text-xs font-medium text-fg mb-1">
              {t("Account Status")}</label>
            <select value={formData.isActive ? 'active' : 'inactive'} onChange={(e: any) => setFormData({ ...formData, isActive: e.target.value === 'active' })} className="input-style py-1.5 text-xs">
              <option value="active">{t("Active")}</option>
              <option value="inactive">{t("Inactive")}</option>
            </select>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-3 border-t border-border">
          {onCancel && (<button type="button" onClick={onCancel} className="magic-btn-secondary py-1.5 px-3 text-xs cursor-pointer">
              {t("Cancel")}</button>)}
          <button type="submit" disabled={loading} className="magic-btn-primary py-1.5 px-3.5 text-xs disabled:opacity-50 cursor-pointer">
            {loading ? 'Creating...' : 'Create Developer'}
          </button>
        </div>
      </form>
    </div>);
}
