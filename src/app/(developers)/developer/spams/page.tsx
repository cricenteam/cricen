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
            const res = await fetch('/api/developer/spams');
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
                await fetch(`/api/developer/spams?id=${spamId}`, {
                    method: 'DELETE',
                });
            }
            else {
                const status = action === 'block_spam' ? 'BLOCKED' : 'RESOLVED';
                await fetch('/api/developer/spams', {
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
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl sm:text-2xl font-semibold text-fg tracking-tight">
            {t("Spam Moderation & Threat Intel")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Automated heuristic detections and reported abuse on portfolio comments, reviews, and contact forms.")}</p>
        </div>
        <button type="button" onClick={fetchSpams} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer self-start sm:self-auto">
          {t("Refresh Logs")}</button>
      </div>

      <div className="space-y-3">
        {loading ? (<LoadingScreen fullScreen={false} size="sm" label="Scanning spam logs..."/>) : spams.length === 0 ? (<div className="p-8 text-center magic-card text-fg-muted text-xs space-y-1">
            <div className="font-medium text-fg">{t("Clean logs!")}</div>
            <p>{t("No pending spam detections or suspicious incident reports.")}</p>
          </div>) : (spams.map((s: any) => (<div key={s.id} className="p-4 magic-card space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="magic-pill magic-pill-primary text-[10px] uppercase">
                    {s.targetType} {t("SPAM")}</span>
                  <span className="text-xs font-mono text-fg-muted">{t("IP")}{":"}{' '}{s.reporterIp || 'Hidden'}</span>
                </div>

                <div className="flex items-center gap-2">
                  <span className={`magic-pill text-[10px] uppercase tracking-wider ${s.status === 'BLOCKED'
                ? 'magic-pill-primary'
                : s.status === 'RESOLVED'
                    ? 'magic-pill-secondary'
                    : ''}`}>
                    {s.status}
                  </span>
                  <span className="text-[11px] text-fg-subtle tabular-nums">
                    {new Date(s.createdAt).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-primary">
                  {t("Detection Reason")}{":"}{' '}<span className="text-fg font-normal">{s.reason}</span>
                </div>
                <div className="p-3 rounded-lg bg-bg-subtle border border-border text-xs text-fg font-mono break-all">
                  {s.contentSnippet}
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1 flex-wrap">
                <button type="button" onClick={() => handleAction('resolve_spam', s.id)} className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer">
                  {t("Dismiss / Mark Safe")}</button>
                <button type="button" onClick={() => handleAction('block_spam', s.id)} className="magic-btn-primary px-3 py-1.5 text-xs cursor-pointer">
                  {t("Block Target & Blacklist IP")}</button>
                <button type="button" onClick={() => handleAction('delete_spam', s.id)} className="px-3 py-1.5 rounded-md text-primary bg-primary-soft hover:bg-primary hover:text-light border border-primary-border text-xs font-medium transition-colors cursor-pointer">
                  {t("Purge Log")}</button>
              </div>
            </div>)))}
      </div>
    </div>);
}
