'use client';

import React, { useEffect, useState, useContext, useMemo } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

interface CoursePlayerViewProps {
  courseId: string;
  backHref: string;
  chatHref: string;
}

function getEmbedUrl(url: string, provider: string) {
  if (!url) return null;
  if (provider === 'youtube' || url.includes('youtube.com') || url.includes('youtu.be')) {
    const match = url.match(/(?:v=|youtu\.be\/|embed\/)([A-Za-z0-9_-]{6,})/);
    if (match?.[1]) return `https://www.youtube.com/embed/${match[1]}`;
  }
  if (provider === 'vimeo' || url.includes('vimeo.com')) {
    const match = url.match(/vimeo\.com\/(\d+)/);
    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}`;
  }
  return null;
}

export default function CoursePlayerView({ courseId, backHref, chatHref }: CoursePlayerViewProps) {
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [loading, setLoading] = useState(true);
  const [locked, setLocked] = useState(false);
  const [enrollment, setEnrollment] = useState<any>(null);
  const [contents, setContents] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [progress, setProgress] = useState<any[]>([]);
  const [selectedContentId, setSelectedContentId] = useState<number | null>(null);
  const [toggling, setToggling] = useState(false);

  const loadCourse = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint(`learner/courses?courseId=${courseId}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Unable to load course');
      setEnrollment(data.enrollment || null);
      setLocked(Boolean(data.locked));
      setContents(data.contents || []);
      setVideos(data.videos || []);
      setFiles(data.files || []);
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
  }, [courseId, getApiEndpoint]);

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
      const res = await fetch(getApiEndpoint('learner/courses'), {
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
    return <div className="p-8 text-center text-xs text-slate-500">Loading course classroom...</div>;
  }

  if (!enrollment) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 text-center space-y-3">
        <h2 className="text-base font-bold text-slate-900 dark:text-white">Enrollment Not Found</h2>
        <Link href={tenantUrl(backHref)} className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold">
          Back to Courses
        </Link>
      </div>
    );
  }

  if (locked) {
    return (
      <div className="max-w-xl mx-auto bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-800 rounded-xl p-6 text-center space-y-3">
        <h2 className="text-lg font-bold text-slate-900 dark:text-white">{enrollment.title}</h2>
        <p className="text-xs text-amber-700 dark:text-amber-300">
          Enrollment ID <strong>{enrollment.enrollment_code}</strong> is currently <strong>{enrollment.status}</strong> ({enrollment.payment_status}). Complete fee settlement to unlock videos and files.
        </p>
        <Link href={tenantUrl(backHref)} className="inline-block px-4 py-2 rounded-lg bg-primary text-white text-xs font-semibold">
          Return to My Courses
        </Link>
      </div>
    );
  }

  const activeContent = contents.find((c) => Number(c.id) === Number(selectedContentId)) || contents[0] || null;
  const lessonVideos = activeContent
    ? videos.filter((v) => Number(v.content_id) === Number(activeContent.id))
    : [];
  const standaloneVideos = videos.filter((v) => !v.content_id);
  const lessonFiles = activeContent
    ? files.filter((f) => Number(f.content_id) === Number(activeContent.id))
    : [];
  const standaloneFiles = files.filter((f) => !f.content_id);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px]">
            <Link href={tenantUrl(backHref)} className="text-primary hover:underline font-semibold">
              ← My Courses
            </Link>
            <span className="text-slate-400">•</span>
            <span className="font-mono text-slate-500">ID: {enrollment.enrollment_code}</span>
            {enrollment.subject_name && (
              <>
                <span className="text-slate-400">•</span>
                <span className="text-slate-600 dark:text-slate-300">{enrollment.subject_name}</span>
              </>
            )}
          </div>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">{enrollment.title}</h1>
          {enrollment.primary_teacher_name && (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Instructor: {enrollment.primary_teacher_name}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="min-w-[180px] space-y-1">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-slate-600 dark:text-slate-300">Course Progress</span>
              <span className="text-primary">{Number(enrollment.progress_percent || 0)}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full bg-primary transition-all duration-300"
                style={{ width: `${Math.min(100, Number(enrollment.progress_percent || 0))}%` }}
              />
            </div>
          </div>
          <Link
            href={tenantUrl(chatHref)}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-white text-xs font-semibold transition-colors"
          >
            Open Course Chat
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Curriculum Sidebar */}
        <aside className="lg:col-span-4 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-3 space-y-2 h-fit">
          <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500 px-2 pt-1">
            Lessons &amp; Modules ({contents.length})
          </h2>
          {contents.length === 0 ? (
            <p className="text-xs text-slate-500 p-3">Instructor hasn&apos;t published lessons yet.</p>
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
                        ? 'bg-primary/10 border-primary/30 text-slate-900 dark:text-white'
                        : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold truncate">
                        {idx + 1}. {c.title}
                      </p>
                      {c.syllabus_topic && (
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">{c.syllabus_topic}</p>
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-bold px-1.5 py-0.5 rounded shrink-0 ${
                        isDone
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
                      }`}
                    >
                      {isDone ? 'Done' : 'Open'}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {enrollment.syllabus && (
            <div className="mt-4 pt-3 border-t border-slate-200 dark:border-slate-800 px-2 space-y-1">
              <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Course Syllabus</p>
              <p className="text-xs text-slate-600 dark:text-slate-300 whitespace-pre-wrap leading-relaxed">
                {enrollment.syllabus}
              </p>
            </div>
          )}
        </aside>

        {/* Main Content Player */}
        <section className="lg:col-span-8 space-y-4">
          {activeContent ? (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 dark:text-white">{activeContent.title}</h2>
                  {activeContent.description && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{activeContent.description}</p>
                  )}
                </div>
                <button
                  type="button"
                  disabled={toggling}
                  onClick={() => handleToggleProgress(activeContent.id, Boolean(progressMap[Number(activeContent.id)]))}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                    progressMap[Number(activeContent.id)]
                      ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                      : 'border border-primary text-primary hover:bg-primary/10'
                  }`}
                >
                  {progressMap[Number(activeContent.id)] ? 'Completed ✓' : 'Mark Lesson Complete'}
                </button>
              </div>

              {/* Lesson Videos */}
              {lessonVideos.map((vid) => {
                const embed = getEmbedUrl(vid.video_url, vid.video_provider);
                return (
                  <div key={vid.id} className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{vid.title}</p>
                    {embed ? (
                      <div className="aspect-video w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
                        <iframe
                          src={embed}
                          title={vid.title}
                          className="w-full h-full"
                          allowFullScreen
                        />
                      </div>
                    ) : (
                      <video
                        src={vid.video_url}
                        controls
                        className="w-full max-h-[420px] rounded-lg border border-slate-200 dark:border-slate-800 bg-black"
                      />
                    )}
                  </div>
                );
              })}

              {/* Lesson Notes / Body */}
              {activeContent.body && (
                <div className="prose prose-sm dark:prose-invert max-w-none bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 text-xs sm:text-sm text-slate-700 dark:text-slate-200 whitespace-pre-wrap leading-relaxed">
                  {activeContent.body}
                </div>
              )}

              {/* Lesson Files */}
              {lessonFiles.length > 0 && (
                <div className="space-y-2 pt-2">
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-500">Lesson Materials &amp; Files</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {lessonFiles.map((f) => (
                      <a
                        key={f.id}
                        href={f.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-primary/40 bg-slate-50 dark:bg-slate-950 text-xs"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 dark:text-white truncate">{f.title}</p>
                          <p className="text-[11px] text-slate-500 truncate">{f.file_name || f.file_type}</p>
                        </div>
                        <span className="text-primary font-semibold ml-2 shrink-0">Download ↗</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : null}

          {/* Standalone Course Videos & Files */}
          {(standaloneVideos.length > 0 || standaloneFiles.length > 0) && (
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Additional Course Videos &amp; Resources</h3>
              {standaloneVideos.map((vid) => {
                const embed = getEmbedUrl(vid.video_url, vid.video_provider);
                return (
                  <div key={vid.id} className="space-y-2">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">{vid.title}</p>
                    {embed ? (
                      <div className="aspect-video w-full rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 bg-black">
                        <iframe src={embed} title={vid.title} className="w-full h-full" allowFullScreen />
                      </div>
                    ) : (
                      <video src={vid.video_url} controls className="w-full max-h-[380px] rounded-lg bg-black" />
                    )}
                  </div>
                );
              })}

              {standaloneFiles.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {standaloneFiles.map((f) => (
                    <a
                      key={f.id}
                      href={f.file_url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between p-3 rounded-lg border border-slate-200 dark:border-slate-800 hover:border-primary/40 bg-slate-50 dark:bg-slate-950 text-xs"
                    >
                      <span className="font-semibold text-slate-900 dark:text-white truncate">{f.title}</span>
                      <span className="text-primary font-semibold ml-2 shrink-0">Open ↗</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
