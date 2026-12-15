'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiFolderPlus, FiTag } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const SubjectCreateForm = ({ onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
    const [name, setName] = useState<any>('');
    const [code, setCode] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!name || !code) {
            toast.error('All fields are required.');
            return;
        }
        setSubmitting(true);
        try {
            const response = await fetch('/api/subjects', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, code }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to create subject.');
            }
            toast.success(data.message || 'Subject created successfully!');
            setName('');
            setCode('');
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
        <FiFolderPlus className="text-primary"/> {t("Add New Subject")}</h2>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <FiFolderPlus className="text-slate-400"/> {t("Subject Name")}</label>
          <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-55 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 bg-slate-50"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1">
            <FiTag className="text-slate-400"/> {t("Subject Code")}</label>
          <input type="text" required value={code} onChange={(e: any) => setCode(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-55 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 bg-slate-50"/>
        </div>

        <div className="flex justify-end gap-3 md:col-span-2 mt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer">
            {t("Cancel")}</button>
          <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Create Subject')}
          </button>
        </div>
      </form>
    </div>);
};
export default SubjectCreateForm;
