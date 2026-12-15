'use client';
import React, { useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function OfficerSettingsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext) || {};
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [emailAlerts, setEmailAlerts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const loadSettings = async () => {
      if (!getApiEndpoint) return;
      try {
        const res = await fetch(getApiEndpoint('officer/me'));
        if (res.ok) {
          const data = await res.json();
          const off = data.officer || data.payload?.officer;
          if (off) {
            setTwoFactorEnabled(Boolean(off.isTwoFactorEnabled ?? off.is_two_factor_enabled));
          }
        }
        const savedAlert = typeof window !== 'undefined' ? window.localStorage.getItem('officer_email_alerts') : null;
        if (savedAlert !== null) setEmailAlerts(savedAlert === 'true');
      } catch {
      } finally {
        setLoading(false);
      }
    };
    loadSettings();
  }, [getApiEndpoint]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('officer/me'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_two_factor_enabled: twoFactorEnabled }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error || 'Failed to update security preferences.');
      }
      if (typeof window !== 'undefined') {
        window.localStorage.setItem('officer_email_alerts', String(emailAlerts));
      }
      toast.success('Officer security & workstation preferences saved.');
    } catch (err: any) {
      toast.error(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
        <h1 className="text-base font-semibold text-slate-900 dark:text-white">
          {t("Officer Workstation & Security Settings")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t("Manage two-factor login verification and workstation notification preferences.")}</p>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 shadow-2xs max-w-2xl space-y-5">
        {loading ? (
          <TenantLoader fullScreen={false} />
        ) : (
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1">
              <label className="text-xs font-semibold text-slate-900 dark:text-white">
                Two-Factor Login Authentication (2FA)
              </label>
              <p className="text-[11px] text-slate-500">
                {t("Require an email/SMS verification code whenever logging in to the officer workstation.")}</p>
              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={twoFactorEnabled}
                    onChange={(e) => setTwoFactorEnabled(e.target.checked)}
                    className="rounded border-slate-300 text-primary focus:ring-0"
                  />
                  <span>{t("Enable 2FA verification on officer login")}</span>
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-1">
              <label className="text-xs font-semibold text-slate-900 dark:text-white">
                {t("Desk Notification Alerts")}</label>
              <p className="text-[11px] text-slate-500">
                {t("Receive alerts for library loans, hall allocations, club requests, and assigned operations.")}</p>
              <div className="pt-2">
                <label className="flex items-center gap-2 cursor-pointer text-xs text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={emailAlerts}
                    onChange={(e) => setEmailAlerts(e.target.checked)}
                    className="rounded border-slate-300 text-primary focus:ring-0"
                  />
                  <span>{t("Enable workstation operational notifications")}</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end pt-4 border-t border-slate-100 dark:border-slate-800">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-white transition disabled:opacity-50 cursor-pointer min-w-[120px] flex items-center justify-center"
              >
                {saving ? <div className="loader loader-sm loader-white" /> : 'Save Settings'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
