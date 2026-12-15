'use client';

import React, { useEffect, useState, useContext } from 'react';
import { useRouter } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function LearnerProfilePage() {
  const { t } = useTranslation('common');
  const router = useRouter();
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [learner, setLearner] = useState<any>(null);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const res = await fetch(getApiEndpoint('learner/me'));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load profile');
        if (data.learner) {
          setLearner(data.learner);
          setName(data.learner.name || '');
          setPhone(data.learner.phone || '');
        }
      } catch (err: any) {
        toast.error(err.message || 'Unable to load learner profile.');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [getApiEndpoint]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword) {
      if (!currentPassword) {
        toast.error('Enter your current password to set a new password.');
        return;
      }
      if (newPassword.length < 6) {
        toast.error('New password must be at least 6 characters.');
        return;
      }
    }
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('learner/me'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          phone,
          current_password: currentPassword || undefined,
          new_password: newPassword || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Update failed');
      toast.success(data.message || 'Account updated.');
      setLearner((prev: any) => ({ ...prev, ...data.learner }));
      setCurrentPassword('');
      setNewPassword('');
      if (data.passwordChanged) {
        router.push(tenantUrl('/auth/learner/login'));
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  return (
    <div className="max-w-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
      <div className="border-b border-slate-100 dark:border-slate-800 pb-4">
        <h1 className="text-lg font-bold text-slate-900 dark:text-white">{t("Learner Account & Security")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t("Learner ID")}{":"}{' '}<span className="font-mono font-semibold">{learner?.enrollment_uid}</span> {"• "}{t("Email")}{":"}{' '}{learner?.email}
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">{t("Full Name")}</label>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            required
          />
        </div>
        <div className="space-y-1">
          <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 block">{t("Phone Number")}</label>
          <input
            type="text"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder={t("+880 1XXX-XXXXXX")}
            className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
          />
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold text-slate-700 dark:text-slate-200">Change Password (optional)</p>
            <button
              type="button"
              onClick={() => setShowPasswords((v) => !v)}
              className="text-[11px] font-semibold text-primary hover:underline cursor-pointer"
            >
              {showPasswords ? 'Hide Passwords' : 'Show Passwords'}
            </button>
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 block">{t("Current Password")}</label>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              placeholder={t("Required when changing password")}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
          </div>
          <div className="space-y-1">
            <label className="text-xs text-slate-500 block">{t("New Password")}</label>
            <input
              type={showPasswords ? 'text' : 'password'}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder={t("Minimum 6 characters")}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-xs text-slate-900 dark:text-white"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2.5 min-w-[120px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-white text-xs font-semibold cursor-pointer"
        >
          {saving ? <div className="loader loader-sm loader-white" /> : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
