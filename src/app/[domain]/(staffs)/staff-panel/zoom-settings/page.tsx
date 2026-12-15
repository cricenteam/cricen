'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import { FiCheckCircle, FiAlertCircle, FiVideo, FiShield, FiRefreshCw } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function StaffZoomSettingsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [canWrite, setCanWrite] = useState(true);
  const [settings, setSettings] = useState<any>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState({
    account_name: 'Institutional Zoom Account',
    account_email: '',
    zoom_account_id: '',
    client_id: '',
    client_secret: '',
    default_host_email: '',
    sdk_key: '',
    sdk_secret: '',
    is_active: true,
  });

  const loadSettings = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('staff/panel/zoom'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load Zoom settings');
      setCanWrite(data.canWrite !== false);
      setSettings(data.settings || null);
      if (data.settings) {
        setFormData({
          account_name: data.settings.account_name || 'Institutional Zoom Account',
          account_email: data.settings.account_email || '',
          zoom_account_id: data.settings.zoom_account_id || '',
          client_id: data.settings.client_id || '',
          client_secret: data.settings.client_secret_masked || '',
          default_host_email: data.settings.default_host_email || '',
          sdk_key: data.settings.sdk_key || '',
          sdk_secret: data.settings.sdk_secret_masked || '',
          is_active: data.settings.is_active !== false,
        });
      }
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/zoom'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save credentials');
      setSettings(data.settings);
      setFormData((prev) => ({
        ...prev,
        client_secret: data.settings?.client_secret_masked || prev.client_secret,
        sdk_secret: data.settings?.sdk_secret_masked || prev.sdk_secret,
      }));
      setFeedback({ type: 'success', text: data.message || 'Zoom credentials saved securely.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleVerify = async () => {
    setVerifying(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('staff/panel/zoom'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'verify' }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Verification failed');
      setSettings(data.settings);
      setFeedback({ type: 'success', text: data.message || 'Zoom OAuth verification succeeded.' });
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setVerifying(false);
    }
  };

  if (loading) {
    return (
      <div className="w-full py-12 flex justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiVideo className="text-primary" /> {t("Institutional Zoom Integration")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Configure encrypted Zoom Server-to-Server OAuth credentials so teachers can create and launch live classes inside classrooms and courses.")}</p>
        </div>
        {settings && (
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase border ${
                settings.is_verified
                  ? 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
                  : 'bg-primary/10 text-primary border-primary/25'
              }`}
            >
              {settings.is_verified ? 'Verified OAuth' : 'Pending Verification'}
            </span>
            <button
              type="button"
              onClick={handleVerify}
              disabled={verifying || !canWrite}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              <FiRefreshCw className={verifying ? 'animate-spin' : ''} />
              {verifying ? 'Verifying...' : 'Verify Connection'}
            </button>
          </div>
        )}
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'error'
              ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
              : 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
          }`}
        >
          {feedback.type === 'error' ? <FiAlertCircle className="shrink-0" /> : <FiCheckCircle className="shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start gap-3 text-xs">
        <FiShield className="text-primary text-base shrink-0 mt-0.5" />
        <div className="space-y-1 text-slate-600 dark:text-slate-300">
          <p className="font-semibold text-slate-900 dark:text-white">{t("Zoom Marketplace Server-to-Server OAuth App")}</p>
          <p>
            {t("Create a Server-to-Server OAuth app in the Zoom App Marketplace with scopes")}{' '}<code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">meeting:write:admin</code> {t("and")}{' '}<code className="px-1 py-0.5 rounded bg-slate-200 dark:bg-slate-800 font-mono">user:read:admin</code>{". "}{t("Secrets are encrypted at rest and never returned in full")}{"."}</p>
          {settings?.last_verified_at && (
            <p className="text-[11px] text-secondary-dark dark:text-secondary-light">
              {t("Last verified")}{":"}{' '}{new Date(settings.last_verified_at).toLocaleString()}
            </p>
          )}
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 sm:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("Account Display Name")}{" *"}</label>
            <input
              type="text"
              required
              disabled={!canWrite}
              value={formData.account_name}
              onChange={(e) => setFormData({ ...formData, account_name: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("Zoom Account Email")}</label>
            <input
              type="email"
              disabled={!canWrite}
              placeholder={t("zoom-admin@institution.edu")}
              value={formData.account_email}
              onChange={(e) => setFormData({ ...formData, account_email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("Zoom Account ID")}{" *"}</label>
            <input
              type="text"
              required
              disabled={!canWrite}
              placeholder={t("Account ID from Zoom Marketplace")}
              value={formData.zoom_account_id}
              onChange={(e) => setFormData({ ...formData, zoom_account_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Default Host Email (Licensed User)
            </label>
            <input
              type="email"
              disabled={!canWrite}
              placeholder="host@institution.edu (leave blank for me)"
              value={formData.default_host_email}
              onChange={(e) => setFormData({ ...formData, default_host_email: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("OAuth Client ID")}{" *"}</label>
            <input
              type="text"
              required
              disabled={!canWrite}
              placeholder={t("Client ID")}
              value={formData.client_id}
              onChange={(e) => setFormData({ ...formData, client_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              {t("OAuth Client Secret")}{" *"}{' '}{settings?.has_client_secret ? '(Leave masked to keep existing)' : ''}
            </label>
            <input
              type="password"
              required={!settings?.has_client_secret}
              disabled={!canWrite}
              placeholder={t("Enter Client Secret")}
              value={formData.client_secret}
              onChange={(e) => setFormData({ ...formData, client_secret: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Meeting SDK Key (Optional)
            </label>
            <input
              type="text"
              disabled={!canWrite}
              placeholder={t("Optional SDK Client Key")}
              value={formData.sdk_key}
              onChange={(e) => setFormData({ ...formData, sdk_key: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
              Meeting SDK Secret (Optional)
            </label>
            <input
              type="password"
              disabled={!canWrite}
              placeholder={t("Optional SDK Secret")}
              value={formData.sdk_secret}
              onChange={(e) => setFormData({ ...formData, sdk_secret: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100 dark:border-slate-800">
          <label className="flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              disabled={!canWrite}
              checked={formData.is_active}
              onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
              className="rounded accent-primary"
            />
            {t("Enable Institutional Zoom Live Classes for Teachers")}</label>

          {canWrite && (
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Saving Credentials...' : 'Save Zoom Credentials'}
            </button>
          )}
        </div>
      </form>
    </div>
  );
}
