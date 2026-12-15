'use client';
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { toast } from 'react-hot-toast';
import { FiCalendar, FiPlus, FiTrash2, FiClock, FiMapPin, FiLayers, FiBook } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const ExamCreateForm = ({ examId, onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
    const [name, setName] = useState<any>('');
    const [term, setTerm] = useState<any>('');
    const [startDate, setStartDate] = useState<any>('');
    const [endDate, setEndDate] = useState<any>('');
    const [status, setStatus] = useState<any>('upcoming');
    const [classId, setClassId] = useState<any>('');
    const [examFee, setExamFee] = useState<any>('0');
    const [schedules, setSchedules] = useState<any>([]);
    const [classes, setClasses] = useState<any>([]);
    const [subjects, setSubjects] = useState<any>([]);
    const [classSubjects, setClassSubjects] = useState<any>([]);
    const [loading, setLoading] = useState<any>(false);
    const [fetchingData, setFetchingData] = useState<any>(true);
    useEffect(() => {
        const loadInitialData = async () => {
            try {
                const [classesRes, subjectsRes, classSubjectsRes] = await Promise.all([
                    axios.get('/api/classes'),
                    axios.get('/api/subjects'),
                    axios.get('/api/academic-subject'),
                ]);
                setClasses(classesRes.data.paylod.classes || []);
                setSubjects(subjectsRes.data.paylod.subjects || []);
                setClassSubjects(classSubjectsRes.data.paylod?.assignments || []);
                if (examId) {
                    const examRes = await axios.get(`/api/exams/${examId}`);
                    const { exam, schedules: loadedSchedules } = examRes.data.paylod;
                    if (exam) {
                        setName(exam.name);
                        setTerm(exam.term || '');
                        setStartDate(new Date(exam.start_date).toISOString().split('T')[0]);
                        setEndDate(new Date(exam.end_date).toISOString().split('T')[0]);
                        setStatus(exam.status);
                        setClassId(exam.class_id ? exam.class_id.toString() : '');
                        setExamFee(exam.exam_fee ? exam.exam_fee.toString() : '0');
                    }
                    if (loadedSchedules) {
                        setSchedules(loadedSchedules.map((s: any) => ({
                            id: s.id,
                            class_id: s.class_id,
                            subject_id: s.subject_id,
                            exam_date: new Date(s.exam_date).toISOString().split('T')[0],
                            start_time: s.start_time,
                            end_time: s.end_time,
                            room_number: s.room_number || '',
                        })));
                    }
                }
            }
            catch (err: any) {
                toast.error(err.response?.data?.error || err.message || 'Failed to load form dependencies.');
            }
            finally {
                setFetchingData(false);
            }
        };
        loadInitialData();
    }, [examId]);
    const availableSubjects = React.useMemo(() => {
        if (!classId)
            return subjects;
        const mappedIds = classSubjects
            .filter((cs: any) => String(cs.class_id) === String(classId))
            .map((cs: any) => cs.subject_id);
        if (mappedIds.length > 0) {
            return subjects.filter((s: any) => mappedIds.includes(s.id));
        }
        return subjects;
    }, [classId, subjects, classSubjects]);
    const handleClassChange = (newClassId: any) => {
        setClassId(newClassId);
        setSchedules(schedules.map((s: any) => ({ ...s, class_id: newClassId })));
    };
    const handleAddSchedule = () => {
        setSchedules([
            ...schedules,
            {
                class_id: classId || classes[0]?.id || '',
                subject_id: availableSubjects[0]?.id || subjects[0]?.id || '',
                exam_date: startDate || new Date().toISOString().split('T')[0],
                start_time: '10:00 AM',
                end_time: '01:00 PM',
                room_number: '',
                full_marks: '100',
            },
        ]);
    };
    const handleRemoveSchedule = (index: any) => {
        setSchedules(schedules.filter((_: any, i: any) => i !== index));
    };
    const handleScheduleChange = (index: any, field: any, value: any) => {
        setSchedules(schedules.map((item: any, i: any) => (i === index ? { ...item, [field]: value } : item)));
    };
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!name || !startDate || !endDate || !status || !classId) {
            toast.error('Name, class, start date, end date, and status are required fields.');
            return;
        }
        setLoading(true);
        try {
            const payload = {
                name,
                term,
                start_date: startDate,
                end_date: endDate,
                status,
                class_id: classId,
                exam_fee: examFee,
                schedules,
            };
            if (examId) {
                await axios.put(`/api/exams/${examId}`, payload);
                toast.success('Exam and schedules updated successfully!');
            }
            else {
                await axios.post('/api/exams', payload);
                toast.success('Exam routine created successfully!');
            }
            if (onSuccess)
                onSuccess();
        }
        catch (err: any) {
            toast.error(err.response?.data?.error || err.message || 'Failed to submit form.');
        }
        finally {
            setLoading(false);
        }
    };
    if (fetchingData) {
        return (<div className="w-full py-16 flex items-center justify-center">
        <div className="loader loader-md"/>
      </div>);
    }
    return (<div className="w-full bg-white border border-slate-100 rounded-3xl p-6 md:p-8 shadow-[0_10px_30px_rgba(0,0,0,0.02)] animate-fade-up">
      <h2 className="text-lg font-bold text-slate-800 mb-6 flex items-center gap-2 border-b border-slate-50 pb-4">
        <FiCalendar className="text-primary"/> {examId ? 'Edit Exam Routine' : 'Create New Exam Routine'}
      </h2>

      <form onSubmit={handleSubmit} className="flex flex-col gap-8">
        
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="flex flex-col gap-1.5 md:col-span-2">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("Exam Name")}</label>
            <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("Academic Term / Session")}</label>
            <input type="text" value={term} onChange={(e: any) => setTerm(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("Routine Status")}</label>
            <select value={status} onChange={(e: any) => setStatus(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 cursor-pointer">
              <option value="upcoming">{t("Upcoming Exam")}</option>
              <option value="current">{t("Current Active Exam")}</option>
              <option value="previous">{t("Previous Past Exam")}</option>
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("Target Class")}</label>
            <select required value={classId} onChange={(e: any) => handleClassChange(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 cursor-pointer">
              <option value="">{t("Select class...")}</option>
              {classes.map((cls: any) => (<option key={cls.id} value={cls.id}>
                  {cls.name}
                </option>))}
            </select>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              Exam Fee (BDT)
            </label>
            <input type="number" min="0" required value={examFee} onChange={(e: any) => setExamFee(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4"/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("Start Date")}</label>
            <input type="date" required value={startDate} onChange={(e: any) => setStartDate(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
          </div>

          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
              {t("End Date")}</label>
            <input type="date" required value={endDate} onChange={(e: any) => setEndDate(e.target.value)} disabled={loading} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
          </div>
        </div>

        <div className="flex flex-col gap-4 border-t border-slate-50 pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-slate-800">{t("Subject Exam Schedules")}</h3>
              <p className="text-xs text-slate-400">{t("Map exam subjects, timings, and room numbers for the selected target class.")}</p>
            </div>
            <button type="button" onClick={handleAddSchedule} className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary-light hover:bg-primary-light text-primary rounded-xl text-xs font-bold transition-all duration-150 cursor-pointer">
              <FiPlus /> {t("Add Subject Schedule")}</button>
          </div>

          {schedules.length === 0 ? (<div className="text-center py-8 border border-dashed border-slate-200 rounded-2xl bg-slate-50/50">
              <p className="text-xs text-slate-400">{t("No subject routines mapped to this exam yet.")}</p>
            </div>) : (<div className="flex flex-col gap-4">
              {schedules.map((schedule: any, index: any) => (<div key={index} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end p-4 border border-slate-100 rounded-2xl bg-slate-50/50 hover:bg-slate-50 transition-colors">
                  
                  <div className="flex flex-col gap-1.5 md:col-span-3">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <FiBook className="text-primary"/> {t("Subject")}{" *"}</label>
                    <select value={schedule.subject_id} onChange={(e: any) => handleScheduleChange(index, 'subject_id', e.target.value)} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 cursor-pointer">
                      {availableSubjects.map((sub: any) => (<option key={sub.id} value={sub.id}>{sub.name} {sub.code ? `(${sub.code})` : ''}</option>))}
                    </select>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <FiCalendar className="text-primary"/> {t("Exam Date")}{" *"}</label>
                    <input type="date" required value={schedule.exam_date} onChange={(e: any) => handleScheduleChange(index, 'exam_date', e.target.value)} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"/>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <FiClock className="text-primary"/> {t("Start Time")}{" *"}</label>
                    <input type="text" required value={schedule.start_time} onChange={(e: any) => handleScheduleChange(index, 'start_time', e.target.value)} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"/>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-2">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <FiClock className="text-primary"/> {t("End Time")}{" *"}</label>
                    <input type="text" required value={schedule.end_time} onChange={(e: any) => handleScheduleChange(index, 'end_time', e.target.value)} className="w-full px-3 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"/>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      <FiMapPin className="text-primary"/> {t("Room")}</label>
                    <input type="text" value={schedule.room_number || ''} onChange={(e: any) => handleScheduleChange(index, 'room_number', e.target.value)} className="w-full px-2.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10"/>
                  </div>

                  <div className="flex flex-col gap-1.5 md:col-span-1">
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wide flex items-center gap-1">
                      {t("Full Marks")}</label>
                    <input type="number" min="1" max="1000" value={schedule.full_marks || '100'} onChange={(e: any) => handleScheduleChange(index, 'full_marks', e.target.value)} className="w-full px-2.5 py-2.5 bg-white border border-slate-200 rounded-xl text-xs font-semibold text-slate-800 outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 text-center"/>
                  </div>

                  <div className="flex items-center justify-end md:col-span-1">
                    <button type="button" onClick={() => handleRemoveSchedule(index)} className="w-full h-[42px] bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl transition-all cursor-pointer flex items-center justify-center border border-rose-100 shadow-xs" title={t("Remove schedule entry")}>
                      <FiTrash2 className="text-base"/>
                    </button>
                  </div>
                </div>))}
            </div>)}
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-50 pt-6">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer">
            {t("Cancel")}</button>
          <button type="submit" disabled={loading} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {loading ? (<div className="loader loader-sm loader-white"/>) : (examId ? 'Update Routine' : 'Create Routine')}
          </button>
        </div>
      </form>
    </div>);
};
export default ExamCreateForm;
