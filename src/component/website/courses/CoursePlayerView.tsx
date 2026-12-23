'use client';

import React, { useEffect, useState, useContext, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface CoursePlayerViewProps {
  courseId: string;
  backHref: string;
  chatHref: string;
  apiEndpoint?: string;
}

function sanitizeExternalUrl(raw: any): string {
  const s = String(raw || '').trim();
  if (!s) return '#';
  try {
    const parsed = new URL(s);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
  } catch {}
  return '#';
}

function getSafeEmbedUrl(vid: any) {
  if (vid?.embed_src) return vid.embed_src;
  const url = String(vid?.video_url || '');
  const provider = String(vid?.video_provider || '');
  if (!url) return null;
  if (provider === 'youtube' || provider === 'youtube_playlist' || /youtube\.com|youtu\.be/i.test(url)) {
    const vMatch = url.match(/(?:v=|youtu\.be\/|embed\/|shorts\/|live\/)([A-Za-z0-9_-]{6,})/);
    const lMatch = url.match(/[?&]list=([A-Za-z0-9_-]{6,})/);
    if (vMatch?.[1] && lMatch?.[1]) {
      return `https://www.youtube-nocookie.com/embed/${vMatch[1]}?list=${lMatch[1]}&rel=0&modestbranding=1&iv_load_policy=3`;
    }
    if (lMatch?.[1]) {
      return `https://www.youtube-nocookie.com/embed/videoseries?list=${lMatch[1]}&rel=0&modestbranding=1&iv_load_policy=3`;
    }
    if (vMatch?.[1]) {
      return `https://www.youtube-nocookie.com/embed/${vMatch[1]}?rel=0&modestbranding=1&iv_load_policy=3`;
    }
  }
  if (provider === 'vimeo' || url.includes('vimeo.com')) {
    const match = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}?dnt=1&title=0&byline=0`;
  }
  return null;
}

function SecureVideoCard({ vid }: { vid: any }) {
  const { t } = useTranslation('common');
  const embed = getSafeEmbedUrl(vid);
  const directStream = vid?.stream_url || (!embed ? vid?.video_url : null);
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-semibold text-fg">{vid.title}</p>
        {vid.playlist_title && (
          <span className="px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
            {vid.playlist_title}
          </span>
        )}
      </div>
      {embed ? (
        <div
          onContextMenu={(e) => e.preventDefault()}
          className="relative aspect-video w-full rounded-lg overflow-hidden border border-border bg-primary select-none"
        >
          {/* Blocks accidental clicks on the top YouTube share/watch-later bar */}
          <div className="absolute top-0 left-0 right-0 h-12 z-10 bg-transparent" aria-hidden="true" />
          <iframe
            src={embed}
            title={vid.title}
            className="w-full h-full"
            allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
          />
        </div>
      ) : directStream ? (
        <video
          src={directStream}
          controls
          controlsList="nodownload"
          disablePictureInPicture
          onContextMenu={(e) => e.preventDefault()}
          className="w-full max-h-[420px] rounded-lg border border-border bg-primary"
        />
      ) : (
        <div className="p-4 rounded-lg border border-border bg-bg-subtle bg-surface text-xs text-fg-subtle">
          {t("Video stream unavailable.")}</div>
      )}
    </div>
  );
}

export default function CoursePlayerView({
  courseId,
  backHref,
  chatHref,
  apiEndpoint = 'learner/courses',
}: CoursePlayerViewProps) {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [enrollment, setEnrollment] = useState<any>(null);
  const [contents, setContents] = useState<any[]>([]);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [progress, setProgress] = useState<any[]>([]);
  const [selectedContentId, setSelectedContentId] = useState<number | null>(null);
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<number | 'all'>('all');
  const [toggling, setToggling] = useState(false);

  const loadCourse = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint(`${apiEndpoint}?courseId=${courseId}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load course');
      setEnrollment(data.enrollment || null);
      setLocked(Boolean(data.locked));
      setContents(data.contents || []);
      setPlaylists(data.playlists || []);
      setVideos(data.videos || []);
      setFiles(data.files || []);
      setLiveClasses(data.live_classes || []);
      setTopics(data.topics || []);
      setPeriods(data.periods || []);
      setProgress(data.progress || []);
      if (!selectedContentId && data.contents?.length > 0) {
        setSelectedContentId(data.contents[0].id);
      }
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (courseId) loadCourse();
  }, [courseId, getApiEndpoint, apiEndpoint]);

  const progressMap = useMemo(() => {
    const m: Record<number, boolean> = {};
    for (const p of progress) {
      m[Number(p.content_id)] = Boolean(p.is_completed);
    }
    return m;
  }, [progress]);

  const handleToggleProgress = async (contentId: number, currentVal: boolean) => {
    setToggling(true);
    try {
      const res = await fetch(getApiEndpoint(apiEndpoint), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'toggle_progress',
          course_id: Number(courseId),
          content_id: contentId,
          is_completed: !currentVal,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update progress');
      setEnrollment((prev: any) => (prev ? { ...prev, progress_percent: data.progress_percent, status: data.status } : prev));
      setProgress((prev) => {
        const exists = prev.some((p) => Number(p.content_id) === contentId);
        if (exists) {
          return prev.map((p) => (Number(p.content_id) === contentId ? { ...p, is_completed: !currentVal } : p));
        }
        return [...prev, { content_id: contentId, is_completed: !currentVal }];
      });
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setToggling(false);
    }
  };

  if (loading) {
    return (
      <div className="p-10 flex justify-center items-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (!enrollment) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-border rounded-xl p-6 text-center space-y-3">
        <h2 className="text-base font-bold text-fg">{t("Enrollment Not Found")}</h2>
        <Link href={tenantUrl(backHref)} className="inline-block px-4 py-2 rounded-lg bg-primary text-light text-xs font-semibold">
          {t("Back to Courses")}</Link>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="max-w-xl mx-auto bg-surface border border-secondary/30 rounded-xl p-6 text-center space-y-3">
        <h2 className="text-lg font-bold text-fg">{enrollment.title}</h2>
        <p className="text-xs text-secondary-dark dark:text-secondary-light">
          {t("Enrollment ID")}{' '}<strong>{enrollment.enrollment_code}</strong> {t("is currently")}{' '}<strong>{enrollment.status}</strong> ({enrollment.payment_status}). Complete fee settlement to unlock playlists, private videos, and study materials.
        </p>
        <Link href={tenantUrl(backHref)} className="inline-block px-4 py-2 rounded-lg bg-primary text-light text-xs font-semibold">
          {t("Return to My Courses")}</Link>
      </div>
    );
  }

  const activeIdx = contents.findIndex((c) => Number(c.id) === Number(selectedContentId));
  const activeContent = activeIdx >= 0 ? contents[activeIdx] : contents[0] || null;
  const lessonVideos = activeContent
    ? videos.filter((v) => Number(v.content_id) === Number(activeContent.id))
    : [];
  const standaloneVideos = videos.filter((v) => {
    if (v.content_id) return false;
    if (selectedPlaylistId === 'all') return true;
    return Number(v.playlist_id) === Number(selectedPlaylistId);
  });
  const lessonFiles = activeContent
    ? files.filter((f) => Number(f.content_id) === Number(activeContent.id))
    : [];
  const standaloneFiles = files.filter((f) => !f.content_id);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-surface border border-border rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <Link href={tenantUrl(backHref)} className="text-primary hover:underline font-semibold">
              {"← "}{t("My Courses")}</Link>
            <span className="text-fg-subtle">•</span>
            <span className="font-mono text-fg-subtle">{t("ID")}{":"}{' '}{enrollment.enrollment_code}</span>
            {enrollment.subject_name && (
              <>
                <span className="text-fg-subtle">•</span>
                <span className="text-fg-muted">{enrollment.subject_name}</span>
              </>
            )}
          </div>
          <h1 className="text-xl font-bold text-fg">{enrollment.title}</h1>
          {enrollment.primary_teacher_name && (
            <p className="text-xs text-fg-subtle">
              {t("Instructor")}{":"}{' '}{enrollment.primary_teacher_name}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="min-w-[180px] space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-fg-muted">{t("Course Progress")}</span>
              <span className="text-primary">{Number(enrollment.progress_percent || 0)}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-surface-muted bg-surface-hover overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${Math.min(100, Number(enrollment.progress_percent || 0))}%` }}
              />
            </div>
          </div>
          <Link
            href={tenantUrl(`${chatHref}?courseId=${courseId}`)}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold transition-colors"
          >
            {t("Open Course Chat")}</Link>
        </div>
      </div>

      {liveClasses.length > 0 && (
        <div className="bg-surface border border-primary/30 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-primary">
              Upcoming &amp; Live Zoom Sessions ({liveClasses.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveClasses.map((lc: any) => {
              const joinHref = sanitizeExternalUrl(lc.join_url);
              return (
                <div key={lc.id} className="p-3.5 rounded-lg border border-border bg-bg-subtle bg-surface flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${lc.status === 'live' ? 'bg-secondary text-light' : 'bg-primary/10 text-primary'}`}>
                        {lc.status || 'scheduled'}
                      </span>
                      <p className="text-xs font-semibold text-fg truncate">{lc.title}</p>
                    </div>
                    <p className="text-[11px] text-fg-subtle">
                      {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} • {lc.duration_minutes || 45} {t("mins")}{lc.meeting_password ? ` • Passcode: ${lc.meeting_password}` : ''}
                    </p>
                  </div>
                  {joinHref !== '#' && (
                    <a
                      href={joinHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 rounded-lg bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold shrink-0 text-center"
                    >
                      {t("Join Live Class")}</a>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Curriculum Sidebar */}
        <aside className="lg:col-span-4 bg-surface border border-border rounded-xl p-3 space-y-3 h-fit">
          <h2 className="text-xs font-bold uppercase tracking-wider text-fg-subtle px-2 pt-1">
            Lessons &amp; Modules ({contents.length})
          </h2>
          {contents.length === 0 ? (
            <p className="text-xs text-fg-subtle p-3">{t("Instructor hasn't published lessons yet.")}</p>
          ) : (
            <div className="space-y-1">
              {contents.map((c, idx) => {
                const isDone = Boolean(progressMap[Number(c.id)]);
                const isSelected = activeContent && Number(activeContent.id) === Number(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => setSelectedContentId(c.id)}
                    className={`w-full text-left p-2.5 rounded-lg border transition-colors cursor-pointer flex items-start justify-between gap-2 ${
                      isSelected
                        ? 'bg-primary/10 border-primary/30 text-fg'
                        : 'border-transparent hover:bg-bg-subtle hover:bg-surface-hover text-fg-muted'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {idx + 1}. {c.title}
                      </p>
                      {c.syllabus_topic && (
                        <p className="text-[11px] text-fg-subtle truncate">{c.syllabus_topic}</p>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isDone
                          ? 'bg-primary/15 text-primary'
                          : 'bg-surface-muted text-fg-subtle bg-surface-hover'
                      }`}
                    >
                      {isDone ? 'Done' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {playlists.length > 0 && (
            <div className="pt-3 border-t border-border space-y-1.5">
              <p className="text-xs font-bold uppercase tracking-wider text-fg-subtle px-2">
                Video Playlists ({playlists.length})
              </p>
              <button
                type="button"
                onClick={() => setSelectedPlaylistId('all')}
                className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer ${
                  selectedPlaylistId === 'all' ? 'bg-primary/10 text-primary font-semibold' : 'text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover'
                }`}
              >
                {t("All Playlist Videos")}</button>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => setSelectedPlaylistId(pl.id)}
                  className={`w-full text-left px-2.5 py-1.5 rounded text-xs font-medium cursor-pointer truncate ${
                    Number(selectedPlaylistId) === Number(pl.id)
                      ? 'bg-primary/10 text-primary font-semibold'
                      : 'text-fg-muted hover:bg-bg-subtle hover:bg-surface-hover'
                  }`}
                >
                  ▶ {pl.title}
                </button>
              ))}
            </div>
          )}

          {enrollment.syllabus && (
            <div className="mt-2 pt-3 border-t border-border px-2 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-fg-subtle">{t("Course Syllabus")}</p>
              <p className="text-xs text-fg-muted whitespace-pre-wrap leading-relaxed">
                {enrollment.syllabus}
              </p>
            </div>
          )}
        </aside>

        {/* Main Content Player */}
        <section className="lg:col-span-8 space-y-4">
          {activeContent ? (
            <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-border pb-3">
                <div>
                  <h2 className="text-lg font-bold text-fg">{activeContent.title}</h2>
                  {activeContent.description && (
                    <p className="text-xs text-fg-subtle mt-0.5">{activeContent.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => handleToggleProgress(activeContent.id, Boolean(progressMap[Number(activeContent.id)]))}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    progressMap[Number(activeContent.id)]
                      ? 'bg-primary text-light hover:bg-primary-dark'
                      : 'border border-primary text-primary hover:bg-primary/10'
                  }`}
                >
                  {progressMap[Number(activeContent.id)] ? 'Completed ✓' : 'Mark Lesson Complete'}
                </button>
              </div>

              {lessonVideos.map((vid) => (
                <SecureVideoCard key={vid.id} vid={vid} />
              ))}

              {activeContent.body && (
                <div className="prose prose-sm dark:prose-invert max-w-none bg-bg-subtle bg-surface border border-border rounded-lg p-4 text-xs sm:text-sm text-fg-muted text-fg whitespace-pre-wrap leading-relaxed">
                  {activeContent.body}
                </div>
              )}

              {lessonFiles.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-fg-subtle">{t("Lesson Materials & Files")}</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {lessonFiles.map((f) => (
                      <a
                        key={f.id}
                        href={sanitizeExternalUrl(f.file_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/40 bg-bg-subtle bg-surface text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-fg truncate">{f.title}</p>
                          <p className="text-[11px] text-fg-subtle truncate">{f.file_name || f.file_type}</p>
                        </div>
                        <span className="text-primary font-semibold ml-2 shrink-0">{t("Download ↗")}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}

              {contents.length > 1 && (
                <div className="flex items-center justify-between pt-3 border-t border-border text-xs">
                  <button
                    type="button"
                    disabled={activeIdx <= 0}
                    onClick={() => activeIdx > 0 && setSelectedContentId(contents[activeIdx - 1].id)}
                    className="px-3 py-1.5 rounded-lg border border-border font-semibold text-fg-muted text-fg disabled:opacity-40 cursor-pointer"
                  >
                    {"← "}{t("Previous Lesson")}</button>
                  <button
                    type="button"
                    disabled={activeIdx >= contents.length - 1}
                    onClick={() => activeIdx < contents.length - 1 && setSelectedContentId(contents[activeIdx + 1].id)}
                    className="px-3 py-1.5 rounded-lg bg-primary text-light font-semibold disabled:opacity-40 cursor-pointer"
                  >
                    {t("Next Lesson")}{" →"}</button>
                </div>
              )}
            </div>
          ) : null}

          {(standaloneVideos.length > 0 || standaloneFiles.length > 0) && (
            <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-fg">
                {selectedPlaylistId === 'all'
                  ? 'Course Playlist Videos & Resources'
                  : `Playlist: ${playlists.find((p) => Number(p.id) === Number(selectedPlaylistId))?.title || 'Videos'}`}
              </h3>
              {standaloneVideos.map((vid) => (
                <SecureVideoCard key={vid.id} vid={vid} />
              ))}

              {standaloneFiles.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {standaloneFiles.map((f) => (
                    <a
                      key={f.id}
                      href={sanitizeExternalUrl(f.file_url)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-lg border border-border hover:border-primary/40 bg-bg-subtle bg-surface text-xs"
                    >
                      <span className="font-semibold text-fg truncate">{f.title}</span>
                      <span className="text-primary font-semibold ml-2 shrink-0">{t("Open ↗")}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {topics.length > 0 && (
            <div className="bg-surface border border-border rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-fg">
                {t("Course Topics, Mentors & Scheduled Live Periods")} ({topics.length})
              </h3>
              <div className="space-y-3">
                {topics.map((tp: any) => (
                  <div key={tp.id} className="p-3.5 rounded-lg border border-border bg-bg-subtle bg-surface space-y-2.5">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-bold text-fg">{tp.title}</p>
                        {tp.description && <p className="text-[11px] text-fg-muted mt-0.5">{tp.description}</p>}
                      </div>
                      {Array.isArray(tp.mentors) && tp.mentors.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {tp.mentors.map((m: any) => (
                            <span
                              key={m.id || m.teacher_id}
                              className="px-2 py-0.5 rounded-full bg-primary/10 border border-primary/20 text-[10px] font-semibold text-primary"
                            >
                              {m.teacher_name}
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                    {Array.isArray(tp.periods) && tp.periods.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                        {tp.periods.map((p: any) => {
                          const pJoin = sanitizeExternalUrl(p.zoom_join_url);
                          return (
                            <div key={p.id} className="p-2.5 rounded border border-border bg-surface flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-fg truncate">{p.title}</p>
                                <p className="text-[10px] font-mono text-fg-subtle tabular-nums">
                                  {p.start_time ? new Date(p.start_time).toLocaleString() : 'TBA'} • {p.status}
                                </p>
                              </div>
                              {pJoin !== '#' && p.status !== 'ended' && p.status !== 'cancelled' && (
                                <a
                                  href={pJoin}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded bg-secondary hover:bg-secondary-dark text-light text-[11px] font-semibold shrink-0"
                                >
                                  {t("Join Live")}
                                </a>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
