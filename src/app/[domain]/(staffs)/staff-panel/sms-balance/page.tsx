'use client';
import React, { useState, useEffect, useCallback, useTransition } from 'react';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';
export default function SmsBalancePage() {
  const { t } = useTranslation('common');
    const { website, getApiEndpoint } = useTenantWebsite();
    const [isPending, startTransition] = useTransition();
    const getCurrentMonthString = () => {
        const d = new Date();
        const y = d.getFullYear();
        const m = String(d.getMonth() + 1).padStart(2, '0');
        return `${y}-${m}`;
    };
    const [selectedMonth, setSelectedMonth] = useState<any>(getCurrentMonthString());
    const [recipientType, setRecipientType] = useState<any>('all');
    const [messageType, setMessageType] = useState<any>('all');
    const [statusFilter, setStatusFilter] = useState<any>('all');
    const [searchQuery, setSearchQuery] = useState<any>('');
    const [page, setPage] = useState<any>(1);
    const [analytics, setAnalytics] = useState<any>(null);
    const [history, setHistory] = useState<any>([]);
    const [logs, setLogs] = useState<any>([]);
    const [pagination, setPagination] = useState<any>({ page: 1, limit: 20, total: 0, totalPages: 1 });
    const [loading, setLoading] = useState<any>(true);
    const [error, setError] = useState<any>(null);
    const [activeLog, setActiveLog] = useState<any>(null);
    const [showSendForm, setShowSendForm] = useState<boolean>(false);
    const [sendMode, setSendMode] = useState<'single' | 'students' | 'teachers'>('single');
    const [sendPhone, setSendPhone] = useState<string>('');
    const [sendEmail, setSendEmail] = useState<string>('');
    const [sendName, setSendName] = useState<string>('');
    const [sendRecipientType, setSendRecipientType] = useState<string>('student');
    const [sendPurpose, setSendPurpose] = useState<string>('general_notice');
    const [sendMessage, setSendMessage] = useState<string>('');
    const [fallbackToEmail, setFallbackToEmail] = useState<boolean>(true);
    const [sendingSms, setSendingSms] = useState<boolean>(false);
    const [sendResult, setSendResult] = useState<{ ok: boolean; text: string } | null>(null);
    const fetchBalanceData = useCallback(async () => {
        try {
            setLoading(true);
            setError(null);
            const params = new URLSearchParams({
                month: selectedMonth,
                page: String(page),
                limit: '20',
            });
            if (recipientType !== 'all')
                params.set('recipient_type', recipientType);
            if (messageType !== 'all')
                params.set('type', messageType);
            if (statusFilter !== 'all')
                params.set('status', statusFilter);
            if (searchQuery.trim())
                params.set('search', searchQuery.trim());
            const url = `${getApiEndpoint('staff/panel/sms-balance')}?${params.toString()}`;
            const res = await fetch(url);
            const data = await res.json();
            if (!res.ok || !data.success) {
                throw new Error(data.error || 'Failed to retrieve SMS balance analytics.');
            }
            setAnalytics(data.analytics || null);
            setHistory(data.history || []);
            setLogs(data.logs || []);
            setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
        }
        catch (err: any) {
            setError(err.message);
        }
        finally {
            setLoading(false);
        }
    }, [selectedMonth, page, recipientType, messageType, statusFilter, searchQuery, getApiEndpoint]);
    useEffect(() => {
        let ignore = false;
        const run = async () => {
            try {
                setLoading(true);
                setError(null);
                const params = new URLSearchParams({
                    month: selectedMonth,
                    page: String(page),
                    limit: '20',
                });
                if (recipientType !== 'all')
                    params.set('recipient_type', recipientType);
                if (messageType !== 'all')
                    params.set('type', messageType);
                if (statusFilter !== 'all')
                    params.set('status', statusFilter);
                if (searchQuery.trim())
                    params.set('search', searchQuery.trim());
                const url = `${getApiEndpoint('staff/panel/sms-balance')}?${params.toString()}`;
                const res = await fetch(url);
                const data = await res.json();
                if (ignore)
                    return;
                if (!res.ok || !data.success) {
                    throw new Error(data.error || 'Failed to retrieve SMS balance analytics.');
                }
                setAnalytics(data.analytics || null);
                setHistory(data.history || []);
                setLogs(data.logs || []);
                setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 1 });
            }
            catch (err: any) {
                if (!ignore)
                    setError(err.message);
            }
            finally {
                if (!ignore)
                    setLoading(false);
            }
        };
        run();
        return () => {
            ignore = true;
        };
    }, [selectedMonth, page, recipientType, messageType, statusFilter, searchQuery, getApiEndpoint]);
    const handleMonthChange = (e: any) => {
        setSelectedMonth(e.target.value);
        setPage(1);
    };
    const handleResetFilters = () => {
        startTransition(() => {
            setRecipientType('all');
            setMessageType('all');
            setStatusFilter('all');
            setSearchQuery('');
            setPage(1);
        });
    };
    const quota = analytics?.monthlyQuota ?? 0;
    const isSmsAllowed = analytics?.isSmsAllowed !== false;
    const used = analytics?.usedSms || 0;
    const balance = analytics?.remainingSms ?? Math.max(0, quota - used);
    const usagePct = analytics?.usagePercentage ?? (quota > 0 ? Math.min(100, Math.round((used / quota) * 100)) : 0);
    const roles = analytics?.roleBreakdown || {};
    const types = analytics?.typeBreakdown || {};
    const roleLabels = [
        { key: 'student', label: 'Students', color: 'bg-primary' },
        { key: 'teacher', label: 'Teachers', color: 'bg-primary-light' },
        { key: 'officer', label: 'Officers', color: 'bg-secondary' },
        { key: 'staff', label: 'Staff Members', color: 'bg-secondary-light' },
        { key: 'applicant', label: 'Applicants', color: 'bg-slate-600' },
        { key: 'other', label: 'Others / System', color: 'bg-slate-400' },
    ];
    const handleSendSmsSubmit = async (e: any) => {
        e.preventDefault();
        if (!sendMessage.trim()) return;
        setSendingSms(true);
        setSendResult(null);
        try {
            const url = getApiEndpoint('staff/panel/sms-balance');
            const res = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    mode: sendMode,
                    phone: sendPhone,
                    email: sendEmail,
                    recipientName: sendName,
                    recipientType: sendRecipientType,
                    purpose: sendPurpose,
                    message: sendMessage,
                    fallbackToEmail,
                }),
            });
            const data = await res.json();
            if (!res.ok || !data.success) {
                setSendResult({ ok: false, text: data.error || 'SMS dispatch failed.' });
            } else {
                setSendResult({ ok: true, text: data.message || 'SMS dispatched cleanly.' });
                if (data.analytics) setAnalytics(data.analytics);
                setSendMessage('');
                fetchBalanceData();
            }
        } catch (err: any) {
            setSendResult({ ok: false, text: err.message || 'Network error while dispatching SMS.' });
        } finally {
            setSendingSms(false);
        }
    };
    return (<div className="space-y-6 max-w-7xl mx-auto pb-12">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              {t("SMS Balance & Monthly Usage")}</h1>
            <span className="px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-primary/10 text-primary border border-primary/20">
              {analytics?.packageName || 'Plan Tier'}
            </span>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {t("Realtime institutional SMS quota analytics, monthly balance, recipient breakdown, and dispatch archive.")}</p>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md px-3 py-1.5 shadow-2xs">
            <label htmlFor="sms-month-picker" className="text-xs font-medium text-slate-600 dark:text-slate-300">
              {t("Billing Month")}{":"}</label>
            <input id="sms-month-picker" type="month" value={selectedMonth} onChange={handleMonthChange} className="text-xs font-semibold text-slate-900 dark:text-white bg-transparent outline-none cursor-pointer"/>
          </div>

          <button onClick={() => setShowSendForm((v) => !v)} className="px-3 py-1.5 rounded-md bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors cursor-pointer">
            {showSendForm ? 'Close SMS Composer' : 'Send SMS'}
          </button>

          <button onClick={() => fetchBalanceData()} disabled={loading} className="px-3 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-medium transition-colors cursor-pointer">
            {loading ? 'Syncing...' : 'Refresh'}
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between text-xs px-3 py-2 rounded-md bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <span className={`w-2 h-2 rounded-full ${analytics?.redisConnected ? 'bg-primary animate-pulse' : 'bg-secondary'}`}/>
          <span className="font-medium text-slate-700 dark:text-slate-300">
            {analytics?.redisConnected
            ? 'Redis Realtime Engine Active'
            : 'Postgres Direct Mode Active'}
          </span>
          <span className="text-slate-400">|</span>
          <span className="text-slate-500 dark:text-slate-400">
            {t("Cycle")}{":"}{' '}<strong className="text-slate-800 dark:text-slate-200">{selectedMonth}</strong>
          </span>
          {!isSmsAllowed && (
            <span className="px-2 py-0.5 rounded bg-secondary/15 text-secondary font-semibold text-[10px] uppercase">
              {t("SMS Disabled on Plan")}</span>
          )}
        </div>
        <span className="text-[11px] text-slate-500">
          {t("Reset Schedule: 1st of every calendar month")}</span>
      </div>

      {showSendForm && (
        <form onSubmit={handleSendSmsSubmit} className="p-5 rounded-md bg-white dark:bg-slate-900 border border-primary/30 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
            <div>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Compose Institutional SMS Dispatch")}</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Redis checks monthly quota ({used.toLocaleString()}/{quota.toLocaleString()} SMS) before dispatching and records every delivery cleanly.
              </p>
            </div>
            {!isSmsAllowed && (
              <span className="text-[11px] font-semibold px-2.5 py-1 rounded bg-secondary/10 text-secondary border border-secondary/20">
                {t("Package SMS off &mdash; Email Fallback Ready")}</span>
            )}
          </div>
          {sendResult && (
            <div className={`p-3 rounded text-xs font-medium border ${sendResult.ok ? 'bg-primary/10 border-primary/25 text-primary' : 'bg-secondary/10 border-secondary/25 text-secondary'}`}>
              {sendResult.text}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Dispatch Audience")}</label>
              <select value={sendMode} onChange={(e: any) => setSendMode(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white">
                <option value="single">{t("Single Recipient")}</option>
                <option value="students">{t("Active Students Cohort")}</option>
                <option value="teachers">{t("Faculty / Teachers Cohort")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Purpose Tag")}</label>
              <select value={sendPurpose} onChange={(e: any) => setSendPurpose(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white">
                <option value="general_notice">{t("General Notice")}</option>
                <option value="admission_notice">{t("Admission / Fee Notice")}</option>
                <option value="exam_fee_reminder">{t("Exam Fee & Routine Reminder")}</option>
                <option value="otp">{t("Verification / Security")}</option>
              </select>
            </div>
            <div className="flex items-end pb-1.5">
              <label className="inline-flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                <input type="checkbox" checked={fallbackToEmail} onChange={(e) => setFallbackToEmail(e.target.checked)} className="rounded border-slate-300 text-primary focus:ring-primary w-4 h-4" />
                <span>{t("Fallback to Email if SMS unavailable/full")}</span>
              </label>
            </div>
          </div>
          {sendMode === 'single' && (
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Recipient Phone")}</label>
                <input type="text" value={sendPhone} onChange={(e) => setSendPhone(e.target.value)} placeholder={t("+8801XXXXXXXXX")} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">Fallback Email (Optional)</label>
                <input type="email" value={sendEmail} onChange={(e) => setSendEmail(e.target.value)} placeholder={t("recipient@domain.com")} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Recipient Name")}</label>
                <input type="text" value={sendName} onChange={(e) => setSendName(e.target.value)} placeholder={t("Full Name")} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white" />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Role")}</label>
                <select value={sendRecipientType} onChange={(e) => setSendRecipientType(e.target.value)} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs text-slate-900 dark:text-white">
                  <option value="student">{t("Student")}</option>
                  <option value="teacher">{t("Teacher")}</option>
                  <option value="applicant">{t("Applicant")}</option>
                  <option value="officer">{t("Officer")}</option>
                  <option value="staff">{t("Staff")}</option>
                  <option value="other">{t("Other")}</option>
                </select>
              </div>
            </div>
          )}
          <div>
            <div className="flex justify-between mb-1">
              <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400">{t("SMS Content")}</label>
              <span className="text-[11px] font-mono text-slate-500">{sendMessage.length} {t("chars &bull")}{";"}{' '}{Math.max(1, Math.ceil(sendMessage.length / 160))} part(s)</span>
            </div>
            <textarea rows={3} required value={sendMessage} onChange={(e) => setSendMessage(e.target.value)} placeholder={t("Write concise institutional SMS message...")} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs text-slate-900 dark:text-white" />
          </div>
          <div className="flex justify-end">
            <button type="submit" disabled={sendingSms} className="px-4 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              {sendingSms ? 'Dispatching...' : 'Dispatch SMS Now'}
            </button>
          </div>
        </form>
      )}

      {error && (<div className="p-4 rounded-md bg-secondary/10 border border-secondary/25 text-secondary text-xs font-medium">
          {error}
        </div>)}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            {t("Package Monthly Limit")}</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {quota.toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("SMS")}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t("Monthly quota allowance included with active plan")}</p>
        </div>

        <div className="p-4 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            {t("Consumed This Month")}</span>
          <div className="text-2xl font-bold text-slate-900 dark:text-white">
            {used.toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("SMS")}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t("Total SMS parts dispatched during")}{' '}{selectedMonth}
          </p>
        </div>

        <div className="p-4 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-1">
          <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider block">
            {t("Remaining Available Balance")}</span>
          <div className={`text-2xl font-bold ${balance > 20 ? 'text-primary' : 'text-secondary'}`}>
            {balance.toLocaleString()} <span className="text-xs font-normal text-slate-400">{t("SMS")}</span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {t("Available for OTPs, notices, and communications")}</p>
        </div>

        <div className="p-4 rounded-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-2xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
              {t("Quota Consumption")}</span>
            <span className="text-xs font-bold text-slate-900 dark:text-white">
              {usagePct}%
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden">
            <div className={`h-full transition-all duration-300 ${usagePct > 90 ? 'bg-secondary' : 'bg-primary'}`} style={{ width: `${Math.min(100, usagePct)}%` }}/>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {quota - used <= 0 ? 'Monthly limit reached' : `${balance} SMS remaining before renewal`}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Distribution by Recipient Role")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Total SMS dispatched grouped by recipient institutional category")}</p>
          </div>

          <div className="space-y-3">
            {roleLabels.map((role: any) => {
            const count = roles[role.key] || 0;
            const share = used > 0 ? Math.round((count / used) * 100) : 0;
            return (<div key={role.key} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-700 dark:text-slate-300">
                      {role.label}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400 font-mono">
                      {count.toLocaleString()} SMS ({share}%)
                    </span>
                  </div>
                  <div className="w-full bg-slate-100 dark:bg-slate-800 h-1.5 rounded-full overflow-hidden">
                    <div className={`h-full ${role.color}`} style={{ width: `${Math.min(100, share)}%` }}/>
                  </div>
                </div>);
        })}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-2xs space-y-4">
          <div className="border-b border-slate-100 dark:border-slate-800 pb-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Distribution by Message Purpose")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Volume categorized by operational and security purposes")}</p>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-medium text-slate-500">{t("Security & 2FA OTP")}</span>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                {((types['2fa'] || 0) + (types['otp'] || 0)).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-400">{t("Auth verification codes")}</span>
            </div>

            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-medium text-slate-500">{t("Account Recovery")}</span>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                {(types['recovery'] || 0).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-400">{t("Password reset OTPs")}</span>
            </div>

            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-medium text-slate-500">{t("Account Verification")}</span>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                {(types['verification'] || 0).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-400">{t("Registration activation")}</span>
            </div>

            <div className="p-3 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-1">
              <span className="text-[11px] font-medium text-slate-500">{t("Notices & Alerts")}</span>
              <div className="text-lg font-bold text-slate-900 dark:text-white font-mono">
                {((types['notice'] || 0) + (types['general'] || 0) + (types['notification'] || 0)).toLocaleString()}
              </div>
              <span className="text-[10px] text-slate-400">{t("Campus circulars & reminders")}</span>
            </div>
          </div>

          {history.length > 0 && (<div className="pt-2 border-t border-slate-100 dark:border-slate-800">
              <span className="text-[11px] font-medium text-slate-500 block mb-2">
                {t("Recent Monthly History")}</span>
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                {history.map((h: any) => (<button key={h.year_month} onClick={() => {
                    setSelectedMonth(h.year_month);
                    setPage(1);
                }} className={`px-2.5 py-1 rounded text-xs font-mono font-medium border transition-colors shrink-0 ${selectedMonth === h.year_month
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'}`}>
                    {h.year_month}: {h.sms_count} {t("SMS")}</button>))}
              </div>
            </div>)}
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-md p-5 shadow-2xs space-y-4">
        <div className="border-b border-slate-100 dark:border-slate-800 pb-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              {t("Sent SMS Logs & Audit Trail")}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t("Detailed registry of messages dispatched to students, teachers, officers, and staff")}</p>
          </div>
          <span className="text-xs font-mono text-slate-500">
            {t("Total records")}{":"}{' '}{pagination.total}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 pt-1">
          <div>
            <label htmlFor="sms-search-input" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("Search Details")}</label>
            <input id="sms-search-input" type="text" value={searchQuery} onChange={(e: any) => {
            setSearchQuery(e.target.value);
            setPage(1);
        }} className="w-full text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-primary"/>
          </div>

          <div>
            <label htmlFor="sms-role-select" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("Recipient Role")}</label>
            <select id="sms-role-select" value={recipientType} onChange={(e: any) => {
            setRecipientType(e.target.value);
            setPage(1);
        }} className="w-full text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-primary">
              <option value="all">{t("All Recipient Roles")}</option>
              <option value="student">{t("Students")}</option>
              <option value="teacher">{t("Teachers")}</option>
              <option value="officer">{t("Officers")}</option>
              <option value="staff">{t("Staff Members")}</option>
              <option value="applicant">{t("Applicants")}</option>
              <option value="other">{t("System / Other")}</option>
            </select>
          </div>

          <div>
            <label htmlFor="sms-type-select" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("Message Purpose")}</label>
            <select id="sms-type-select" value={messageType} onChange={(e: any) => {
            setMessageType(e.target.value);
            setPage(1);
        }} className="w-full text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-primary">
              <option value="all">{t("All Purposes")}</option>
              <option value="2fa">{t("Two-Factor OTP")}</option>
              <option value="otp">{t("Verification OTP")}</option>
              <option value="recovery">{t("Password Recovery")}</option>
              <option value="verification">{t("Account Setup")}</option>
              <option value="notice">{t("Notices & Decrees")}</option>
              <option value="general">{t("General Notification")}</option>
            </select>
          </div>

          <div>
            <label htmlFor="sms-status-select" className="block text-[11px] font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {t("Delivery Status")}</label>
            <select id="sms-status-select" value={statusFilter} onChange={(e: any) => {
            setStatusFilter(e.target.value);
            setPage(1);
        }} className="w-full text-xs px-3 py-2 rounded border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:border-primary">
              <option value="all">{t("All Statuses")}</option>
              <option value="Sent">{t("Sent / Delivered")}</option>
              <option value="Simulated">Simulated (Dev)</option>
              <option value="Failed">{t("Failed Dispatch")}</option>
            </select>
          </div>

          <div className="flex items-end">
            <button onClick={handleResetFilters} className="w-full text-xs py-2 px-3 rounded border border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium transition-colors">
              {t("Reset Filters")}</button>
          </div>
        </div>

        <div className="overflow-x-auto border border-slate-200 dark:border-slate-800 rounded-md">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 font-semibold">
                <th className="py-2.5 px-3">{t("Dispatched At")}</th>
                <th className="py-2.5 px-3">{t("Recipient")}</th>
                <th className="py-2.5 px-3">{t("Role")}</th>
                <th className="py-2.5 px-3">{t("Purpose")}</th>
                <th className="py-2.5 px-3">{t("Message Snippet")}</th>
                <th className="py-2.5 px-3">{t("Parts")}</th>
                <th className="py-2.5 px-3">{t("Status")}</th>
                <th className="py-2.5 px-3 text-right">{t("Actions")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60">
              {loading && logs.length === 0 ? (<tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    {t("Loading SMS dispatch records...")}</td>
                </tr>) : logs.length === 0 ? (<tr>
                  <td colSpan={8} className="py-8 text-center text-slate-500">
                    {t("No SMS dispatch records found matching criteria for")}{' '}{selectedMonth}.
                  </td>
                </tr>) : (logs.map((row: any) => {
            const dateStr = new Date(row.created_at).toLocaleString();
            const isSent = row.status?.toLowerCase() === 'sent';
            const isSim = row.status?.toLowerCase() === 'simulated';
            return (<tr key={row.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/30 transition-colors">
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-400 font-mono text-[11px] whitespace-nowrap">
                        {dateStr}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-semibold text-slate-900 dark:text-white">
                          {row.recipient_name || 'Designated Contact'}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {row.recipient_identifier}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                          {row.recipient_type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="inline-block px-2 py-0.5 rounded text-[10px] font-medium bg-primary/10 text-primary border border-primary/20">
                          {row.type}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 max-w-xs truncate text-slate-700 dark:text-slate-300 font-sans">
                        {row.message}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-400">
                        {row.parts_count || 1}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${isSent
                    ? 'bg-primary/15 text-primary'
                    : isSim
                        ? 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        : 'bg-secondary/15 text-secondary'}`}>
                          {row.status}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right">
                        <button onClick={() => setActiveLog(row)} className="px-2.5 py-1 rounded text-[11px] font-medium bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition-colors">
                          {t("Inspect")}</button>
                      </td>
                    </tr>);
        }))}
            </tbody>
          </table>
        </div>

        {pagination.totalPages > 1 && (<div className="flex items-center justify-between pt-2">
            <span className="text-xs text-slate-500">
              {t("Page")}{' '}{pagination.page} {t("of")}{' '}{pagination.totalPages}
            </span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((p: any) => Math.max(1, p - 1))} disabled={page <= 1} className="px-3 py-1 rounded border border-slate-200 dark:border-slate-800 text-xs font-medium disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                {t("Previous")}</button>
              <button onClick={() => setPage((p: any) => Math.min(pagination.totalPages, p + 1))} disabled={page >= pagination.totalPages} className="px-3 py-1 rounded border border-slate-200 dark:border-slate-800 text-xs font-medium disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors">
                {t("Next")}</button>
            </div>
          </div>)}
      </div>

      {activeLog && (<div className="p-4 rounded-md bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">
              {t("SMS Dispatch Inspection — ID #")}{activeLog.id}
            </h3>
            <button onClick={() => setActiveLog(null)} className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200">
              {t("Close")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <div>
              <span className="text-slate-400 block text-[11px]">{t("Recipient")}</span>
              <strong className="text-slate-800 dark:text-slate-200">{activeLog.recipient_name || 'Designated Contact'}</strong>
              <div className="font-mono text-slate-500">{activeLog.recipient_identifier}</div>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">{t("Role & Purpose")}</span>
              <span className="text-slate-800 dark:text-slate-200 capitalize font-medium">{activeLog.recipient_type}</span>
              <div className="text-primary font-mono">{activeLog.type}</div>
            </div>

            <div>
              <span className="text-slate-400 block text-[11px]">{t("Gateway Provider")}</span>
              <span className="text-slate-800 dark:text-slate-200 font-mono uppercase">{activeLog.provider || 'zendsms'}</span>
              <div className="text-slate-500">{new Date(activeLog.created_at).toLocaleString()}</div>
            </div>
          </div>

          <div>
            <span className="text-slate-400 block text-[11px] mb-1">{t("Message Content")}</span>
            <div className="p-3 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 whitespace-pre-wrap">
              {activeLog.message}
            </div>
          </div>

          {activeLog.failure_reason && (<div className="p-2.5 rounded bg-secondary/10 border border-secondary/25 text-secondary text-xs font-mono">
              {t("Failure Log")}{":"}{' '}{activeLog.failure_reason}
            </div>)}
        </div>)}
    </div>);
}
