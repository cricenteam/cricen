'use client';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useCreator } from '../layout';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
function parseUserAgent(ua: any) {
    if (!ua || ua === 'Unknown')
        return { browser: 'Browser', os: 'Device', label: 'Web Browser' };
    let browser = 'Browser';
    if (/edg/i.test(ua))
        browser = 'Edge';
    else if (/opr\/|opera/i.test(ua))
        browser = 'Opera';
    else if (/chrome|crios/i.test(ua))
        browser = 'Chrome';
    else if (/firefox|fxios/i.test(ua))
        browser = 'Firefox';
    else if (/safari/i.test(ua))
        browser = 'Safari';
    let os = '';
    if (/windows/i.test(ua))
        os = 'Windows';
    else if (/macintosh|mac os x/i.test(ua))
        os = 'macOS';
    else if (/linux/i.test(ua))
        os = 'Linux';
    else if (/android/i.test(ua))
        os = 'Android';
    else if (/iphone|ipad|ipod/i.test(ua))
        os = 'iOS';
    const label = os ? `${browser} on ${os}` : browser;
    return { browser, os, label };
}
function formatDate(isoStr: any) {
    if (!isoStr)
        return 'Active just now';
    try {
        const d = new Date(isoStr);
        return d.toLocaleString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
        });
    }
    catch (_: any) {
        return 'Recent';
    }
}
export default function CreatorSettingsPage() {
  const { t } = useTranslation('common');
    const router = useRouter();
    const { creator, creatorId, refetch } = useCreator();
    const [currentPassword, setCurrentPassword] = useState<any>('');
    const [newPassword, setNewPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [twoFactor, setTwoFactor] = useState<any>(Boolean(creator?.two_factor_enabled));
    const [changingPass, setChangingPass] = useState<any>(false);
    const [toggling2fa, setToggling2fa] = useState<any>(false);
    const [passMsg, setPassMsg] = useState<any>('');
    const [passErr, setPassErr] = useState<any>('');
    const [tfaMsg, setTfaMsg] = useState<any>('');
    const [sessionsList, setSessionsList] = useState<any>([]);
    const [loadingSessions, setLoadingSessions] = useState<any>(true);
    const [revokingSessionId, setRevokingSessionId] = useState<any>(null);
    const [revokingAll, setRevokingAll] = useState<any>(false);
    const [sessionMsg, setSessionMsg] = useState<any>('');
    const [sessionErr, setSessionErr] = useState<any>('');
    const fetchSessions = useCallback(async () => {
        try {
            setLoadingSessions(true);
            setSessionErr('');
            const res = await fetch(`/api/marketing/creator/sessions?creatorId=${creatorId}`);
            if (res.status === 401) {
                router.replace('/creator/login');
                return;
            }
            const data = await res.json();
            const list = data.sessions || data.sessionsList;
            if (data.success && Array.isArray(list)) {
                setSessionsList(list.map((s: any) => ({
                    ...s,
                    isCurrent: Boolean(s.isCurrent || s.is_current),
                })));
            }
            else {
                setSessionErr(data.error || 'Failed to load logged-in devices.');
            }
        }
        catch (_: any) {
            setSessionErr('Network error while checking active sessions.');
        }
        finally {
            setLoadingSessions(false);
        }
    }, [creatorId, router]);
    useEffect(() => {
        fetchSessions();
    }, [fetchSessions]);
    const [confirmSessionId, setConfirmSessionId] = useState<any>(null);
    const [confirmRevokeAll, setConfirmRevokeAll] = useState<boolean>(false);
    const handleRevokeSession = async (sessionId: any) => {
        setRevokingSessionId(sessionId);
        setSessionMsg('');
        setSessionErr('');
        try {
            const res = await fetch('/api/marketing/creator/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'revoke_session',
                    sessionId,
                    creatorId: Number(creatorId),
                }),
            });
            const data = await res.json();
            if (data.success) {
                setConfirmSessionId(null);
                if (data.isCurrent) {
                    router.replace('/creator/login');
                    return;
                }
                setSessionMsg('Device logged out successfully.');
                await fetchSessions();
            }
            else {
                setSessionErr(data.error || 'Failed to log out device.');
            }
        }
        catch {
            setSessionErr('Network error revoking session.');
        }
        finally {
            setRevokingSessionId(null);
        }
    };
    const handleRevokeAllOtherSessions = async () => {
        setRevokingAll(true);
        setSessionMsg('');
        setSessionErr('');
        try {
            const res = await fetch('/api/marketing/creator/sessions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'revoke_all_others',
                    creatorId: Number(creatorId),
                }),
            });
            const data = await res.json();
            if (data.success) {
                setConfirmRevokeAll(false);
                setSessionMsg(`Logged out ${data.revokedCount} other device(s) successfully.`);
                await fetchSessions();
            }
            else {
                setSessionErr(data.error || 'Failed to log out other devices.');
            }
        }
        catch {
            setSessionErr('Network error revoking other devices.');
        }
        finally {
            setRevokingAll(false);
        }
    };
    const handleChangePassword = async (e: any) => {
        e.preventDefault();
        setPassMsg('');
        setPassErr('');
        if (newPassword.length < 6) {
            setPassErr('New password must be at least 6 characters.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPassErr('New password and confirmation do not match.');
            return;
        }
        setChangingPass(true);
        try {
            const res = await fetch('/api/marketing/creator', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'change_password',
                    creatorId: Number(creatorId),
                    currentPassword,
                    newPassword,
                }),
            });
            const json = await res.json();
            if (json.success) {
                setPassMsg('Password updated successfully.');
                setCurrentPassword('');
                setNewPassword('');
                setConfirmPassword('');
            }
            else {
                setPassErr(json.error || 'Failed to change password.');
            }
        }
        catch {
            setPassErr('Network error while updating password.');
        }
        finally {
            setChangingPass(false);
        }
    };
    const handleToggle2FA = async () => {
        setToggling2fa(true);
        setTfaMsg('');
        try {
            const nextState = !twoFactor;
            const res = await fetch('/api/marketing/creator', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    action: 'toggle_2fa',
                    creatorId: Number(creatorId),
                    enabled: nextState,
                }),
            });
            const json = await res.json();
            if (json.success) {
                setTwoFactor(nextState);
                setTfaMsg(`Two-factor authentication is now ${nextState ? 'enabled' : 'disabled'}.`);
                if (refetch)
                    await refetch();
            }
            else {
                console.warn(json.error || 'Failed to toggle 2FA.');
            }
        }
        catch {
            console.warn('Network error updating 2FA.');
        }
        finally {
            setToggling2fa(false);
        }
    };
    const otherSessionsCount = sessionsList.filter((s: any) => !s.isCurrent && !s.is_current).length;
    return (<div className="w-full space-y-4 text-xs text-slate-800">
      <div className="bg-white border border-slate-200 rounded p-4">
        <h1 className="text-base font-semibold text-slate-900">{t("Security & Login Sessions")}</h1>
        <p className="text-slate-500 text-xs mt-0.5">
          {t("Manage your account credentials, active device logins, and two-factor protection.")}</p>
      </div>

      {sessionMsg && (<div className="p-3 rounded bg-primary/10 border border-primary/20 text-primary font-medium">
          {sessionMsg}
        </div>)}
      {sessionErr && (<div className="p-3 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
          {sessionErr}
        </div>)}

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t("Active Devices & Sessions")}</h2>
            <p className="text-[11px] text-slate-500">
              {t("Verified active login sessions in your database.")}</p>
          </div>

          {otherSessionsCount > 0 && (confirmRevokeAll ? (<div className="inline-flex items-center gap-1.5">
              <button type="button" disabled={revokingAll} onClick={handleRevokeAllOtherSessions} className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary/90 text-white font-medium cursor-pointer disabled:opacity-50">
                {revokingAll ? 'Logging Out...' : `Confirm Sign Out (${otherSessionsCount})`}
              </button>
              <button type="button" onClick={() => setConfirmRevokeAll(false)} className="px-2 py-1 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 font-medium cursor-pointer">
                {t("Cancel")}</button>
            </div>) : (<button type="button" onClick={() => setConfirmRevokeAll(true)} className="px-2.5 py-1 rounded border border-secondary/30 text-secondary hover:bg-secondary/10 font-medium cursor-pointer">
              {`Log Out Other Devices (${otherSessionsCount})`}
            </button>))}
        </div>

        {loadingSessions ? (<LoadingScreen fullScreen={false} size="sm" label="Checking device sessions..."/>) : sessionsList.length === 0 ? (<div className="py-6 text-center text-slate-400">{t("No active login sessions recorded.")}</div>) : (<div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 text-[10px] uppercase font-semibold">
                  <th className="pb-2">{t("Device & Browser")}</th>
                  <th className="pb-2">{t("IP Address")}</th>
                  <th className="pb-2">{t("Last Active")}</th>
                  <th className="pb-2">{t("Expires")}</th>
                  <th className="pb-2 text-right">{t("Action")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 font-normal text-slate-700">
                {sessionsList.map((s: any) => {
                const ua = parseUserAgent(s.user_agent);
                const isRevokingThis = revokingSessionId === s.id;
                const isCurrent = Boolean(s.isCurrent || s.is_current);
                return (<tr key={s.id} className="hover:bg-slate-50">
                      <td className="py-2.5 font-medium text-slate-900">
                        {ua.label}
                        {isCurrent && (<span className="ml-2 text-[9px] font-medium px-1.5 py-0.2 rounded border bg-primary/10 text-primary border-primary/20">
                            {t("Current Device")}</span>)}
                      </td>
                      <td className="py-2.5 font-mono text-slate-500 text-[11px]">
                        {s.ip_address || '127.0.0.1'}
                      </td>
                      <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                        {formatDate(s.last_active_at || s.created_at)}
                      </td>
                      <td className="py-2.5 text-slate-500 font-mono text-[11px]">
                        {s.expires_at ? new Date(s.expires_at).toLocaleDateString() : '—'}
                      </td>
                      <td className="py-2.5 text-right">
                        {confirmSessionId === s.id ? (<span className="inline-flex items-center gap-1.5">
                            <button type="button" disabled={isRevokingThis} onClick={() => handleRevokeSession(s.id)} className="px-2 py-0.5 rounded bg-secondary hover:bg-secondary/90 text-white text-[10px] font-medium cursor-pointer disabled:opacity-50">
                              {isRevokingThis ? 'Revoking...' : 'Confirm'}
                            </button>
                            <button type="button" onClick={() => setConfirmSessionId(null)} className="px-1.5 py-0.5 rounded border border-slate-300 text-slate-600 hover:bg-slate-100 text-[10px] cursor-pointer">
                              {t("Cancel")}</button>
                          </span>) : (<button type="button" disabled={isRevokingThis} onClick={() => setConfirmSessionId(s.id)} className="text-secondary hover:underline font-medium cursor-pointer disabled:opacity-50">
                            {isCurrent ? 'Sign Out' : 'Revoke'}
                          </button>)}
                      </td>
                    </tr>);
            })}
              </tbody>
            </table>
          </div>)}
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="border-b border-slate-100 pb-2">
          <h2 className="text-sm font-semibold text-slate-900">{t("Change Password")}</h2>
        </div>

        {passMsg && (<div className="p-2.5 rounded bg-primary/10 border border-primary/20 text-primary font-medium">
            {passMsg}
          </div>)}
        {passErr && (<div className="p-2.5 rounded bg-secondary/10 border border-secondary/30 text-secondary font-medium">
            {passErr}
          </div>)}

        <form onSubmit={handleChangePassword} className="space-y-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-700 mb-1">
              {t("Current Password")}{" *"}</label>
            <input type="password" required value={currentPassword} onChange={(e: any) => setCurrentPassword(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                {t("New Password")}{" *"}</label>
              <input type="password" required minLength={6} value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-slate-700 mb-1">
                {t("Confirm New Password")}{" *"}</label>
              <input type="password" required minLength={6} value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="w-full bg-white border border-slate-300 rounded px-3 py-1.5 text-xs text-slate-900 focus:outline-none focus:border-slate-800"/>
            </div>
          </div>

          <div className="pt-1 flex items-center justify-end">
            <button type="submit" disabled={changingPass} className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
              {changingPass ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white border border-slate-200 rounded p-4 space-y-3">
        <div className="border-b border-slate-100 pb-2 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{t("Two-Factor Authentication")}</h2>
            <p className="text-[11px] text-slate-500">
              {t("Require a secondary verification code when logging in.")}</p>
          </div>

          <span className={`text-[9px] font-medium px-1.5 py-0.2 rounded border ${twoFactor
            ? 'bg-primary/10 text-primary border-primary/20'
            : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
            {twoFactor ? 'Enabled' : 'Disabled'}
          </span>
        </div>

        {tfaMsg && (<div className="p-2.5 rounded bg-primary/10 border border-primary/20 text-primary font-medium">
            {tfaMsg}
          </div>)}

        <div className="flex items-center justify-between pt-1">
          <span className="text-slate-600 text-xs">
            {twoFactor
            ? '2FA is active on your account.'
            : 'Add an extra security layer to protect against unauthorized logins.'}
          </span>

          <button type="button" disabled={toggling2fa} onClick={handleToggle2FA} className={`px-3 py-1.5 rounded font-medium text-xs cursor-pointer ${twoFactor
            ? 'border border-slate-300 text-slate-700 hover:bg-slate-50'
            : 'bg-slate-900 hover:bg-slate-800 text-white'}`}>
            {toggling2fa ? 'Processing...' : twoFactor ? 'Disable 2FA' : 'Enable 2FA'}
          </button>
        </div>
      </div>
    </div>);
}
