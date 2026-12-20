'use client';

import { useState } from 'react';
import { useCreator } from '../layout';
import useTranslation from 'next-translate/useTranslation';
import { creatorFetch } from 'src/app/(creator)/creator/api';

export default function CreatorUpdatesPage() {
  const { t } = useTranslation('common');
  const { updates = [], refetch } = useCreator();
  const [markingId, setMarkingId] = useState<number | null>(null);
  const [markingAll, setMarkingAll] = useState(false);

  const unreadCount = updates.filter((u: any) => !u.is_read).length;

  const handleMarkRead = async (updateId: number) => {
    setMarkingId(updateId);
    try {
      const { data } = await creatorFetch('updates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_read', updateId }),
      });
      if (data?.success && typeof refetch === 'function') {
        await refetch();
      }
    } finally {
      setMarkingId(null);
    }
  };

  const handleMarkAllRead = async () => {
    setMarkingAll(true);
    try {
      const { data } = await creatorFetch('updates', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'mark_all_read' }),
      });
      if (data?.success && typeof refetch === 'function') {
        await refetch();
      }
    } finally {
      setMarkingAll(false);
    }
  };

  return (
    <div className="w-full space-y-4 text-xs text-fg">
      <div className="magic-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-base font-semibold tracking-tight text-fg">
              {t('Platform Updates & Changelog')}
            </h1>
            {unreadCount > 0 && (
              <span className="magic-pill-primary text-[10px] tabular-nums">
                {unreadCount} {t('new')}
              </span>
            )}
          </div>
          <p className="text-fg-muted text-xs mt-0.5">
            {t(
              'New features, platform improvements, and release announcements delivered directly to your account.'
            )}
          </p>
        </div>

        {unreadCount > 0 && (
          <button
            type="button"
            disabled={markingAll}
            onClick={handleMarkAllRead}
            className="magic-btn-secondary px-3 py-1.5 text-xs cursor-pointer disabled:opacity-50"
          >
            {markingAll ? 'Updating...' : 'Mark All Read'}
          </button>
        )}
      </div>

      {updates.length === 0 ? (
        <div className="magic-card p-8 text-center text-xs text-fg-muted">
          {t('No platform update entries posted yet.')}
        </div>
      ) : (
        <div className="space-y-3">
          {updates.map((up: any) => (
            <div
              key={up.id}
              className={`magic-card p-4 space-y-2.5 ${
                !up.is_read ? 'border-primary-border' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2.5">
                <div className="flex items-center gap-2">
                  <span className="magic-pill font-mono text-[11px] text-fg">
                    {up.version || 'Release'}
                  </span>
                  <span className="text-[10px] text-fg-muted font-mono tabular-nums">
                    {up.release_date
                      ? new Date(up.release_date).toLocaleDateString()
                      : up.created_at
                      ? new Date(up.created_at).toLocaleDateString()
                      : ''}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {!up.is_read ? (
                    <>
                      <span className="magic-pill-primary text-[10px]">
                        {t('New')}
                      </span>
                      <button
                        type="button"
                        disabled={markingId === up.id}
                        onClick={() => handleMarkRead(up.id)}
                        className="magic-btn-secondary px-2.5 py-0.5 text-[10px] cursor-pointer"
                      >
                        {markingId === up.id ? '...' : 'Mark Read'}
                      </button>
                    </>
                  ) : (
                    <span className="magic-pill text-[10px]">{t('Read')}</span>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <h3 className="text-sm font-semibold text-fg">{up.title}</h3>
                {up.description && (
                  <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-wrap">
                    {up.description}
                  </p>
                )}
                {up.changelog && (
                  <div className="mt-2 p-3 rounded-lg bg-bg-subtle border border-border text-[11px] font-mono text-fg whitespace-pre-wrap leading-relaxed">
                    {up.changelog}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
