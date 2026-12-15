'use client';

import React, { useCallback, useContext, useEffect, useState } from 'react';
import Link from 'next/link';
import { FiVideo, FiPlus, FiPlay, FiCopy, FiTrash2, FiAlertCircle, FiCheckCircle, FiX } from 'react-icons/fi';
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

export default function TeacherLiveClassesPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [courses, setCourses] = useState<any[]>([]);
  const [zoomInfo, setZoomInfo] = useState<any>(null);
  const [showCreate, setShowCreate] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [formData, setFormData] = useState({
    target_type: 'classroom' as 'classroom' | 'course',
    classroom_id: '',
    course_id: '',
    title: '',
    start_time: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    duration_minutes: '45',
    meeting_password: '',
    agenda: '',
    also_post_to_classroom: true,
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint('teacher/live-classes'));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load live classes');
      setLiveClasses(data.live_classes || []);
      setClassrooms(data.classrooms || []);
      setCourses(data.courses || []);
      setZoomInfo(data.zoom || null);
      setFormData((prev) => ({
        ...prev,
        classroom_id: prev.classroom_id || String(data.classrooms?.[0]?.id || ''),
        course_id: prev.course_id || String(data.courses?.[0]?.id || ''),
      }));
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      const res = await fetch(getApiEndpoint('teacher/live-classes'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to schedule Zoom class');
      setFeedback({ type: 'success', text: data.message || 'Zoom live class created.' });
      setShowCreate(false);
      setFormData((prev) => ({ ...prev, title: '', meeting_password: '', agenda: '' }));
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (session: any, status: string, openHostUrl = false) => {
    try {
      const res = await fetch(getApiEndpoint('teacher/live-classes'), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: session.id, status }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) throw new Error(data.error || 'Failed to update session');
      if (openHostUrl) {
        const hostHref = safeExternalUrl(data.live_class?.start_url || session.start_url || session.join_url);
        if (hostHref !== '#') window.open(hostHref, '_blank', 'noopener,noreferrer');
      }
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      const res = await fetch(getApiEndpoint(`teacher/live-classes?id=${deleteTarget.id}`), { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      setDeleteTarget(null);
      await loadData();
    } catch (err: any) {
      setFeedback({ type: 'error', text: err.message });
    }
  };

  const handleCopyLink = (url: string) => {
    if (!url) return;
    navigator.clipboard?.writeText(url);
    setFeedback({ type: 'success', text: 'Zoom join link copied to clipboard.' });
  };

  return (
    <div className="w-full space-y-5 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <FiVideo className="text-primary" /> {t("Zoom Live Classes")}</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {t("Schedule and launch institutional Zoom sessions directly inside your subject classrooms or courses.")}</p>
        </div>
        <button
          type="button"
          onClick={() => setShowCreate(!showCreate)}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer self-start"
        >
          <FiPlus /> {showCreate ? 'Close Form' : 'Schedule Zoom Class'}
        </button>
      </div>

      {!loading && (!zoomInfo || !zoomInfo.is_active) && (
        <div className="p-4 rounded-xl border border-primary/30 bg-primary/5 text-xs text-primary-dark dark:text-primary-light flex items-start gap-2.5">
          <FiAlertCircle className="shrink-0 mt-0.5 text-sm" />
          <div>
            <p className="font-bold">{t("Institutional Zoom Account Not Configured")}</p>
            <p className="mt-0.5">
              {t("Please ask institution staff to configure and verify Zoom credentials under Staff Panel → Settings → Zoom Integration before scheduling meetings.")}</p>
          </div>
        </div>
      )}

      {feedback && (
        <div
          className={`p-3 rounded-xl text-xs font-medium flex items-center gap-2 border ${
            feedback.type === 'error'
              ? 'bg-primary/10 text-primary-dark border-primary/25 dark:text-primary-light'
              : 'bg-secondary/10 text-secondary-dark border-secondary/30 dark:text-secondary-light'
          }`}
        >
          {feedback.type === 'error' ? <FiAlertCircle className="shrink-0" /> : <FiCheckCircle className="shrink-0" />}
          <span>{feedback.text}</span>
        </div>
      )}

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-5 space-y-4 text-xs"
        >
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2">
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">{t("Create Zoom Live Session")}</h2>
            <button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-600 cursor-pointer">
              <FiX className="text-base" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Target Destination")}{" *"}</label>
              <select
                value={formData.target_type}
                onChange={(e) => setFormData({ ...formData, target_type: e.target.value as 'classroom' | 'course' })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              >
                <option value="classroom">Subject Classroom (Students)</option>
                <option value="course">Course Classroom (Students &amp; Learners)</option>
              </select>
            </div>

            {formData.target_type === 'classroom' ? (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Select Subject Classroom")}{" *"}</label>
                <select
                  required
                  value={formData.classroom_id}
                  onChange={(e) => setFormData({ ...formData, classroom_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">{t("Choose Classroom")}</option>
                  {classrooms.map((cr) => (
                    <option key={cr.id} value={cr.id}>
                      {cr.subject_name || cr.name} — {[cr.class_name, cr.semester_name, cr.section_name].filter(Boolean).join(' • ') || cr.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {t("Select Assigned Course")}{" *"}</label>
                <select
                  required
                  value={formData.course_id}
                  onChange={(e) => setFormData({ ...formData, course_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                >
                  <option value="">{t("Choose Course")}</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title} {c.subject_name ? `(${c.subject_name})` : ''}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Session Topic / Title")}{" *"}</label>
              <input
                type="text"
                required
                placeholder="e.g. Chapter 4 Problem Solving Live"
                value={formData.title}
                onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                {t("Start Date & Time")}{" *"}</label>
              <input
                type="datetime-local"
                required
                value={formData.start_time}
                onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Duration (Minutes)
              </label>
              <input
                type="number"
                min="15"
                max="480"
                value={formData.duration_minutes}
                onChange={(e) => setFormData({ ...formData, duration_minutes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Meeting Passcode (Optional)
              </label>
              <input
                type="text"
                maxLength={10}
                placeholder={t("Auto or custom passcode")}
                value={formData.meeting_password}
                onChange={(e) => setFormData({ ...formData, meeting_password: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-mono"
              />
            </div>
          </div>

          {formData.target_type === 'classroom' && (
            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={formData.also_post_to_classroom}
                onChange={(e) => setFormData({ ...formData, also_post_to_classroom: e.target.checked })}
                className="rounded accent-primary"
              />
              {t("Also publish a Zoom join link inside the classroom's Topics feed")}</label>
          )}

          <div className="flex justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
            >
              {t("Cancel")}</button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {saving ? 'Creating Zoom Meeting...' : 'Create & Publish Zoom Class'}
            </button>
          </div>
        </form>
      )}

      {deleteTarget && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold text-slate-900 dark:text-white">{t("Remove Live Class Session")}</p>
            <p className="text-xs text-slate-500">{t("Delete")}{" \""}{deleteTarget.title}{"\" "}{t("from the schedule?")}</p>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => setDeleteTarget(null)} className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs cursor-pointer">
              {t("Cancel")}</button>
            <button type="button" onClick={handleDelete} className="px-3 py-1.5 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer">
              {t("Confirm Delete")}</button>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden">
        {loading ? (
          <div className="py-12 flex justify-center">
            <div className="loader loader-md" />
          </div>
        ) : liveClasses.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-400">
            {t("No Zoom live classes scheduled yet. Click \"Schedule Zoom Class\" above to launch your first session.")}</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {liveClasses.map((lc) => (
              <div key={lc.id} className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                        lc.status === 'live'
                          ? 'bg-secondary text-white'
                          : lc.status === 'scheduled'
                          ? 'bg-primary/10 text-primary border border-primary/25'
                          : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                      }`}
                    >
                      {lc.status || 'scheduled'}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold uppercase text-slate-600 dark:text-slate-300">
                      {lc.target_type === 'course' ? 'Course' : 'Classroom'}
                    </span>
                    <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">{lc.title}</h3>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {lc.target_type === 'course'
                      ? `Course: ${lc.course_title || `#${lc.course_id}`}`
                      : `Classroom: ${lc.classroom_name || `#${lc.classroom_id}`}${
                          [lc.department_name, lc.class_name, lc.semester_name].filter(Boolean).length > 0
                            ? ` (${[lc.department_name, lc.class_name, lc.semester_name].filter(Boolean).join(' • ')})`
                            : ''
                        }`}
                  </p>

                  <p className="text-[11px] font-mono text-slate-500">
                    {t("Start")}{":"}{' '}{lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} • {lc.duration_minutes || 45} {t("mins")}{lc.meeting_id ? ` • ID: ${lc.meeting_id}` : ''}
                    {lc.meeting_password ? ` • Passcode: ${lc.meeting_password}` : ''}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {lc.status !== 'ended' && lc.status !== 'cancelled' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(lc, 'live', true)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-white text-xs font-semibold cursor-pointer"
                    >
                      <FiPlay className="text-[10px]" /> {t("Start Live Zoom")}</button>
                  )}
                  {lc.status === 'live' && (
                    <button
                      type="button"
                      onClick={() => handleStatusChange(lc, 'ended')}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer"
                    >
                      {t("End Session")}</button>
                  )}
                  {lc.join_url && (
                    <button
                      type="button"
                      onClick={() => handleCopyLink(lc.join_url)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium cursor-pointer"
                    >
                      <FiCopy /> {t("Copy Join Link")}</button>
                  )}
                  {lc.classroom_id && (
                    <Link
                      href={tenantUrl(`/teacher/classrooms/${lc.classroom_id}`)}
                      className="px-3 py-1.5 rounded-lg bg-primary/10 text-primary text-xs font-semibold"
                    >
                      {t("Classroom")}</Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(lc)}
                    className="p-1.5 rounded-lg text-slate-400 hover:text-primary cursor-pointer"
                    title={t("Delete session")}
                  >
                    <FiTrash2 />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
