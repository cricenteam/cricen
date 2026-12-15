'use client';
import { useState, useEffect, useContext } from 'react';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function DeveloperProfilePage() {
  const { t } = useTranslation('common');
    const { refetchUser, setUser } = useContext<any>(Context) || {};
    const [profile, setProfile] = useState<any>(null);
    const [activeSessions, setActiveSessions] = useState<any>(1);
    const [sessionsList, setSessionsList] = useState<any>([]);
    const [recentLogins, setRecentLogins] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [revokingSessionId, setRevokingSessionId] = useState<any>(null);
    const [feedback, setFeedback] = useState<any>({ type: '', message: '' });
    const [editModalOpen, setEditModalOpen] = useState<any>(false);
    const [saving, setSaving] = useState<any>(false);
    const [editForm, setEditForm] = useState<any>({
        name: '',
        email: '',
        phone: '',
        bio: '',
        github_profile: '',
        linkedin_profile: '',
        changePassword: false,
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
    });
    const [modalFeedback, setModalFeedback] = useState<any>({ type: '', message: '' });
    const [otpRequired, setOtpRequired] = useState<any>(false);
    const [otpCode, setOtpCode] = useState<any>('');
    const fetchProfile = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/profile');
            const data = await res.json();
            if (data.success && data.developer) {
                setProfile(data.developer);
                setActiveSessions(data.activeSessions || 1);
                setSessionsList(data.sessionsList || []);
                setRecentLogins(data.recentLogins || []);
            }
        }
        catch (err: any) {
            console.error('Failed to load profile:', err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchProfile();
    }, []);
    const showNotification = (message: any, type: any = 'success') => {
        setFeedback({ type, message });
        setTimeout(() => setFeedback({ type: '', message: '' }), 5000);
    };
    const handleRevokeSession = async (sessionId: any = null, revokeOthers: any = false) => {
        try {
            setRevokingSessionId(revokeOthers ? 'others' : sessionId);
            const url = revokeOthers
                ? '/api/marketing/developer/profile?revokeOthers=true'
                : `/api/marketing/developer/profile?sessionId=${sessionId}`;
            const res = await fetch(url, { method: 'DELETE' });
            const data = await res.json();
            if (data.success) {
                showNotification(data.message || 'Session revoked successfully.');
                fetchProfile();
            }
            else {
                showNotification(data.error || 'Failed to revoke session.', 'error');
            }
        }
        catch (err: any) {
            showNotification(err.message || 'Error revoking session.', 'error');
        }
        finally {
            setRevokingSessionId(null);
        }
    };
    const handleOpenEdit = () => {
        if (!profile)
            return;
        setEditForm({
            name: profile.name || '',
            email: profile.email || '',
            phone: profile.phone || '',
            bio: profile.bio || '',
            github_profile: profile.github_profile || '',
            linkedin_profile: profile.linkedin_profile || '',
            changePassword: false,
            currentPassword: '',
            newPassword: '',
            confirmPassword: '',
        });
        setModalFeedback({ type: '', message: '' });
        setEditModalOpen(true);
    };
    const handleCloseEdit = () => {
        setEditModalOpen(false);
        setModalFeedback({ type: '', message: '' });
        setOtpRequired(false);
        setOtpCode('');
    };
    const handleSaveProfile = async (e: any) => {
        e.preventDefault();
        setModalFeedback({ type: '', message: '' });
        if (!editForm.name.trim()) {
            setModalFeedback({ type: 'error', message: 'Full name cannot be empty.' });
            return;
        }
        if (!editForm.email.trim()) {
            setModalFeedback({ type: 'error', message: 'Email address cannot be empty.' });
            return;
        }
        if (editForm.changePassword) {
            if (!editForm.currentPassword) {
                setModalFeedback({ type: 'error', message: 'Current password is required to change password.' });
                return;
            }
            if (editForm.newPassword.length < 6) {
                setModalFeedback({ type: 'error', message: 'New password must be at least 6 characters long.' });
                return;
            }
            if (editForm.newPassword !== editForm.confirmPassword) {
                setModalFeedback({ type: 'error', message: 'New password and confirmation do not match.' });
                return;
            }
        }
        setSaving(true);
        try {
            const payload: any = {
                name: (editForm.name || '').trim(),
                email: (editForm.email || '').trim(),
                phone: (editForm.phone || '').trim(),
                bio: (editForm.bio || '').trim(),
                github_profile: (editForm.github_profile || '').trim(),
                linkedin_profile: (editForm.linkedin_profile || '').trim(),
                otpCode: otpRequired ? (otpCode || '').trim() : undefined,
            };
            if (editForm.changePassword) {
                payload.currentPassword = editForm.currentPassword;
                payload.newPassword = editForm.newPassword;
            }
            const res = await fetch('/api/marketing/developer/profile', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(payload),
            });
            const data = await res.json();
            if (data.otpRequired) {
                setOtpRequired(true);
                setModalFeedback({
                    type: 'info',
                    message: data.message || 'A 6-digit verification code has been dispatched to your email address to confirm contact updates.',
                });
            }
            else if (data.success && data.developer) {
                setOtpRequired(false);
                setOtpCode('');
                setProfile((prev: any) => ({
                    ...prev,
                    ...data.developer,
                }));
                if (setUser && data.user) {
                    setUser(data.user);
                }
                else if (refetchUser) {
                    refetchUser();
                }
                setModalFeedback({
                    type: 'success',
                    message: data.message || 'Profile updated successfully!',
                });
                setTimeout(() => {
                    handleCloseEdit();
                    fetchProfile();
                }, 900);
            }
            else {
                setModalFeedback({
                    type: 'error',
                    message: data.error || data.message || 'Failed to update profile.',
                });
            }
        }
        catch (err: any) {
            setModalFeedback({
                type: 'error',
                message: err.message || 'Network error updating profile.',
            });
        }
        finally {
            setSaving(false);
        }
    };
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading profile data..."/>;
    }
    return (<div className="w-full space-y-4">
      {feedback.message && (<div className={`p-3 rounded border text-xs font-normal flex items-center justify-between ${feedback.type === 'error'
                ? 'bg-secondary/10 dark:bg-secondary/90 border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80'
                : 'bg-primary/10 dark:bg-primary/90 border-primary/25 dark:border-primary text-primary dark:text-primary/80'}`}>
          <span>{feedback.message}</span>
          <button type="button" onClick={() => setFeedback({ type: '', message: '' })} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 ml-2 cursor-pointer">
            {t("Dismiss")}</button>
        </div>)}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 flex items-center justify-center text-sm font-medium border border-slate-200 dark:border-slate-700 shrink-0">
            {profile?.name ? profile.name.slice(0, 2).toUpperCase() : 'DV'}
          </div>

          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h1 className="text-base font-medium text-slate-900 dark:text-white">
                {profile?.name || 'Developer'}
              </h1>
              <span className="text-[10px] font-normal uppercase px-2 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                {profile?.role_name || profile?.role || 'Developer'}
              </span>
              <span className="text-[10px] font-normal text-primary dark:text-primary">
                {profile?.email_verified ? 'Verified' : 'Unverified'}
              </span>
            </div>
            <p className="text-xs text-slate-400 font-mono font-normal">{profile?.email}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={handleOpenEdit} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium cursor-pointer">
            {t("Edit Profile")}</button>
          <Link href="/developer/settings" className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-normal">
            {t("Account Settings")}</Link>
        </div>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
          <div className="text-xs font-normal text-slate-500">{t("Active Sessions")}</div>
          <div className="text-xl font-medium text-slate-900 dark:text-white mt-1">{activeSessions}</div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
          <div className="text-xs font-normal text-slate-500">{t("Assigned Tickets")}</div>
          <div className="text-xl font-medium text-slate-900 dark:text-white mt-1">
            {profile?.stats?.assigned_tickets ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
          <div className="text-xs font-normal text-slate-500">{t("Ticket Replies")}</div>
          <div className="text-xl font-medium text-slate-900 dark:text-white mt-1">
            {profile?.stats?.ticket_replies_count ?? 0}
          </div>
        </div>
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4">
          <div className="text-xs font-normal text-slate-500">{t("Permissions")}</div>
          <div className="text-xl font-medium text-slate-900 dark:text-white mt-1">
            {profile?.permissions?.length ?? 0}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <h2 className="text-sm font-medium text-slate-900 dark:text-white pb-2 border-b border-slate-100 dark:border-slate-800">
            {t("Account Information")}</h2>

          <div className="space-y-3 text-xs">
            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("Full Name")}</span>
              <span className="font-normal text-slate-900 dark:text-white">{profile?.name || '—'}</span>
            </div>

            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("Email Address")}</span>
              <span className="font-mono text-slate-900 dark:text-white">{profile?.email || '—'}</span>
            </div>

            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("Phone")}</span>
              <span className="font-normal text-slate-900 dark:text-white">{profile?.phone || 'Not set'}</span>
            </div>

            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("GitHub")}</span>
              <span className="font-normal text-slate-900 dark:text-white">{profile?.github_profile || 'Not linked'}</span>
            </div>

            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("LinkedIn")}</span>
              <span className="font-normal text-slate-900 dark:text-white">{profile?.linkedin_profile || 'Not linked'}</span>
            </div>

            <div className="flex justify-between py-1 border-b border-slate-50 dark:border-slate-800/60">
              <span className="text-slate-500">{t("Member Since")}</span>
              <span className="font-normal text-slate-900 dark:text-white">
                {profile?.created_at ? new Date(profile.created_at).toLocaleDateString() : '—'}
              </span>
            </div>

            <div className="flex justify-between py-1">
              <span className="text-slate-500">{t("Last Login")}</span>
              <span className="font-normal text-slate-900 dark:text-white">
                {profile?.last_login_at ? new Date(profile.last_login_at).toLocaleString() : '—'}
              </span>
            </div>

            {profile?.bio && (<div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 block mb-1">{t("Biography")}</span>
                <p className="text-slate-700 dark:text-slate-300 font-normal leading-relaxed">{profile.bio}</p>
              </div>)}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-medium text-slate-900 dark:text-white">
              Active Sessions ({sessionsList.length})
            </h2>
            {sessionsList.length > 1 && (<button type="button" onClick={() => handleRevokeSession(null, true)} disabled={revokingSessionId === 'others'} className="text-xs font-normal text-secondary dark:text-secondary hover:underline disabled:opacity-50 cursor-pointer">
                {revokingSessionId === 'others' ? 'Revoking...' : 'Revoke Other Sessions'}
              </button>)}
          </div>

          <div className="space-y-2">
            {sessionsList.length === 0 ? (<p className="text-xs text-slate-400 font-normal">{t("No active sessions found.")}</p>) : (sessionsList.map((sess: any) => (<div key={sess.id} className="p-3 rounded border border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                  <div className="space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-slate-900 dark:text-white">
                        {sess.ip_address || '127.0.0.1'}
                      </span>
                      {sess.is_current && (<span className="text-[10px] font-normal px-1.5 py-0.5 rounded border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                          {t("Current")}</span>)}
                    </div>
                    <p className="text-[11px] text-slate-500 font-normal line-clamp-1">
                      {sess.user_agent || 'Unknown Client'}
                    </p>
                    <p className="text-[10px] text-slate-400 font-normal">
                      {t("Last active")}{":"}{' '}{sess.last_active_at ? new Date(sess.last_active_at).toLocaleString() : 'Just now'}
                    </p>
                  </div>

                  {!sess.is_current && (<button type="button" disabled={revokingSessionId === sess.id} onClick={() => handleRevokeSession(sess.id)} className="text-xs font-normal text-secondary dark:text-secondary hover:underline disabled:opacity-50 cursor-pointer">
                      {revokingSessionId === sess.id ? 'Revoking...' : 'Revoke'}
                    </button>)}
                </div>)))}
          </div>

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <h3 className="text-xs font-medium text-slate-700 dark:text-slate-300">{t("Recent Login Activity")}</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-slate-800 text-slate-400 font-normal">
                    <th className="py-1.5">{t("Status")}</th>
                    <th className="py-1.5">{t("IP Address")}</th>
                    <th className="py-1.5">{t("Date & Time")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-600 dark:text-slate-400">
                  {recentLogins.slice(0, 5).map((log: any) => (<tr key={log.id}>
                      <td className="py-1.5">
                        <span className={log.status === 'Success'
                ? 'text-primary dark:text-primary'
                : 'text-secondary dark:text-secondary'}>
                          {log.status}
                        </span>
                      </td>
                      <td className="py-1.5 font-mono">{log.ip_address || '—'}</td>
                      <td className="py-1.5">{log.login_time ? new Date(log.login_time).toLocaleString() : '—'}</td>
                    </tr>))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>

      {editModalOpen && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 w-full p-4 space-y-4 shadow-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-slate-800">
              <h3 className="text-sm font-medium text-slate-900 dark:text-white">{t("Edit Profile Details")}</h3>
              <button type="button" onClick={handleCloseEdit} className="text-xs font-normal text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer">
                {t("Close")}</button>
            </div>

            {modalFeedback.message && (<div className={`p-2.5 rounded text-xs font-normal ${modalFeedback.type === 'error'
                    ? 'bg-secondary/10 dark:bg-secondary/90 border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80'
                    : modalFeedback.type === 'info'
                        ? 'bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80'
                        : 'bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80'}`}>
                {modalFeedback.message}
              </div>)}

            <form onSubmit={handleSaveProfile} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Full Name")}</label>
                  <input type="text" required value={editForm.name} onChange={(e: any) => setEditForm({ ...editForm, name: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Email Address")}</label>
                  <input type="email" required value={editForm.email} onChange={(e: any) => setEditForm({ ...editForm, email: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Phone")}</label>
                <input type="text" value={editForm.phone} onChange={(e: any) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("GitHub Profile URL")}</label>
                  <input type="text" value={editForm.github_profile} onChange={(e: any) => setEditForm({ ...editForm, github_profile: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("LinkedIn Profile URL")}</label>
                  <input type="text" value={editForm.linkedin_profile} onChange={(e: any) => setEditForm({ ...editForm, linkedin_profile: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
                </div>
              </div>

              <div className="space-y-1">
                <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Bio")}</label>
                <textarea rows={2} value={editForm.bio} onChange={(e: any) => setEditForm({ ...editForm, bio: e.target.value })} className="w-full bg-slate-50 dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500 focus:bg-white dark:focus:bg-slate-800"/>
              </div>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                <label className="inline-flex items-center gap-2 text-xs font-normal text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input type="checkbox" checked={editForm.changePassword} onChange={(e: any) => setEditForm({ ...editForm, changePassword: e.target.checked })} className="rounded"/>
                  <span>{t("Change Password")}</span>
                </label>

                {editForm.changePassword && (<div className="mt-3 space-y-3 p-3 rounded border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40">
                    <div className="space-y-1">
                      <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Current Password")}</label>
                      <input type="password" required={editForm.changePassword} value={editForm.currentPassword} onChange={(e: any) => setEditForm({ ...editForm, currentPassword: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500"/>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("New Password")}</label>
                        <input type="password" required={editForm.changePassword} value={editForm.newPassword} onChange={(e: any) => setEditForm({ ...editForm, newPassword: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500"/>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">{t("Confirm Password")}</label>
                        <input type="password" required={editForm.changePassword} value={editForm.confirmPassword} onChange={(e: any) => setEditForm({ ...editForm, confirmPassword: e.target.value })} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-xs font-normal text-slate-900 dark:text-white focus:outline-none focus:border-slate-500"/>
                      </div>
                    </div>
                  </div>)}
              </div>

              {otpRequired && (<div className="p-3 rounded border border-primary/25 dark:border-primary bg-primary/10 dark:bg-primary/90 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-medium text-primary dark:text-primary/80">
                      {t("Security Verification Code Required")}</span>
                    <button type="button" onClick={() => {
                    setOtpRequired(false);
                    setOtpCode('');
                }} className="text-[11px] text-primary dark:text-primary hover:underline cursor-pointer">
                      {t("Cancel OTP")}</button>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400">
                    {t("A 6-digit verification code has been dispatched to your email address to confirm updating your contact details.")}</p>
                  <div className="space-y-1">
                    <label className="block text-xs font-normal text-slate-700 dark:text-slate-300">
                      {t("Enter 6-Digit OTP Code")}{" *"}</label>
                    <input type="text" required maxLength={6} value={otpCode} onChange={(e: any) => setOtpCode(e.target.value.replace(/\D/g, ''))} className="w-full bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded px-3 py-2 text-center text-sm tracking-widest font-mono text-slate-900 dark:text-white focus:outline-none focus:border-slate-500"/>
                  </div>
                </div>)}

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                <button type="button" onClick={handleCloseEdit} className="px-3 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 text-xs font-normal hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
                  {t("Cancel")}</button>
                <button type="submit" disabled={saving || (otpRequired && otpCode.length < 6)} className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white dark:bg-slate-100 dark:hover:bg-white dark:text-slate-900 text-xs font-medium disabled:opacity-50 cursor-pointer">
                  {saving ? 'Saving...' : otpRequired ? 'Verify OTP & Save Profile' : 'Save Profile'}
                </button>
              </div>
            </form>
        </div>)}
    </div>);
}
