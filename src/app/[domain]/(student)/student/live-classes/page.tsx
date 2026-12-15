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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiVideo className="text-primary" /> {t("Live Zoom Classes")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Join scheduled and active Zoom sessions from your subject classrooms and enrolled courses.")}</p>
        </div>
        <div className="flex gap-2">
          <Link href={tenantUrl('/student/classrooms')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            {t("My Classrooms")}</Link>
          <Link href={tenantUrl('/student/courses')} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold">
            {t("My Courses")}</Link>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3 rounded-xl border border-primary/25 bg-primary/10 text-xs text-primary-dark dark:text-primary-light">
          {errorMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="loader loader-md" />
        </div>
      ) : liveClasses.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center text-xs text-slate-400">
          {t("No upcoming or active Zoom live classes right now. Check your classroom or course pages later.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {liveClasses.map((lc) => {
            const joinHref = safeExternalUrl(lc.join_url);
            const canJoin = lc.status !== 'ended' && lc.status !== 'cancelled' && joinHref !== '#';
            return (
              <div key={lc.id} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                          lc.status === 'live'
                            ? 'bg-secondary text-white'
                            : lc.status === 'scheduled'
                            ? 'bg-primary/10 text-primary'
                            : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                        }`}
                      >
                        {lc.status || 'scheduled'}
                      </span>
                      <span className="text-[10px] font-semibold uppercase text-slate-400">
                        {lc.course_id ? 'Course Session' : 'Classroom Session'}
                      </span>
                    </div>
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">{lc.title}</h2>
                  </div>
                </div>

                <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1">
                  <p>
                    {lc.course_title
                      ? `Course: ${lc.course_title}`
                      : `Classroom: ${lc.classroom_name || ''}${lc.subject_name ? ` (${lc.subject_name})` : ''}`}
                  </p>
                  {lc.teacher_name && (
                    <p className="flex items-center gap-1.5 text-slate-500">
                      <FiUser className="text-[11px]" /> {lc.teacher_name}
                    </p>
                  )}
                  <p className="flex items-center gap-1.5 font-mono text-[11px] text-slate-500">
                    <FiClock className="text-[11px]" /> {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} ({lc.duration_minutes || 45} {t("mins")}{")"}</p>
                  {(lc.meeting_id || lc.meeting_password) && (
                    <p className="font-mono text-[11px] text-slate-500">
                      {lc.meeting_id ? `Meeting ID: ${lc.meeting_id}` : ''}{' '}
                      {lc.meeting_password ? `• Passcode: ${lc.meeting_password}` : ''}
                    </p>
                  )}
                </div>

                <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between">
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
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold"
                    >
                      {t("Join Zoom Class")}{' '}<FiExternalLink />
                    </a>
                  ) : (
                    <span className="text-xs text-slate-400">{t("Session Ended")}</span>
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
