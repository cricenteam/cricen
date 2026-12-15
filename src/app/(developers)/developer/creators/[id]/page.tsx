'use client';
import { useState, useEffect, useContext, use } from 'react';
import { useRouter, useParams } from 'next/navigation';
import LoadingScreen from 'src/component/common/LoadingScreen';
import Link from 'next/link';
import { Context } from 'src/component/helper/Context';
import useTranslation from 'next-translate/useTranslation';
export default function CreatorDetailsPage({ params }: any) {
  const { t: __t } = useTranslation('common');
    const router = useRouter();
    const routeParams: any = useParams();
    const creatorId = routeParams?.id || (params ? (typeof params.then === 'function' ? (use(params) as any)?.id : params.id) : null);
    const { user } = useContext<any>(Context);
    const permissions = Array.isArray(user?.permissions) ? user.permissions : [];
    const isOwner = Number(user?.id) === 1 || String(user?.email).toLowerCase() === 'tanvir004006@gmail.com' || permissions.includes('*');
    const isAuthorized = isOwner || permissions.includes('creators') || permissions.includes('creator');
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>(null);
    const [data, setData] = useState<any>(null);
    const [activeTab, setActiveTab] = useState<any>('overview');
    const [actionLoading, setActionLoading] = useState<any>(false);
    const [copiedText, setCopiedText] = useState<any>(null);
    const [showPasswordPanel, setShowPasswordPanel] = useState<any>(false);
    const [newPassword, setNewPassword] = useState<any>('');
    const [confirmPassword, setConfirmPassword] = useState<any>('');
    const [showPasswordText, setShowPasswordText] = useState<any>(false);
    const [passwordLoading, setPasswordLoading] = useState<any>(false);
    const [passwordMsg, setPasswordMsg] = useState<any>('');
    const [passwordErr, setPasswordErr] = useState<any>('');
    const [showEditPanel, setShowEditPanel] = useState<any>(false);
    const [editForm, setEditForm] = useState<any>({
        name: '',
        email: '',
        phone: '',
        country: '',
        city: '',
        address: '',
        is_active: true,
        is_verified: false,
    });
    const [editLoading, setEditLoading] = useState<any>(false);
    const [editMsg, setEditMsg] = useState<any>('');
    const [editErr, setEditErr] = useState<any>('');
    const fetchCreatorDetails = async (isRefresh: any = false) => {
        if (!creatorId)
            return;
        try {
            if (isRefresh)
                setLoading(true);
            setError(null);
            const res = await fetch(`/api/marketing/developer/creators/${creatorId}`);
            const json = await res.json();
            if (json.success) {
                setData(json);
                if (json.creator) {
                    setEditForm({
                        name: json.creator.name || '',
                        email: json.creator.email || '',
                        phone: json.creator.phone || '',
                        country: json.creator.country || '',
                        city: json.creator.city || '',
                        address: json.creator.address || '',
                        is_active: Boolean(json.creator.is_active),
                        is_verified: Boolean(json.creator.is_verified),
                    });
                }
            }
            else {
                setError(json.error || 'Creator not found');
            }
        }
        catch (err: any) {
            console.error('Failed to load creator:', err);
            setError('An error occurred while loading creator details');
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        let ignore = false;
        if (!isAuthorized || !creatorId) {
            return;
        }
        fetch(`/api/marketing/developer/creators/${creatorId}`)
            .then((res: any) => res.json())
            .then((json: any) => {
            if (!ignore) {
                if (json.success) {
                    setData(json);
                    if (json.creator) {
                        setEditForm({
                            name: json.creator.name || '',
                            email: json.creator.email || '',
                            phone: json.creator.phone || '',
                            country: json.creator.country || '',
                            city: json.creator.city || '',
                            address: json.creator.address || '',
                            is_active: Boolean(json.creator.is_active),
                            is_verified: Boolean(json.creator.is_verified),
                        });
                    }
                }
                else {
                    setError(json.error || 'Creator not found');
                }
                setLoading(false);
            }
        })
            .catch((err: any) => {
            if (!ignore) {
                console.error('Failed to load creator:', err);
                setError('An error occurred while loading creator details');
                setLoading(false);
            }
        });
        return () => {
            ignore = true;
        };
    }, [isAuthorized, creatorId]);
    const handleToggleActive = async () => {
        if (!creatorId || !data?.creator)
            return;
        try {
            setActionLoading(true);
            const res = await fetch(`/api/marketing/developer/creators/${creatorId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({ toggle_active: true }),
            });
            const json = await res.json();
            if (json.success) {
                setData((prev: any) => ({
                    ...prev,
                    creator: {
                        ...prev.creator,
                        is_active: json.creator.is_active,
                    },
                }));
            }
            else {
                console.warn(json.error || 'Failed to toggle status');
            }
        }
        catch (err: any) {
            console.error(err);
            console.warn('Error updating creator status');
        }
        finally {
            setActionLoading(false);
        }
    };
    const handleChangePassword = async (e: any) => {
        e.preventDefault();
        setPasswordErr('');
        setPasswordMsg('');
        if (newPassword.length < 6) {
            setPasswordErr('Password must be at least 6 characters long.');
            return;
        }
        if (newPassword !== confirmPassword) {
            setPasswordErr('New password and confirm password do not match.');
            return;
        }
        try {
            setPasswordLoading(true);
            const res = await fetch(`/api/marketing/developer/creators/${creatorId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    action: 'change_password',
                    newPassword,
                }),
            });
            const json = await res.json();
            if (json.success) {
                setPasswordMsg('Creator password changed successfully.');
                setNewPassword('');
                setConfirmPassword('');
                setTimeout(() => {
                    setShowPasswordPanel(false);
                    setPasswordMsg('');
                }, 2000);
            }
            else {
                setPasswordErr(json.error || json.message || 'Failed to change password.');
            }
        }
        catch (err: any) {
            setPasswordErr('Network error while changing creator password.');
        }
        finally {
            setPasswordLoading(false);
        }
    };
    const handleSaveEdit = async (e: any) => {
        e.preventDefault();
        setEditErr('');
        setEditMsg('');
        try {
            setEditLoading(true);
            const res = await fetch(`/api/marketing/developer/creators/${creatorId}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify(editForm),
            });
            const json = await res.json();
            if (json.success) {
                setEditMsg('Creator details updated successfully.');
                setData((prev: any) => ({
                    ...prev,
                    creator: {
                        ...prev.creator,
                        ...json.creator,
                    },
                }));
                setTimeout(() => {
                    setShowEditPanel(false);
                    setEditMsg('');
                }, 1500);
            }
            else {
                setEditErr(json.error || json.message || 'Failed to update creator details.');
            }
        }
        catch (err: any) {
            setEditErr('Network error while updating creator details.');
        }
        finally {
            setEditLoading(false);
        }
    };
    const handleCopy = (text: any, label: any) => {
        navigator.clipboard.writeText(text);
        setCopiedText(label);
        setTimeout(() => setCopiedText(null), 2000);
    };
    if (!isAuthorized && user) {
        return (<div className="min-h-[70vh] flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white border border-secondary/25 rounded p-8 text-center shadow-sm">
          <h2 className="text-xl font-medium text-slate-900 mb-2">{__t("Access Restricted")}</h2>
          <p className="text-sm text-slate-600 mb-6">
            {__t("Inspecting creator details requires the")}{' '}<span className="font-normal text-slate-800 font-mono">{__t("creators")}</span> {__t("permission.")}</p>
          <Link href="/developer" className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-normal transition-colors shadow-sm">
            {__t("Return to Developer Overview")}</Link>
        </div>
      </div>);
    }
    if (loading) {
        return <LoadingScreen fullScreen={false} label="Loading creator profile..."/>;
    }
    if (error || !data?.creator) {
        return (<div className="space-y-6">
        <Link href="/developer/creators" className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors">
          <span>{__t("Back to Creators Directory")}</span>
        </Link>

        <div className="bg-white border border-secondary/25 rounded p-12 text-center shadow-xs">
          <h2 className="text-xl font-medium text-slate-900 mb-2">{__t("Creator Record Not Found")}</h2>
          <p className="text-xs text-slate-500 max-w-md mx-auto mb-6">
            {error || `Unable to locate creator account with ID #${creatorId}. The record might have been deleted.`}
          </p>
          <Link href="/developer/creators" className="inline-flex items-center justify-center px-5 py-2.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-normal transition-colors">
            {__t("Return to Creators Directory")}</Link>
        </div>
      </div>);
    }
    const { creator, activeSubscription, subscriptions = [], purchases = [], websites = [], payments = [], tickets = [], supports = [], stats = {}, canEdit = false, } = data;
    const displayTickets = tickets.length > 0 ? tickets : supports;
    return (<div className="w-full space-y-4">
      <div className="flex items-center justify-between">
        <Link href="/developer/creators" className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900 transition-colors bg-white px-3.5 py-2 rounded border border-slate-200 shadow-xs">
          <span>{__t("Back to Creators Directory")}</span>
        </Link>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => fetchCreatorDetails(true)} className="flex items-center gap-1.5 px-3.5 py-2 rounded border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 text-xs font-normal transition-colors shadow-xs cursor-pointer">
            <span>{__t("Refresh")}</span>
          </button>
          <Link href={`/creator/${creator.id}`} target="_blank" rel="noopener noreferrer" className="px-3 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium transition-colors">
            <span>{__t("Open Creator Panel")}</span>
          </Link>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded p-6 shadow-xs relative overflow-hidden">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl sm:text-3xl font-medium text-slate-900 tracking-tight">
                {creator.name}
              </h1>
              <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 font-normal border border-slate-200">
                {__t("ID: #")}{creator.id}
              </span>

              <span className={`px-2.5 py-0.5 rounded text-[10px] font-medium uppercase border ${creator.is_active
            ? 'bg-primary/10 text-primary border-primary/25'
            : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                {creator.is_active ? 'Active' : 'Suspended'}
              </span>

              {creator.is_verified && (<span className="px-2.5 py-0.5 rounded text-[10px] font-medium uppercase bg-primary/10 text-primary border border-primary/25">
                  {__t("Verified")}</span>)}

              {creator.two_factor_enabled && (<span className="px-2.5 py-0.5 rounded text-[10px] font-medium uppercase bg-secondary/10 text-secondary border border-secondary/25">
                  {__t("2FA Active")}</span>)}
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600 pt-1">
              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">{__t("Email")}{":"}</span>
                <span className="font-mono font-medium text-slate-800">{creator.email}</span>
                <button type="button" onClick={() => handleCopy(creator.email, 'email')} className="text-slate-400 hover:text-slate-700 px-1 py-0.5 text-[11px] underline cursor-pointer">
                  {copiedText === 'email' ? 'Copied' : 'Copy'}
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span className="text-slate-400">{__t("Phone")}{":"}</span>
                <span className="font-mono font-medium text-slate-800">{creator.phone || 'Not provided'}</span>
                {creator.phone && (<button type="button" onClick={() => handleCopy(creator.phone, 'phone')} className="text-slate-400 hover:text-slate-700 px-1 py-0.5 text-[11px] underline cursor-pointer">
                    {copiedText === 'phone' ? 'Copied' : 'Copy'}
                  </button>)}
              </div>

              <div className="flex items-center gap-1.5 text-slate-400">
                <span>
                  {__t("Member since")}{' '}
                  {creator.created_at
            ? new Date(creator.created_at).toLocaleDateString('en-US', {
                month: 'short',
                day: 'numeric',
                year: 'numeric',
            })
            : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => setShowPasswordPanel(true)} className="px-3.5 py-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors cursor-pointer">
              {__t("Change Password")}</button>

            <button type="button" onClick={() => setShowEditPanel(true)} className="px-3.5 py-2 rounded border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-medium transition-colors cursor-pointer">
              {__t("Edit Details")}</button>

            <button type="button" onClick={handleToggleActive} disabled={actionLoading} className={`px-4 py-2 rounded text-xs font-medium transition-all cursor-pointer ${creator.is_active
            ? 'bg-secondary/10 hover:bg-secondary/10 text-secondary border border-secondary/25'
            : 'bg-primary hover:bg-primary text-white'} disabled:opacity-50`}>
              {actionLoading ? 'Updating...' : creator.is_active ? 'Suspend Account' : 'Activate Account'}
            </button>
          </div>
        </div>
      </div>

      {showPasswordPanel && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Change Creator Password")}</h2>
            <button type="button" onClick={() => {
                setShowPasswordPanel(false);
                setPasswordErr('');
                setPasswordMsg('');
            }} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
              {__t("Close")}</button>
          </div>

          {passwordMsg && (<div className="p-2.5 rounded bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80 text-xs font-medium">
              {passwordMsg}
            </div>)}
          {passwordErr && (<div className="p-2.5 rounded bg-secondary/10 dark:bg-secondary/90 border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80 text-xs font-medium">
              {passwordErr}
            </div>)}

          <form onSubmit={handleChangePassword} className="space-y-3 text-xs">
            <div>
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                {__t("New Password")}{" *"}</label>
              <div className="relative">
                <input type={showPasswordText ? 'text' : 'password'} required minLength={6} value={newPassword} onChange={(e: any) => setNewPassword(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800 pr-12"/>
                <button type="button" onClick={() => setShowPasswordText(!showPasswordText)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer font-mono">
                  {showPasswordText ? 'Hide' : 'Show'}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">
                {__t("Confirm New Password")}{" *"}</label>
              <input type={showPasswordText ? 'text' : 'password'} required minLength={6} value={confirmPassword} onChange={(e: any) => setConfirmPassword(e.target.value)} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowPasswordPanel(false)} className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer">
                {__t("Cancel")}</button>
              <button type="submit" disabled={passwordLoading} className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                {passwordLoading ? 'Updating...' : 'Save Password'}
              </button>
            </div>
          </form>
        </div>)}

      {showEditPanel && (<div className="bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{__t("Edit Creator Information")}</h2>
            <button type="button" onClick={() => {
                setShowEditPanel(false);
                setEditErr('');
                setEditMsg('');
            }} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 text-xs cursor-pointer">
              {__t("Close")}</button>
          </div>

          {editMsg && (<div className="p-2.5 rounded bg-primary/10 dark:bg-primary/90 border border-primary/25 dark:border-primary text-primary dark:text-primary/80 text-xs font-medium">
              {editMsg}
            </div>)}
          {editErr && (<div className="p-2.5 rounded bg-secondary/10 dark:bg-secondary/90 border border-secondary/25 dark:border-secondary text-secondary dark:text-secondary/80 text-xs font-medium">
              {editErr}
            </div>)}

          <form onSubmit={handleSaveEdit} className="space-y-3 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Full Name")}{" *"}</label>
                <input type="text" required value={editForm.name} onChange={(e: any) => setEditForm({ ...editForm, name: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Email Address")}{" *"}</label>
                <input type="email" required value={editForm.email} onChange={(e: any) => setEditForm({ ...editForm, email: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-slate-800"/>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Phone Number")}{" *"}</label>
                <input type="text" required value={editForm.phone} onChange={(e: any) => setEditForm({ ...editForm, phone: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white font-mono focus:outline-none focus:border-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Country")}</label>
                <input type="text" value={editForm.country} onChange={(e: any) => setEditForm({ ...editForm, country: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("City")}</label>
                <input type="text" value={editForm.city} onChange={(e: any) => setEditForm({ ...editForm, city: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-700 dark:text-slate-300 mb-1">{__t("Address")}</label>
              <textarea rows={2} value={editForm.address} onChange={(e: any) => setEditForm({ ...editForm, address: e.target.value })} className="w-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 rounded px-3 py-1.5 text-xs text-slate-900 dark:text-white focus:outline-none focus:border-slate-800"/>
            </div>

            <div className="flex items-center gap-6 pt-1">
              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={editForm.is_active} onChange={(e: any) => setEditForm({ ...editForm, is_active: e.target.checked })} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                <span className="text-[11px] text-slate-700 dark:text-slate-300">{__t("Account Active")}</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer">
                <input type="checkbox" checked={editForm.is_verified} onChange={(e: any) => setEditForm({ ...editForm, is_verified: e.target.checked })} className="rounded border-slate-300 text-slate-900 focus:ring-0"/>
                <span className="text-[11px] text-slate-700 dark:text-slate-300">{__t("Email Verified")}</span>
              </label>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-slate-100 dark:border-slate-800">
              <button type="button" onClick={() => setShowEditPanel(false)} className="px-3.5 py-1.5 rounded border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium cursor-pointer">
                {__t("Cancel")}</button>
              <button type="submit" disabled={editLoading} className="px-3.5 py-1.5 rounded bg-slate-900 hover:bg-slate-800 text-white font-medium cursor-pointer disabled:opacity-50">
                {editLoading ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </form>
        </div>)}

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <div className="text-slate-500 text-xs font-normal">{__t("Active Package")}</div>
          <div className="text-lg font-medium text-slate-900 mt-2 truncate">
            {activeSubscription?.package_name || 'No Active Plan'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {activeSubscription
            ? `$${((activeSubscription.price_in_cents || 0) / 100).toFixed(2)} / ${activeSubscription.billing_interval || 'mo'}`
            : 'Free or inactive'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <div className="text-slate-500 text-xs font-normal">{__t("Plan Status")}</div>
          <div className="text-lg font-medium text-slate-900 mt-2 uppercase">
            {activeSubscription?.status || 'INACTIVE'}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {stats.daysRemaining > 0 ? `${stats.daysRemaining} day(s) remaining` : 'Expired or not set'}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <div className="text-slate-500 text-xs font-normal">{__t("Websites")}</div>
          <div className="text-lg font-medium text-slate-900 mt-2">
            {stats.totalWebsites || 0}
            <span className="text-xs font-normal text-slate-400 ml-1">
              / {stats.maxWebsites ? `${stats.maxWebsites} max` : 'Unlimited'}
            </span>
          </div>
          <div className="text-[11px] text-primary mt-0.5 font-medium">
            {websites.filter((w: any) => w.is_published).length} Published site(s)
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs">
          <div className="text-slate-500 text-xs font-normal">{__t("Storage Used")}</div>
          <div className="text-lg font-medium text-slate-900 mt-2">
            {stats.totalStorageMb || 0} {__t("MB")}</div>
          <div className="text-[11px] text-slate-400 mt-0.5">{__t("Assets & site storage")}</div>
        </div>

        <div className="bg-white border border-slate-200 rounded p-4 shadow-xs col-span-2 lg:col-span-1">
          <div className="text-slate-500 text-xs font-normal">{__t("Total Spend")}</div>
          <div className="text-lg font-medium text-slate-900 mt-2">
            {Number(stats.totalSpentUsd || 0) > 0 && Number(stats.totalSpentBdt || 0) > 0 ? (<span>${Number(stats.totalSpentUsd || 0).toFixed(2)} {__t("USD + ৳")}{Number(stats.totalSpentBdt || 0).toLocaleString()} {__t("BDT")}</span>) : Number(stats.totalSpentBdt || 0) > 0 ? (<span>৳{Number(stats.totalSpentBdt || 0).toLocaleString()} {__t("BDT")}</span>) : (<span>${Number(stats.totalSpentUsd || 0).toFixed(2)} {__t("USD")}</span>)}
          </div>
          <div className="text-[11px] text-slate-400 mt-0.5">
            {stats.totalPayments || payments.length} payment transaction(s)
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded p-1.5 shadow-xs flex flex-wrap items-center gap-1 text-xs font-normal">
        <button type="button" onClick={() => setActiveTab('overview')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'overview'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>{__t("Account Overview")}</span>
        </button>

        <button type="button" onClick={() => setActiveTab('purchases')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'purchases'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>Purchases ({purchases.length})</span>
        </button>

        <button type="button" onClick={() => setActiveTab('subscriptions')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'subscriptions'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>Subscriptions ({subscriptions.length})</span>
        </button>

        <button type="button" onClick={() => setActiveTab('payments')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'payments'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>Payments ({payments.length})</span>
        </button>

        <button type="button" onClick={() => setActiveTab('support')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'support'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>Supports ({displayTickets.length})</span>
        </button>

        <button type="button" onClick={() => setActiveTab('websites')} className={`px-4 py-2 rounded transition-all cursor-pointer ${activeTab === 'websites'
            ? 'bg-slate-900 text-white shadow-xs font-medium'
            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'}`}>
          <span>Websites ({websites.length})</span>
        </button>
      </div>

        {activeTab === 'overview' && (<div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      <div className="bg-white border border-slate-200 rounded p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-medium text-slate-900 border-b border-slate-100 pb-3">
          {__t("Identity & Contact Details")}</h3>

        <div className="space-y-3 text-xs">
          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Account ID")}{":"}</span>
            <span className="font-mono font-medium text-slate-800">#{creator.id}</span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Full Name")}{":"}</span>
            <span className="font-normal text-slate-800">{creator.name}</span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Email Address")}{":"}</span>
            <div className="flex items-center gap-1.5 font-mono text-slate-800">
              <span>{creator.email}</span>
              <button type="button" onClick={() => handleCopy(creator.email, 'email')} className="text-slate-400 hover:text-slate-700 underline text-[10px] cursor-pointer">
                {copiedText === 'email' ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Phone Number")}{":"}</span>
            <div className="flex items-center gap-1.5 font-mono text-slate-800">
              <span>{creator.phone || 'Not provided'}</span>
              {creator.phone && (<button type="button" onClick={() => handleCopy(creator.phone, 'phone')} className="text-slate-400 hover:text-slate-700 underline text-[10px] cursor-pointer">
                  {copiedText === 'phone' ? 'Copied' : 'Copy'}
                </button>)}
            </div>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Country")}{":"}</span>
            <span className="text-slate-800">{creator.country || 'Not specified'}</span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("City")}{":"}</span>
            <span className="text-slate-800">{creator.city || 'Not specified'}</span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Address")}{":"}</span>
            <span className="text-slate-800 text-right max-w-xs truncate">{creator.address || 'Not specified'}</span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Registered Date")}{":"}</span>
            <span className="font-mono text-slate-700">
              {creator.created_at ? new Date(creator.created_at).toLocaleString() : '—'}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5">
            <span className="text-slate-500">{__t("Last Profile Update")}{":"}</span>
            <span className="font-mono text-slate-700">
              {creator.updated_at ? new Date(creator.updated_at).toLocaleString() : '—'}
            </span>
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded p-6 shadow-xs space-y-4">
        <h3 className="text-sm font-medium text-slate-900 border-b border-slate-100 pb-3">
          {__t("Security & Access Status")}</h3>

        <div className="space-y-3 text-xs">
          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Account Status")}{":"}</span>
            <span className={`px-2 py-0.5 rounded font-medium uppercase text-[10px] ${creator.is_active
                ? 'bg-primary/10 text-primary border border-primary/25'
                : 'bg-secondary/10 text-secondary border border-secondary/25'}`}>
              {creator.is_active ? 'Active Access' : 'Access Suspended'}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Email Verification")}{":"}</span>
            <span className={`px-2 py-0.5 rounded font-medium uppercase text-[10px] ${creator.is_verified
                ? 'bg-primary/10 text-primary border border-primary/25'
                : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
              {creator.is_verified ? 'Verified Email' : 'Unverified'}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Two-Factor Authentication")}{":"}</span>
            <span className={`px-2 py-0.5 rounded font-medium uppercase text-[10px] ${creator.two_factor_enabled
                ? 'bg-secondary/10 text-secondary border border-secondary/25'
                : 'bg-slate-100 text-slate-600 border border-slate-200'}`}>
              {creator.two_factor_enabled ? '2FA Enabled' : 'Disabled'}
            </span>
          </div>

          <div className="flex justify-between items-center py-1.5 border-b border-slate-50">
            <span className="text-slate-500">{__t("Last Login Timestamp")}{":"}</span>
            <span className="font-mono text-slate-700">
              {creator.last_login_at ? new Date(creator.last_login_at).toLocaleString() : 'Never logged in'}
            </span>
          </div>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between">
            <span className="text-slate-500">{__t("Direct Actions")}{":"}</span>
            <div className="flex items-center gap-2">
              <button type="button" onClick={() => setShowPasswordPanel(true)} className="px-3 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white text-xs font-medium cursor-pointer">
                {__t("Change Password")}</button>
              <button type="button" onClick={() => setShowEditPanel(true)} className="px-3 py-1 rounded border border-slate-300 hover:bg-slate-50 text-slate-800 text-xs font-medium cursor-pointer">
                {__t("Edit Info")}</button>
            </div>
          </div>
        </div>
      </div>
    </div>)}

        {activeTab === 'purchases' && (<div className="bg-white border border-slate-200 rounded overflow-hidden shadow-xs">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-900 text-sm">{__t("Purchase Orders")}</h3>
          <p className="text-xs text-slate-500">{__t("Order invoices and package purchase transactions.")}</p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {purchases.length} purchase(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{__t("Purchase ID")}</th>
              <th className="py-3 px-4">{__t("Order Code")}</th>
              <th className="py-3 px-4">{__t("Package")}</th>
              <th className="py-3 px-4">{__t("Total Amount")}</th>
              <th className="py-3 px-4">{__t("Billing Cycle")}</th>
              <th className="py-3 px-4">{__t("Status")}</th>
              <th className="py-3 px-4">{__t("Coverage Period")}</th>
              <th className="py-3 px-4">{__t("Date")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {purchases.length === 0 ? (<tr>
                <td colSpan={8} className="py-12 text-center text-slate-400">
                  {__t("No purchase order records found for this creator.")}</td>
              </tr>) : (purchases.map((p: any) => (<tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                    #{p.id}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-700">
                    {p.purchase_code || '—'}
                  </td>
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{p.package_name || 'Custom Plan'}</div>
                  </td>
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-900">
                    ${Number(p.total_amount || 0).toFixed(2)}
                  </td>
                  <td className="py-3.5 px-4 capitalize text-slate-600">
                    {p.billing_cycle || 'monthly'}
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${p.status === 'completed' || p.status === 'active'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {p.status}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-600">
                    {p.period_start ? new Date(p.period_start).toLocaleDateString() : '—'}
                    {' → '}
                    {p.period_end ? new Date(p.period_end).toLocaleDateString() : '—'}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {p.created_at ? new Date(p.created_at).toLocaleDateString() : '—'}
                  </td>
                </tr>)))}
          </tbody>
        </table>
      </div>
    </div>)}

        {activeTab === 'subscriptions' && (<div className="bg-white border border-slate-200 rounded overflow-hidden shadow-xs">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-900 text-sm">{__t("Subscription Records")}</h3>
          <p className="text-xs text-slate-500">{__t("Package subscription intervals and lifecycle status.")}</p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {subscriptions.length} subscription(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{__t("Sub ID")}</th>
              <th className="py-3 px-4">{__t("Package")}</th>
              <th className="py-3 px-4">{__t("Status")}</th>
              <th className="py-3 px-4">{__t("Billing Period")}</th>
              <th className="py-3 px-4">{__t("Price / Interval")}</th>
              <th className="py-3 px-4">{__t("Auto Renew")}</th>
              <th className="py-3 px-4">{__t("Activated Date")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {subscriptions.length === 0 ? (<tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  {__t("No subscription records found for this creator.")}</td>
              </tr>) : (subscriptions.map((s: any) => (<tr key={s.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                    #{s.id}
                  </td>

                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{s.package_name || 'Standard Package'}</div>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${s.status === 'active' || s.status === 'ACTIVE' || s.status === 'completed'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {s.status}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-[11px] text-slate-700">
                    {s.current_period_start ? new Date(s.current_period_start).toLocaleDateString() : '—'}
                    {' → '}
                    {s.current_period_end ? new Date(s.current_period_end).toLocaleDateString() : '—'}
                  </td>

                  <td className="py-3.5 px-4 font-mono font-normal text-slate-800">
                    ${((s.price_in_cents || 0) / 100).toFixed(2)} / {s.billing_interval || s.billing_cycle || 'mo'}
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${!s.cancel_at_period_end
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                      {!s.cancel_at_period_end ? 'Active Renew' : 'Canceling'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {s.created_at ? new Date(s.created_at).toLocaleDateString() : '—'}
                  </td>
                </tr>)))}
          </tbody>
        </table>
      </div>
    </div>)}

        {activeTab === 'payments' && (<div className="bg-white border border-slate-200 rounded overflow-hidden shadow-xs">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-900 text-sm">{__t("Payment Transactions")}</h3>
          <p className="text-xs text-slate-500">{__t("History of payments processed for this creator account.")}</p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {payments.length} payment(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{__t("Transaction ID")}</th>
              <th className="py-3 px-4">{__t("Package")}</th>
              <th className="py-3 px-4">{__t("Amount")}</th>
              <th className="py-3 px-4">{__t("Method")}</th>
              <th className="py-3 px-4">{__t("Status")}</th>
              <th className="py-3 px-4">{__t("Transaction Date")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {payments.length === 0 ? (<tr>
                <td colSpan={6} className="py-12 text-center text-slate-400">
                  {__t("No payment transactions recorded for this creator.")}</td>
              </tr>) : (payments.map((p: any) => (<tr key={p.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                    {p.transaction_id || `#${p.id}`}
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="font-normal text-slate-800">
                      {p.package_name || (p.purchase_code ? `Order ${p.purchase_code}` : `Purchase #${p.purchase_id || p.id}`)}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono font-medium text-slate-900">
                    ${((p.amount_in_cents || (p.amount ? p.amount * 100 : 0)) / 100).toFixed(2)}{' '}
                    <span className="text-[10px] text-slate-400">{p.currency || 'USD'}</span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-medium uppercase bg-slate-100 text-slate-700 border border-slate-200">
                      {p.payment_method || 'CARD'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${p.status === 'completed' || p.status === 'COMPLETED' || p.status === 'successful'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                      {p.status}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {p.payment_date || p.created_at ? new Date(p.payment_date || p.created_at).toLocaleString() : '—'}
                  </td>
                </tr>)))}
          </tbody>
        </table>
      </div>
    </div>)}

        {activeTab === 'support' && (<div className="bg-white border border-slate-200 rounded overflow-hidden shadow-xs">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-900 text-sm">{__t("Creator Support Inquiries")}</h3>
          <p className="text-xs text-slate-500">{__t("Tickets and support inquiries submitted by this creator.")}</p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {displayTickets.length} ticket(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{__t("Ticket ID")}</th>
              <th className="py-3 px-4">{__t("Subject")}</th>
              <th className="py-3 px-4">{__t("Priority")}</th>
              <th className="py-3 px-4">{__t("Status")}</th>
              <th className="py-3 px-4">{__t("Submitted Date")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayTickets.length === 0 ? (<tr>
                <td colSpan={5} className="py-12 text-center text-slate-400">
                  {__t("No support tickets submitted by this creator.")}</td>
              </tr>) : (displayTickets.map((t: any) => (<tr key={t.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4 font-mono font-medium text-slate-800">
                    {t.ticket_number || `#${t.id}`}
                  </td>

                  <td className="py-3.5 px-4 font-normal text-slate-900 max-w-xs truncate">
                    {t.subject}
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${t.priority === 'urgent'
                    ? 'bg-secondary/10 text-secondary border-secondary/25'
                    : t.priority === 'high'
                        ? 'bg-secondary/10 text-secondary border-secondary/25'
                        : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {t.priority || 'Normal'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${t.status === 'open'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : t.status === 'resolved'
                        ? 'bg-primary/10 text-primary border-primary/25'
                        : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {t.status || 'open'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {t.created_at ? new Date(t.created_at).toLocaleDateString() : '—'}
                  </td>
                </tr>)))}
          </tbody>
        </table>
      </div>
    </div>)}

        {activeTab === 'websites' && (<div className="bg-white border border-slate-200 rounded overflow-hidden shadow-xs">
      <div className="p-4 border-b border-slate-200 flex items-center justify-between">
        <div>
          <h3 className="font-medium text-slate-900 text-sm">{__t("Hosted Websites")}</h3>
          <p className="text-xs text-slate-500">{__t("Website deployments managed by this creator.")}</p>
        </div>
        <span className="text-xs font-medium px-2.5 py-1 rounded bg-slate-100 text-slate-700 border border-slate-200">
          {websites.length} website(s)
        </span>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="bg-slate-50 text-slate-600 font-medium uppercase text-[10px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="py-3 px-4">{__t("Website Name")}</th>
              <th className="py-3 px-4">{__t("Subdomain / Domain")}</th>
              <th className="py-3 px-4">{__t("Status")}</th>
              <th className="py-3 px-4">{__t("Storage Used")}</th>
              <th className="py-3 px-4">{__t("Published")}</th>
              <th className="py-3 px-4">{__t("Created Date")}</th>
              <th className="py-3 px-4 text-right">{__t("Actions")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {websites.length === 0 ? (<tr>
                <td colSpan={7} className="py-12 text-center text-slate-400">
                  {__t("No websites have been created by this creator yet.")}</td>
              </tr>) : (websites.map((w: any) => (<tr key={w.id} className="hover:bg-slate-50 transition-colors">
                  <td className="py-3.5 px-4">
                    <div className="font-medium text-slate-900">{w.name}</div>
                    <div className="text-[11px] text-slate-400 font-mono">{__t("ID: #")}{w.id}</div>
                  </td>

                  <td className="py-3.5 px-4 font-mono">
                    <div className="text-slate-800 font-normal">{w.subdomain}</div>
                    {w.custom_domain && (<div className="text-[11px] text-slate-500">
                        {w.custom_domain}
                      </div>)}
                  </td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${w.status === 'active' || w.status === 'ACTIVE'
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-secondary/10 text-secondary border-secondary/25'}`}>
                      {w.status || 'ACTIVE'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-700">
                    {w.storage_used_mb || 0} {__t("MB")}</td>

                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase border ${w.is_published
                    ? 'bg-primary/10 text-primary border-primary/25'
                    : 'bg-slate-100 text-slate-600 border-slate-200'}`}>
                      {w.is_published ? 'Published' : 'Draft'}
                    </span>
                  </td>

                  <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                    {w.created_at ? new Date(w.created_at).toLocaleDateString() : '—'}
                  </td>

                  <td className="py-3.5 px-4 text-right">
                    <Link href={`/developer/websites/${w.id}`} className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 text-xs font-normal transition-colors">
                      <span>{__t("Manage Site")}</span>
                    </Link>
                  </td>
                </tr>)))}
          </tbody>
        </table>
      </div>
    </div>)}
    </div>);
}
