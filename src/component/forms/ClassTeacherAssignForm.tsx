'use client';
import React, { useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { FiFolderPlus, FiLayers, FiGrid, FiUserCheck, FiCalendar } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const ClassTeacherAssignForm = ({ classes, teachers, onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
    const [classId, setClassId] = useState<any>('');
    const [sectionId, setSectionId] = useState<any>('');
    const [teacherId, setTeacherId] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const [filteredSections, setFilteredSections] = useState<any>([]);
    useEffect(() => {
        if (classId) {
            fetch(`/api/sections?class_id=${classId}`)
                .then((res: any) => {
                if (!res.ok)
                    throw new Error();
                return res.json();
            })
                .then((data: any) => {
                setFilteredSections(data.paylod?.sections || []);
            })
                .catch(() => {
                setFilteredSections([]);
            });
        }
        else {
            setFilteredSections([]);
            setSectionId('');
        }
    }, [classId]);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!classId || !teacherId) {
            toast.error('Class and Teacher are required.');
            return;
        }
        setSubmitting(true);
        try {
            const response = await fetch('/api/teacher-classes', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    class_id: classId,
                    section_id: sectionId || null,
                    teacher_id: teacherId,
                }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to assign class teacher.');
            }
            toast.success(data.message || 'Class teacher assigned successfully!');
            setClassId('');
            setSectionId('');
            setTeacherId('');
            if (onSuccess)
                onSuccess();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setSubmitting(false);
        }
    };
    return (<div className="w-full bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-[0_10px_30px_rgba(0,0,0,0.02)] animate-fade-up">
      <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <FiFolderPlus className="text-primary"/> {t("Assign Class Teacher")}</h2>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 sm:grid-cols-3 gap-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <FiLayers className="text-slate-400"/> {t("Class")}{" *"}</label>
          <select required value={classId} onChange={(e: any) => setClassId(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary">
            <option value="">{t("Select a class...")}</option>
            {classes.map((cls: any) => (<option key={cls.id} value={cls.id}>
                {cls.name}
              </option>))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <FiGrid className="text-slate-400"/> Section (Optional)
          </label>
          <select value={sectionId} onChange={(e: any) => setSectionId(e.target.value)} disabled={submitting || !classId} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary disabled:opacity-60">
            <option value="">{t("Select a section...")}</option>
            {filteredSections.map((sec: any) => (<option key={sec.id} value={sec.id}>
                {sec.name}
              </option>))}
          </select>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <FiUserCheck className="text-slate-400"/> {t("Class Teacher")}{" *"}</label>
          <select required value={teacherId} onChange={(e: any) => setTeacherId(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary">
            <option value="">{t("Assign a teacher...")}</option>
            {teachers.map((teach: any) => (<option key={teach.id} value={teach.id}>
                {teach.name}
              </option>))}
          </select>
        </div>

        <div className="flex justify-end gap-3 sm:col-span-3 mt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer">
            {t("Cancel")}</button>
          <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs">
            {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Assign Class Teacher')}
          </button>
        </div>
      </form>
    </div>);
};
export default ClassTeacherAssignForm;
