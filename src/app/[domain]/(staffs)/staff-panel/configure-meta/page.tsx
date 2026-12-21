'use client';
import React, { useState, useEffect } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { FiCheckCircle, FiAlertCircle, FiSave, FiTrash2, FiEye, FiEyeOff, FiRefreshCw, FiCopy, FiCheck, FiExternalLink, FiMessageSquare } from 'react-icons/fi';
import { FaFacebook, FaInstagram, FaWhatsapp } from 'react-icons/fa';
import useTranslation from 'next-translate/useTranslation';
export default function ConfigureMetaPage() {
  const { t } = useTranslation('common');
    const params: any = useParams();
    const domain = params?.domain || '';
    const [loading, setLoading] = useState<any>(true);
    const [saving, setSaving] = useState<any>(false);
    const [statusMessage, setStatusMessage] = useState<any>(null);
    const [errorMessage, setErrorMessage] = useState<any>(null);
    const [copiedWebhook, setCopiedWebhook] = useState<any>(false);
    const [metaWebhookVerifyToken, setMetaWebhookVerifyToken] = useState<any>('');
    const [metaAppSecret, setMetaAppSecret] = useState<any>('');
    const [metaAppId, setMetaAppId] = useState<any>('');
    const [metaPageAccessToken, setMetaPageAccessToken] = useState<any>('');
    const [whatsappPhoneNumberId, setWhatsappPhoneNumberId] = useState<any>('');
    const [isActive, setIsActive] = useState<any>(true);
    const [showSecret, setShowSecret] = useState<any>(false);
    const [showToken, setShowToken] = useState<any>(false);
    const [isConfigured, setIsConfigured] = useState<any>(false);
    const [confirmClear, setConfirmClear] = useState<boolean>(false);
    const [webhookCallbackUrl, setWebhookCallbackUrl] = useState<any>('');
    const [updatedAt, setUpdatedAt] = useState<any>(null);
    const inboxBase = domain ? `/${domain}/staff-panel` : '/staff-panel';
    useEffect(() => {
        fetchMetaConfig();
    }, [domain]);
    const fetchMetaConfig = async () => {
        setLoading(true);
        setErrorMessage(null);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/configure/meta`);
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to load Meta configuration.');
            }
            setWebhookCallbackUrl(data.webhookCallbackUrl || '');
            if (data.meta) {
                setMetaWebhookVerifyToken(data.meta.meta_webhook_verify_token || '');
                setMetaAppSecret(data.meta.meta_app_secret || '');
                setMetaAppId(data.meta.meta_app_id || '');
                setMetaPageAccessToken(data.meta.meta_page_access_token || '');
                setWhatsappPhoneNumberId(data.meta.whatsapp_phone_number_id || '');
                setIsActive(Boolean(data.meta.is_active));
                setIsConfigured(Boolean(data.configured));
                setUpdatedAt(data.meta.updated_at);
            }
            else {
                setMetaWebhookVerifyToken('');
                setMetaAppSecret('');
                setMetaAppId('');
                setMetaPageAccessToken('');
                setWhatsappPhoneNumberId('');
                setIsActive(true);
                setIsConfigured(false);
                setUpdatedAt(null);
            }
        }
        catch (err: any) {
            console.error('Failed to load Meta configuration:', err);
            setErrorMessage(err?.message || 'Failed to connect to Meta configuration service.');
        }
        finally {
            setLoading(false);
        }
    };
    const handleSave = async (e: any) => {
        e.preventDefault();
        setSaving(true);
        setStatusMessage(null);
        setErrorMessage(null);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/configure/meta`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    meta_webhook_verify_token: metaWebhookVerifyToken,
                    meta_app_secret: metaAppSecret,
                    meta_app_id: metaAppId,
                    meta_page_access_token: metaPageAccessToken,
                    whatsapp_phone_number_id: whatsappPhoneNumberId,
                    is_active: isActive
                })
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to save Meta configuration.');
            }
            setStatusMessage('Meta integration keys saved successfully.');
            setIsConfigured(true);
            if (data.meta) {
                setMetaWebhookVerifyToken(data.meta.meta_webhook_verify_token || '');
                setMetaAppSecret(data.meta.meta_app_secret || '');
                setMetaAppId(data.meta.meta_app_id || '');
                setMetaPageAccessToken(data.meta.meta_page_access_token || '');
                setWhatsappPhoneNumberId(data.meta.whatsapp_phone_number_id || '');
                setIsActive(Boolean(data.meta.is_active));
                setUpdatedAt(data.meta.updated_at);
            }
            setTimeout(() => setStatusMessage(null), 4000);
        }
        catch (err: any) {
            setErrorMessage(err.message);
        }
        finally {
            setSaving(false);
        }
    };
    const handleClear = async () => {
        setSaving(true);
        setErrorMessage(null);
        try {
            const res = await fetch(`/api/${domain}/staff-panel/configure/meta`, {
                method: 'DELETE'
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to clear Meta configuration.');
            }
            setMetaWebhookVerifyToken('');
            setMetaAppSecret('');
            setMetaAppId('');
            setMetaPageAccessToken('');
            setWhatsappPhoneNumberId('');
            setIsActive(true);
            setUpdatedAt(null);
            setIsConfigured(false);
            setConfirmClear(false);
            setStatusMessage('Meta configuration removed.');
            setTimeout(() => setStatusMessage(null), 3000);
        }
        catch (err: any) {
            setErrorMessage(err.message);
        }
        finally {
            setSaving(false);
        }
    };
    const generateRandomVerifyToken = () => {
        const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        let token = 'meta_verify_';
        for (let i = 0; i < 24; i++) {
            token += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        setMetaWebhookVerifyToken(token);
    };
    const copyWebhookUrl = () => {
        if (!webhookCallbackUrl)
            return;
        navigator.clipboard.writeText(webhookCallbackUrl);
        setCopiedWebhook(true);
        setTimeout(() => setCopiedWebhook(false), 2000);
    };
    if (loading && !isConfigured && !metaAppId && !metaWebhookVerifyToken && !errorMessage) {
        return (
          <div className="w-full py-20 flex flex-col items-center justify-center">
            <div className="loader loader-md" role="status" aria-label={t("Loading")} />
          </div>
        );
    }
    return (<div className="w-full space-y-6 pb-10">
      {statusMessage && (<div className="p-4 rounded-2xl text-xs bg-secondary-soft border border-secondary-border text-secondary flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiCheckCircle className="text-base text-secondary shrink-0"/>
            <span className="font-medium">{statusMessage}</span>
          </div>
          <button onClick={() => setStatusMessage(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            {t("&times")}{";"}</button>
        </div>)}
      {errorMessage && (<div className="p-4 rounded-2xl text-xs bg-primary-soft border border-primary-border text-primary flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FiAlertCircle className="text-base text-primary shrink-0"/>
            <span className="font-medium">{errorMessage}</span>
          </div>
          <button onClick={() => setErrorMessage(null)} className="cursor-pointer opacity-70 hover:opacity-100">
            {t("&times")}{";"}</button>
        </div>)}

      <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-primary text-xs font-bold uppercase tracking-wider mb-1">
            <FiMessageSquare /> {t("System Configuration")}</div>
          <h1 className="text-2xl sm:text-3xl font-bold text-fg tracking-tight">
            {t("Meta Platform Configuration")}</h1>
          <p className="text-xs sm:text-sm text-fg-subtle mt-1 max-w-2xl">
            {t("Configure Meta App environment keys to receive customer messages and send automated or staff replies via Facebook, Instagram, and WhatsApp Cloud.")}</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={fetchMetaConfig} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl bg-surface-muted hover:bg-surface-muted bg-surface-hover text-fg-muted text-fg text-xs sm:text-sm font-semibold transition-all cursor-pointer">
            <FiRefreshCw className={loading ? 'animate-spin' : ''}/> {t("Refresh Status")}</button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Facebook Messenger")}</p>
            <FaFacebook className="text-primary" size={18}/>
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`text-base font-bold ${metaPageAccessToken ? 'text-secondary' : 'text-fg-subtle'}`}>
              {metaPageAccessToken ? 'Outbound Ready' : 'Token Required'}
            </span>
            <Link href={`${inboxBase}/message-facebook`} className="text-xs text-primary hover:underline flex items-center gap-1 font-medium">
              {t("Open")}{' '}<FiExternalLink />
            </Link>
          </div>
          <p className="text-[11px] text-fg-subtle mt-1">{t("Page messaging webhook")}</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Instagram Direct")}</p>
            <FaInstagram className="text-primary" size={18}/>
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`text-base font-bold ${metaPageAccessToken ? 'text-secondary' : 'text-fg-subtle'}`}>
              {metaPageAccessToken ? 'Outbound Ready' : 'Token Required'}
            </span>
            <Link href={`${inboxBase}/message-instagram`} className="text-xs text-primary hover:underline flex items-center gap-1 font-medium">
              {t("Open")}{' '}<FiExternalLink />
            </Link>
          </div>
          <p className="text-[11px] text-fg-subtle mt-1">{t("Instagram professional DM")}</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5">
          <div className="flex items-center justify-between">
            <p className="text-[11px] uppercase font-semibold text-fg-subtle tracking-wider">{t("WhatsApp Cloud")}</p>
            <FaWhatsapp className="text-secondary" size={18}/>
          </div>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`text-base font-bold ${whatsappPhoneNumberId && metaPageAccessToken ? 'text-secondary' : 'text-fg-subtle'}`}>
              {whatsappPhoneNumberId && metaPageAccessToken ? 'Connected' : 'Phone Required'}
            </span>
            <Link href={`${inboxBase}/message-whatsapp`} className="text-xs text-secondary hover:underline flex items-center gap-1 font-medium">
              {t("Open")}{' '}<FiExternalLink />
            </Link>
          </div>
          <p className="text-[11px] text-fg-subtle mt-1">{t("Official Cloud API phone")}</p>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5">
          <p className="text-[11px] uppercase font-semibold text-fg-subtle tracking-wider">{t("Inbound Webhook")}</p>
          <div className="flex items-baseline justify-between mt-2">
            <span className={`text-base font-bold ${metaWebhookVerifyToken && metaAppSecret ? 'text-secondary' : 'text-secondary'}`}>
              {metaWebhookVerifyToken && metaAppSecret ? 'Verified' : 'Incomplete'}
            </span>
            <span className={`text-xs font-medium ${isActive && isConfigured ? 'text-secondary' : 'text-fg-subtle'}`}>
              {!isConfigured ? 'Unconfigured' : isActive ? 'Active' : 'Paused'}
            </span>
          </div>
          <p className="text-[11px] text-fg-subtle mt-1">{t("Handshake signature ready")}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-surface border border-border rounded-3xl p-6 space-y-6">
          <div className="pb-4 border-b border-border flex items-center justify-between">
            <div>
              <h2 className="text-base font-bold text-fg flex items-center gap-2">
                <FiMessageSquare className="text-primary"/> {t("Meta Platform Credentials")}</h2>
              <p className="text-xs text-fg-subtle mt-1">
                {t("Configure your Meta App environment keys to receive customer messages and send automated or staff replies via Facebook, Instagram, and WhatsApp.")}</p>
            </div>
            {isConfigured && (
              confirmClear ? (
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleClear} disabled={saving} className="text-xs bg-primary hover:bg-primary-dark text-light px-3 py-1.5 rounded-xl font-semibold cursor-pointer disabled:opacity-50">
                    {t("Confirm Clear")}</button>
                  <button type="button" onClick={() => setConfirmClear(false)} className="text-xs bg-surface-muted bg-surface-hover text-fg-muted px-3 py-1.5 rounded-xl font-medium cursor-pointer">
                    {t("Cancel")}</button>
                </div>
              ) : (
                <button type="button" onClick={() => setConfirmClear(true)} className="text-xs text-primary hover:text-primary flex items-center gap-1 cursor-pointer font-medium px-3 py-1.5 rounded-xl hover:bg-primary-soft transition">
                  <FiTrash2 /> {t("Clear Config")}</button>
              )
            )}
          </div>

          <form onSubmit={handleSave} className="space-y-6">
            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle border-b border-border pb-2">
                Meta Message Receiver (Inbound Webhooks)
              </h3>

              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1">
                  {t("META_APP_ID")}</label>
                <input type="text" value={metaAppId} onChange={(e: any) => setMetaAppId(e.target.value)} className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary transition"/>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("Found in your Meta App Dashboard under App Settings → Basic.")}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1">
                  {t("META_APP_SECRET")}</label>
                <div className="relative">
                  <input type={showSecret ? 'text' : 'password'} value={metaAppSecret} onChange={(e: any) => setMetaAppSecret(e.target.value)} className="w-full text-xs font-mono px-3.5 py-2.5 pr-10 rounded-xl border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary transition"/>
                  <button type="button" onClick={() => setShowSecret(!showSecret)} className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer">
                    {showSecret ? <FiEyeOff size={15}/> : <FiEye size={15}/>}
                  </button>
                </div>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("Used for HMAC SHA256 signature verification (X-Hub-Signature-256) of incoming webhook payloads.")}</p>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-semibold text-fg-muted">
                    {t("META_WEBHOOK_VERIFY_TOKEN")}</label>
                  <button type="button" onClick={generateRandomVerifyToken} className="text-xs text-primary hover:underline cursor-pointer font-medium">
                    {t("Generate Random Token")}</button>
                </div>
                <input type="text" value={metaWebhookVerifyToken} onChange={(e: any) => setMetaWebhookVerifyToken(e.target.value)} className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary transition"/>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("The secret verification handshake string entered into your Meta App Webhook subscription.")}</p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle border-b border-border pb-2">
                Meta Message Reply / Outbound (Optional)
              </h3>

              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1">
                  {t("META_PAGE_ACCESS_TOKEN")}</label>
                <div className="relative">
                  <input type={showToken ? 'text' : 'password'} value={metaPageAccessToken} onChange={(e: any) => setMetaPageAccessToken(e.target.value)} className="w-full text-xs font-mono px-3.5 py-2.5 pr-10 rounded-xl border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary transition"/>
                  <button type="button" onClick={() => setShowToken(!showToken)} className="absolute right-3 top-1/2 -translate-y-1/2 text-fg-subtle hover:text-fg-muted hover:text-fg cursor-pointer">
                    {showToken ? <FiEyeOff size={15}/> : <FiEye size={15}/>}
                  </button>
                </div>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("Permanent Page Access Token with")}{' '}<span className="font-mono text-fg-muted text-fg-subtle">{t("pages_messaging")}</span> &amp; <span className="font-mono text-fg-muted text-fg-subtle">{t("instagram_manage_messages")}</span> {t("permissions.")}</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-fg-muted mb-1">
                  {t("WHATSAPP_PHONE_NUMBER_ID")}</label>
                <input type="text" value={whatsappPhoneNumberId} onChange={(e: any) => setWhatsappPhoneNumberId(e.target.value)} className="w-full text-xs font-mono px-3.5 py-2.5 rounded-xl border border-border bg-surface bg-surface-hover text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-2 focus:ring-primary transition"/>
                <p className="text-[11px] text-fg-subtle mt-1">
                  {t("Found in Meta Developer Portal → WhatsApp → API Setup → Phone Number ID.")}</p>
              </div>
            </div>

            <div className="pt-3 flex items-center justify-between border-t border-border">
              <div>
                <p className="text-xs font-semibold text-fg">{t("Active Meta Messaging Service")}</p>
                <p className="text-[11px] text-fg-subtle">
                  {t("Enable or temporarily deactivate message handling and automated replies for this portal.")}</p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer">
                <input type="checkbox" checked={isActive} onChange={(e: any) => setIsActive(e.target.checked)} className="sr-only peer"/>
                <div className="w-10 h-6 bg-surface-muted peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-light after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-light after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
              </label>
            </div>

            <div className="pt-2 flex justify-end">
              <button type="submit" disabled={saving || loading} className="px-5 py-2.5 rounded-2xl text-xs font-semibold bg-primary hover:bg-primary-dark text-light transition flex items-center gap-2 cursor-pointer disabled:opacity-50">
                <FiSave /> {saving ? 'Saving...' : 'Save Meta Configuration'}
              </button>
            </div>
          </form>
        </div>

        <div className="space-y-6">
          <div className="bg-surface border border-border rounded-3xl p-6 space-y-4">
            <h3 className="text-base font-bold text-fg">{t("Webhook Setup Guide")}</h3>
            <p className="text-xs text-fg-subtle">
              {t("Paste this Callback URL and your")}{' '}<span className="font-semibold text-fg-muted">{t("META_WEBHOOK_VERIFY_TOKEN")}</span> into the Meta Developer Console:
            </p>

            <div>
              <label className="block text-[11px] uppercase font-semibold text-fg-subtle tracking-wider mb-1">
                {t("Callback URL")}</label>
              <div className="flex items-center gap-1.5">
                <input type="text" readOnly value={webhookCallbackUrl || `https://${domain}/api/marketing/meta/webhook`} className="w-full text-[11px] font-mono px-3 py-2 rounded-xl border border-border bg-surface-hover text-fg-muted select-all"/>
                <button type="button" onClick={copyWebhookUrl} className="p-2.5 rounded-xl border border-border text-fg-muted hover:bg-surface-muted hover:bg-surface-hover cursor-pointer transition" title={t("Copy URL")}>
                  {copiedWebhook ? <FiCheck className="text-secondary"/> : <FiCopy />}
                </button>
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-primary-soft border border-primary-border text-xs text-primary space-y-1">
              <p className="font-bold">{t("Subscribed Webhook Fields")}{":"}</p>
              <ul className="list-disc list-inside space-y-0.5 text-[11px] text-primary">
                <li><span className="font-mono">{t("messages")}</span> {"("}{t("Facebook Messenger")}{")"}</li>
                <li><span className="font-mono">{t("messaging_postbacks")}</span></li>
                <li><span className="font-mono">{t("messages")}</span> {"("}{t("WhatsApp Cloud API")}{")"}</li>
              </ul>
            </div>
          </div>

          <div className="bg-surface border border-border rounded-3xl p-6 space-y-3">
            <h3 className="text-sm font-bold text-fg">{t("Staff Messaging Inboxes")}</h3>
            <p className="text-xs text-fg-subtle">
              {t("Direct access to live channel workstations")}{":"}</p>
            <div className="pt-2 space-y-2">
              <Link href={`${inboxBase}/message-facebook`} className="flex items-center justify-between p-3 rounded-2xl hover:bg-bg-subtle hover:bg-surface-hover text-xs text-fg-muted border border-border transition">
                <span className="flex items-center gap-2.5 font-medium">
                  <FaFacebook className="text-primary" size={16}/> {t("Facebook Messenger")}</span>
                <FiExternalLink className="text-fg-subtle"/>
              </Link>
              <Link href={`${inboxBase}/message-instagram`} className="flex items-center justify-between p-3 rounded-2xl hover:bg-bg-subtle hover:bg-surface-hover text-xs text-fg-muted border border-border transition">
                <span className="flex items-center gap-2.5 font-medium">
                  <FaInstagram className="text-primary" size={16}/> {t("Instagram Direct")}</span>
                <FiExternalLink className="text-fg-subtle"/>
              </Link>
              <Link href={`${inboxBase}/message-whatsapp`} className="flex items-center justify-between p-3 rounded-2xl hover:bg-bg-subtle hover:bg-surface-hover text-xs text-fg-muted border border-border transition">
                <span className="flex items-center gap-2.5 font-medium">
                  <FaWhatsapp className="text-secondary" size={16}/> {t("WhatsApp Cloud")}</span>
                <FiExternalLink className="text-fg-subtle"/>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>);
}
