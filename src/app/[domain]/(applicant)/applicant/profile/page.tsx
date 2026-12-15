'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantProfilePage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useTenantWebsite();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [fatherName, setFatherName] = useState('');
  const [motherName, setMotherName] = useState('');
  const [presentAddress, setPresentAddress] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(getApiEndpoint('applicant/profile'));
        const data = await res.json();
        if (data.success && data.profile) {
          setName(data.profile.name || '');
          setEmail(data.profile.email || '');
          setPhone(data.profile.phone || '');
          const pd = data.profile.profile_data || {};
          setFatherName(pd.father_name || '');
          setMotherName(pd.mother_name || '');
          setPresentAddress(pd.present_address || '');
        }
      } finally {
        setLoading(false);
      }
    })();
  }, [getApiEndpoint]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload: any = {
        name: name.trim(),
        phone: phone.trim(),
        profile_data: {
          father_name: fatherName.trim(),
          mother_name: motherName.trim(),
          present_address: presentAddress.trim(),
        },
      };
      if (newPassword) {
        payload.currentPassword = currentPassword;
        payload.newPassword = newPassword;
      }
      const res = await fetch(getApiEndpoint('applicant/profile'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to save profile.');
      toast.success(data.message || 'Profile updated.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="loader loader-sm" />
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Applicant Profile & Security")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          {t("Information saved here pre-fills future admission applications.")}</p>
      </div>

      <form onSubmit={handleSave} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Full Name")}</label>
            <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Verified Email")}</label>
            <input type="email" disabled value={email} className="w-full rounded border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-500" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Mobile Number")}</label>
            <input type="text" required value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Father Name")}</label>
            <input type="text" value={fatherName} onChange={(e) => setFatherName(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Mother Name")}</label>
            <input type="text" value={motherName} onChange={(e) => setMotherName(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
          </div>
          <div>
            <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Present Address")}</label>
            <input type="text" value={presentAddress} onChange={(e) => setPresentAddress(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
          </div>
        </div>

        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
          <div className="text-xs font-semibold text-slate-900 dark:text-white">Change Password (Optional)</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Current Password")}</label>
              <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">New Password (min 8 chars)</label>
              <input type="password" minLength={8} value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button type="submit" disabled={saving} className="px-5 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
            {saving ? 'Saving...' : 'Save Profile'}
          </button>
        </div>
      </form>
    </div>
  );
}
