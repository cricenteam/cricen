'use client';

import React, { useEffect, useState, useContext } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { toast } from 'react-hot-toast';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';

export default function TeacherCourseStudioPage() {
  const params = useParams();
  const courseId = String(params?.id || '');
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);

  const [tab, setTab] = useState<'contents' | 'videos' | 'files' | 'learners' | 'syllabus'>('contents');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [course, setCourse] = useState<any>(null);
  const [contents, setContents] = useState<any[]>([]);
  const [videos, setVideos] = useState<any[]>([]);
  const [files, setFiles] = useState<any[]>([]);
  const [enrollments, setEnrollments] = useState<any[]>([]);

  // Syllabus form
  const [syllabusText, setSyllabusText] = useState('');
  const [descriptionText, setDescriptionText] = useState('');

  // Content form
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

  // Video form (upload or external link)
  const [videoMode, setVideoMode] = useState<'url' | 'upload'>('url');
  const [videoForm, setVideoForm] = useState({
    title: '',
    content_id: '',
    video_provider: 'youtube',
    video_url: '',
    order_no: '1',
  });
  const [videoFile, setVideoFile] = useState<File | null>(null);

  // File form (upload or external link)
  const [fileMode, setFileMode] = useState<'upload' | 'url'>('upload');
  const [fileForm, setFileForm] = useState({
    title: '',
    content_id: '',
    file_url: '',
    order_no: '1',
  });
  const [docFile, setDocFile] = useState<File | null>(null);

  const loadStudio = async () => {
    try {
      setLoading(true);
      const res = await fetch(getApiEndpoint(`teacher/courses?courseId=${courseId}`));
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to load course studio');
      setCourse(data.course);
      setSyllabusText(data.course?.syllabus || '');
      setDescriptionText(data.course?.description || '');
      setContents(data.contents || []);
      setVideos(data.videos || []);
      setFiles(data.files || []);
      setEnrollments(data.enrollments || []);
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (courseId) loadStudio();
  }, [courseId, getApiEndpoint]);

  const handleSaveContent = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const isEdit = Boolean(contentForm.id);
      const res = await fetch(getApiEndpoint('teacher/courses'), {
        method: isEdit ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: isEdit ? 'update_content' : 'create_content',
          course_id: Number(courseId),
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
      await loadStudio();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (videoMode === 'upload') {
        if (!videoFile) throw new Error('Please choose a video file to upload.');
        const fd = new FormData();
        fd.append('action', 'upload_video');
        fd.append('course_id', courseId);
        if (videoForm.content_id) fd.append('content_id', videoForm.content_id);
        fd.append('title', videoForm.title);
        fd.append('order_no', videoForm.order_no || '1');
        fd.append('file', videoFile);
        const res = await fetch(getApiEndpoint('teacher/courses'), { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Video upload failed');
      } else {
        const res = await fetch(getApiEndpoint('teacher/courses'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_video',
            course_id: Number(courseId),
            ...videoForm,
            content_id: videoForm.content_id || null,
            order_no: Number(videoForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to add video');
      }
      toast.success('Video added to course!');
      setVideoForm({ title: '', content_id: '', video_provider: 'youtube', video_url: '', order_no: '1' });
      setVideoFile(null);
      await loadStudio();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleAddFile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (fileMode === 'upload') {
        if (!docFile) throw new Error('Please choose a file to upload.');
        const fd = new FormData();
        fd.append('action', 'upload_file');
        fd.append('course_id', courseId);
        if (fileForm.content_id) fd.append('content_id', fileForm.content_id);
        fd.append('title', fileForm.title);
        fd.append('order_no', fileForm.order_no || '1');
        fd.append('file', docFile);
        const res = await fetch(getApiEndpoint('teacher/courses'), { method: 'POST', body: fd });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'File upload failed');
      } else {
        const res = await fetch(getApiEndpoint('teacher/courses'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'add_file',
            course_id: Number(courseId),
            ...fileForm,
            content_id: fileForm.content_id || null,
            order_no: Number(fileForm.order_no || 0),
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Failed to attach file');
      }
      toast.success('Material uploaded to course!');
      setFileForm({ title: '', content_id: '', file_url: '', order_no: '1' });
      setDocFile(null);
      await loadStudio();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSyllabus = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch(getApiEndpoint('teacher/courses'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'update_syllabus',
          course_id: Number(courseId),
          syllabus: syllabusText,
          description: descriptionText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update syllabus');
      toast.success('Course overview & syllabus updated.');
      await loadStudio();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteItem = async (type: 'content' | 'video' | 'file', id: number) => {
    if (!confirm('Remove this item from the course?')) return;
    try {
      const res = await fetch(getApiEndpoint(`teacher/courses?type=${type}&id=${id}&courseId=${courseId}`), {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error('Delete failed');
      toast.success('Removed.');
      await loadStudio();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  if (loading) return <div className="p-8 text-center text-xs text-slate-500">Loading course studio...</div>;
  if (!course) return <div className="p-8 text-center text-xs text-rose-500">Course not found or access denied.</div>;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
        <div>
          <Link href={tenantUrl('/teacher/courses')} className="text-xs font-semibold text-primary hover:underline">
            ← Assigned Courses
          </Link>
          <h1 className="text-xl font-bold text-slate-900 dark:text-white mt-1">{course.title}</h1>
          <p className="text-xs text-slate-500">
            {course.subject_name ? `${course.subject_name} • ` : ''}
            {contents.length} Lessons • {videos.length} Videos • {files.length} Files • {enrollments.length} Enrolled
          </p>
        </div>
        <Link
          href={tenantUrl('/teacher/course-chat')}
          className="self-start px-3.5 py-2 rounded-lg bg-primary text-white text-xs font-semibold"
        >
          Open Course Chat
        </Link>
      </div>

      {/* Studio Tabs */}
      <div className="flex flex-wrap gap-2">
        {[
          { key: 'contents', label: `Lessons (${contents.length})` },
          { key: 'videos', label: `Videos (${videos.length})` },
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
                ? 'bg-primary text-white'
                : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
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
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 h-fit text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">
              {contentForm.id ? 'Edit Lesson' : 'Add New Lesson / Module'}
            </h2>
            <input
              type="text"
              placeholder="Lesson Title *"
              value={contentForm.title}
              onChange={(e) => setContentForm({ ...contentForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              required
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Syllabus Topic (optional)"
                value={contentForm.syllabus_topic}
                onChange={(e) => setContentForm({ ...contentForm, syllabus_topic: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
              <input
                type="number"
                placeholder="Order #"
                value={contentForm.order_no}
                onChange={(e) => setContentForm({ ...contentForm, order_no: e.target.value })}
                className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              />
            </div>
            <input
              type="text"
              placeholder="Short summary"
              value={contentForm.description}
              onChange={(e) => setContentForm({ ...contentForm, description: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <textarea
              rows={5}
              placeholder="Full lesson notes / lecture instructions..."
              value={contentForm.body}
              onChange={(e) => setContentForm({ ...contentForm, body: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
            <div className="flex gap-4">
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contentForm.is_published}
                  onChange={(e) => setContentForm({ ...contentForm, is_published: e.target.checked })}
                />
                <span>Published</span>
              </label>
              <label className="flex items-center gap-1.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={contentForm.is_preview}
                  onChange={(e) => setContentForm({ ...contentForm, is_preview: e.target.checked })}
                />
                <span>Free Preview</span>
              </label>
            </div>
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 py-2.5 rounded-lg bg-primary text-white font-semibold cursor-pointer"
              >
                {saving ? 'Saving...' : contentForm.id ? 'Update Lesson' : 'Create Lesson'}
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
                  className="px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {contents.map((c, idx) => (
              <div
                key={c.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3"
              >
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-900 dark:text-white">
                    #{c.order_no ?? idx + 1} • {c.title}
                  </p>
                  {c.syllabus_topic && <p className="text-[11px] text-primary">{c.syllabus_topic}</p>}
                  {c.description && <p className="text-xs text-slate-500">{c.description}</p>}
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
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDeleteItem('content', c.id)}
                    className="text-rose-600 hover:underline cursor-pointer"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
            {contents.length === 0 && (
              <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-8 text-center text-xs text-slate-500">
                No lessons added yet. Create your first lesson on the left.
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'videos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddVideo}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 h-fit text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Add / Upload Course Video</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setVideoMode('url')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  videoMode === 'url' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                YouTube / Video URL
              </button>
              <button
                type="button"
                onClick={() => setVideoMode('upload')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  videoMode === 'upload' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                Upload Video File
              </button>
            </div>
            <input
              type="text"
              placeholder="Video Title *"
              value={videoForm.title}
              onChange={(e) => setVideoForm({ ...videoForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              required
            />
            <select
              value={videoForm.content_id}
              onChange={(e) => setVideoForm({ ...videoForm, content_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">Standalone Course Video (All Lessons)</option>
              {contents.map((c) => (
                <option key={c.id} value={c.id}>
                  Attach to: {c.title}
                </option>
              ))}
            </select>

            {videoMode === 'url' ? (
              <>
                <select
                  value={videoForm.video_provider}
                  onChange={(e) => setVideoForm({ ...videoForm, video_provider: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                >
                  <option value="youtube">YouTube</option>
                  <option value="vimeo">Vimeo</option>
                  <option value="url">Direct MP4 / URL</option>
                </select>
                <input
                  type="url"
                  placeholder="https://youtube.com/watch?v=... or MP4 URL *"
                  value={videoForm.video_url}
                  onChange={(e) => setVideoForm({ ...videoForm, video_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                  required
                />
              </>
            ) : (
              <input
                type="file"
                accept="video/*"
                onChange={(e) => setVideoFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
                required
              />
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-primary text-white font-semibold cursor-pointer"
            >
              {saving ? 'Uploading / Saving...' : 'Save Video'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {videos.map((v) => (
              <div
                key={v.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{v.title}</p>
                  <p className="text-[11px] text-slate-500 truncate">
                    {v.video_provider.toUpperCase()} • {v.video_url}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem('video', v.id)}
                  className="text-xs text-rose-600 hover:underline shrink-0 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'files' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <form
            onSubmit={handleAddFile}
            className="lg:col-span-5 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-3 h-fit text-xs"
          >
            <h2 className="text-sm font-bold text-slate-900 dark:text-white">Upload / Attach Study Material</h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setFileMode('upload')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  fileMode === 'upload' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                Upload File
              </button>
              <button
                type="button"
                onClick={() => setFileMode('url')}
                className={`flex-1 py-1.5 rounded-lg font-semibold cursor-pointer ${
                  fileMode === 'url' ? 'bg-primary text-white' : 'border border-slate-200 dark:border-slate-700'
                }`}
              >
                External File URL
              </button>
            </div>
            <input
              type="text"
              placeholder="Document / Slide Title *"
              value={fileForm.title}
              onChange={(e) => setFileForm({ ...fileForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
              required
            />
            <select
              value={fileForm.content_id}
              onChange={(e) => setFileForm({ ...fileForm, content_id: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            >
              <option value="">General Course Material</option>
              {contents.map((c) => (
                <option key={c.id} value={c.id}>
                  Attach to: {c.title}
                </option>
              ))}
            </select>
            {fileMode === 'upload' ? (
              <input
                type="file"
                onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                className="w-full text-xs"
                required
              />
            ) : (
              <input
                type="url"
                placeholder="https://... *"
                value={fileForm.file_url}
                onChange={(e) => setFileForm({ ...fileForm, file_url: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
                required
              />
            )}
            <button
              type="submit"
              disabled={saving}
              className="w-full py-2.5 rounded-lg bg-primary text-white font-semibold cursor-pointer"
            >
              {saving ? 'Uploading...' : 'Save File'}
            </button>
          </form>

          <div className="lg:col-span-7 space-y-2.5">
            {files.map((f) => (
              <div
                key={f.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <a href={f.file_url} target="_blank" rel="noopener noreferrer" className="text-xs font-bold text-primary hover:underline truncate block">
                    {f.title} ↗
                  </a>
                  <p className="text-[11px] text-slate-500 truncate">
                    {f.file_name} ({f.file_type})
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteItem('file', f.id)}
                  className="text-xs text-rose-600 hover:underline shrink-0 cursor-pointer"
                >
                  Delete
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'syllabus' && (
        <form
          onSubmit={handleSaveSyllabus}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-4 max-w-3xl text-xs"
        >
          <div>
            <label className="font-bold block mb-1">Course Description</label>
            <textarea
              rows={3}
              value={descriptionText}
              onChange={(e) => setDescriptionText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="font-bold block mb-1">Course Syllabus</label>
            <textarea
              rows={8}
              value={syllabusText}
              onChange={(e) => setSyllabusText(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-lg bg-primary text-white font-semibold cursor-pointer"
          >
            {saving ? 'Saving...' : 'Update Syllabus & Overview'}
          </button>
        </form>
      )}

      {tab === 'learners' && (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <th className="py-2 pr-3">Enrollment ID</th>
                <th className="py-2 pr-3">Name</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Status</th>
                <th className="py-2">Progress</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {enrollments.map((e) => (
                <tr key={e.id}>
                  <td className="py-2 pr-3 font-mono">{e.enrollment_code}</td>
                  <td className="py-2 pr-3 font-medium">
                    {e.name} <span className="text-slate-400">({e.email})</span>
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
    </div>
  );
}
