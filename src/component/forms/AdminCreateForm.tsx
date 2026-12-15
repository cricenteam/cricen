'use client';
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { FiUserCheck } from 'react-icons/fi';
import useTranslation from 'next-translate/useTranslation';
const AdminCreateForm = ({ onSuccess, onCancel }: any) => {
  const { t } = useTranslation('common');
    const [name, setName] = useState<any>('');
    const [email, setEmail] = useState<any>('');
    const [number, setNumber] = useState<any>('');
    const [address, setAddress] = useState<any>('');
    const [password, setPassword] = useState<any>('');
    const [submitting, setSubmitting] = useState<any>(false);
    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!name || !email || !number || !address || !password) {
            toast.error('Please fill in all fields.');
            return;
        }
        setSubmitting(true);
        try {
            const response = await fetch('/api/admin/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, email, number, address, password }),
            });
            const data = await response.json();
            if (!response.ok) {
                throw new Error(data.error || data.message || 'Failed to register admin.');
            }
            toast.success(data.message || 'Admin registered successfully!');
            setName('');
            setEmail('');
            setNumber('');
            setAddress('');
            setPassword('');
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
        <FiUserCheck className="text-primary"/> {t("Register New Administrator")}</h2>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Full Name")}</label>
          <input type="text" required value={name} onChange={(e: any) => setName(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Email Address")}</label>
          <input type="email" required value={email} onChange={(e: any) => setEmail(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Phone Number")}</label>
          <input type="text" required value={number} onChange={(e: any) => setNumber(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
        </div>

        <div className="flex flex-col gap-1.5">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Password")}</label>
          <input type="password" required value={password} onChange={(e: any) => setPassword(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5"/>
        </div>

        <div className="flex flex-col gap-1.5 md:col-span-2">
          <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            {t("Contact Address")}</label>
          <textarea required rows={2} value={address} onChange={(e: any) => setAddress(e.target.value)} disabled={submitting} className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 placeholder:text-slate-400 outline-none transition-all duration-200 focus:bg-white focus:border-primary focus:ring-4 focus:ring-primary/5 resize-none"/>
        </div>

        <div className="flex justify-end gap-3 md:col-span-2 mt-2">
          <button type="button" onClick={onCancel} className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-sm font-semibold transition-colors duration-150 cursor-pointer">
            {t("Cancel")}</button>
          <button type="submit" disabled={submitting} className="px-5 py-2.5 bg-primary hover:bg-primary-dark text-white rounded-xl text-sm font-semibold transition-all duration-150 flex items-center gap-1.5 disabled:opacity-50 cursor-pointer">
            {submitting ? (<div className="loader loader-sm loader-white"/>) : ('Create Admin')}
          </button>
        </div>
      </form>
    </div>);
};
export default AdminCreateForm;
