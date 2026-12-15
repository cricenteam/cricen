'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiEdit2 } from 'react-icons/fi';
import TiptapEditor from 'src/component/helper/TiptapEditor';
import useTranslation from 'next-translate/useTranslation';
const ClassEditForm = ({ cls, onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
    const [name, setName] = useState<any>(cls.name);
    const [code, setCode] = useState<any>(cls.code);
    const [maxSeats, setMaxSeats] = useState<any>(cls.max_seats || '40');
    const [description, setDescription] = useState<any>(cls.description || '');
    const [updating, setUpdating] = useState<any>(false);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!name || !code) {
            toast.error('All required fields must be filled.');
            return;
        }
        setUpdating(true);
        try {
            const response = await fetch(`/api/classes/${cls.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, code, max_seats: maxSeats, description }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || 'Failed to update class.');
            }
            toast.success(data.message || 'Class updated successfully!');
            if (onSuccess)
                onSuccess();
        }
        catch (err: any) {
            toast.error(err.message);
        }
        finally {
            setUpdating(false);
        }
    };
    return (<div className="w-full bg-white border border-primary-light rounded-3xl p-6 md:p-8 shadow-[0_10px_30px_rgba(59,130,246,0.02)] animate-fade-up">
      <h2 className="text-lg font-bold text-slate-800 mb-4 flex items-center gap-2">
        <FiEdit2 className="text-primary"/> {t("Edit Class")}{":"}{' '}{cls.name}
      </h2>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Class Name")}</label>
          <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} disabled={updating} className="w-full px-3.5 py-2.5 bg-slate-55 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 bg-slate-50"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Class Code")}</label>
          <input type="text" required value={code} onChange={(e: any) => setCode(e.target.value)} disabled={updating} className="w-full px-3.5 py-2.5 bg-slate-55 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 bg-slate-50"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Max Seats")}</label>
          <input type="number" required value={maxSeats} onChange={(e: any) => setMaxSeats(e.target.value)} disabled={updating} className="w-full px-3.5 py-2.5 bg-slate-55 border border-slate-200 rounded-xl text-sm text-slate-900 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 bg-slate-50"/>
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-4">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Description")}</label>
          <TiptapEditor value={description} onChange={setDescription}/>
        </div>

        <div className="flex justify-end gap-3 md:col-span-4 mt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer">
            {t("Cancel")}</button>
          <button type="submit" disabled={updating} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {updating ? (<div className="loader loader-sm loader-white"/>) : ('Update Class')}
          </button>
        </div>
      </form>
    </div>);
};
export default ClassEditForm;
