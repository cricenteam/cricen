'use client';
import React, { useState, useEffect, useCallback, useContext } from 'react';
import {
  FiBookOpen,
  FiFileText,
  FiLayers,
  FiVideo,
  FiFolder,
  FiList,
  FiDownload,
  FiCalendar,
  FiUser,
  FiExternalLink,
  FiInfo,
} from 'react-icons/fi';
import { TenantWebsiteContext } from 'src/component/helper/WebsiteContext';
import { sanitizeHtml } from 'src/lib/security/sanitizeHtml';
import useTranslation from 'next-translate/useTranslation';
import { studentFetch } from '../api';

function isSafeLinkUrl(url: any): boolean {
  const s = String(url || '').trim();
  return /^https?:\/\//i.test(s) || (s.startsWith('/') && !s.startsWith('//'));
}

export default function StudentClassroomsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint } = useContext<any>(TenantWebsiteContext);
  const [classrooms, setClassrooms] = useState<any[]>([]);
  const [selectedClassroom, setSelectedClassroom] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<string>('topics');

  const [topics, setTopics] = useState<any[]>([]);
  const [syllabus, setSyllabus] = useState<any[]>([]);
  const [assignments, setAssignments] = useState<any[]>([]);
  const [lectures, setLectures] = useState<any[]>([]);
  const [notes, setNotes] = useState<any[]>([]);
  const [liveClasses, setLiveClasses] = useState<any[]>([]);

  const [loading, setLoading] = useState<boolean>(true);
  const [loadingMaterials, setLoadingMaterials] = useState<boolean>(false);

  const fetchClassroomMaterials = useCallback(
    async (classroomId: number | string) => {
      setLoadingMaterials(true);
      try {
        const res = await studentFetch(getApiEndpoint, `student/classrooms/${classroomId}`);
        const data = await res.json();
        if (data.success) {
          setTopics(data.topics || []);
          setSyllabus(data.syllabus || []);
          setAssignments(data.assignments || []);
          setLectures(data.lectures || []);
          setNotes(data.notes || []);
          setLiveClasses(data.live_classes || []);
        }
      } catch (err: any) {
        console.error('Error fetching student classroom materials:', err);
      } finally {
        setLoadingMaterials(false);
      }
    },
    [getApiEndpoint]
  );

  const fetchClassrooms = useCallback(async () => {
    setLoading(true);
    try {
      const res = await studentFetch(getApiEndpoint, 'student/classrooms');
      const data = await res.json();
      if (data.success) {
        const list = data.classrooms || [];
        setClassrooms(list);
        if (list.length > 0) {
          setSelectedClassroom(list[0]);
          fetchClassroomMaterials(list[0].id);
        }
      }
    } catch (err: any) {
      console.error('Error fetching student classrooms:', err);
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint, fetchClassroomMaterials]);

  useEffect(() => {
    fetchClassrooms();
  }, [fetchClassrooms]);

  const handleSelectClassroom = (cr: any) => {
    setSelectedClassroom(cr);
    fetchClassroomMaterials(cr.id);
  };

  if (loading) {
    return (
      <div className="magic-card p-12 flex items-center justify-center">
        <div className="loader loader-md" />
      </div>
    );
  }

  if (classrooms.length === 0) {
    return (
      <div className="magic-card p-12 text-center flex flex-col items-center justify-center space-y-3">
        <div className="w-16 h-16 rounded-2xl bg-primary-soft border border-primary-border text-primary flex items-center justify-center text-3xl">
          <FiInfo />
        </div>
        <h3 className="text-lg font-bold text-fg tracking-tight">{t("No Active Classrooms")}</h3>
        <p className="text-xs text-fg-muted max-w-md leading-relaxed">
          {t("No subject classrooms match your enrolled academic profile yet. Once an administrator configures your department/class/session classrooms, they will appear here.")}</p>
      </div>
    );
  }

  const allFeed = [
    ...topics.map((i: any) => ({ ...i, _type: 'topic', _label: 'Topic' })),
    ...lectures.map((i: any) => ({ ...i, _type: 'lecture', _label: 'Lecture' })),
    ...notes.map((i: any) => ({ ...i, _type: 'note', _label: 'Note' })),
    ...syllabus.map((i: any) => ({ ...i, _type: 'syllabus', _label: 'Syllabus' })),
    ...assignments.map((i: any) => ({ ...i, _type: 'assignment', _label: 'Assignment' })),
  ].sort((a: any, b: any) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  const activeItems =
    ({
      topics: topics.map((i: any) => ({ ...i, _type: 'topic', _label: 'Topic' })),
      all: allFeed,
      syllabus: syllabus.map((i: any) => ({ ...i, _type: 'syllabus', _label: 'Syllabus' })),
      assignments: assignments.map((i: any) => ({ ...i, _type: 'assignment', _label: 'Assignment' })),
      lectures: lectures.map((i: any) => ({ ...i, _type: 'lecture', _label: 'Lecture' })),
      notes: notes.map((i: any) => ({ ...i, _type: 'note', _label: 'Note' })),
    } as Record<string, any[]>)[activeTab] || [];

  return (
    <div className="space-y-6 pb-16">
      <div className="magic-card p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-fg flex items-center gap-2 tracking-tight">
            <FiBookOpen className="text-primary" /> My Subject Classrooms ({classrooms.length})
          </h2>
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {classrooms.map((cr: any) => {
            const isSelected = selectedClassroom?.id === cr.id;
            return (
              <button
                key={cr.id}
                type="button"
                onClick={() => handleSelectClassroom(cr)}
                className={`px-4 py-2.5 rounded-xl text-left border transition-all cursor-pointer shrink-0 ${
                  isSelected
                    ? 'bg-primary text-light border-primary shadow-sm'
                    : 'bg-surface-muted border-border text-fg hover:border-primary-border'
                }`}
              >
                <div className="text-xs font-bold leading-tight">
                  {cr.subject_name || cr.name}
                  {cr.subject_code ? ` (${cr.subject_code})` : ''}
                </div>
                <div
                  className={`text-[10px] mt-0.5 ${
                    isSelected ? 'text-light/80' : 'text-fg-muted'
                  }`}
                >
                  {[cr.teacher_name, cr.class_name || cr.department_name].filter(Boolean).join(' • ') ||
                    'Classroom'}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {selectedClassroom && (
        <div className="bg-gradient-to-r from-primary-dark via-primary to-secondary-dark rounded-2xl p-6 sm:p-8 text-light shadow-sm relative overflow-hidden">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                {selectedClassroom.subject_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/15 border border-light/25 text-light text-xs font-bold">
                    {selectedClassroom.subject_name}{' '}
                    {selectedClassroom.subject_code ? `(${selectedClassroom.subject_code})` : ''}
                  </span>
                )}
                {selectedClassroom.department_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/10 text-light text-xs font-medium">
                    {selectedClassroom.department_name}
                  </span>
                )}
                {selectedClassroom.semester_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/10 text-light text-xs font-medium">
                    {selectedClassroom.semester_name}
                  </span>
                )}
                {selectedClassroom.class_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/10 text-light text-xs font-medium">
                    {selectedClassroom.class_name}
                  </span>
                )}
                {selectedClassroom.section_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/10 text-light text-xs font-medium">
                    {selectedClassroom.section_name}
                  </span>
                )}
                {selectedClassroom.session_name && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-light/10 text-light text-xs font-medium">
                    {selectedClassroom.session_name}
                  </span>
                )}
                {selectedClassroom.room_number && (
                  <span className="px-2.5 py-0.5 rounded-lg bg-secondary/40 text-light border border-light/20 text-xs font-semibold">
                    {t("Room")}{' '}{selectedClassroom.room_number}
                  </span>
                )}
              </div>

              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-light">
                {selectedClassroom.name}
              </h1>

              {selectedClassroom.teacher_name && (
                <p className="text-xs text-light/85 mt-1.5 flex items-center gap-1.5">
                  <FiUser className="text-xs" /> {t("Instructor")}{":"}{' '}<span className="font-semibold">{selectedClassroom.teacher_name}</span>
                </p>
              )}

              {selectedClassroom.description && (
                <div
                  className="text-light/85 text-xs sm:text-sm mt-2 max-w-2xl prose prose-invert"
                  dangerouslySetInnerHTML={{ __html: sanitizeHtml(selectedClassroom.description) }}
                />
              )}
            </div>
          </div>
        </div>
      )}

      {liveClasses.length > 0 && (
        <div className="magic-card border-primary-border p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-primary flex items-center gap-1.5">
              <FiVideo /> Live Zoom Classes ({liveClasses.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {liveClasses.map((lc: any) => (
              <div
                key={lc.id}
                className="p-3.5 rounded-xl border border-border bg-surface-muted flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${lc.status === 'live' ? 'bg-secondary text-light' : 'magic-pill-primary'}`}>
                      {lc.status || 'scheduled'}
                    </span>
                    <p className="text-xs font-bold text-fg truncate">{lc.title}</p>
                  </div>
                  <p className="text-[11px] text-fg-muted font-mono tabular-nums">
                    {lc.start_time ? new Date(lc.start_time).toLocaleString() : 'TBA'} • {lc.duration_minutes || 45} {t("mins")}{lc.meeting_password ? ` • Pass: ${lc.meeting_password}` : ''}
                  </p>
                </div>
                {isSafeLinkUrl(lc.join_url) && (
                  <a
                    href={lc.join_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3.5 py-1.5 rounded-lg bg-secondary hover:bg-secondary-dark text-light text-xs font-semibold shrink-0 text-center transition-colors"
                  >
                    {t("Join Zoom Class")}</a>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="magic-card p-1.5 flex flex-wrap gap-1">
        <button
          type="button"
          onClick={() => setActiveTab('topics')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'topics'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiList /> Topics &amp; Links ({topics.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('all')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'all'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiBookOpen /> All Content ({allFeed.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('syllabus')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'syllabus'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiFileText /> Syllabus ({syllabus.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('assignments')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'assignments'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiLayers /> Assignments ({assignments.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lectures')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'lectures'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiVideo /> Lectures ({lectures.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            activeTab === 'notes'
              ? 'bg-primary text-light shadow-xs'
              : 'text-fg-muted hover:text-fg hover:bg-surface-hover'
          }`}
        >
          <FiFolder /> Study Notes ({notes.length})
        </button>
      </div>

      {loadingMaterials ? (
        <div className="magic-card p-12 flex items-center justify-center">
          <div className="loader loader-md" />
        </div>
      ) : activeItems.length === 0 ? (
        <div className="magic-card p-12 text-center flex flex-col items-center justify-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-surface-muted text-fg-subtle flex items-center justify-center text-2xl">
            <FiBookOpen />
          </div>
          <h3 className="text-sm font-bold text-fg">{t("Nothing Uploaded Here Yet")}</h3>
          <p className="text-xs text-fg-muted">
            {t("Topics, study content, links, and materials published by your subject teacher will appear here.")}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {activeItems.map((item: any) => {
            const links = Array.isArray(item.links) ? item.links : [];
            const bodyHtml = item._type === 'topic' ? item.content : item.description;
            return (
              <div
                key={`${item._type}-${item.id}`}
                className="magic-card p-5 transition-all"
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  <div className="space-y-2 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="magic-pill-primary text-[10px] font-bold">
                        {item._label}
                        {item._type === 'topic' && item.topic_order ? ` #${item.topic_order}` : ''}
                      </span>

                      {(item.subject_name || selectedClassroom?.subject_name) && (
                        <span className="magic-pill-secondary text-[10px] font-bold">
                          {item.subject_name || selectedClassroom?.subject_name}
                        </span>
                      )}

                      {item._type === 'assignment' && item.submission_date && (
                        <span className="magic-pill-primary text-[10px] font-bold flex items-center gap-1 tabular-nums">
                          <FiCalendar className="text-[10px]" /> {t("Due")}{":"}{' '}
                          {new Date(item.submission_date).toLocaleDateString()}
                        </span>
                      )}

                      {item.teacher_name && (
                        <span className="text-[10px] text-fg-subtle flex items-center gap-1">
                          <FiUser className="text-[10px]" /> {item.teacher_name}
                        </span>
                      )}

                      <span className="text-[10px] text-fg-subtle tabular-nums">
                        • {new Date(item.created_at).toLocaleDateString()}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-fg pt-0.5 tracking-tight">
                      {item.topic_name || item.title}
                    </h3>

                    {bodyHtml && (
                      <div
                        className="mt-2 text-xs sm:text-sm text-fg-muted prose dark:prose-invert max-w-none leading-relaxed bg-surface-muted p-3.5 rounded-xl border border-border"
                        dangerouslySetInnerHTML={{ __html: sanitizeHtml(bodyHtml) }}
                      />
                    )}

                    {links.filter((lk: any) => isSafeLinkUrl(lk?.url)).length > 0 && (
                      <div className="pt-2 flex flex-wrap gap-2">
                        {links.filter((lk: any) => isSafeLinkUrl(lk?.url)).map((lk: any, idx: number) => (
                          <a
                            key={idx}
                            href={lk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-secondary-soft hover:bg-secondary/20 text-secondary border border-secondary-border text-xs font-semibold transition-colors"
                          >
                            <FiExternalLink className="text-xs shrink-0" />
                            <span>{lk.label || lk.url}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>

                  {item.pdf_url && isSafeLinkUrl(item.pdf_url) && (
                    <div className="shrink-0 pt-2 sm:pt-0">
                      <a
                        href={item.pdf_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="magic-btn-primary px-4 py-2 rounded-xl text-xs font-semibold"
                      >
                        <FiDownload className="text-xs" /> {t("Open Resource")}</a>
                    </div>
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
