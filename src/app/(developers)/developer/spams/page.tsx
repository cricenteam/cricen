'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import LoadingScreen from 'src/component/common/LoadingScreen';
import useTranslation from 'next-translate/useTranslation';
export default function AdminSpamModerationPage() {
  const { t } = useTranslation('common');
    const [spams, setSpams] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const fetchSpams = async () => {
        try {
            setLoading(true);
            const res = await fetch('/api/marketing/developer/spams');
            const data = await res.json();
            if (data.success) {
                setSpams(data.spams || []);
            }
        }
        catch (err: any) {
            console.error(err);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        fetchSpams();
    }, []);
    const handleAction = async (action: any, spamId: any) => {
        try {
            if (action === 'delete_spam') {
                await fetch(`/api/marketing/developer/spams?id=${spamId}`, {
                    method: 'DELETE',
                });
            }
            else {
                const status = action === 'block_spam' ? 'BLOCKED' : 'RESOLVED';
                await fetch('/api/marketing/developer/spams', {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ spamId, status }),
                });
            }
            fetchSpams();
        }
        catch (err: any) {
            console.error(err);
        }
    };
    return (<div className="w-full space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded p-4 shadow-xs">
        <div>
          <h1 className="text-xl sm:text-2xl font-medium text-slate-900 dark:text-white tracking-tight">
            {t("Spam Moderation & Threat Intel")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Automated heuristic detections and reported abuse on portfolio comments, reviews, and contact forms.")}</p>
        </div>
        <button type="button" onClick={fetchSpams} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-xs font-normal transition-colors cursor-pointer self-start sm:self-auto">
          {t("Refresh Logs")}</button>
      </div>

      <div className="space-y-3">
        {loading ? (<LoadingScreen fullScreen={false} size="sm" label="Scanning spam logs..."/>) : spams.length === 0 ? (<div className="p-8 text-center bg-white dark:bg-slate-900 rounded border border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400 text-xs space-y-1">
            <div className="font-medium text-slate-800 dark:text-white">{t("Clean logs!")}</div>
            <p>{t("No pending spam detections or suspicious incident reports.")}</p>
          </div>) : (spams.map((s: any) => (<div key={s.id} className="p-4 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 shadow-xs">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 border border-secondary/25 dark:border-secondary text-[10px] font-medium uppercase">
                    {s.targetType} {t("SPAM")}</span>
                  <span className="text-xs font-mono text-slate-500 dark:text-slate-400">{t("IP")}{":"}{' '}{s.reporterIp || 'Hidden'}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded text-[10px] font-medium uppercase tracking-wider ${s.status === 'BLOCKED'
                ? 'bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 border border-secondary/25 dark:border-secondary'
                : s.status === 'RESOLVED'
                    ? 'bg-primary/10 dark:bg-primary/90 text-primary dark:text-primary/80 border border-primary/25 dark:border-primary'
                    : 'bg-secondary/10 dark:bg-secondary/90 text-secondary dark:text-secondary/80 border border-secondary/25 dark:border-secondary'}`}>
                    {s.status}
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(s.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-normal text-secondary dark:text-secondary">
                  {t("Detection Reason")}{":"}{' '}<span className="text-slate-700 dark:text-slate-300">{s.reason}</span>
                </div>
                <div className="p-3 rounded bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 text-xs text-slate-800 dark:text-slate-200 font-mono break-all">
                  {s.contentSnippet}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button type="button" onClick={() => handleAction('resolve_spam', s.id)} className="px-3 py-1.5 rounded border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-normal transition-colors cursor-pointer">
                  {t("Dismiss / Mark Safe")}</button>
                <button type="button" onClick={() => handleAction('block_spam', s.id)} className="px-3 py-1.5 rounded bg-secondary hover:bg-secondary text-white text-xs font-medium transition-colors cursor-pointer">
                  {t("Block Target & Blacklist IP")}</button>
                <button type="button" onClick={() => handleAction('delete_spam', s.id)} className="px-3 py-1.5 rounded text-secondary dark:text-secondary hover:bg-secondary/10 dark:hover:bg-secondary/90 border border-secondary/25 dark:border-secondary text-xs font-medium transition-colors cursor-pointer">
                  {t("Purge Log")}</button>
              </div>
            </div>)))}
      </div>
    </div>);
}
