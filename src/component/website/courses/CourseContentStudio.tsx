'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

interface CourseContentStudioProps {
  apiBasePath: 'teacher/courses' | 'admin-panel/courses';
  portalLabel: string;
  fixedCourseId?: string;
  backHref: string;
  chatHref: string;
}

export default function CourseContentStudio({
  apiBasePath,
  portalLabel,
  fixedCourseId,
  backHref,
  chatHref,
}: CourseContentStudioProps) {
  const { t: __t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);

  const [tab, setTab] = useState<'contents' | 'topics' | 'videos' | 'files' | 'syllabus' | 'learners'>('contents');
  const [loadingCourses, setLoadingCourses] = useState(true);
  const [loadingBundle, setLoadingBundle] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingKey, setDeletingKey] = useState<string | null>(null);
  const [confirmDeleteKey, setConfirmDeleteKey] = useState<string | null>(null);

  const [courseList, setCourseList] = useState<any[]>([]);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(fixedCourseId || '');
  const [course, setCourse] = useState<any>(null);
  const [contents, setContents] = useState<any[]>([]);
  const [playlists, setPlaylists] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);
  const [topics, setTopics] = useState<any[]>([]);
  const [periods, setPeriods] = useState<any[]>([]);
  const [availableTeachers, setAvailableTeachers] = useState<any[]>([]);

  const [topicForm, setTopicForm] = useState({
    id: null as number | null,
    title: '',
    description: '',
    sort_order: '1',
    is_published: true,
  });
  const [mentorAssign, setMentorAssign] = useState({ topic_id: '', teacher_id: '' });
  const [periodForm, setPeriodForm] = useState({
    topic_id: '',
    title: '',
    start_time: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    duration_minutes: '60',
    password: '',
  });

  const [syllabusText, setSyllabusText] = useState('');
  const [descriptionText, setDescriptionText] = useState('');

  const [contentForm, setContentForm] = useState({
    id: null as number | null,
    title: '',
    syllabus_topic: '',
    description: '',
    content_type: 'mixed',
    body: '',
    order_no: '1',
    is_preview: false,
    is_published: true,
  });

  const [playlistForm, setPlaylistForm] = useState({
    id: null as number | null,
    title: '',
    description: '',
    order_no: '1',
    is_published: true,
  });

  const [videoMode, setVideoMode] = useState<'url' | 'upload'>('url');
  const [videoForm, setVideoForm] = useState({
    id: null as number | null,
    title: '',
    content_id: '',
    playlist_id: '',
    video_provider: 'youtube',
    video_url: '',
    is_private: true,
    order_no: '1',
  });
  const [videoFile, setVideoFile] = useState<File | null>(null);

  const [fileMode, setFileMode] = useState<'upload' | 'url'>('upload');
  const [fileForm, setFileForm] = useState({
    id: null as number | null,
    title: '',
    content_id: '',
    file_url: '',
    order_no: '1',
  });
  const [docFile, setDocFile] = useState<File | null>(null);

  useEffect(() => {
    if (fixedCourseId) {
      setSelectedCourseId(fixedCourseId);
      setLoadingCourses(false);
      return;
    }
    const loadList = async () => {
      try {
        setLoadingCourses(true);
        const res = await fetch(getApiEndpoint(apiBasePath));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to load courses');
        const list = data.courses || [];
        setCourseList(list);
        if (list.length > 0 && !selectedCourseId) {
          setSelectedCourseId(String(list[0].id));
        }
      } catch (err: any) {
        toast.error(err.message);
      } finally {
        setLoadingCourses(false);
      }
    };
    loadList();
  }, [apiBasePath, fixedCourseId, getApiEndpoint]);

  const resetForms = () => {
    setConfirmDeleteKey(null);
    setContentForm({
      id: null,
      title: '',
      syllabus_topic: '',
      description: '',
      content_type: 'mixed',
      body: '',
      order_no: '1',
      is_preview: false,
      is_published: true,
    });
    setPlaylistForm({ id: null, title: '', description: '', order_no: '1', is_published: true });
    setVideoForm({ id: null, title: '', content_id: '', playlist_id: '', video_provider: 'youtube', video_url: '', is_private: true, order_no: '1' });
    setVideoFile(null);
    setFileForm({ id: null, title: '', content_id: '', file_url: '', order_no: '1' });
    setDocFile(null);
  };

  const loadStudio = async (cid: string) => {
    if (!cid) return;
    try {
      setLoadingBundle(true);
      const extra = apiBasePath === 'admin-panel/courses' ? '&include=contents' : '';
      const res = await fetch(getApiEndpoint(`${apiBasePath}?courseId=${cid}${extra}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load course contents');
      setCourse(data.course || null);
      setSyllabusText(data.course?.syllabus || '');
      setDescriptionText(data.course?.description || '');
      setContents(data.contents || []);
      setPlaylists(data.playlists || []);
      setVideos(data.videos || []);
      setFiles(data.files || []);
      setEnrollments(data.enrollments || []);
      setTopics(data.topics || []);
      setPeriods(data.periods || []);
      setAvailableTeachers(data.available_teachers || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoadingBundle(false);
    }
  };

  useEffect(() => {
    resetForms();
    if (selectedCourseId) loadStudio(selectedCourseId);
  }, [selectedCourseId, apiBasePath, getApiEndpoint]);

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    try {
      const isEdit = Boolean(contentForm.id);
      const res = await fetch(getApiEndpoint(apiBasePath), {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isEdit ? 'update_content' : 'create_content',
          course_id: Number(selectedCourseId),
          ...contentForm,
          order_no: Number(contentForm.order_no || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save lesson content');
      toast.success(isEdit ? 'Lesson updated.' : 'Lesson created.');
      setContentForm({
        id: null,
        title: '',
        syllabus_topic: '',
        description: '',
        content_type: 'mixed',
        body: '',
        order_no: String((contents.length || 0) + 2),
        is_preview: false,
        is_published: true,
      });
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSavePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId || !playlistForm.title.trim()) return;
    setSaving(true);
    try {
      const isEdit = Boolean(playlistForm.id);
      const res = await fetch(getApiEndpoint(apiBasePath), {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isEdit ? 'update_playlist' : 'create_playlist',
          course_id: Number(selectedCourseId),
          ...playlistForm,
          order_no: Number(playlistForm.order_no || 0),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save playlist');
      toast.success(isEdit ? 'Playlist updated.' : 'Playlist created.');
      setPlaylistForm({ id: null, title: '', description: '', order_no: String((playlists.length || 0) + 2), is_published: true });
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    try {
      if (videoForm.id) {
        const res = await fetch(getApiEndpoint(apiBasePath), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_video',
            course_id: Number(selectedCourseId),
            id: videoForm.id,
            title: videoForm.title,
            content_id: videoForm.content_id || null,
            playlist_id: videoForm.playlist_id || null,
            video_provider: videoForm.video_provider,
            video_url: videoForm.video_url,
            is_private: videoForm.is_private,
            order_no: Number(videoForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update video');
      } else if (videoMode === 'upload') {
        if (!videoFile) throw new Error('Please choose a video file to upload.');
        const fd = new FormData();
        fd.append('action', 'upload_video');
        fd.append('course_id', selectedCourseId);
        if (videoForm.content_id) fd.append('content_id', videoForm.content_id);
        if (videoForm.playlist_id) fd.append('playlist_id', videoForm.playlist_id);
        fd.append('is_private', String(videoForm.is_private));
        fd.append('title', videoForm.title);
        fd.append('order_no', videoForm.order_no || '1');
        fd.append('file', videoFile);
        const res = await fetch(getApiEndpoint(apiBasePath), { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Video upload failed');
      } else {
        const res = await fetch(getApiEndpoint(apiBasePath), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_video',
            course_id: Number(selectedCourseId),
            ...videoForm,
            content_id: videoForm.content_id || null,
            playlist_id: videoForm.playlist_id || null,
            order_no: Number(videoForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to add video');
      }
      toast.success(videoForm.id ? 'Video updated!' : 'Video saved!');
      setVideoForm({ id: null, title: '', content_id: '', playlist_id: '', video_provider: 'youtube', video_url: '', is_private: true, order_no: '1' });
      setVideoFile(null);
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveFile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    try {
      if (fileForm.id) {
        const res = await fetch(getApiEndpoint(apiBasePath), {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'update_file',
            course_id: Number(selectedCourseId),
            id: fileForm.id,
            title: fileForm.title,
            content_id: fileForm.content_id || null,
            file_url: fileForm.file_url,
            order_no: Number(fileForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to update file');
      } else if (fileMode === 'upload') {
        if (!docFile) throw new Error('Please choose a file to upload.');
        const fd = new FormData();
        fd.append('action', 'upload_file');
        fd.append('course_id', selectedCourseId);
        if (fileForm.content_id) fd.append('content_id', fileForm.content_id);
        fd.append('title', fileForm.title);
        fd.append('order_no', fileForm.order_no || '1');
        fd.append('file', docFile);
        const res = await fetch(getApiEndpoint(apiBasePath), { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'File upload failed');
      } else {
        const res = await fetch(getApiEndpoint(apiBasePath), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_file',
            course_id: Number(selectedCourseId),
            ...fileForm,
            content_id: fileForm.content_id || null,
            order_no: Number(fileForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to attach file');
      }
      toast.success(fileForm.id ? 'Material updated!' : 'Material saved!');
      setFileForm({ id: null, title: '', content_id: '', file_url: '', order_no: '1' });
      setDocFile(null);
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCourseId) return;
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint(apiBasePath), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_syllabus',
          course_id: Number(selectedCourseId),
          syllabus: syllabusText,
          description: descriptionText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update syllabus');
      toast.success('Syllabus & overview updated.');
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (type: 'content' | 'playlist' | 'video' | 'file', id: number) => {
    if (!selectedCourseId) return;
    const key = `${type}:${id}`;
    setDeletingKey(key);
    try {
      const res = await fetch(getApiEndpoint(`${apiBasePath}?type=${type}&id=${id}&courseId=${selectedCourseId}`), {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      toast.success('Removed.');
      setConfirmDeleteKey(null);
      await loadStudio(selectedCourseId);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setDeletingKey(null);
    }
  };

  const inputCls =
    'w-full px-3 py-2 rounded-lg border border-border bg-bg-subtle bg-surface text-fg placeholder:text-fg-subtle focus:outline-hidden focus:ring-1 focus:ring-primary';

  return (
    <div className="space-y-5">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 border-b border-border pb-4">
        <div>
          <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{portalLabel}</span>
          <div className="flex items-center gap-3 mt-0.5">
            <Link href={tenantUrl(backHref)} className="text-xs font-semibold text-primary hover:underline">
              {"← "}{__t("Courses")}</Link>
            <h1 className="text-xl font-bold text-fg">
              {course ? `Course Contents: ${course.title}` : 'Course Contents Studio'}
            </h1>
          </div>
          {course && (
            <p className="text-xs text-fg-subtle mt-0.5">
              {contents.length} {__t("Lessons")}{" •"}{' '}{playlists.length} {__t("Playlists")}{" •"}{' '}{videos.length} {__t("Videos")}{" •"}{' '}{files.length} {__t("Files")}{" •"}{' '}{enrollments.length} {__t("Learners")}</p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!fixedCourseId && courseList.length > 0 && (
            <select
              value={selectedCourseId}
              onChange={(e) => setSelectedCourseId(e.target.value)}
              className="px-3 py-2 rounded-lg border border-border bg-surface text-xs font-semibold text-fg"
            >
              {courseList.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.title}
                </option>
              ))}
            </select>
          )}
          <Link
            href={tenantUrl(`${chatHref}${selectedCourseId ? `?courseId=${selectedCourseId}` : ''}`)}
            className="px-3.5 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light text-xs font-semibold"
          >
            {__t("Course Chat")}</Link>
        </div>
      </div>

      {loadingCourses || loadingBundle ? (
        <div className="py-12 flex justify-center items-center">
          <div className="loader loader-md" />
        </div>
      ) : !selectedCourseId || !course ? (
        <div className="bg-surface border border-border rounded-xl p-8 text-center text-xs text-fg-subtle">
          {__t("No courses available yet. Create or assign a course first to upload lessons, video playlists, and study materials.")}</div>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            {[
              { key: 'contents', label: `Lessons (${contents.length})` },
              { key: 'topics', label: `Topics & Zoom (${topics.length})` },
              { key: 'videos', label: `Playlists & Videos (${videos.length})` },
              { key: 'files', label: `Files (${files.length})` },
              { key: 'syllabus', label: 'Syllabus & Info' },
              { key: 'learners', label: `Enrolled Learners (${enrollments.length})` },
            ].map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key as any)}
                className={`px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer ${
                  tab === t.key
                    ? 'bg-primary text-light'
                    : 'bg-surface border border-border text-fg-muted'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'contents' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={handleSaveContent}
                className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 space-y-3 h-fit text-xs"
              >
                <h2 className="text-sm font-bold text-fg">
                  {contentForm.id ? 'Edit Lesson' : 'Add Lesson / Module'}
                </h2>
                <input
                  type="text"
                  placeholder={__t("Lesson Title *")}
                  value={contentForm.title}
                  onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
                  className={inputCls}
                  required
                />
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder={__t("Syllabus Topic")}
                    value={contentForm.syllabus_topic}
                    onChange={(e) => setContentForm({ ...contentForm, syllabus_topic: e.target.value })}
                    className={inputCls}
                  />
                  <select
                    value={contentForm.content_type}
                    onChange={(e) => setContentForm({ ...contentForm, content_type: e.target.value })}
                    className={inputCls}
                  >
                    <option value="mixed">{__t("Mixed")}</option>
                    <option value="video">{__t("Video")}</option>
                    <option value="lesson">{__t("Reading")}</option>
                    <option value="file">{__t("Document")}</option>
                  </select>
                  <input
                    type="number"
                    min="0"
                    placeholder={__t("Order #")}
                    value={contentForm.order_no}
                    onChange={(e) => setContentForm({ ...contentForm, order_no: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <input
                  type="text"
                  placeholder={__t("Short summary")}
                  value={contentForm.description}
                  onChange={(e) => setContentForm({ ...contentForm, description: e.target.value })}
                  className={inputCls}
                />
                <textarea
                  rows={5}
                  placeholder={__t("Full lesson notes / lecture instructions...")}
                  value={contentForm.body}
                  onChange={(e) => setContentForm({ ...contentForm, body: e.target.value })}
                  className={inputCls}
                />
                <div className="flex gap-4 text-fg-muted">
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contentForm.is_published}
                      onChange={(e) => setContentForm({ ...contentForm, is_published: e.target.checked })}
                      className="accent-primary"
                    />
                    <span>{__t("Published")}</span>
                  </label>
                  <label className="flex items-center gap-1.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={contentForm.is_preview}
                      onChange={(e) => setContentForm({ ...contentForm, is_preview: e.target.checked })}
                      className="accent-primary"
                    />
                    <span>{__t("Public Outline Highlight")}</span>
                  </label>
                </div>
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center"
                  >
                    {saving ? <div className="loader loader-sm loader-white" /> : contentForm.id ? 'Update Lesson' : 'Create Lesson'}
                  </button>
                  {contentForm.id && (
                    <button
                      type="button"
                      onClick={() =>
                        setContentForm({
                          id: null,
                          title: '',
                          syllabus_topic: '',
                          description: '',
                          content_type: 'mixed',
                          body: '',
                          order_no: String(contents.length + 1),
                          is_preview: false,
                          is_published: true,
                        })
                      }
                      className="px-3 py-2 rounded-lg border border-border cursor-pointer"
                    >
                      {__t("Cancel")}</button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-7 space-y-2.5">
                {contents.map((c, idx) => (
                  <div
                    key={c.id}
                    className="bg-surface border border-border rounded-xl p-4 flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs font-bold text-fg">
                        #{c.order_no ?? idx + 1} • {c.title}
                      </p>
                      {c.syllabus_topic && <p className="text-[11px] text-primary">{c.syllabus_topic}</p>}
                      {c.description && <p className="text-xs text-fg-subtle">{c.description}</p>}
                    </div>
                    <div className="flex gap-2 text-xs shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setContentForm({
                            id: c.id,
                            title: c.title || '',
                            syllabus_topic: c.syllabus_topic || '',
                            description: c.description || '',
                            content_type: c.content_type || 'mixed',
                            body: c.body || '',
                            order_no: String(c.order_no ?? 1),
                            is_preview: Boolean(c.is_preview),
                            is_published: Boolean(c.is_published),
                          })
                        }
                        className="text-primary hover:underline cursor-pointer"
                      >
                        {__t("Edit")}</button>
                      {confirmDeleteKey === `content:${c.id}` ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingKey === `content:${c.id}`}
                            onClick={() => handleDeleteItem('content', c.id)}
                            className="px-2 py-0.5 rounded bg-secondary text-light text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {__t("Confirm")}</button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="text-fg-subtle cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`content:${c.id}`)}
                          className="text-secondary hover:underline cursor-pointer"
                        >
                          {__t("Delete")}</button>
                      )}
                    </div>
                  </div>
                ))}
                {contents.length === 0 && (
                  <div className="bg-surface border border-border rounded-xl p-8 text-center text-xs text-fg-subtle">
                    {__t("No lessons added yet.")}</div>
                )}
              </div>
            </div>
          )}

          {tab === 'videos' && (
            <div className="space-y-6">
              {/* Video Playlists Builder */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleSavePlaylist}
                  className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 space-y-3 h-fit text-xs"
                >
                  <h2 className="text-sm font-bold text-fg">
                    {playlistForm.id ? 'Edit Video Playlist' : 'Create Video Playlist'}
                  </h2>
                  <p className="text-[11px] text-fg-subtle">
                    {__t("Group private YouTube lectures and course recordings into structured playlists for enrolled learners.")}</p>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder={__t("Playlist Title *")}
                      value={playlistForm.title}
                      onChange={(e) => setPlaylistForm({ ...playlistForm, title: e.target.value })}
                      className={`${inputCls}col-span-2`}
                      required
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder={__t("Order #")}
                      value={playlistForm.order_no}
                      onChange={(e) => setPlaylistForm({ ...playlistForm, order_no: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <input
                    type="text"
                    placeholder={__t("Playlist description (optional)")}
                    value={playlistForm.description}
                    onChange={(e) => setPlaylistForm({ ...playlistForm, description: e.target.value })}
                    className={inputCls}
                  />
                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center"
                    >
                      {saving ? <div className="loader loader-sm loader-white" /> : playlistForm.id ? 'Update Playlist' : 'Create Playlist'}
                    </button>
                    {playlistForm.id && (
                      <button
                        type="button"
                        onClick={() => setPlaylistForm({ id: null, title: '', description: '', order_no: String(playlists.length + 1), is_published: true })}
                        className="px-3 py-2 rounded-lg border border-border cursor-pointer"
                      >
                        {__t("Cancel")}</button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 bg-surface border border-border rounded-xl p-4 space-y-2">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-fg-subtle">Course Video Playlists ({playlists.length})</h3>
                  {playlists.length === 0 ? (
                    <p className="text-xs text-fg-subtle py-4 text-center">{__t("No playlists created yet. Create a playlist on the left to organize videos.")}</p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {playlists.map((pl) => (
                        <div key={pl.id} className="p-3 rounded-lg border border-border bg-bg-subtle bg-surface flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-bold text-fg truncate">#{pl.order_no ?? 1} • {pl.title}</p>
                            {pl.description && <p className="text-[11px] text-fg-subtle truncate">{pl.description}</p>}
                          </div>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPlaylistForm({ id: pl.id, title: pl.title, description: pl.description || '', order_no: String(pl.order_no ?? 1), is_published: Boolean(pl.is_published) })}
                              className="text-primary hover:underline cursor-pointer"
                            >
                              {__t("Edit")}</button>
                            {confirmDeleteKey === `playlist:${pl.id}` ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  disabled={deletingKey === `playlist:${pl.id}`}
                                  onClick={() => handleDeleteItem('playlist', pl.id)}
                                  className="px-1.5 py-0.5 rounded bg-secondary text-light text-[10px] font-semibold cursor-pointer"
                                >
                                  {__t("Confirm")}</button>
                                <button type="button" onClick={() => setConfirmDeleteKey(null)} className="text-fg-subtle cursor-pointer">✕</button>
                              </div>
                            ) : (
                              <button type="button" onClick={() => setConfirmDeleteKey(`playlist:${pl.id}`)} className="text-secondary hover:underline cursor-pointer">{__t("Delete")}</button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Video Items */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                <form
                  onSubmit={handleSaveVideo}
                  className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 space-y-3 h-fit text-xs"
                >
                  <h2 className="text-sm font-bold text-fg">
                    {videoForm.id ? 'Edit Course Video' : 'Add Private YouTube / Upload Video'}
                  </h2>
                  {!videoForm.id && (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setVideoMode('url')}
                        className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                          videoMode === 'url' ? 'bg-primary text-light' : 'border border-border'
                        }`}
                      >
                        {__t("Private YouTube / URL")}</button>
                      <button
                        type="button"
                        onClick={() => setVideoMode('upload')}
                        className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                          videoMode === 'upload' ? 'bg-primary text-light' : 'border border-border'
                        }`}
                      >
                        {__t("Upload Video File")}</button>
                    </div>
                  )}
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      placeholder={__t("Video Title *")}
                      value={videoForm.title}
                      onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
                      className={`${inputCls}col-span-2`}
                      required
                    />
                    <input
                      type="number"
                      min="0"
                      placeholder={__t("Order #")}
                      value={videoForm.order_no}
                      onChange={(e) => setVideoForm({ ...videoForm, order_no: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <select
                    value={videoForm.playlist_id}
                    onChange={(e) => setVideoForm({ ...videoForm, playlist_id: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">No Playlist (General Video)</option>
                    {playlists.map((pl) => (
                      <option key={pl.id} value={pl.id}>
                        {__t("Playlist")}{":"}{' '}{pl.title}
                      </option>
                    ))}
                  </select>
                  <select
                    value={videoForm.content_id}
                    onChange={(e) => setVideoForm({ ...videoForm, content_id: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">Standalone Course Video (All Lessons)</option>
                    {contents.map((c) => (
                      <option key={c.id} value={c.id}>
                        {__t("Attach to Lesson")}{":"}{' '}{c.title}
                      </option>
                    ))}
                  </select>

                  {videoMode === 'url' || videoForm.id ? (
                    <>
                      <select
                        value={videoForm.video_provider}
                        onChange={(e) => setVideoForm({ ...videoForm, video_provider: e.target.value })}
                        className={inputCls}
                      >
                        <option value="youtube">YouTube (Private / Unlisted Link)</option>
                        <option value="youtube_playlist">{__t("YouTube Playlist URL")}</option>
                        <option value="vimeo">{__t("Vimeo")}</option>
                        <option value="url">{__t("Direct MP4 / HLS Stream")}</option>
                      </select>
                      <input
                        type="url"
                        placeholder="https://youtube.com/watch?v=... or https://youtu.be/... *"
                        value={videoForm.video_url}
                        onChange={(e) => setVideoForm({ ...videoForm, video_url: e.target.value })}
                        className={inputCls}
                        required
                      />
                    </>
                  ) : (
                    <input
                      type="file"
                      accept="video/*"
                      onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                      className="w-full text-xs text-fg-muted"
                      required
                    />
                  )}

                  <label className="flex items-center gap-2 cursor-pointer text-fg-muted">
                    <input
                      type="checkbox"
                      checked={videoForm.is_private}
                      onChange={(e) => setVideoForm({ ...videoForm, is_private: e.target.checked })}
                      className="accent-primary"
                    />
                    <span>Secured Private Link (Enrolled learners only, hide raw URL)</span>
                  </label>

                  <div className="flex gap-2">
                    <button
                      type="submit"
                      disabled={saving}
                      className="flex-1 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center"
                    >
                      {saving ? <div className="loader loader-sm loader-white" /> : videoForm.id ? 'Update Video' : 'Save Video'}
                    </button>
                    {videoForm.id && (
                      <button
                        type="button"
                        onClick={() => setVideoForm({ id: null, title: '', content_id: '', playlist_id: '', video_provider: 'youtube', video_url: '', is_private: true, order_no: '1' })}
                        className="px-3 py-2 rounded-lg border border-border cursor-pointer"
                      >
                        {__t("Cancel")}</button>
                    )}
                  </div>
                </form>

                <div className="lg:col-span-7 space-y-2.5">
                  {videos.map((v) => (
                    <div
                      key={v.id}
                      className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold text-fg truncate">#{v.order_no ?? 1} • {v.title}</p>
                          {v.playlist_title && (
                            <span className="px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold">
                              {v.playlist_title}
                            </span>
                          )}
                          {v.is_private !== false && (
                            <span className="px-1.5 py-0.5 rounded bg-secondary/10 text-secondary text-[10px] font-semibold">
                              {__t("Secured")}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-fg-subtle truncate mt-0.5">
                          {v.video_provider.toUpperCase()} • {v.video_url}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0 text-xs">
                        <button
                          type="button"
                          onClick={() =>
                            setVideoForm({
                              id: v.id,
                              title: v.title || '',
                              content_id: v.content_id ? String(v.content_id) : '',
                              playlist_id: v.playlist_id ? String(v.playlist_id) : '',
                              video_provider: v.video_provider || 'youtube',
                              video_url: v.video_url || '',
                              is_private: v.is_private !== false,
                              order_no: String(v.order_no ?? 1),
                            })
                          }
                          className="text-primary hover:underline cursor-pointer"
                        >
                          {__t("Edit")}</button>
                        {confirmDeleteKey === `video:${v.id}` ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={deletingKey === `video:${v.id}`}
                              onClick={() => handleDeleteItem('video', v.id)}
                              className="px-2 py-0.5 rounded bg-secondary text-light text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              {__t("Confirm")}</button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteKey(null)}
                              className="text-xs text-fg-subtle cursor-pointer"
                            >
                              ✕
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(`video:${v.id}`)}
                            className="text-xs text-secondary hover:underline cursor-pointer"
                          >
                            {__t("Delete")}</button>
                        )}
                      </div>
                    </div>
                  ))}
                  {videos.length === 0 && (
                    <div className="bg-surface border border-border rounded-xl p-8 text-center text-xs text-fg-subtle">
                      {__t("No videos uploaded yet.")}</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'files' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              <form
                onSubmit={handleSaveFile}
                className="lg:col-span-5 bg-surface border border-border rounded-xl p-4 space-y-3 h-fit text-xs"
              >
                <h2 className="text-sm font-bold text-fg">
                  {fileForm.id ? 'Edit Study Material' : 'Upload / Attach Study Material'}
                </h2>
                {!fileForm.id && (
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setFileMode('upload')}
                      className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        fileMode === 'upload' ? 'bg-primary text-light' : 'border border-border'
                      }`}
                    >
                      {__t("Upload File")}</button>
                    <button
                      type="button"
                      onClick={() => setFileMode('url')}
                      className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                        fileMode === 'url' ? 'bg-primary text-light' : 'border border-border'
                      }`}
                    >
                      {__t("External File URL")}</button>
                  </div>
                )}
                <div className="grid grid-cols-3 gap-2">
                  <input
                    type="text"
                    placeholder={__t("Document / Slide Title *")}
                    value={fileForm.title}
                    onChange={(e) => setFileForm({ ...fileForm, title: e.target.value })}
                    className={`${inputCls}col-span-2`}
                    required
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder={__t("Order #")}
                    value={fileForm.order_no}
                    onChange={(e) => setFileForm({ ...fileForm, order_no: e.target.value })}
                    className={inputCls}
                  />
                </div>
                <select
                  value={fileForm.content_id}
                  onChange={(e) => setFileForm({ ...fileForm, content_id: e.target.value })}
                  className={inputCls}
                >
                  <option value="">{__t("General Course Material")}</option>
                  {contents.map((c) => (
                    <option key={c.id} value={c.id}>
                      {__t("Attach to")}{":"}{' '}{c.title}
                    </option>
                  ))}
                </select>
                {fileMode === 'upload' && !fileForm.id ? (
                  <input
                    type="file"
                    onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-fg-muted"
                    required
                  />
                ) : (
                  <input
                    type="url"
                    placeholder={__t("https://... *")}
                    value={fileForm.file_url}
                    onChange={(e) => setFileForm({ ...fileForm, file_url: e.target.value })}
                    className={inputCls}
                    required
                  />
                )}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={saving}
                    className="flex-1 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50 flex items-center justify-center"
                  >
                    {saving ? <div className="loader loader-sm loader-white" /> : fileForm.id ? 'Update File' : 'Save File'}
                  </button>
                  {fileForm.id && (
                    <button
                      type="button"
                      onClick={() => setFileForm({ id: null, title: '', content_id: '', file_url: '', order_no: '1' })}
                      className="px-3 py-2 rounded-lg border border-border cursor-pointer"
                    >
                      {__t("Cancel")}</button>
                  )}
                </div>
              </form>

              <div className="lg:col-span-7 space-y-2.5">
                {files.map((f) => (
                  <div
                    key={f.id}
                    className="bg-surface border border-border rounded-xl p-4 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <a
                        href={f.file_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs font-bold text-primary hover:underline truncate block"
                      >
                        {f.title} ↗
                      </a>
                      <p className="text-[11px] text-fg-subtle truncate">
                        {f.file_name} ({f.file_type})
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-xs">
                      <button
                        type="button"
                        onClick={() => setFileForm({ id: f.id, title: f.title || '', content_id: f.content_id ? String(f.content_id) : '', file_url: f.file_url || '', order_no: String(f.order_no ?? 1) })}
                        className="text-primary hover:underline cursor-pointer"
                      >
                        {__t("Edit")}</button>
                      {confirmDeleteKey === `file:${f.id}` ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={deletingKey === `file:${f.id}`}
                            onClick={() => handleDeleteItem('file', f.id)}
                            className="px-2 py-0.5 rounded bg-secondary text-light text-[11px] font-semibold cursor-pointer disabled:opacity-50"
                          >
                            {__t("Confirm")}</button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteKey(null)}
                            className="text-xs text-fg-subtle cursor-pointer"
                          >
                            ✕
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteKey(`file:${f.id}`)}
                          className="text-xs text-secondary hover:underline cursor-pointer"
                        >
                          {__t("Delete")}</button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'topics' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
              <div className="lg:col-span-5 space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!selectedCourseId || !topicForm.title.trim()) return;
                    setSaving(true);
                    try {
                      const isEdit = Boolean(topicForm.id);
                      const res = await fetch(getApiEndpoint(apiBasePath), {
                        method: isEdit ? 'PUT' : 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'save_topic',
                          course_id: Number(selectedCourseId),
                          ...topicForm,
                          sort_order: Number(topicForm.sort_order || 0),
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Failed to save topic');
                      toast.success(isEdit ? 'Topic updated.' : 'Topic created.');
                      setTopicForm({ id: null, title: '', description: '', sort_order: String(topics.length + 2), is_published: true });
                      await loadStudio(selectedCourseId);
                    } catch (err: any) {
                      toast.error(err.message);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="bg-surface border border-border rounded-xl p-4 space-y-3"
                >
                  <h2 className="text-sm font-bold text-fg">
                    {topicForm.id ? 'Edit Course Topic' : 'Add Course Topic'}
                  </h2>
                  <input
                    type="text"
                    placeholder="Topic Title *"
                    value={topicForm.title}
                    onChange={(e) => setTopicForm({ ...topicForm, title: e.target.value })}
                    className={inputCls}
                    required
                  />
                  <textarea
                    rows={2}
                    placeholder="Topic Description (optional)"
                    value={topicForm.description}
                    onChange={(e) => setTopicForm({ ...topicForm, description: e.target.value })}
                    className={inputCls}
                  />
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min="0"
                      value={topicForm.sort_order}
                      onChange={(e) => setTopicForm({ ...topicForm, sort_order: e.target.value })}
                      className={`${inputCls} w-24`}
                    />
                    <label className="flex items-center gap-1.5 text-fg-muted cursor-pointer">
                      <input
                        type="checkbox"
                        checked={topicForm.is_published}
                        onChange={(e) => setTopicForm({ ...topicForm, is_published: e.target.checked })}
                        className="accent-primary"
                      />
                      <span>Published</span>
                    </label>
                  </div>
                  <div className="flex gap-2">
                    <button type="submit" disabled={saving} className="flex-1 py-2 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50">
                      {saving ? 'Saving...' : topicForm.id ? 'Update Topic' : 'Create Topic'}
                    </button>
                    {topicForm.id && (
                      <button
                        type="button"
                        onClick={() => setTopicForm({ id: null, title: '', description: '', sort_order: String(topics.length + 1), is_published: true })}
                        className="px-3 py-2 rounded-lg border border-border cursor-pointer"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
                </form>

                {apiBasePath === 'admin-panel/courses' && topics.length > 0 && availableTeachers.length > 0 && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      if (!mentorAssign.topic_id || !mentorAssign.teacher_id) return;
                      setSaving(true);
                      try {
                        const res = await fetch(getApiEndpoint(apiBasePath), {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({
                            action: 'assign_mentor',
                            course_id: Number(selectedCourseId),
                            topic_id: Number(mentorAssign.topic_id),
                            teacher_id: Number(mentorAssign.teacher_id),
                          }),
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.error || 'Failed to assign mentor');
                        toast.success('Mentor assigned to topic.');
                        await loadStudio(selectedCourseId);
                      } catch (err: any) {
                        toast.error(err.message);
                      } finally {
                        setSaving(false);
                      }
                    }}
                    className="bg-surface border border-border rounded-xl p-4 space-y-3"
                  >
                    <h2 className="text-sm font-bold text-fg">Assign Topic Mentor</h2>
                    <select
                      value={mentorAssign.topic_id}
                      onChange={(e) => setMentorAssign({ ...mentorAssign, topic_id: e.target.value })}
                      className={inputCls}
                      required
                    >
                      <option value="">Select Topic</option>
                      {topics.map((tp) => (
                        <option key={tp.id} value={String(tp.id)}>{tp.title}</option>
                      ))}
                    </select>
                    <select
                      value={mentorAssign.teacher_id}
                      onChange={(e) => setMentorAssign({ ...mentorAssign, teacher_id: e.target.value })}
                      className={inputCls}
                      required
                    >
                      <option value="">Select Faculty / Mentor</option>
                      {availableTeachers.map((tc) => (
                        <option key={tc.id} value={String(tc.id)}>{tc.name}{tc.designation ? ` (${tc.designation})` : ''}</option>
                      ))}
                    </select>
                    <button type="submit" disabled={saving} className="w-full py-2 rounded-lg bg-secondary hover:bg-secondary-dark text-light font-semibold cursor-pointer disabled:opacity-50">
                      Assign Mentor
                    </button>
                  </form>
                )}

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!periodForm.title.trim() || !periodForm.start_time) return;
                    setSaving(true);
                    try {
                      const res = await fetch(getApiEndpoint(apiBasePath), {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          action: 'create_period',
                          course_id: Number(selectedCourseId),
                          topic_id: periodForm.topic_id ? Number(periodForm.topic_id) : null,
                          title: periodForm.title,
                          start_time: periodForm.start_time,
                          duration_minutes: Number(periodForm.duration_minutes || 60),
                          password: periodForm.password || undefined,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Failed to schedule Zoom live period');
                      toast.success('Zoom live period created.');
                      setPeriodForm((prev) => ({ ...prev, title: '', password: '' }));
                      await loadStudio(selectedCourseId);
                    } catch (err: any) {
                      toast.error(err.message);
                    } finally {
                      setSaving(false);
                    }
                  }}
                  className="bg-surface border border-border rounded-xl p-4 space-y-3"
                >
                  <h2 className="text-sm font-bold text-fg">Schedule Course Live Zoom Period</h2>
                  <select
                    value={periodForm.topic_id}
                    onChange={(e) => setPeriodForm({ ...periodForm, topic_id: e.target.value })}
                    className={inputCls}
                  >
                    <option value="">General Course Session (or select Topic)</option>
                    {topics.map((tp) => (
                      <option key={tp.id} value={String(tp.id)}>{tp.title}</option>
                    ))}
                  </select>
                  <input
                    type="text"
                    placeholder="Live Period Title *"
                    value={periodForm.title}
                    onChange={(e) => setPeriodForm({ ...periodForm, title: e.target.value })}
                    className={inputCls}
                    required
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="datetime-local"
                      value={periodForm.start_time}
                      onChange={(e) => setPeriodForm({ ...periodForm, start_time: e.target.value })}
                      className={inputCls}
                      required
                    />
                    <input
                      type="number"
                      min="15"
                      max="480"
                      placeholder="Minutes"
                      value={periodForm.duration_minutes}
                      onChange={(e) => setPeriodForm({ ...periodForm, duration_minutes: e.target.value })}
                      className={inputCls}
                    />
                  </div>
                  <button type="submit" disabled={saving} className="w-full py-2 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50">
                    {saving ? 'Scheduling Zoom...' : 'Create Zoom Live Period'}
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-fg">Topics &amp; Mentors ({topics.length})</h3>
                  {topics.length === 0 ? (
                    <p className="text-fg-subtle py-4 text-center">No topics configured for this course yet.</p>
                  ) : (
                    <div className="space-y-2.5">
                      {topics.map((tp) => (
                        <div key={tp.id} className="p-3 rounded-lg border border-border space-y-2">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-fg">{tp.title}</p>
                              {tp.description && <p className="text-[11px] text-fg-muted">{tp.description}</p>}
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <button
                                type="button"
                                onClick={() => setTopicForm({
                                  id: tp.id,
                                  title: tp.title || '',
                                  description: tp.description || '',
                                  sort_order: String(tp.sort_order ?? 0),
                                  is_published: tp.is_published !== false,
                                })}
                                className="text-primary hover:underline cursor-pointer"
                              >
                                Edit
                              </button>
                              <button
                                type="button"
                                onClick={async () => {
                                  const res = await fetch(getApiEndpoint(`${apiBasePath}?type=topic&id=${tp.id}&courseId=${selectedCourseId}`), { method: 'DELETE' });
                                  if (res.ok) await loadStudio(selectedCourseId);
                                }}
                                className="text-secondary hover:underline cursor-pointer"
                              >
                                Delete
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap gap-1.5 items-center">
                            <span className="text-[10px] uppercase tracking-wider text-fg-subtle">Mentors:</span>
                            {(tp.mentors || []).length === 0 ? (
                              <span className="text-[11px] text-fg-subtle italic">Unassigned</span>
                            ) : (
                              tp.mentors.map((m: any) => (
                                <span key={m.id} className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary/10 text-primary text-[10px] font-semibold">
                                  <span>{m.teacher_name}</span>
                                  {apiBasePath === 'admin-panel/courses' && (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const res = await fetch(getApiEndpoint(`${apiBasePath}?type=mentor&id=${m.id}&courseId=${selectedCourseId}`), { method: 'DELETE' });
                                        if (res.ok) await loadStudio(selectedCourseId);
                                      }}
                                      className="hover:text-secondary cursor-pointer"
                                      title="Remove Mentor"
                                    >
                                      ×
                                    </button>
                                  )}
                                </span>
                              ))
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-surface border border-border rounded-xl p-4 space-y-3">
                  <h3 className="text-sm font-bold text-fg">Scheduled Live Periods ({periods.length})</h3>
                  {periods.length === 0 ? (
                    <p className="text-fg-subtle py-4 text-center">No live Zoom periods scheduled yet.</p>
                  ) : (
                    <div className="space-y-2">
                      {periods.map((p) => (
                        <div key={p.id} className="p-3 rounded-lg border border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-0.5 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${p.status === 'live' ? 'bg-secondary text-light' : 'bg-primary/10 text-primary'}`}>
                                {p.status}
                              </span>
                              <span className="font-semibold text-fg truncate">{p.title}</span>
                            </div>
                            <p className="text-[11px] font-mono text-fg-subtle tabular-nums">
                              {p.start_time ? new Date(p.start_time).toLocaleString() : 'TBA'}
                              {p.topic_title ? ` • ${p.topic_title}` : ''}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {p.status !== 'ended' && p.status !== 'cancelled' && p.zoom_start_url && (
                              <button
                                type="button"
                                onClick={async () => {
                                  window.open(p.zoom_start_url, '_blank', 'noopener,noreferrer');
                                  await fetch(getApiEndpoint(apiBasePath), {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ action: 'update_period_status', course_id: Number(selectedCourseId), id: p.id, status: 'live' }),
                                  });
                                  await loadStudio(selectedCourseId);
                                }}
                                className="px-2.5 py-1 rounded bg-primary text-light text-[11px] font-semibold cursor-pointer"
                              >
                                Start Host
                              </button>
                            )}
                            {p.status === 'live' && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await fetch(getApiEndpoint(apiBasePath), {
                                    method: 'PUT',
                                    headers: { 'Content-Type': 'application/json' },
                                    body: JSON.stringify({ action: 'update_period_status', course_id: Number(selectedCourseId), id: p.id, status: 'ended' }),
                                  });
                                  await loadStudio(selectedCourseId);
                                }}
                                className="px-2.5 py-1 rounded bg-secondary text-light text-[11px] font-semibold cursor-pointer"
                              >
                                End Class
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await fetch(getApiEndpoint(`${apiBasePath}?type=period&id=${p.id}&courseId=${selectedCourseId}`), { method: 'DELETE' });
                                if (res.ok) await loadStudio(selectedCourseId);
                              }}
                              className="px-2 py-1 rounded border border-border text-secondary hover:bg-surface-hover text-[11px] cursor-pointer"
                            >
                              Remove
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'syllabus' && (
            <form
              onSubmit={handleSaveSyllabus}
              className="bg-surface border border-border rounded-xl p-5 space-y-4 max-w-3xl text-xs"
            >
              <div>
                <label className="font-bold block mb-1 text-fg-muted">{__t("Course Description")}</label>
                <textarea
                  rows={3}
                  placeholder={__t("Write a clear course overview for prospective learners...")}
                  value={descriptionText}
                  onChange={(e) => setDescriptionText(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className="font-bold block mb-1 text-fg-muted">{__t("Course Syllabus")}</label>
                <textarea
                  rows={8}
                  placeholder={__t("Outline weekly modules, objectives, and expected projects...")}
                  value={syllabusText}
                  onChange={(e) => setSyllabusText(e.target.value)}
                  className={inputCls}
                />
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-lg bg-primary hover:bg-primary-dark text-light font-semibold cursor-pointer disabled:opacity-50 min-w-[160px] flex items-center justify-center"
              >
                {saving ? <div className="loader loader-sm loader-white" /> : 'Update Syllabus & Overview'}
              </button>
            </form>
          )}

          {tab === 'learners' && (
            <div className="bg-surface border border-border rounded-xl p-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border text-fg-subtle">
                    <th className="py-2 pr-3">{__t("Enrollment ID")}</th>
                    <th className="py-2 pr-3">{__t("Name")}</th>
                    <th className="py-2 pr-3">{__t("Type")}</th>
                    <th className="py-2 pr-3">{__t("Status")}</th>
                    <th className="py-2">{__t("Progress")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {enrollments.map((e) => (
                    <tr key={e.id}>
                      <td className="py-2 pr-3 font-mono">{e.enrollment_code}</td>
                      <td className="py-2 pr-3 font-medium">
                        {e.name} {e.email ? <span className="text-fg-subtle">({e.email})</span> : null}
                      </td>
                      <td className="py-2 pr-3">{e.student_code ? `Student (${e.student_code})` : 'External Learner'}</td>
                      <td className="py-2 pr-3 capitalize">{e.status}</td>
                      <td className="py-2 font-semibold text-primary">{Number(e.progress_percent || 0)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
