'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { FiVideo, FiClock, FiUser, FiExternalLink } from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

function safeExternalUrl(raw: any): string {
  const s = String(raw || '').trim();
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') return parsed.toString();
  } catch {}
  return '#';
}

export default function StudentLiveClassesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const loadLiveClasses = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('student/live-classes'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load live sessions');
      setLiveClasses(data.live_classes || []);
    } catch (err: any) {
      setErrorMsg(err.message);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadLiveClasses();
  }, [loadLiveClasses]);

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-border">
        <div>
          <h1 className="text-lg font-bold text-fg tracking-tight flex items-center gap-2">
            <FiVideo className="text-primary" /> {t("Live Zoom Classes")}</h1>
          <p className="text-xs text-fg-muted mt-0.5">
            {t("Join scheduled and active Zoom sessions from your subject classrooms and enrolled courses.")}</p>
        </div>
        <div className="flex gap-2">
          <Link href={tenantUrl('/student/classrooms')} className="magic-btn-secondary py-1.5 px-3 text-xs font-semibold">
            {t("My Classrooms")}</Link>
          <Link href={tenantUrl('/student/courses')} className="magic-btn-secondary py-1.5 px-3 text-xs font-semibold">
            {t("My Courses")}</Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-primary-border bg-primary-soft text-xs text-primary">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : liveClasses.length === 0 ? (
        <div className="magic-card p-10 text-center text-xs text-fg-subtle">
          {t("No upcoming or active Zoom live classes right now. Check your classroom or course pages later.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveClasses.map((lc) => {
            const joinHref = safeExternalUrl(lc.join_url);
            const canJoin = lc.status !== 'ended' && lc.status !== 'cancelled' && joinHref !== '#';
            return (
              <div key={lc.id} className="magic-card p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={
                          lc.status === 'live'
                            ? 'magic-pill-secondary text-[10px] font-bold uppercase'
                            : lc.status === 'scheduled'
                            ? 'magic-pill-primary text-[10px] font-bold uppercase'
                            : 'magic-pill text-[10px] font-bold uppercase'
                        }
                      >
                        {lc.status || 'scheduled'}
                      </span>
                      <span className="text-[10px] font-semibold uppercase text-fg-subtle">
                        {lc.course_id ? 'Course Session' : 'Classroom Session'}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-fg">{lc.title}</h2>
                  </div>
                </div>

                <div className="text-xs text-fg-muted space-y-1">
                  <p className="text-fg">
                    {lc.course_title
                      ? `Course: ${lc.course_title}`
                      : `Classroom: ${lc.classroom_name || ''}${lc.subject_name ? ` (${lc.subject_name})` : ''}`}
                  </p>
                  {lc.teacher_name && (
                    <p className="flex items-center gap-1.5 text-fg-muted">
                      <FiUser className="text-[11px]" /> {lc.teacher_name}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 font-mono tabular-nums text-[11px] text-fg-muted">
                    <FiClock className="text-[11px]" /> {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} ({lc.duration_minutes || 45} {t("mins")}{")"}</p>
                  {(lc.meeting_id || lc.meeting_password) && (
                    <p className="font-mono tabular-nums text-[11px] text-fg-muted">
                      {lc.meeting_id ? `Meeting ID: ${lc.meeting_id}` : ''}{' '}
                      {lc.meeting_password ? `• Passcode: ${lc.meeting_password}` : ''}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-border flex items-center justify-between">
                  {lc.course_id ? (
                    <Link href={tenantUrl(`/student/courses/${lc.course_id}`)} className="text-xs font-semibold text-primary hover:underline">
                      {t("Open Course Room")}</Link>
                  ) : (
                    <Link href={tenantUrl('/student/classrooms')} className="text-xs font-semibold text-primary hover:underline">
                      {t("Open Classroom")}</Link>
                  )}

                  {canJoin ? (
                    <a
                      href={joinHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold transition-colors"
                    >
                      {t("Join Zoom Class")}{' '}<FiExternalLink />
                    </a>
                  ) : (
                    <span className="text-xs text-fg-subtle">{t("Session Ended")}</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
