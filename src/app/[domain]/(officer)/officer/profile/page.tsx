'use client';
import React, { useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function OfficerProfilePage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useContext<any>(TenantWebsiteContext) || {};
    const [officer, setOfficer] = useState<any>(null);
    const [loading, setLoading] = useState<any>(true);
    const [phone, setPhone] = useState<any>('');
    const [address, setAddress] = useState<any>('');
    const [bio, setBio] = useState<any>('');
    const [savingProfile, setSavingProfile] = useState<any>(false);
    const [oldPassword, setOldPassword] = useState<any>('');
    const [newPassword, setNewPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [savingPassword, setSavingPassword] = useState<any>(false);
    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await fetch(getApiEndpoint('officer/me'));
            if (res.ok) {
                const data = await res.json();
                const o = data.officer || data.payload?.officer;
                setOfficer(o);
                if (o) {
                    setPhone(o.phone || '');
                    setAddress(o.address || '');
                    setBio(o.bio || '');
                }
            }
        }
        catch (err: any) {
            console.error('Error loading officer profile:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchProfile();
    }, [getApiEndpoint]);
    const handleProfileSubmit = async (e: any) => {
        e.preventDefault();
        setSavingProfile(true);
        try {
            const endpoint = getApiEndpoint('officer/me');
            const res = await fetch(endpoint, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    phone: phone.trim(),
                    address: address.trim(),
                    bio: bio.trim(),
                }),
            });
            const data = await res.json();
            if (!res.ok) {
                throw new Error(data.error || 'Failed to update profile.');
            }
            toast.success('Officer profile updated successfully.');
            fetchProfile();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSavingProfile(false);
        }
    };
    const handlePasswordSubmit = async (e: any) => {
        e.preventDefault();
        if (!oldPassword || !newPassword) {
            toast.error('Please enter both current and new password.');
            return;
        }
        if (newPassword !== confirmPassword) {
            toast.error('New passwords do not match.');
            return;
        }
        setSavingPassword(true);
        try {
            const res = await fetch(getApiEndpoint('officer/me'), {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ oldPassword, newPassword }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || 'Password update failed.');
            toast.success('Password changed successfully.');
            setOldPassword('');
            setNewPassword('');
            setConfirmPassword('');
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSavingPassword(false);
        }
    };
    return (<div className="w-full space-y-6">
      <div className="pb-2 border-b border-border">
        <h1 className="text-base font-semibold text-fg">
          {t("Officer Profile & Security Workstation")}</h1>
        <p className="text-xs text-fg-subtle mt-0.5">
          {t("View official institutional credentials, update contact information, and manage security settings.")}</p>
      </div>

      {loading ? (<div className="py-16 flex justify-center items-center">
          <div className="loader loader-md"/>
        </div>) : !officer ? (<div className="p-4 bg-secondary/10 text-secondary-dark dark:text-secondary-light border border-secondary/30 rounded text-xs">
          {t("Unable to load officer profile records.")}</div>) : (<div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-surface border border-border rounded p-4 space-y-3">
              <div className="border-b border-border pb-3">
                <span className="text-[10px] uppercase font-semibold text-fg-subtle tracking-wider">
                  {t("Campus Identity")}</span>
                <h2 className="text-sm font-semibold text-fg mt-0.5">
                  {officer.name}
                </h2>
                <p className="text-[11px] font-mono text-fg-subtle">{officer.email}</p>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-fg-subtle">{t("Designation")}</span>
                  <span className="font-medium text-fg">
                    {officer.designation || 'Officer'}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-fg-subtle">{t("Department")}</span>
                  <span className="font-medium text-fg">
                    {officer.department || 'General'}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-fg-subtle">{t("Account Status")}</span>
                  <span className={`font-medium ${officer.isActive === false ? 'text-secondary' : 'text-primary'}`}>
                    {officer.isActive === false ? 'Inactive' : 'Verified & Active'}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-fg-subtle">{t("Joining Date")}</span>
                  <span className="font-mono text-fg-muted">
                    {officer.joiningDate ? new Date(officer.joiningDate).toLocaleDateString() : 'N/A'}
                  </span>
                </div>

                <div className="flex justify-between py-1 border-b border-border">
                  <span className="text-fg-subtle">{t("National ID")}</span>
                  <span className="font-mono text-fg-muted">
                    {officer.nidNumber || 'Not recorded'}
                  </span>
                </div>

                <div className="flex justify-between py-1">
                  <span className="text-fg-subtle">{t("Blood Group")}</span>
                  <span className="font-medium text-fg-muted">
                    {officer.bloodGroup || 'N/A'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <div className="bg-surface border border-border rounded p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-fg">
                  {t("Contact & Residential Information")}</h3>
                <p className="text-xs text-fg-subtle mt-0.5">
                  {t("Keep your reachable phone number and address up to date.")}</p>
              </div>

              <form onSubmit={handleProfileSubmit} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                      {t("Contact Phone Number")}</label>
                    <input type="text" value={phone} onChange={(e: any) => setPhone(e.target.value)} placeholder={t("+880 1XXX-XXXXXX")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                      {t("Official / Campus Address")}</label>
                    <input type="text" value={address} onChange={(e: any) => setAddress(e.target.value)} placeholder={t("Campus office or residential address")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">
                    {t("Officer Biographical Note")}</label>
                  <textarea rows={3} value={bio} onChange={(e: any) => setBio(e.target.value)} placeholder={t("Administrative role and responsibilities...")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                </div>

                <div className="flex justify-end pt-2">
                  <button type="submit" disabled={savingProfile} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light transition disabled:opacity-50 min-w-[140px] flex items-center justify-center">
                    {savingProfile ? (<div className="loader loader-sm loader-white"/>) : ('Save Profile Details')}
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-surface border border-border rounded p-5 space-y-4">
              <div>
                <h3 className="text-sm font-semibold text-fg">{t("Change Account Password")}</h3>
                <p className="text-xs text-fg-subtle mt-0.5">
                  {t("Update your officer workstation login password.")}</p>
              </div>
              <form onSubmit={handlePasswordSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">{t("Current Password")}</label>
                  <input type="password" value={oldPassword} onChange={(e: any) => setOldPassword(e.target.value)} placeholder={t("Current password")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">{t("New Password")}</label>
                  <input type="password" value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} placeholder={t("New password")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-fg-muted uppercase tracking-wider mb-1">{t("Confirm Password")}</label>
                  <input type="password" value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} placeholder={t("Confirm new password")} className="w-full px-3 py-1.5 text-xs rounded border border-border bg-surface bg-surface-hover text-fg"/>
                </div>
                <div className="sm:col-span-3 flex justify-end pt-1">
                  <button type="submit" disabled={savingPassword} className="px-4 py-1.5 rounded text-xs font-medium bg-primary hover:bg-primary-dark text-light transition disabled:opacity-50 min-w-[140px] flex items-center justify-center">
                    {savingPassword ? (<div className="loader loader-sm loader-white"/>) : ('Update Password')}
                  </button>
                </div>
              </form>
            </div>

            <div className="bg-surface border border-border rounded p-5 space-y-3">
              <h3 className="text-sm font-semibold text-fg">
                {t("Authorized Package Modules Matrix")}</h3>
              <p className="text-xs text-fg-subtle">
                {t("The modules below are assigned to your officer account by campus staff")}{":"}</p>

              <div className="flex flex-wrap gap-2 pt-1">
                {Object.keys(officer.permissions || {}).length === 0 ? (<span className="text-xs text-fg-subtle italic">{t("No modules granted")}</span>) : (Object.keys(officer.permissions || {}).map((slug: any) => {
                const p = officer.permissions[slug];
                return (<div key={slug} className="p-2 border border-border rounded bg-bg-subtle bg-surface-hover text-xs">
                        <div className="font-semibold text-fg">
                          {p.module_name || slug}
                        </div>
                        <div className="text-[10px] text-fg-subtle space-x-1.5 pt-0.5">
                          {p.can_view && <span>{t("View")}</span>}
                          {p.can_create && <span>{"• "}{t("Create")}</span>}
                          {p.can_edit && <span>{"• "}{t("Edit")}</span>}
                          {p.can_delete && <span>{"• "}{t("Delete")}</span>}
                        </div>
                      </div>);
            }))}
              </div>
            </div>
          </div>
        </div>)}
    </div>);
}
