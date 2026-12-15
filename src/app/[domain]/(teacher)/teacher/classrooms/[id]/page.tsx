'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import {
  FiArrowLeft,
  FiBook,
  FiFileText,
  FiLayers,
  FiVideo,
  FiFolder,
  FiList,
  FiPlus,
  FiEdit,
  FiTrash2,
  FiDownload,
  FiCalendar,
  FiUser,
  FiX,
  FiCheck,
  FiAlertTriangle,
  FiExternalLink,
  FiLink,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

const TiptapEditor = dynamic(() => import('src/component/website/ui/TiptapEditor'), {
  ssr: false,
  loading: () => (
    <div className="h-44 w-full bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-200 dark:border-slate-700 flex items-center justify-center">
      <div className="loader loader-sm" />
    </div>
  ),
});

interface LinkDraft {
  label: string;
  url: string;
  type: string;
}

export default function TeacherClassroomWorkstationPage() {
  const { t } = useTranslation('common');
  const { id }: any = useParams();
  const { getApiEndpoint, tenantUrl } = useContext<any>(TenantWebsiteContext);
  const [classroom, setClassroom] = useState<any>(null);
  const [subjects, setSubjects] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<string>('topics');
  const [loading, setLoading] = useState<boolean>(true);

  const [topicsList, setTopicsList] = useState<any[]>([]);
  const [syllabusList, setSyllabusList] = useState<any[]>([]);
  const [assignmentsList, setAssignmentsList] = useState<any[]>([]);
  const [lecturesList, setLecturesList] = useState<any[]>([]);
  const [notesList, setNotesList] = useState<any[]>([]);

  const [isModalOpen, setIsModalOpen] = useState<boolean>(false);
  const [modalMode, setModalMode] = useState<'create' | 'edit'>('create');
  const [editingItem, setEditingItem] = useState<any>(null);

  const [formData, setFormData] = useState<any>({
    title: '',
    topic_name: '',
    topic_order: 1,
    subject_id: '',
    pdf_url: '',
    submission_date: '',
    description: '',
    content: '',
    is_published: true,
    links: [] as LinkDraft[],
  });

  const [saving, setSaving] = useState<boolean>(false);
  const [formError, setFormError] = useState<string>('');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);
  const [deleting, setDeleting] = useState<boolean>(false);

  const fetchClassroomDetails = useCallback(async () => {
    try {
      const res = await fetch(getApiEndpoint(`teacher/classrooms/${id}`));
      const data = await res.json();
      if (data.success) {
        setClassroom(data.classroom);
        setSubjects(data.subjects || []);
      }
    } catch (err: any) {
      console.error('Error fetching classroom details:', err);
    }
  }, [getApiEndpoint, id]);

  const fetchTabItems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(getApiEndpoint(`teacher/classrooms/${id}/${activeTab}`));
      const data = await res.json();
      if (data.success) {
        if (activeTab === 'topics') setTopicsList(data.topics || []);
        else if (activeTab === 'syllabus') setSyllabusList(data.syllabus || []);
        else if (activeTab === 'assignments') setAssignmentsList(data.assignments || []);
        else if (activeTab === 'lectures') setLecturesList(data.lectures || []);
        else if (activeTab === 'notes') setNotesList(data.notes || []);
      }
    } catch (err: any) {
      console.error(`Error fetching ${activeTab}:`, err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, id, activeTab]);

  useEffect(() => {
    fetchClassroomDetails();
  }, [fetchClassroomDetails]);

  useEffect(() => {
    fetchTabItems();
  }, [fetchTabItems]);

  const openCreateModal = () => {
    setModalMode('create');
    setEditingItem(null);
    setFormError('');
    setFormData({
      title: '',
      topic_name: '',
      topic_order: topicsList.length + 1,
      subject_id: classroom?.subject_id || subjects[0]?.id || '',
      pdf_url: '',
      submission_date: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
      description: '',
      content: '',
      is_published: true,
      links: [],
    });
    setIsModalOpen(true);
  };

  const openEditModal = (item: any) => {
    setModalMode('edit');
    setEditingItem(item);
    setFormError('');
    setFormData({
      title: item.title || '',
      topic_name: item.topic_name || '',
      topic_order: item.topic_order || 1,
      subject_id: item.subject_id || classroom?.subject_id || '',
      pdf_url: item.pdf_url || '',
      submission_date: item.submission_date ? String(item.submission_date).split('T')[0] : '',
      description: item.description || '',
      content: item.content || '',
      is_published: item.is_published !== undefined ? Boolean(item.is_published) : true,
      links: Array.isArray(item.links) ? item.links : [],
    });
    setIsModalOpen(true);
  };

  const addLinkRow = () => {
    setFormData((prev: any) => ({
      ...prev,
      links: [...(prev.links || []), { label: '', url: '', type: 'link' }],
    }));
  };

  const updateLinkRow = (idx: number, field: keyof LinkDraft, value: string) => {
    setFormData((prev: any) => {
      const next = [...(prev.links || [])];
      next[idx] = { ...next[idx], [field]: value };
      return { ...prev, links: next };
    });
  };

  const removeLinkRow = (idx: number) => {
    setFormData((prev: any) => ({
      ...prev,
      links: (prev.links || []).filter((_: any, i: number) => i !== idx),
    }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSaving(true);
    try {
      const resolvedSubjectId = formData.subject_id || classroom?.subject_id || subjects[0]?.id;
      if (activeTab !== 'topics' && !resolvedSubjectId) {
        setFormError('Please select a subject.');
        setSaving(false);
        return;
      }
      if (activeTab === 'assignments') {
        if (!formData.topic_name?.trim() || !formData.submission_date) {
          setFormError('Topic Name and Submission Date are required.');
          setSaving(false);
          return;
        }
      } else if (!formData.title?.trim()) {
        setFormError('Title is required.');
        setSaving(false);
        return;
      }

      const cleanedLinks = (formData.links || [])
        .map((l: any) => ({
          label: String(l.label || '').trim(),
          url: String(l.url || '').trim(),
          type: String(l.type || 'link').trim(),
        }))
        .filter((l: any) => l.url);

      const method = modalMode === 'create' ? 'POST' : 'PUT';
      const endpoint = `teacher/classrooms/${id}/${activeTab}`;
      const basePayload = {
        ...formData,
        subject_id: resolvedSubjectId || null,
        links: cleanedLinks,
      };
      const payload = modalMode === 'create' ? basePayload : { id: editingItem.id, ...basePayload };

      const res = await fetch(getApiEndpoint(endpoint), {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!data.success) {
        setFormError(data.error || 'Failed to save item.');
      } else {
        setStatusMessage(data.message || 'Saved successfully!');
        setIsModalOpen(false);
        fetchTabItems();
        setTimeout(() => setStatusMessage(''), 4000);
      }
    } catch (err: any) {
      setFormError(err.message || 'Something went wrong.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`${getApiEndpoint(`teacher/classrooms/${id}/${activeTab}`)}?id=${deleteTarget.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (data.success) {
        setStatusMessage('Item deleted successfully.');
        setDeleteTarget(null);
        fetchTabItems();
        setTimeout(() => setStatusMessage(''), 4000);
      }
    } catch (err: any) {
      console.warn(err.message || 'Error deleting item.');
    } finally {
      setDeleting(false);
    }
  };

  const tabItemsList =
    ({
      topics: topicsList,
      syllabus: syllabusList,
      assignments: assignmentsList,
      lectures: lecturesList,
      notes: notesList,
    } as Record<string, any[]>)[activeTab] || [];

  const singularLabel: Record<string, string> = {
    topics: 'Topic',
    syllabus: 'Syllabus',
    assignments: 'Assignment',
    lectures: 'Lecture',
    notes: 'Note',
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
        <Link href="/teacher/classrooms" className="hover:text-primary flex items-center gap-1 font-semibold">
          <FiArrowLeft /> {t("Back to Classrooms")}</Link>
        <span>/</span>
        <span className="text-slate-800 dark:text-slate-200 font-bold">{classroom?.name || 'Classroom'}</span>
      </div>

      <div className="bg-gradient-to-r from-primary-dark via-primary to-secondary-dark rounded-2xl p-6 sm:p-8 text-white shadow-sm relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2 mb-2">
              {classroom?.subject_name && (
                <span className="px-2.5 py-0.5 rounded-lg bg-white/15 border border-white/25 text-white text-xs font-bold">
                  {classroom.subject_name} {classroom.subject_code ? `(${classroom.subject_code})` : ''}
                </span>
              )}
              {classroom?.department_name && (
                <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-white text-xs font-medium">
                  {classroom.department_name}
                </span>
              )}
              {classroom?.class_name && (
                <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-white text-xs font-medium">
                  {classroom.class_name}
                </span>
              )}
              {classroom?.section_name && (
                <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-white text-xs font-medium">
                  {classroom.section_name}
                </span>
              )}
              {classroom?.session_name && (
                <span className="px-2.5 py-0.5 rounded-lg bg-white/10 text-white text-xs font-medium">
                  {classroom.session_name}
                </span>
              )}
              {classroom?.room_number && (
                <span className="px-2.5 py-0.5 rounded-lg bg-secondary/40 text-white border border-white/20 text-xs font-semibold">
                  {t("Room")}{' '}{classroom.room_number}
                </span>
              )}
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {classroom?.name || 'Academic Subject Classroom'}
            </h1>
            {classroom?.description && (
              <div
                className="text-white/85 text-xs sm:text-sm mt-2 max-w-2xl prose prose-invert"
                dangerouslySetInnerHTML={{ __html: classroom.description }}
              />
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            <Link
              href={tenantUrl('/teacher/live-classes')}
              className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-secondary hover:bg-secondary-dark text-white font-bold text-xs transition-all shadow-md"
            >
              <FiVideo className="text-sm" /> {t("Schedule Zoom Live Class")}</Link>
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-white text-primary-dark hover:bg-slate-100 font-bold text-xs transition-all shadow-md cursor-pointer"
            >
              <FiPlus className="text-base" /> {t("Add")}{' '}{singularLabel[activeTab] || 'Item'}
            </button>
          </div>
        </div>
      </div>

      {statusMessage && (
        <div className="bg-secondary/10 border border-secondary/30 text-secondary-dark dark:text-secondary-light px-4 py-3 rounded-xl text-xs flex items-center gap-2 shadow-xs">
          <FiCheck className="text-secondary shrink-0 text-base" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-1.5 flex flex-wrap gap-1 shadow-2xs">
        <button
          type="button"
          onClick={() => setActiveTab('topics')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'topics'
              ? 'bg-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <FiList className="text-sm" /> Topics &amp; Links ({topicsList.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('syllabus')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'syllabus'
              ? 'bg-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <FiFileText className="text-sm" /> Syllabus ({syllabusList.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'assignments'
              ? 'bg-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <FiLayers className="text-sm" /> Assignments &amp; Tasks ({assignmentsList.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lectures')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'lectures'
              ? 'bg-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <FiVideo className="text-sm" /> Lectures &amp; Slides ({lecturesList.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'notes'
              ? 'bg-primary text-white shadow-xs'
              : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-50 dark:hover:bg-slate-800/60'
          }`}
        >
          <FiFolder className="text-sm" /> Study Notes ({notesList.length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : tabItemsList.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-12 text-center flex flex-col items-center justify-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-2xl">
            {activeTab === 'topics' && <FiList />}
            {activeTab === 'syllabus' && <FiFileText />}
            {activeTab === 'assignments' && <FiLayers />}
            {activeTab === 'lectures' && <FiVideo />}
            {activeTab === 'notes' && <FiFolder />}
          </div>
          <h3 className="text-base font-bold text-slate-800 dark:text-slate-100">
            {t("No")}{' '}{singularLabel[activeTab]} {t("Published Yet")}</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm">
            {t("Add your first")}{' '}{singularLabel[activeTab]?.toLowerCase()} with content, reference links, or files for students in this subject classroom.
          </p>
          <button
            type="button"
            onClick={openCreateModal}
            className="mt-2 px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FiPlus /> {t("Add")}{' '}{singularLabel[activeTab]}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {tabItemsList.map((item: any) => {
            const links = Array.isArray(item.links) ? item.links : [];
            const bodyHtml = activeTab === 'topics' ? item.content : item.description;
            return (
              <div
                key={item.id}
                className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 shadow-2xs hover:shadow-sm transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {activeTab === 'topics' && (
                        <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary-dark dark:text-primary-light text-[10px] font-bold border border-primary/20">
                          {t("Topic #")}{item.topic_order || 1}
                        </span>
                      )}
                      {activeTab === 'topics' && !item.is_published && (
                        <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500 text-[10px] font-bold">
                          {t("Draft")}</span>
                      )}
                      {(item.subject_name || classroom?.subject_name) && (
                        <span className="px-2 py-0.5 rounded-md bg-secondary/10 text-secondary-dark dark:text-secondary-light text-[10px] font-bold border border-secondary/20">
                          {item.subject_name || classroom?.subject_name}{' '}
                          {item.subject_code || classroom?.subject_code
                            ? `(${item.subject_code || classroom?.subject_code})`
                            : ''}
                        </span>
                      )}
                      {activeTab === 'assignments' && item.submission_date && (
                        <span className="px-2 py-0.5 rounded-md bg-primary/10 text-primary-dark dark:text-primary-light text-[10px] font-bold border border-primary/20 flex items-center gap-1">
                          <FiCalendar className="text-[10px]" /> {t("Due")}{":"}{' '}
                          {new Date(item.submission_date).toLocaleDateString()}
                        </span>
                      )}
                      {item.teacher_name && (
                        <span className="text-[10px] text-slate-400 flex items-center gap-1">
                          <FiUser className="text-[10px]" /> {item.teacher_name}
                        </span>
                      )}
                      <span className="text-[10px] text-slate-400">
                        • {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-slate-900 dark:text-white pt-0.5">
                      {activeTab === 'assignments' ? item.topic_name : item.title}
                    </h3>

                    {bodyHtml && (
                      <div
                        className="mt-2 text-xs sm:text-sm text-slate-600 dark:text-slate-300 prose prose-slate dark:prose-invert max-w-none leading-relaxed bg-slate-50/70 dark:bg-slate-800/30 p-3.5 rounded-xl border border-slate-100 dark:border-slate-800"
                        dangerouslySetInnerHTML={{ __html: bodyHtml }}
                      />
                    )}

                    {links.length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        {links.map((lk: any, idx: number) => (
                          <a
                            key={idx}
                            href={lk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary/10 hover:bg-secondary/20 text-secondary-dark dark:text-secondary-light border border-secondary/25 text-xs font-semibold transition-colors"
                          >
                            <FiExternalLink className="text-xs shrink-0" />
                            <span>{lk.label || lk.url}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="flex sm:flex-col items-center sm:items-end justify-between sm:justify-start gap-2 shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-100 dark:border-slate-800">
                    {item.pdf_url && (
                      <a
                        href={item.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary/10 hover:bg-primary/20 text-primary-dark dark:text-primary-light border border-primary/25 rounded-xl text-xs font-bold transition-colors"
                      >
                        <FiDownload className="text-xs" /> {t("Attachment")}</a>
                    )}

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer"
                        title={t("Edit")}
                      >
                        <FiEdit className="text-sm" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-1.5 rounded-lg text-slate-500 hover:text-primary-dark hover:bg-primary/10 transition-colors cursor-pointer"
                        title={t("Delete")}
                      >
                        <FiTrash2 className="text-sm" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isModalOpen && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-2xl w-full shadow-xs overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between bg-slate-50/50 dark:bg-slate-800/40">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center">
                  <FiBook className="text-base" />
                </div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                  {modalMode === 'create'
                    ? `Add ${singularLabel[activeTab]}`
                    : `Edit ${singularLabel[activeTab]}`}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 rounded-lg transition-colors cursor-pointer"
              >
                <FiX className="text-lg" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-primary/10 border border-primary/25 rounded-xl text-xs text-primary-dark dark:text-primary-light flex items-center gap-2">
                  <FiAlertTriangle className="shrink-0 text-sm" />
                  <span>{formError}</span>
                </div>
              )}

              {subjects.length > 1 && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Subject")}{' '}<span className="text-primary">*</span>
                  </label>
                  <select
                    value={formData.subject_id}
                    onChange={(e) => setFormData({ ...formData, subject_id: e.target.value })}
                    required={activeTab !== 'topics'}
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary cursor-pointer"
                  >
                    <option value="">{t("Select Subject")}</option>
                    {subjects.map((sub: any) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.name} {sub.code ? `(${sub.code})` : ''}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {activeTab === 'assignments' ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Assignment Topic")}{' '}<span className="text-primary">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.topic_name}
                      onChange={(e) => setFormData({ ...formData, topic_name: e.target.value })}
                      required
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Submission Deadline")}{' '}<span className="text-primary">*</span>
                    </label>
                    <input
                      type="date"
                      value={formData.submission_date}
                      onChange={(e) => setFormData({ ...formData, submission_date: e.target.value })}
                      required
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                </div>
              ) : activeTab === 'topics' ? (
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Topic Title")}{' '}<span className="text-primary">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      required
                      placeholder="e.g. Chapter 1: Introduction & Core Concepts"
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {t("Order #")}</label>
                    <input
                      type="number"
                      min={1}
                      value={formData.topic_order}
                      onChange={(e) => setFormData({ ...formData, topic_order: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                    />
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                    {t("Title")}{' '}<span className="text-primary">*</span>
                  </label>
                  <input
                    type="text"
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    required
                    className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  PDF / Document Attachment URL (Optional)
                </label>
                <input
                  type="url"
                  value={formData.pdf_url}
                  onChange={(e) => setFormData({ ...formData, pdf_url: e.target.value })}
                  placeholder={t("https://...")}
                  className="w-full px-3 py-2 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-xl text-xs text-slate-800 dark:text-slate-200 focus:outline-hidden focus:border-primary"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                    <FiLink className="text-secondary" /> External &amp; Resource Links (Optional)
                  </label>
                  <button
                    type="button"
                    onClick={addLinkRow}
                    className="px-2.5 py-1 rounded-lg bg-secondary/10 hover:bg-secondary/20 text-secondary-dark dark:text-secondary-light text-[11px] font-semibold cursor-pointer"
                  >
                    {"+ "}{t("Add Link")}</button>
                </div>

                {(formData.links || []).map((lk: any, idx: number) => (
                  <div key={idx} className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <input
                      type="text"
                      value={lk.label}
                      onChange={(e) => updateLinkRow(idx, 'label', e.target.value)}
                      placeholder={t("Link label (e.g. Video Lecture)")}
                      className="sm:col-span-5 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200"
                    />
                    <input
                      type="url"
                      value={lk.url}
                      onChange={(e) => updateLinkRow(idx, 'url', e.target.value)}
                      placeholder={t("https://...")}
                      className="sm:col-span-6 px-2.5 py-1.5 bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-xs text-slate-800 dark:text-slate-200"
                    />
                    <button
                      type="button"
                      onClick={() => removeLinkRow(idx)}
                      className="sm:col-span-1 p-1.5 text-slate-400 hover:text-primary cursor-pointer flex justify-center"
                      title={t("Remove Link")}
                    >
                      <FiTrash2 className="text-xs" />
                    </button>
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                  {activeTab === 'topics' ? 'Topic Content & Study Material' : 'Description & Guidelines'}
                </label>
                <TiptapEditor
                  value={activeTab === 'topics' ? formData.content : formData.description}
                  onChange={(html: string) =>
                    setFormData(
                      activeTab === 'topics'
                        ? { ...formData, content: html }
                        : { ...formData, description: html }
                    )
                  }
                  minHeight="150px"
                />
              </div>

              {activeTab === 'topics' && (
                <div className="flex items-center gap-2.5 pt-1">
                  <input
                    id="topic-pub-check"
                    type="checkbox"
                    checked={formData.is_published}
                    onChange={(e) => setFormData({ ...formData, is_published: e.target.checked })}
                    className="rounded border-slate-300 text-secondary focus:ring-secondary cursor-pointer"
                  />
                  <label htmlFor="topic-pub-check" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                    {t("Visible to enrolled students immediately")}</label>
                </div>
              )}

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                >
                  {t("Cancel")}</button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-60 cursor-pointer flex items-center gap-1.5"
                >
                  {saving ? 'Saving...' : modalMode === 'create' ? 'Publish' : 'Save Changes'}
                </button>
              </div>
            </form>
        </div>
      )}

      {deleteTarget && (
        <div className="bg-white dark:bg-slate-900 border border-primary/30 rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary dark:text-primary-light flex items-center justify-center text-lg shrink-0">
                <FiTrash2 />
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">{t("Delete Item")}</h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {t("Are you sure you want to permanently remove")}{' '}
                  <strong className="text-slate-800 dark:text-slate-200">
                    {deleteTarget.title || deleteTarget.topic_name}
                  </strong>
                  ?
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                {t("Cancel")}</button>
              <button
                type="button"
                onClick={handleDelete}
                disabled={deleting}
                className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl text-xs font-semibold transition-all shadow-sm disabled:opacity-60 cursor-pointer"
              >
                {deleting ? 'Deleting...' : 'Delete Permanently'}
              </button>
            </div>
        </div>
      )}
    </div>
  );
}
