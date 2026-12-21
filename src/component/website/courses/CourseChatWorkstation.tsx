'use client';

import React, { useEffect, useState, useContext, useMemo, useCallback } from 'react';
import { useSearchParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface CourseChatWorkstationProps {
  portalLabel: string;
  apiEndpoint?: string;
}

export default function CourseChatWorkstation({
  portalLabel,
  apiEndpoint = 'home/courses/chat',
}: CourseChatWorkstationProps) {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const searchParams = useSearchParams();
  const initialCourseIdParam = searchParams.get('courseId');
  const [courses, setCourses] = useState<any[]>([]);
  const [activeCourseId, setActiveCourseId] = useState<number | null>(null);
  const [actor, setActor] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [posting, setPosting] = useState(false);
  const [busyMessageId, setBusyMessageId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState<any>(null);

  const loadChat = useCallback(async (courseIdParam?: number | null) => {
    try {
      setLoading(true);
      const qs = courseIdParam ? `?courseId=${courseIdParam}` : '';
      const res = await fetch(getApiEndpoint(`${apiEndpoint}${qs}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load discussions');
      setCourses(data.courses || []);
      setActor(data.actor || null);
      setActiveCourseId(data.activeCourseId || null);
      setMessages(data.messages || []);
    } catch (err: any) {
      toast.error(err.message || 'Unable to load course discussions.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, apiEndpoint]);

  useEffect(() => {
    const parsed = initialCourseIdParam && Number.isFinite(Number(initialCourseIdParam))
      ? Number(initialCourseIdParam)
      : null;
    loadChat(parsed);
  }, [loadChat, initialCourseIdParam]);

  const handleSelectCourse = (cid: number) => {
    setReplyTo(null);
    setConfirmDeleteId(null);
    loadChat(cid);
  };

  const handlePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCourseId || !newMessage.trim()) return;
    setPosting(true);
    try {
      const res = await fetch(getApiEndpoint(apiEndpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: activeCourseId,
          parent_id: replyTo?.id || null,
          message: newMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to send message');
      setNewMessage('');
      setReplyTo(null);
      await loadChat(activeCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setPosting(false);
    }
  };

  const handleModerate = async (msgId: number, updates: { is_pinned?: boolean; is_resolved?: boolean }) => {
    if (!activeCourseId || busyMessageId !== null) return;
    setBusyMessageId(msgId);
    try {
      const res = await fetch(getApiEndpoint(apiEndpoint), {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'moderate',
          id: msgId,
          course_id: activeCourseId,
          ...updates,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Moderation failed');
      toast.success('Updated thread status');
      await loadChat(activeCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyMessageId(null);
    }
  };

  const handleDelete = async (msgId: number) => {
    if (!activeCourseId || busyMessageId !== null) return;
    setBusyMessageId(msgId);
    try {
      const res = await fetch(getApiEndpoint(`${apiEndpoint}?id=${msgId}&courseId=${activeCourseId}`), {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      toast.success('Message deleted');
      setConfirmDeleteId(null);
      await loadChat(activeCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setBusyMessageId(null);
    }
  };

  const { topLevel, repliesByParent } = useMemo(() => {
    const tops: any[] = [];
    const replies: Record<number, any[]> = {};
    for (const m of messages) {
      if (!m.parent_id) {
        tops.push(m);
      } else {
        if (!replies[m.parent_id]) replies[m.parent_id] = [];
        replies[m.parent_id].push(m);
      }
    }
    return { topLevel: tops, repliesByParent: replies };
  }, [messages]);

  const roleBadge = (type: string) => {
    switch (type) {
      case 'teacher':
        return 'bg-primary/15 text-primary dark:bg-primary/25 dark:text-primary-light';
      case 'admin':
        return 'bg-secondary/15 text-secondary-dark dark:bg-secondary/25 dark:text-secondary-light';
      case 'student':
        return 'bg-surface-muted text-fg';
      default:
        return 'bg-surface-muted text-fg-muted bg-surface-hover';
    }
  };

  const activeCourse = courses.find((c) => Number(c.id) === Number(activeCourseId));

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-border pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">
            {portalLabel}
          </span>
          <h1 className="text-xl font-bold text-fg">{t("Course Discussions")}</h1>
          <p className="text-xs text-fg-subtle">
            {t("Collaborate with instructors, students, and course learners in real time.")}</p>
        </div>
        {activeCourseId && (
          <button
            type="button"
            onClick={() => loadChat(activeCourseId)}
            className="self-start px-3 py-1.5 rounded-lg border border-border bg-surface text-xs font-medium text-fg-muted text-fg hover:bg-bg-subtle hover:bg-surface-hover cursor-pointer"
          >
            {t("Refresh Thread")}</button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Course Channel Selector */}
        <aside className="lg:col-span-4 xl:col-span-3 bg-surface border border-border rounded-xl p-3 space-y-2 h-fit">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-fg-subtle px-2 pt-1">
            Courses ({courses.length})
          </p>
          {courses.length === 0 && !loading ? (
            <div className="p-4 text-xs text-fg-subtle text-center">
              {t("No courses available for discussions yet.")}</div>
          ) : (
            <div className="space-y-1 max-h-[60vh] overflow-y-auto">
              {courses.map((c) => {
                const active = Number(c.id) === Number(activeCourseId);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => handleSelectCourse(c.id)}
                    className={`w-full text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'bg-primary/10 border-primary/30 text-fg'
                        : 'border-transparent hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold line-clamp-1">{c.title}</span>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-muted bg-surface-hover text-fg-muted text-fg-subtle shrink-0">
                        {c.message_count || 0}
                      </span>
                    </div>
                    {c.subject_name && (
                      <p className="text-[11px] text-fg-subtle mt-0.5">{c.subject_name}</p>
                    )}
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Discussion Feed + Composer */}
        <section className="lg:col-span-8 xl:col-span-9 bg-surface border border-border rounded-xl flex flex-col min-h-[520px]">
          {activeCourse ? (
            <>
              <div className="px-4 py-3 border-b border-border flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-bold text-fg">{activeCourse.title}</h2>
                  <p className="text-[11px] text-fg-subtle">
                    {t("Signed in as")}{' '}<span className="font-semibold">{actor?.name}</span> ({actor?.type})
                    {actor?.canModerate && ' • Moderator Access Enabled'}
                  </p>
                </div>
              </div>

              <div className="flex-1 p-4 space-y-4 overflow-y-auto max-h-[58vh]">
                {loading ? (
                  <div className="py-8 flex justify-center">
                    <div className="loader loader-md" />
                  </div>
                ) : topLevel.length === 0 ? (
                  <p className="text-xs text-fg-subtle py-12 text-center">
                    {t("No discussion threads yet. Ask a question or post an announcement below!")}</p>
                ) : (
                  topLevel.map((msg) => {
                    const isMine =
                      actor && msg.sender_type === actor.type && Number(msg.sender_id) === Number(actor.id);
                    const children = repliesByParent[msg.id] || [];
                    const isBusy = busyMessageId === msg.id;
                    return (
                      <div
                        key={msg.id}
                        className={`rounded-xl border p-3.5 space-y-2.5 ${
                          msg.is_pinned
                            ? 'border-secondary/40 bg-secondary/5 dark:bg-secondary/10'
                            : 'border-border bg-bg-subtle bg-surface'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="text-xs font-bold text-fg">
                              {msg.sender_name}
                            </span>
                            <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${roleBadge(msg.sender_type)}`}>
                              {msg.sender_type}
                            </span>
                            {msg.is_pinned && (
                              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-secondary/15 text-secondary-dark dark:text-secondary-light">
                                {t("Pinned")}</span>
                            )}
                            {msg.is_resolved && (
                              <span className="text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded bg-primary/15 text-primary dark:text-primary-light">
                                {t("Resolved")}</span>
                            )}
                            <span className="text-[11px] text-fg-subtle">
                              {new Date(msg.created_at).toLocaleString()}
                            </span>
                          </div>

                          <div className="flex items-center gap-2 text-[11px]">
                            <button
                              type="button"
                              onClick={() => setReplyTo(msg)}
                              disabled={isBusy}
                              className="text-primary hover:underline font-medium cursor-pointer disabled:opacity-50"
                            >
                              {t("Reply")}</button>
                            {actor?.canModerate && (
                              <>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleModerate(msg.id, { is_pinned: !msg.is_pinned })}
                                  className="text-secondary hover:underline font-medium cursor-pointer disabled:opacity-50"
                                >
                                  {msg.is_pinned ? 'Unpin' : 'Pin'}
                                </button>
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => handleModerate(msg.id, { is_resolved: !msg.is_resolved })}
                                  className="text-primary hover:underline font-medium cursor-pointer disabled:opacity-50"
                                >
                                  {msg.is_resolved ? 'Reopen' : 'Resolve'}
                                </button>
                              </>
                            )}
                            {(actor?.canModerate || isMine) && (
                              confirmDeleteId === msg.id ? (
                                <span className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleDelete(msg.id)}
                                    className="text-secondary-dark dark:text-secondary-light font-semibold hover:underline cursor-pointer disabled:opacity-50"
                                  >
                                    {t("Confirm Delete")}</button>
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => setConfirmDeleteId(null)}
                                    className="text-fg-subtle hover:underline cursor-pointer"
                                  >
                                    {t("Cancel")}</button>
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={isBusy}
                                  onClick={() => setConfirmDeleteId(msg.id)}
                                  className="text-secondary-dark dark:text-secondary-light hover:underline font-medium cursor-pointer disabled:opacity-50"
                                >
                                  {t("Delete")}</button>
                              )
                            )}
                          </div>
                        </div>

                        <p className="text-xs sm:text-sm text-fg whitespace-pre-wrap leading-relaxed">
                          {msg.message}
                        </p>

                        {children.length > 0 && (
                          <div className="pl-4 border-l-2 border-border space-y-2 pt-1">
                            {children.map((rep) => {
                              const repMine =
                                actor && rep.sender_type === actor.type && Number(rep.sender_id) === Number(actor.id);
                              return (
                                <div
                                  key={rep.id}
                                  className="rounded-lg bg-surface border border-border p-2.5 space-y-1"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-semibold text-fg">
                                        {rep.sender_name}
                                      </span>
                                      <span className={`text-[10px] font-semibold uppercase px-1.5 py-0.5 rounded ${roleBadge(rep.sender_type)}`}>
                                        {rep.sender_type}
                                      </span>
                                      <span className="text-[10px] text-fg-subtle">
                                        {new Date(rep.created_at).toLocaleString()}
                                      </span>
                                    </div>
                                    {(actor?.canModerate || repMine) && (
                                      confirmDeleteId === rep.id ? (
                                        <span className="flex items-center gap-1.5 text-[11px]">
                                          <button
                                            type="button"
                                            disabled={busyMessageId === rep.id}
                                            onClick={() => handleDelete(rep.id)}
                                            className="text-secondary-dark dark:text-secondary-light font-semibold hover:underline cursor-pointer disabled:opacity-50"
                                          >
                                            {t("Confirm")}</button>
                                          <button
                                            type="button"
                                            disabled={busyMessageId === rep.id}
                                            onClick={() => setConfirmDeleteId(null)}
                                            className="text-fg-subtle hover:underline cursor-pointer"
                                          >
                                            {t("Cancel")}</button>
                                        </span>
                                      ) : (
                                        <button
                                          type="button"
                                          disabled={busyMessageId === rep.id}
                                          onClick={() => setConfirmDeleteId(rep.id)}
                                          className="text-[11px] text-secondary-dark dark:text-secondary-light hover:underline cursor-pointer disabled:opacity-50"
                                        >
                                          {t("Delete")}</button>
                                      )
                                    )}
                                  </div>
                                  <p className="text-xs text-fg-muted whitespace-pre-wrap">
                                    {rep.message}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>

              <form onSubmit={handlePost} className="p-3.5 border-t border-border space-y-2">
                {replyTo && (
                  <div className="flex items-center justify-between bg-surface-muted bg-surface-hover px-3 py-1.5 rounded text-xs">
                    <span className="text-fg-muted truncate">
                      {t("Replying to")}{' '}<strong>{replyTo.sender_name}</strong>{": "}{t("&ldquo")}{";"}{replyTo.message}{t("&rdquo")}{";"}</span>
                    <button
                      type="button"
                      onClick={() => setReplyTo(null)}
                      className="text-secondary font-semibold ml-2 cursor-pointer"
                    >
                      {t("Cancel")}</button>
                  </div>
                )}
                <div className="flex gap-2">
                  <textarea
                    rows={2}
                    value={newMessage}
                    onChange={(e) => setNewMessage(e.target.value)}
                    placeholder={replyTo ? 'Write your reply...' : 'Ask a question or share an update in this course...'}
                    className="flex-1 rounded-lg border border-border bg-bg-subtle bg-surface px-3 py-2 text-xs text-fg focus:outline-none focus:ring-2 focus:ring-primary/40"
                  />
                  <button
                    type="submit"
                    disabled={posting || !newMessage.trim()}
                    className="px-4 py-2 min-w-[84px] flex items-center justify-center rounded-lg bg-primary hover:bg-primary-dark disabled:opacity-50 text-light text-xs font-semibold transition-colors cursor-pointer self-end"
                  >
                    {posting ? <div className="loader loader-sm loader-white" /> : replyTo ? 'Send Reply' : 'Post'}
                  </button>
                </div>
              </form>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center p-8 text-xs text-fg-subtle">
              {t("Select a course on the left to open its discussion room.")}</div>
          )}
        </section>
      </div>
    </div>
  );
}
