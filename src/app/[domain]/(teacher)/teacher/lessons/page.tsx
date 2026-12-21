'use client';
import React, { useEffect, useState, Suspense } from 'react';
import TenantLoader from 'src/component/tenant/TenantLoader';
import { useSearchParams } from 'next/navigation';
import { FiCalendar, FiBookOpen, FiPlus, FiCheck, FiInfo } from 'react-icons/fi';
import toast from 'react-hot-toast';
import TiptapEditor from 'src/component/helper/TiptapEditor';
import useTranslation from 'next-translate/useTranslation';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
const LessonsPageContent = () => {
  const { t } = useTranslation('common');
    const { getApiEndpoint } = useTenantWebsite();
    const searchParams = useSearchParams();
    const classSubjectId = searchParams.get('class_subject_id');
    const subjectName = searchParams.get('subject_name') || 'Subject Details';
    const [lessons, setLessons] = useState<any>([]);
    const [loading, setLoading] = useState<any>(true);
    const [showAddForm, setShowAddForm] = useState<any>(false);
    const [formData, setFormData] = useState<any>({
        title: '',
        description: '',
        date: new Date().toISOString().split('T')[0],
        status: 'Draft'
    });
    const fetchLessons = async () => {
        try {
            const res = await fetch(getApiEndpoint(`teacher/lesson-plans?class_subject_id=${classSubjectId}`));
            if (res.ok) {
                const data = await res.json();
                setLessons(data.paylod.lesson_plans || []);
            }
        }
        catch (error: any) {
            console.error('Error fetching lesson plans:', error);
        }
        finally {
            setLoading(false);
        }
    };
    useEffect(() => {
        if (classSubjectId) {
            fetchLessons();
        }
    }, [classSubjectId]);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.title || !formData.description || !formData.date) {
            toast.error('Please fill in all fields.');
            return;
        }
        try {
            const res = await fetch(getApiEndpoint('teacher/lesson-plans'), {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    class_subject_id: classSubjectId,
                    ...formData
                })
            });
            const data = await res.json();
            if (data.success) {
                toast.success(data.message || 'Lesson plan created!');
                setFormData({
                    title: '',
                    description: '',
                    date: new Date().toISOString().split('T')[0],
                    status: 'Draft'
                });
                setShowAddForm(false);
                fetchLessons();
            }
            else {
                toast.error(data.message || 'Failed to create lesson plan.');
            }
        }
        catch (error: any) {
            console.error('Submit error:', error);
            toast.error('An error occurred.');
        }
    };
    if (loading) {
        return <TenantLoader fullScreen={false}/>;
    }
    return (<div className="w-full space-y-4">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg mb-1">{t("Lesson Planner")}</h1>
          <p className="text-fg-muted text-xs font-medium">{t("Manage and structure your curriculum plans for")}{' '}<span className="text-primary font-semibold">{subjectName}</span>.</p>
        </div>
        <button onClick={() => setShowAddForm(!showAddForm)} className="magic-btn-primary text-xs w-fit">
          <FiPlus className="text-sm"/>
          <span>{showAddForm ? 'View Lessons' : 'Add Lesson Plan'}</span>
        </button>
      </div>

      {showAddForm ? (<div className="magic-card p-6 md:p-8 max-w-xl mx-auto w-full">
          <h3 className="font-semibold tracking-tight text-fg text-base mb-5">{t("Create Lesson Plan")}</h3>
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-fg-muted">{t("Topic / Title")}</label>
              <input type="text" value={formData.title} onChange={(e: any) => setFormData({ ...formData, title: e.target.value })} className="input-style w-full text-xs"/>
            </div>

            <div className="flex flex-col gap-1.5">
              <label className="text-xs font-semibold text-fg-muted">{t("Details / Description")}</label>
              <TiptapEditor value={formData.description} onChange={(val: any) => setFormData({ ...formData, description: val })}/>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-fg-muted">{t("Execution Date")}</label>
                <input type="date" value={formData.date} onChange={(e: any) => setFormData({ ...formData, date: e.target.value })} className="input-style w-full text-xs"/>
              </div>

              <div className="flex flex-col gap-1.5">
                <label className="text-xs font-semibold text-fg-muted">{t("Status")}</label>
                <select value={formData.status} onChange={(e: any) => setFormData({ ...formData, status: e.target.value })} className="input-style w-full text-xs">
                  <option value="Draft">{t("Draft")}</option>
                  <option value="Approved">{t("Approved")}</option>
                  <option value="Completed">{t("Completed")}</option>
                </select>
              </div>
            </div>

            <button type="submit" className="magic-btn-primary mt-2 w-full text-xs">
              {t("Submit Lesson Plan")}</button>
          </form>
        </div>) : (<>
          {lessons.length === 0 ? (<div className="magic-card p-12 text-center flex flex-col items-center justify-center">
              <div className="p-3 bg-surface-muted border border-border rounded-xl text-fg-subtle mb-3">
                <FiInfo className="text-2xl"/>
              </div>
              <h3 className="font-semibold tracking-tight text-fg text-base mb-1">{t("No Lesson Plans")}</h3>
              <p className="text-fg-muted text-xs max-w-xs">{t("You haven't created any lesson plans for this subject yet.")}</p>
            </div>) : (<div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {lessons.map((lesson: any) => (<div key={lesson.id} className="magic-card p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between mb-3">
                      <span className="flex items-center gap-1.5 text-xs text-fg-subtle font-medium tabular-nums">
                        <FiCalendar /> {new Date(lesson.date).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                      </span>
                      <span className={lesson.status === 'Completed' || lesson.status === 'Approved'
                        ? 'magic-pill-primary text-[10px] uppercase tracking-wider'
                        : 'magic-pill text-[10px] uppercase tracking-wider'}>
                        {lesson.status}
                      </span>
                    </div>
                    <h3 className="font-semibold tracking-tight text-fg text-sm mb-2 flex items-center gap-2">
                      <FiBookOpen className="text-primary"/>
                      {lesson.title}
                    </h3>
                    <p className="text-fg-muted text-xs leading-relaxed mb-2 whitespace-pre-line">
                      {lesson.description}
                    </p>
                  </div>
                </div>))}
            </div>)}
        </>)}
    </div>);
};
const LessonsPage = () => {
    return (<Suspense fallback={<TenantLoader fullScreen={false}/>}>
      <LessonsPageContent />
    </Suspense>);
};
export default LessonsPage;
