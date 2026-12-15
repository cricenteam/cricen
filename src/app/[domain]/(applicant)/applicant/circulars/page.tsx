'use client';

import React, { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { toast } from 'react-hot-toast';
import { useTenantWebsite } from 'src/component/helper/WebsiteContext';
import useTranslation from 'next-translate/useTranslation';

export default function ApplicantCircularsPage() {
  const { t } = useTranslation('common');
  const { getApiEndpoint, tenantUrl } = useTenantWebsite();
  const [circulars, setCirculars] = useState<any[]>([]);
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [activeCircular, setActiveCircular] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    applicant_name: '',
    phone: '',
    gender: 'Male',
    date_of_birth: '',
    last_class: '',
    last_class_grade: '',
    last_institution: '',
    father_name: '',
    father_phone: '',
    mother_name: '',
    present_address: '',
    permanent_address: '',
  });

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [cRes, pRes] = await Promise.all([
        fetch(getApiEndpoint('applicant/circulars')),
        fetch(getApiEndpoint('applicant/profile')),
      ]);
      const cJson = await cRes.json().catch(() => ({}));
      const pJson = await pRes.json().catch(() => ({}));
      if (cJson.success) setCirculars(cJson.circulars || []);
      if (pJson.success && pJson.profile) {
        setProfile(pJson.profile);
        const pd = pJson.profile.profile_data || {};
        const prev = pJson.latest_application_details || {};
        setForm((f) => ({
          ...f,
          applicant_name: pJson.profile.name || f.applicant_name,
          phone: pJson.profile.phone || f.phone,
          gender: prev.gender || pd.gender || f.gender,
          date_of_birth: prev.date_of_birth ? String(prev.date_of_birth).slice(0, 10) : (pd.date_of_birth || ''),
          last_class: prev.last_class || pd.last_class || '',
          last_class_grade: prev.last_class_grade ? String(prev.last_class_grade) : (pd.last_class_grade || ''),
          last_institution: prev.last_institution || pd.last_institution || '',
          father_name: prev.guardian_data?.father_name || pd.father_name || '',
          father_phone: prev.guardian_data?.father_phone || pd.father_phone || '',
          mother_name: prev.guardian_data?.mother_name || pd.mother_name || '',
          present_address: prev.address_data?.present_address || pd.present_address || '',
          permanent_address: prev.address_data?.permanent_address || pd.permanent_address || '',
        }));
      }
    } catch (err: any) {
      toast.error(err.message || 'Failed to load admission circulars.');
    } finally {
      setLoading(false);
    }
  }, [getApiEndpoint]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeCircular) return;
    setSubmitting(true);
    try {
      const res = await fetch(getApiEndpoint('applicant/apply'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          admission_id: activeCircular.id,
          ...form,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not submit admission application.');
      }
      toast.success(data.message || 'Application submitted!');
      setActiveCircular(null);
      await loadData();
    } catch (err: any) {
      toast.error(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center gap-3 text-slate-500">
        <div className="loader loader-sm" />
        <p className="text-xs">{t("Loading open circulars...")}</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">{t("Open Admission Circulars")}</h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Apply directly using your verified applicant profile ({profile?.email || 'Account'}).
        </p>
      </div>

      {activeCircular && (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-slate-900 border border-primary/40 rounded p-5 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
            <div>
              <span className="text-[10px] font-bold uppercase text-primary">{t("Inline Application Form")}</span>
              <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                {t("Apply to")}{' '}{activeCircular.title}
              </h2>
              <p className="text-xs text-slate-500">
                {t("Application Form Fee")}{":"}{' '}
                <strong>
                  {Number(activeCircular.fee_amount || 0) > 0
                    ? `${activeCircular.fee_currency || 'BDT'} ${activeCircular.fee_amount}`
                    : 'Free (No Application Fee)'}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveCircular(null)}
              className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 cursor-pointer"
            >
              {t("Close Form")}</button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Full Name")}{" *"}</label>
              <input type="text" required value={form.applicant_name} onChange={(e) => setForm({ ...form, applicant_name: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Mobile")}{" *"}</label>
              <input type="text" required value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Gender")}</label>
              <select value={form.gender} onChange={(e) => setForm({ ...form, gender: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs">
                <option value="Male">{t("Male")}</option>
                <option value="Female">{t("Female")}</option>
                <option value="Other">{t("Other")}</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Date of Birth")}</label>
              <input type="date" value={form.date_of_birth} onChange={(e) => setForm({ ...form, date_of_birth: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Previous Class / Exam")}</label>
              <input type="text" value={form.last_class} onChange={(e) => setForm({ ...form, last_class: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Previous GPA / Result")}</label>
              <input type="number" step="0.01" value={form.last_class_grade} onChange={(e) => setForm({ ...form, last_class_grade: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Previous Institution")}</label>
              <input type="text" value={form.last_institution} onChange={(e) => setForm({ ...form, last_institution: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Father Name")}</label>
              <input type="text" value={form.father_name} onChange={(e) => setForm({ ...form, father_name: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Father Phone")}</label>
              <input type="text" value={form.father_phone} onChange={(e) => setForm({ ...form, father_phone: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Mother Name")}</label>
              <input type="text" value={form.mother_name} onChange={(e) => setForm({ ...form, mother_name: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 dark:text-slate-400 mb-1">{t("Present Address")}</label>
              <input type="text" value={form.present_address} onChange={(e) => setForm({ ...form, present_address: e.target.value })} className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs" />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setActiveCircular(null)} className="px-4 py-2 rounded border border-slate-300 dark:border-slate-700 text-xs font-semibold cursor-pointer">
              {t("Cancel")}</button>
            <button type="submit" disabled={submitting} className="px-5 py-2 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer disabled:opacity-50">
              {submitting ? 'Submitting...' : 'Submit Application'}
            </button>
          </div>
        </form>
      )}

      {circulars.length === 0 ? (
        <div className="p-10 text-center rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-xs text-slate-500">
          {t("No open admission circulars are currently published.")}</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {circulars.map((c) => (
            <div key={c.id} className="p-5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3 flex flex-col justify-between">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-primary">
                      {c.selection_method || 'manual'} {t("selection")}</span>
                    <h3 className="text-base font-bold text-slate-900 dark:text-white">{c.title}</h3>
                  </div>
                  <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase bg-primary/10 text-primary">
                    {c.status}
                  </span>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {[c.department_name, c.class_name, c.session_name, c.semester_name].filter(Boolean).join(' • ') || 'General Program'}
                </p>
                {c.description && <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">{c.description}</p>}
                <div className="text-xs text-slate-600 dark:text-slate-400 space-y-0.5 pt-1">
                  <div>
                    {t("Application Fee")}{":"}{' '}
                    <strong className="text-slate-900 dark:text-white">
                      {Number(c.fee_amount || 0) > 0 ? `${c.fee_currency || 'BDT'} ${c.fee_amount}` : 'Free'}
                    </strong>
                  </div>
                  {c.end_date && (
                    <div>{t("Deadline")}{":"}{' '}<strong>{new Date(c.end_date).toLocaleDateString()}</strong></div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-2">
                {c.my_application ? (
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="text-xs font-mono text-primary font-semibold">
                      {t("Applied: #")}{c.my_application.application_no} ({c.my_application.status})
                    </span>
                    <Link href={tenantUrl('/applicant')} className="px-3 py-1.5 rounded border border-primary/30 text-primary text-xs font-semibold">
                      {t("View Status")}</Link>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setActiveCircular(c)}
                    className="w-full py-2 px-4 rounded bg-primary hover:bg-primary-dark text-white text-xs font-semibold cursor-pointer"
                  >
                    {t("Apply to This Circular")}</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
